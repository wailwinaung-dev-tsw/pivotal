// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { ConfigService } from '@nestjs/config';
import { CatalystOptionsInput } from '@shared/catalyst';

export function catalystConfig(configService: ConfigService): CatalystOptionsInput {
    return {
        url: configService.get<string>('CATALYST_URL'),
        timeouts: {
            socketTimeoutMs: configService.get<string>('CATALYST_SOCKET_TIMEOUT_MS'),
            connectionTimeoutMs: configService.get<string>('CATALYST_CONNECTION_TIMEOUT_MS'),
        },
    };
}
