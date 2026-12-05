// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import * as assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {Module} from '@nestjs/common';
import {Test} from '@nestjs/testing';
import {getRepositoryToken} from '@nestjs/typeorm';
import {Transaction} from '@core/audit/domain/model';
import {PIVOTAL_DB_READ_CONNECTION_NAME} from '@core/audit/domain/repository';
import {ParticipantCertRepository, ParticipantDomainModule} from '@core/participant/domain';
import {ParticipantSigningKeysCache} from '@core/participant/domain/component/store/participant-signing-keys-cache';
import {GetCurrentFxRateHandler, PostSendMoneyHandler, outboundOptionsSchema} from '@core/outbound/domain';
import {FspiopAxios, JwsSigner} from '@shared/fspiop';
import {CatalystAxios} from '@shared/catalyst';
import {REDIS_CLIENT} from '@shared/redis';
import {AccessGuard} from '../../../packages/apps/web-outbound/component';
import {WebOutboundModule} from '../../../packages/apps/web-outbound/web-outbound.module';
import {ConfigService} from '@nestjs/config';
import {WebOutboundSettings} from '../../../packages/apps/web-outbound/required.settings';
import {ApiType} from '../../../packages/shared/iso20022/api-type';

const BASE_ENV: Record<string, string> = {
    API_TYPE: 'fspiop',
    FSPIOP_TRANSFORM_VALIDATE_TARGET: 'false',
    REDIS_URL: 'redis://localhost:6379',
    REDIS_CACHE_ITEM_TIMEOUT_MS: '900000',
    FSPIOP_SWITCH_ID: 'hub',
    FSPIOP_PARTIES_URL: 'http://parties',
    FSPIOP_QUOTES_URL: 'http://quotes',
    FSPIOP_TRANSFERS_URL: 'http://transfers',
    FSPIOP_USE_JWS: 'false',
    FSPIOP_USE_MUTUAL_TLS: 'false',
    FSPIOP_TLS_VERIFY_SERVER_CERT: 'false',
    FSPIOP_TLS_VERIFY_DOMAIN: 'false',
    PREFIX_ORACLE_ENDPOINT: 'http://prefix-oracle',
    PREFIX_ORACLE_CACHE_TTL_MS: '180000',
    NATS_URL: 'nats://localhost:4222',
};

function settings(overrides: Record<string, string | undefined> = {}): WebOutboundSettings {
    return new WebOutboundSettings(new ConfigService({...BASE_ENV, ...overrides}));
}

