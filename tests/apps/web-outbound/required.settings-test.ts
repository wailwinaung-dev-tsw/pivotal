// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import * as assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {DynamicModule, Module} from '@nestjs/common';
import {Test} from '@nestjs/testing';
import {getRepositoryToken} from '@nestjs/typeorm';
import {Transaction} from '@core/audit/domain/model';
import {PIVOTAL_DB_READ_CONNECTION_NAME} from '@core/audit/domain/repository';
import {ParticipantCertRepository, ParticipantDomainModule} from '@core/participant/domain';
import {ParticipantSigningKeysCache} from '@core/participant/domain/component/store/participant-signing-keys-cache';
import {GetCurrentFxRateHandler, GovernmentPayerDisplayNameStore, OutboundDependencies, OutboundDomainModule, PostSendMoneyHandler, outboundOptionsSchema} from '@core/outbound/domain';
import {FspiopAxios, JwsSigner, fspiopSettingsSchema} from '@shared/fspiop';
import {CatalystAxios, catalystOptionsSchema} from '@shared/catalyst';
import {REDIS_CLIENT, redisOptionsSchema} from '@shared/redis';
import {messagingOptionsSchema} from '@shared/messaging';
import {AccessGuard} from '../../../packages/apps/web-outbound/component';
import {WebOutboundAppModule} from '../../../packages/apps/web-outbound/app.module';
import {ConfigService} from '@nestjs/config';
import {fspiopConfig} from '../../../packages/apps/web-outbound/config/fspiop.config';
import {catalystConfig} from '../../../packages/apps/web-outbound/config/catalyst.config';
import {participantConfig} from '../../../packages/apps/web-outbound/config/participant.config';
import {ApiType} from '../../../packages/shared/iso20022/api-type';
import {messagingConfig} from '../../../packages/apps/web-outbound/config/messaging.config';
import {redisConfig} from '../../../packages/apps/web-outbound/config/redis.config';
import {outboundConfig} from '../../../packages/apps/web-outbound/config/outbound.config';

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

function config(overrides: Record<string, string | undefined> = {}): ConfigService {
    return new ConfigService({...BASE_ENV, ...overrides});
}


const validatedOutbound = (source: ConfigService) => outboundOptionsSchema.parse(outboundConfig(source));
const validatedFspiop = (source: ConfigService) => fspiopSettingsSchema.parse(fspiopConfig(source));
const validatedCatalyst = (source: ConfigService) => catalystOptionsSchema.parse(catalystConfig(source));

