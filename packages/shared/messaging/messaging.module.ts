// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { Module } from '@nestjs/common';
import {
    ConfigurableModuleClass,
    MESSAGING_OPTIONS_TOKEN,
    VALIDATED_MESSAGING_OPTIONS,
} from './messaging.module-definition';
import { MessagingOptions, MessagingOptionsInput, messagingOptionsSchema } from './messaging.schema';
import { MESSAGE_BUS } from './message-bus.interface';
import { NatsMessageBusService } from './providers/nats/nats-message-bus.service';

@Module({
    providers: [
        {
            provide: VALIDATED_MESSAGING_OPTIONS,
            inject: [MESSAGING_OPTIONS_TOKEN],
            useFactory: (options: MessagingOptionsInput): MessagingOptions =>
                messagingOptionsSchema.parse(options),
        },
        {
            provide: NatsMessageBusService,
            useFactory: (options: MessagingOptions): NatsMessageBusService => {
                return new NatsMessageBusService(options.url, {
                    streamName: options.streamName,
                    timeoutMs: options.timeoutMs,
                });
            },
            inject: [VALIDATED_MESSAGING_OPTIONS],
        },
        {
            provide: MESSAGE_BUS,
            useExisting: NatsMessageBusService,
        },
    ],
    exports: [MESSAGE_BUS],
})
export class MessagingModule extends ConfigurableModuleClass {}