describe('WebOutboundSettings payer fee validation', () => {
    it('disables mandatory payer fees by default', () => {
        const options = settings().outboundOptions();

        assert.equal(options.validation?.checkPayerFeeAsMandatory, false);
    });

    it('reads the mandatory flag', () => {
        const options = settings({
            CHECK_PAYER_FEE_AS_MANDATORY: 'true',
        }).outboundOptions();

        assert.equal(options.validation?.checkPayerFeeAsMandatory, true);
    });

    it('rejects an invalid mandatory flag instead of silently disabling validation', () => {
        assert.throws(
            () => settings({CHECK_PAYER_FEE_AS_MANDATORY: 'ture'}).outboundOptions(),
            /Invalid environment variable CHECK_PAYER_FEE_AS_MANDATORY/,
        );
    });

    it('requires to.fspId by default', () => {
        const options = settings().outboundOptions();
        assert.equal(options.validation?.postSendmoneyPayeeFspIdRequired, true);
    });

    it('allows making to.fspId optional via env', () => {
        const options = settings({
            POST_SENDMONEY_PAYEE_FSPID_REQUIRED: 'false',
        }).outboundOptions();
        assert.equal(options.validation?.postSendmoneyPayeeFspIdRequired, false);
    });
    
    it('rejects an invalid payee fspId required flag', () => {
        assert.throws(
            () => settings({POST_SENDMONEY_PAYEE_FSPID_REQUIRED: 'ture'}).outboundOptions(),
            /Invalid environment variable POST_SENDMONEY_PAYEE_FSPID_REQUIRED/,
        );
    });

    it('reads an explicit FSPIOP Hub API type', () => {
        const options = settings().fspiopOptions();

        assert.equal(options.apiType, ApiType.FSPIOP);
    });

    it('reads ISO 20022 Hub API type from env', () => {
        const options = settings({API_TYPE: 'iso20022'}).fspiopOptions();

        assert.equal(options.apiType, ApiType.ISO20022);
    });

    for (const name of ['API_TYPE', 'FSPIOP_TRANSFORM_VALIDATE_TARGET']) {
        it(`requires ${name} instead of using a default`, () => {
            for (const value of [undefined, '', '   ']) {
                assert.throws(
                    () => settings({[name]: value}).fspiopOptions(),
                    new RegExp(`Missing required environment variable: ${name}`),
                );
            }
        });
    }

    it('rejects an unsupported Hub API type', () => {
        assert.throws(
            () => settings({API_TYPE: 'xml'}).fspiopOptions(),
            /Invalid API_TYPE/,
        );
    });

    it('passes the ISO target validation flag into runtime settings', () => {
        assert.equal(settings().fspiopOptions().validateTarget, false);
        assert.equal(settings({FSPIOP_TRANSFORM_VALIDATE_TARGET: 'true'}).fspiopOptions().validateTarget, true);
        assert.throws(
            () => settings({FSPIOP_TRANSFORM_VALIDATE_TARGET: 'ture'}).fspiopOptions(),
            /FSPIOP_TRANSFORM_VALIDATE_TARGET.*boolean/,
        );
    });

    it('defaults suspicious transaction monitoring to documented examples', () => {
        const options = settings().outboundOptions();

        assert.equal(options.suspicious?.enabled, true);
        assert.equal(options.suspicious?.windowMinutes, 3);
        assert.equal(options.suspicious?.threshold, 10);
        assert.deepEqual(options.suspicious?.matchingFields, [
            'payerFspId',
            'payerIdValue',
            'payeeFspId',
            'payeeIdValue',
            'amount',
        ]);
    });

    it('reads suspicious transaction monitoring env overrides', () => {
        const options = settings({
            SUSPICIOUS_TRANSACTION_MONITORING_ENABLED: 'false',
            SUSPICIOUS_TRANSACTION_MONITORING_DURATION_MINUTES: '5',
            SUSPICIOUS_TRANSACTION_THRESHOLD: '20',
            SUSPICIOUS_TRANSACTION_MATCHING_FIELDS: 'payerIdValue,amount,currency',
        }).outboundOptions();

        assert.equal(options.suspicious?.enabled, false);
        assert.equal(options.suspicious?.windowMinutes, 5);
        assert.equal(options.suspicious?.threshold, 20);
        assert.deepEqual(options.suspicious?.matchingFields, [
            'payerIdValue',
            'amount',
            'currency',
        ]);
    });

    it('rejects invalid suspicious transaction matching fields', () => {
        assert.throws(
            () => settings({
                SUSPICIOUS_TRANSACTION_MATCHING_FIELDS: 'payerFspId,notAField',
            }).outboundOptions(),
            /Invalid SUSPICIOUS_TRANSACTION_MATCHING_FIELDS value 'notAField'/,
        );
    });
});

describe('WebOutboundSettings messaging configuration', () => {
    it('reads the NATS messaging URL and default timeout', () => {
        const options = settings();

        assert.equal(options.natsUrl(), 'nats://localhost:4222');
        assert.equal(options.natsTimeoutMs(), 2000);
    });

    it('reads custom NATS timeout', () => {
        const options = settings({ NATS_ACK_TIMEOUT_MS: '5000' });

        assert.equal(options.natsTimeoutMs(), 5000);
    });
});

describe('WebOutboundSettings Catalyst current FX rate client', () => {
    it('uses the local Catalyst defaults when settings are omitted', () => {
        const options = settings().catalystOptions();

        assert.equal(options?.url, 'http://localhost:4000');
        assert.deepEqual(options?.timeouts, {
            socketTimeoutMs: undefined,
            connectionTimeoutMs: undefined,
        });
    });

    it('reads the Catalyst URL and timeout settings', () => {
        const options = settings({
            CATALYST_URL: 'http://catalyst:8080',
            CATALYST_SOCKET_TIMEOUT_MS: '7000',
            CATALYST_CONNECTION_TIMEOUT_MS: '3000',
        }).catalystOptions();

        assert.equal(options?.url, 'http://catalyst:8080');
        assert.deepEqual(options?.timeouts, {
            socketTimeoutMs: 7000,
            connectionTimeoutMs: 3000,
        });
    });
});

describe('WebOutboundSettings Hub access token', () => {
    const OAUTH = {
        FSPIOP_OAUTH_TOKEN_URL: 'https://idp.example/token',
        FSPIOP_OAUTH_CLIENT_ID: 'pivotal',
        FSPIOP_OAUTH_CLIENT_SECRET: 'secret',
    };

    it('leaves the token off when none of the settings are given', () => {
        assert.equal(settings().fspiopOptions().hubAccessToken, undefined);
    });

    it('reads all three settings', () => {
        const token = settings({...OAUTH, FSPIOP_SOCKET_TIMEOUT_MS: '5000'}).fspiopOptions().hubAccessToken;

        assert.deepEqual(token, {
            tokenUrl: 'https://idp.example/token',
            clientId: 'pivotal',
            clientSecret: 'secret',
            timeoutMs: 5000,
        });
    });

    it('refuses a partial set instead of silently sending no token', () => {
        const {FSPIOP_OAUTH_CLIENT_SECRET: _omitted, ...partial} = OAUTH;

        assert.throws(() => settings(partial).fspiopOptions(), /must be set together/);
    });
});