describe('Outbound configuration payer fee validation', () => {
    it('disables mandatory payer fees by default', () => {
        const options = validatedOutbound(config());

        assert.equal(options.validation?.checkPayerFeeAsMandatory, false);
    });

    it('reads the mandatory flag', () => {
        const options = validatedOutbound(config({
            CHECK_PAYER_FEE_AS_MANDATORY: 'true',
        }));

        assert.equal(options.validation?.checkPayerFeeAsMandatory, true);
    });

    it('rejects an invalid mandatory flag instead of silently disabling validation', () => {
        assert.throws(
            () => validatedOutbound(config({CHECK_PAYER_FEE_AS_MANDATORY: 'ture'})),
            /checkPayerFeeAsMandatory/,
        );
    });

    it('requires to.fspId by default', () => {
        const options = validatedOutbound(config());
        assert.equal(options.validation?.postSendmoneyPayeeFspIdRequired, true);
    });

    it('allows making to.fspId optional via env', () => {
        const options = validatedOutbound(config({
            POST_SENDMONEY_PAYEE_FSPID_REQUIRED: 'false',
        }));
        assert.equal(options.validation?.postSendmoneyPayeeFspIdRequired, false);
    });
    
    it('rejects an invalid payee fspId required flag', () => {
        assert.throws(
            () => validatedOutbound(config({POST_SENDMONEY_PAYEE_FSPID_REQUIRED: 'ture'})),
            /postSendmoneyPayeeFspIdRequired/,
        );
    });

    it('reads an explicit FSPIOP Hub API type', () => {
        const options = validatedFspiop(config());

        assert.equal(options.apiType, ApiType.FSPIOP);
    });

    it('reads ISO 20022 Hub API type from env', () => {
        const options = validatedFspiop(config({API_TYPE: 'iso20022'}));

        assert.equal(options.apiType, ApiType.ISO20022);
        assert.equal(validatedFspiop(config({API_TYPE: ' ISO-20022 '})).apiType, ApiType.ISO20022);
    });

    it('requires explicit TLS verification flags and rejects malformed values', () => {
        for (const name of ['FSPIOP_TLS_VERIFY_SERVER_CERT', 'FSPIOP_TLS_VERIFY_DOMAIN']) {
            for (const value of [undefined, '', 'typo']) {
                assert.throws(() => fspiopConfig(config({[name]: value})), new RegExp(name));
            }
        }
    });

    for (const name of ['API_TYPE', 'FSPIOP_TRANSFORM_VALIDATE_TARGET']) {
        it(`requires ${name} instead of using a default`, () => {
            for (const value of [undefined, '', '   ']) {
                assert.throws(
                    () => validatedFspiop(config({[name]: value})),
                    name === 'API_TYPE' ? /apiType/ : /validateTarget/,
                );
            }
        });
    }

    it('rejects an unsupported Hub API type', () => {
        assert.throws(
            () => validatedFspiop(config({API_TYPE: 'xml'})),
            /apiType/,
        );
    });

    it('passes the ISO target validation flag into runtime settings', () => {
        assert.equal(validatedFspiop(config()).validateTarget, false);
        assert.equal(validatedFspiop(config({FSPIOP_TRANSFORM_VALIDATE_TARGET: 'true'})).validateTarget, true);
        assert.throws(
            () => validatedFspiop(config({FSPIOP_TRANSFORM_VALIDATE_TARGET: 'ture'})),
            /validateTarget/,
        );
    });

    it('defaults suspicious transaction monitoring to documented examples', () => {
        const options = validatedOutbound(config());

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
        const options = validatedOutbound(config({
            SUSPICIOUS_TRANSACTION_MONITORING_ENABLED: 'false',
            SUSPICIOUS_TRANSACTION_MONITORING_DURATION_MINUTES: '5',
            SUSPICIOUS_TRANSACTION_THRESHOLD: '20',
            SUSPICIOUS_TRANSACTION_MATCHING_FIELDS: 'payerIdValue,amount,currency',
        }));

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
            () => validatedOutbound(config({
                SUSPICIOUS_TRANSACTION_MATCHING_FIELDS: 'payerFspId,notAField',
            })),
            /matchingFields/,
        );
    });
});

describe('Messaging configuration', () => {
    it('reads the NATS messaging URL and default timeout', () => {
        const options = participantConfig(config());

        assert.equal(options.natsUrl(), 'nats://localhost:4222');
        assert.equal(messagingOptionsSchema.parse(messagingConfig(config())).timeoutMs, 2000);
    });

    it('reads custom NATS timeout', () => {
        assert.equal(messagingOptionsSchema.parse(messagingConfig(config({NATS_ACK_TIMEOUT_MS: '5000'}))).timeoutMs, 5000);
    });

    it('defaults a missing or blank timeout and rejects invalid values', () => {
        for (const value of [undefined, '', ' ']) {
            assert.equal(messagingOptionsSchema.parse(messagingConfig(config({NATS_ACK_TIMEOUT_MS: value}))).timeoutMs, 2000);
        }
        for (const value of ['0', '-1', '1.5', 'invalid']) {
            assert.equal(messagingOptionsSchema.safeParse(messagingConfig(config({NATS_ACK_TIMEOUT_MS: value}))).success, false);
        }
    });

    it('requires a non-blank NATS URL and validates its format in the messaging schema', () => {
        for (const value of [undefined, '', '  ']) {
            assert.equal(messagingOptionsSchema.safeParse(messagingConfig(config({NATS_URL: value}))).success, false);
        }
        const mapped = messagingConfig(config({NATS_URL: 'invalid-url'}));
        assert.equal(messagingOptionsSchema.safeParse(mapped).success, false);
        assert.equal(messagingOptionsSchema.safeParse(messagingConfig(config())).success, true);
    });
});

