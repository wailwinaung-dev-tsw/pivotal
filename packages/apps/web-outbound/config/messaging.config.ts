// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { ConfigService } from '@nestjs/config';
import { MessagingOptionsInput } from '@shared/messaging';

export function messagingConfig(configService: ConfigService): MessagingOptionsInput {
    return {
        url: configService.get<string>('NATS_URL'),
        timeoutMs: configService.get<string>('NATS_ACK_TIMEOUT_MS'),
    };
}
