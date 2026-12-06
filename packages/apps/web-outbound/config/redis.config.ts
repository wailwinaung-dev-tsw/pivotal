// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { ConfigService } from '@nestjs/config';
import { RedisOptionsInput } from '@shared/redis';

export function redisConfig(configService: ConfigService): RedisOptionsInput {
    return { url: configService.get<string>('REDIS_URL') };
}