describe('Catalyst configuration', () => {
    it('uses the local Catalyst defaults when settings are omitted', () => {
        const options = validatedCatalyst(config());

        assert.equal(options?.url, 'http://localhost:4000');
        assert.deepEqual(options?.timeouts, {
            socketTimeoutMs: undefined,
            connectionTimeoutMs: undefined,
        });
    });

    it('reads the Catalyst URL and timeout settings', () => {
        const options = validatedCatalyst(config({
            CATALYST_URL: 'http://catalyst:8080',
            CATALYST_SOCKET_TIMEOUT_MS: '7000',
            CATALYST_CONNECTION_TIMEOUT_MS: '3000',
        }));

        assert.equal(options?.url, 'http://catalyst:8080');
        assert.deepEqual(options?.timeouts, {
            socketTimeoutMs: 7000,
            connectionTimeoutMs: 3000,
        });
    });

    it('rejects invalid timeout values', () => {
        assert.equal(catalystOptionsSchema.safeParse(catalystConfig(config({CATALYST_SOCKET_TIMEOUT_MS: 'bad'}))).success, false);
    });
});

describe('FSPIOP Hub access token configuration', () => {
    const OAUTH = {
        FSPIOP_OAUTH_TOKEN_URL: 'https://idp.example/token',
        FSPIOP_OAUTH_CLIENT_ID: 'pivotal',
        FSPIOP_OAUTH_CLIENT_SECRET: 'secret',
    };

    it('leaves the token off when none of the settings are given', () => {
        assert.equal(validatedFspiop(config()).hubAccessToken, undefined);
    });

    it('reads all three settings', () => {
        const token = validatedFspiop(config({...OAUTH, FSPIOP_SOCKET_TIMEOUT_MS: '5000'})).hubAccessToken;

        assert.deepEqual(token, {
            tokenUrl: 'https://idp.example/token',
            clientId: 'pivotal',
            clientSecret: 'secret',
            timeoutMs: 5000,
        });
    });

    it('refuses a partial set instead of silently sending no token', () => {
        const {FSPIOP_OAUTH_CLIENT_SECRET: _omitted, ...partial} = OAUTH;

        assert.throws(() => validatedFspiop(config(partial)), /clientSecret/);
    });
});

describe('Participant key provider configuration', () => {

    it('holds no keys when KEY_PROVIDER is unset or empty and signing is off', () => {
        assert.equal(participantConfig(config()).keyProvider!(), 'none');
        assert.equal(participantConfig(config({KEY_PROVIDER: ''})).keyProvider!(), 'none');
    });

    it('refuses to sign without a key provider', () => {
        // An unset value used to mean plaintext keys in MySQL; signing must not inherit that.
        assert.throws(
            () => participantConfig(config({FSPIOP_USE_JWS: 'true'})).keyProvider!(),
            /FSPIOP_USE_JWS is true but KEY_PROVIDER is not set/);
    });

    it('refuses to sign through the HSM without its own crypto user', () => {
        assert.throws(
            () => participantConfig(config({FSPIOP_USE_JWS: 'true', KEY_PROVIDER: 'pkcs11'})).keyProvider!(),
            /Set HSM_CRED_PATH/);
    });

    it('accepts a signing profile', () => {
        assert.equal(participantConfig(config({FSPIOP_USE_JWS: 'true', KEY_PROVIDER: 'vault-kv'})).keyProvider!(), 'vault-kv');
        assert.equal(
            participantConfig(config({FSPIOP_USE_JWS: 'true', KEY_PROVIDER: 'pkcs11', HSM_CRED_PATH: 'pivotal/hsmcred/web-outbound'})).keyProvider!(),
            'pkcs11');
    });
});

