// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Test } from '@nestjs/testing';
import { CommandBus } from '@nestjs/cqrs';
import { WebInboundModule } from '../../../packages/apps/web-inbound/web-inbound.module';
import { MESSAGE_BUS, MessagingModule } from '../../../packages/shared/messaging';
import { HandleGetPartiesHandler, InboundDomainModule } from '../../../packages/core/inbound/domain';
import { FspiopSettings } from '../../../packages/shared/fspiop/component/fspiop-settings';
import { ApiType } from '../../../packages/shared/iso20022/api-type';

describe('WebInboundModule messaging wiring', () => {
    it('shares the configured messaging module with inbound domain handlers', async () => {
        const definition = WebInboundModule.forRootAsync({
            useFactory: () => ({
                natsUrl: () => 'nats://localhost:4222',
                fspiopSettings: () => new FspiopSettings('hub', '', '', '', false, false, ApiType.FSPIOP, false),
            } as any),
        });
        const inbound = definition.imports?.find((module: any) => module?.module === InboundDomainModule) as any;
        const messaging = definition.imports?.find((module: any) => module?.module === MessagingModule);
        assert.ok(inbound);
        assert.ok(messaging);
        assert.ok(inbound.imports.includes(messaging));

        const bus = { publish: async () => {}, subscribe: async () => {} };
        const moduleRef = await Test.createTestingModule({ imports: [inbound] })
            .overrideProvider(MESSAGE_BUS).useValue(bus)
            .compile();
        try {
            assert.ok(moduleRef.get(CommandBus));
            assert.ok(moduleRef.get(HandleGetPartiesHandler));
            assert.equal(moduleRef.get(MESSAGE_BUS), bus);
        } finally {
            await moduleRef.close();
        }
    });
});
