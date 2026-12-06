// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { ConfigurableModuleBuilder } from '@nestjs/common';
import { MessagingOptionsInput } from './messaging.schema';
import { RESPONSE_SUBSCRIBER } from './response-subscriber.interface';
import { NatsMessageBusService } from './providers/nats/nats-message-bus.service';
import { ResponseSubscriberService } from './providers/nats/response-subscriber.service';

export const VALIDATED_MESSAGING_OPTIONS = Symbol('ValidatedMessagingOptions');

export const {
    ConfigurableModuleClass,
    MODULE_OPTIONS_TOKEN: MESSAGING_OPTIONS_TOKEN,
    OPTIONS_TYPE: MESSAGING_OPTIONS_TYPE,
    ASYNC_OPTIONS_TYPE: MESSAGING_ASYNC_OPTIONS_TYPE,
} = new ConfigurableModuleBuilder<MessagingOptionsInput>({ moduleName: 'Messaging' })
    .setExtras(
        { enableResponseSubscriber: false },
        (definition, extras) => ({
            ...definition,
            providers: [
                ...(definition.providers ?? []),
                ...(extras.enableResponseSubscriber ? [
                    {
                        provide: ResponseSubscriberService,
                        inject: [NatsMessageBusService],
                        useFactory: (bus: NatsMessageBusService) => new ResponseSubscriberService(bus),
                    },
                    { provide: RESPONSE_SUBSCRIBER, useExisting: ResponseSubscriberService },
                ] : []),
            ],
            exports: [
                ...(definition.exports ?? []),
                ...(extras.enableResponseSubscriber ? [RESPONSE_SUBSCRIBER] : []),
            ],
        }),
    )
    .build();
