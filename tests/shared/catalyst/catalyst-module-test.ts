// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Inject, Injectable } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { CatalystAxios, CatalystModule } from '../../../packages/shared/catalyst';

@Injectable()
class Consumer {
    constructor(@Inject(CatalystAxios) readonly client: CatalystAxios) {}
}

describe('CatalystModule', () => {
    it('exports a client configured with synchronous options', async () => {
        const moduleRef = await Test.createTestingModule({
            imports: [CatalystModule.register({ url: 'http://catalyst:8080', timeouts: { socketTimeoutMs: 7000 } })],
            providers: [Consumer],
        }).compile();
        try {
            const client = moduleRef.get(Consumer).client;
            assert.equal(client.catalystUrl, 'http://catalyst:8080');
            assert.equal(client['params'].socketTimeoutMs, 7000);
            assert.equal(client['params'].connectionTimeoutMs, 10000);
        } finally {
            await moduleRef.close();
        }
    });

    it('applies defaults for async options', async () => {
        const moduleRef = await Test.createTestingModule({
            imports: [CatalystModule.registerAsync({ useFactory: async () => ({}) })],
            providers: [Consumer],
        }).compile();
        try {
            assert.equal(moduleRef.get(Consumer).client.catalystUrl, 'http://localhost:4000');
        } finally {
            await moduleRef.close();
        }
    });

    it('rejects invalid options for sync and async registration', async () => {
        await assert.rejects(
            Test.createTestingModule({ imports: [CatalystModule.register({ timeouts: { socketTimeoutMs: -1 } })] }).compile(),
        );
        await assert.rejects(
            Test.createTestingModule({
                imports: [CatalystModule.registerAsync({
                    useFactory: () => ({ url: 'http://catalyst', timeouts: { socketTimeoutMs: -1 } }),
                })],
            }).compile(),
        );
    });
});