describe('Redis and transfer cache configuration', () => {
    it('requires a URL and a positive transfer cache TTL', () => {
        assert.deepEqual(redisConfig(config()), { url: 'redis://localhost:6379' });
        assert.equal(validatedOutbound(config()).transferCacheTtlMs, 900000);
        for (const value of [undefined, '', '  ']) {
            assert.equal(redisOptionsSchema.safeParse(redisConfig(config({REDIS_URL: value}))).success, false);
        }
        assert.equal(redisOptionsSchema.safeParse(redisConfig(config())).success, true);
        for (const value of [undefined, '', ' ']) {
            assert.equal(outboundOptionsSchema.safeParse(outboundConfig(config({REDIS_CACHE_ITEM_TIMEOUT_MS: value}))).success, false);
        }
        for (const value of ['0', '-1', '1.5', 'invalid']) {
            const options = outboundConfig(config({REDIS_CACHE_ITEM_TIMEOUT_MS: value}));
            const result = outboundOptionsSchema.safeParse(options);
            assert.equal(result.success, false);
            if (!result.success) {
                assert.ok(result.error.issues.some(issue => issue.path[0] === 'transferCacheTtlMs'));
            }
        }
    });
});

describe('WebOutboundAppModule wiring', () => {
    it('shares configured dependencies with the domain and guard', async () => {
        const participantExports = [JwsSigner, ParticipantCertRepository, ParticipantSigningKeysCache];
        @Module({
            providers: participantExports.map(provide => ({
                provide,
                useValue: provide === ParticipantSigningKeysCache
                    ? {getGovernmentPayerDisplayName: (fspId: string) => fspId === 'gov' ? 'Treasury' : undefined}
                    : {},
            })),
            exports: participantExports,
        })
        class ParticipantStub {}

        const imports = Reflect.getMetadata('imports', WebOutboundAppModule) as DynamicModule[];
        const participant = imports.find(entry => entry.module === ParticipantDomainModule);
        assert.ok(participant);
        const config = new ConfigService({
            ...BASE_ENV,
            CATALYST_URL: 'http://catalyst:8080',
            CATALYST_SOCKET_TIMEOUT_MS: '7000',
        });
        const moduleRef = await Test.createTestingModule({imports: [WebOutboundAppModule]})
            .overrideModule(participant).useModule(ParticipantStub)
            .overrideProvider(ConfigService).useValue(config)
            .overrideProvider(getRepositoryToken(Transaction, PIVOTAL_DB_READ_CONNECTION_NAME)).useValue({})
            .compile();
        try {
            const redis = moduleRef.get(REDIS_CLIENT);
            assert.equal(moduleRef.get(GovernmentPayerDisplayNameStore).get('gov'), 'Treasury');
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
        } finally {
            await moduleRef.close();
        }

        for (const value of ['0', '-1', '1.5', 'invalid']) {
            await assert.rejects(
                Test.createTestingModule({imports: [WebOutboundAppModule]})
                    .overrideModule(participant).useModule(ParticipantStub)
                    .overrideProvider(ConfigService).useValue(
                        new ConfigService({...BASE_ENV, REDIS_CACHE_ITEM_TIMEOUT_MS: value}),
                    )
                    .overrideProvider(getRepositoryToken(Transaction, PIVOTAL_DB_READ_CONNECTION_NAME)).useValue({})
                    .compile(),
                /transferCacheTtlMs/,
            );
        }
    });
});

describe('Outbound dependency contract', () => {
    it('rejects a missing government payer display name store', () => {
        @Module({})
        class DependencyStub {}
        const dependency = {module: DependencyStub};
        const dependencies = {
            messaging: dependency,
            redis: dependency,
            catalyst: dependency,
            fspiop: dependency,
        } as OutboundDependencies;

        assert.throws(
            () => OutboundDomainModule.registerAsync({ useFactory: () => outboundConfig(config()), dependencies }),
            /requires a government payer display name store/,
        );
    });
});

describe('Outbound transfer cache TTL contract', () => {
    it('requires a positive integer in domain options', () => {
        const options = validatedOutbound(config());
        for (const transferCacheTtlMs of [undefined, 0, -1, 1.5]) {
            assert.equal(outboundOptionsSchema.safeParse({...options, transferCacheTtlMs}).success, false);
        }
        assert.equal(outboundOptionsSchema.safeParse(options).success, true);
    });
});
