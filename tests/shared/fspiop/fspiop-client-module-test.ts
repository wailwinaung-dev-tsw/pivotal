// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { FspiopAxios, FspiopClientModule, JwsSigner, MutualTlsAgent, fspiopSettingsSchema } from '../../../packages/shared/fspiop';
import { ApiType } from '../../../packages/shared/iso20022/api-type';

const options = {
    switchId: 'hub',
    partiesUrl: 'http://hub/parties',
    quotesUrl: 'http://hub/quotes',
    transfersUrl: 'http://hub/transfers',
    useJws: false,
    useMutualTls: false,
    apiType: ApiType.FSPIOP,
    validateTarget: false,
};

const signer = { sign: async () => undefined };

@Module({ providers: [{ provide: JwsSigner, useValue: signer }], exports: [JwsSigner] })
class SignerModule {}

describe('FspiopClientModule', () => {
    it('allows timeout settings without TLS verification flags', () => {
        const parsed = fspiopSettingsSchema.parse({ ...options, timeouts: { socketTimeoutMs: 5000 } });
        assert.equal(parsed.timeouts?.socketTimeoutMs, 5000);
        assert.equal(parsed.timeouts?.verifyDomain, undefined);
    });

    it('rejects malformed or incomplete OAuth options', () => {
        for (const hubAccessToken of ['broken', false, 42, null, [], {}, { timeoutMs: 5000 }, { tokenUrl: 'http://idp' }]) {
            assert.equal(fspiopSettingsSchema.safeParse({ ...options, hubAccessToken }).success, false);
        }
        assert.equal(fspiopSettingsSchema.parse({ ...options, hubAccessToken: {
            tokenUrl: undefined, clientId: undefined, clientSecret: undefined,
        } }).hubAccessToken, undefined);
    });
    it('validates options and resolves the client from sync and async registrations', async () => {
        for (const module of [
            FspiopClientModule.register({ ...options, imports: [SignerModule] }),
            FspiopClientModule.registerAsync({ imports: [SignerModule], useFactory: async () => options }),
        ]) {
            const moduleRef = await Test.createTestingModule({ imports: [module] }).compile();
            try {
                const client = moduleRef.get(FspiopAxios);
                assert.equal(client.settings.partiesUrl, options.partiesUrl);
                assert.equal(client['interceptors'].length, 0);
            } finally {
                await moduleRef.close();
            }
        }
    });

    it('configures JWS, OAuth and ISO 20022 from the supplied settings', async () => {
        const moduleRef = await Test.createTestingModule({
            imports: [FspiopClientModule.register({
                ...options,
                apiType: ApiType.ISO20022,
                validateTarget: true,
                useJws: true,
                hubAccessToken: { tokenUrl: 'http://idp/token', clientId: 'id', clientSecret: 'secret' },
                imports: [SignerModule],
            })],
        }).compile();
        try {
            const client = moduleRef.get(FspiopAxios);
            assert.equal(client.settings.apiType, ApiType.ISO20022);
            assert.equal(client.settings.validateTarget, true);
            assert.equal(client['interceptors'].length, 2);
        } finally {
            await moduleRef.close();
        }
    });

    it('rejects invalid settings before exposing a client', async () => {
        await assert.rejects(
            Test.createTestingModule({
                imports: [FspiopClientModule.register({ ...options, switchId: '', imports: [SignerModule] })],
            }).compile(),
            /FSPIOP switch ID is required/,
        );
    });

    it('starts and stops the mutual TLS agent with the Nest module', async (t) => {
        let started = false;
        let stopped = false;
        const agent = {
            start() { started = true; },
            httpsAgent() { return undefined; },
            onModuleDestroy() { stopped = true; },
        };
        const create = t.mock.method(MutualTlsAgent, 'create', () => agent as unknown as MutualTlsAgent);
        const moduleRef = await Test.createTestingModule({
            imports: [FspiopClientModule.register({
                ...options,
                useMutualTls: true,
                timeouts: { verifyServerCertificate: false, verifyDomain: false, connectionTimeoutMs: 1000 },
                imports: [SignerModule],
            })],
        }).compile();
        assert.equal(started, true);
        assert.deepEqual(create.mock.calls[0].arguments[0], {
            rejectUnauthorized: false,
            verifyDomain: false,
            connectionTimeoutMs: 1000,
        });
        await moduleRef.close();
        assert.equal(stopped, true);
    });

    it('rejects mutual TLS when no certificate or trust anchor is configured', async (t) => {
        t.mock.method(MutualTlsAgent, 'create', () => null);
        await assert.rejects(
            Test.createTestingModule({
                imports: [FspiopClientModule.register({ ...options, useMutualTls: true, imports: [SignerModule] })],
            }).compile(),
            /Mutual TLS is enabled but no certificate or trust anchor is configured/,
        );
    });
});
