// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { IMessageBus, MESSAGE_BUS } from '@shared/messaging';
import { HandleGetPartiesHandler, HandlePostQuotesHandler, HandlePutPartiesHandler, InboundDomainModule } from '../../../../packages/core/inbound/domain';

const mockBus: IMessageBus = { publish: async () => {}, subscribe: async () => {} };

@Module({ providers: [{ provide: MESSAGE_BUS, useValue: mockBus }], exports: [MESSAGE_BUS] })
class MessagingStub {}
const messaging = { module: MessagingStub };

describe('InboundDomainModule messaging dependency', () => {
    it('resolves handlers with the supplied messaging module', async () => {
        const moduleRef = await Test.createTestingModule({
            imports: [InboundDomainModule.register({ dependencies: { messaging } })],
        }).compile();
        try {
            assert.equal(moduleRef.get(MESSAGE_BUS), mockBus);
            assert.ok(moduleRef.get(HandleGetPartiesHandler));
            assert.ok(moduleRef.get(HandlePostQuotesHandler));
            assert.ok(moduleRef.get(HandlePutPartiesHandler));
        } finally {
            await moduleRef.close();
        }
    });

    it('rejects registration without the messaging dependency', () => {
        assert.throws(() => InboundDomainModule.register({}), /requires a messaging dependency/);
        assert.throws(() => InboundDomainModule.registerAsync({ useFactory: () => ({}) }), /requires a messaging dependency/);
    });
});