describe('WebOutboundSettings key provider', () => {

    it('holds no keys when KEY_PROVIDER is unset or empty and signing is off', () => {
        assert.equal(settings().keyProvider(), 'none');
        assert.equal(settings({KEY_PROVIDER: ''}).keyProvider(), 'none');
    });

    it('refuses to sign without a key provider', () => {
        // An unset value used to mean plaintext keys in MySQL; signing must not inherit that.
        assert.throws(
            () => settings({FSPIOP_USE_JWS: 'true'}).keyProvider(),
            /FSPIOP_USE_JWS is true but KEY_PROVIDER is not set/);
    });

    it('refuses to sign through the HSM without its own crypto user', () => {
        assert.throws(
            () => settings({FSPIOP_USE_JWS: 'true', KEY_PROVIDER: 'pkcs11'}).keyProvider(),
            /Set HSM_CRED_PATH/);
    });

    it('accepts a signing profile', () => {
        assert.equal(settings({FSPIOP_USE_JWS: 'true', KEY_PROVIDER: 'vault-kv'}).keyProvider(), 'vault-kv');
        assert.equal(
            settings({FSPIOP_USE_JWS: 'true', KEY_PROVIDER: 'pkcs11', HSM_CRED_PATH: 'pivotal/hsmcred/web-outbound'})
                .keyProvider(),
            'pkcs11');
    });
});

describe('WebOutboundSettings Redis configuration', () => {
    it('requires a URL and a positive transfer cache TTL', () => {
        assert.deepEqual(settings().redisOptions(), { url: 'redis://localhost:6379' });
        assert.equal(settings().outboundOptions().transferCacheTtlMs, 900000);
        assert.throws(() => settings({REDIS_URL: ''}).redisOptions(), /REDIS_URL/);
        for (const value of ['', '0', '-1']) {
            assert.throws(() => settings({REDIS_CACHE_ITEM_TIMEOUT_MS: value}).outboundOptions(), /REDIS_CACHE_ITEM_TIMEOUT_MS/);
        }
    });
});

describe('WebOutboundModule wiring', () => {
    it('shares the configured Redis client across the guard and payment handler', async (t) => {
        const participantExports = [JwsSigner, ParticipantCertRepository, ParticipantSigningKeysCache];
        @Module({
            providers: participantExports.map(provide => ({provide, useValue: {}})),
            exports: participantExports,
        })
        class ParticipantStub {}

        t.mock.method(ParticipantDomainModule, 'forRootAsync', () => ({module: ParticipantStub}));

        let calls = 0;
        const app = WebOutboundModule.forRootAsync({
            useFactory: async () => {
                calls++;
                return settings({
                    CATALYST_URL: 'http://catalyst:8080',
                    CATALYST_SOCKET_TIMEOUT_MS: '7000',
                });
            },
        });
        const moduleRef = await Test.createTestingModule({imports: [app]})
            .overrideProvider(getRepositoryToken(Transaction, PIVOTAL_DB_READ_CONNECTION_NAME)).useValue({})
            .compile();
        try {
            const redis = moduleRef.get(REDIS_CLIENT);
            assert.equal(moduleRef.get(AccessGuard)['redisClient'], redis);
            assert.equal(moduleRef.get(PostSendMoneyHandler)['redisClient'], redis);
            assert.equal(moduleRef.get(PostSendMoneyHandler)['options'].transferCacheTtlMs, 900000);
            const fspiop = moduleRef.get(FspiopAxios);
            assert.equal(moduleRef.get(PostSendMoneyHandler)['fspiopAxios'], fspiop);
            assert.equal(fspiop.settings.partiesUrl, 'http://parties');
            const catalyst = moduleRef.get(CatalystAxios);
            assert.equal(moduleRef.get(GetCurrentFxRateHandler)['catalystAxios'], catalyst);
            assert.equal(catalyst.catalystUrl, 'http://catalyst:8080');
            assert.equal(catalyst['params'].socketTimeoutMs, 7000);
            assert.equal(calls, 1);
        } finally {
            await moduleRef.close();
        }
    });
});

describe('Outbound transfer cache TTL contract', () => {
    it('requires a positive integer in domain options', () => {
        const options = settings().outboundOptions();
        for (const transferCacheTtlMs of [undefined, 0, -1, 1.5]) {
            assert.equal(outboundOptionsSchema.safeParse({...options, transferCacheTtlMs}).success, false);
        }
        assert.equal(outboundOptionsSchema.safeParse(options).success, true);
    });
});
