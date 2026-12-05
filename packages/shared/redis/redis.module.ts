// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { Module } from '@nestjs/common';
import { ConfigurableModuleClass, REDIS_OPTIONS_TOKEN, VALIDATED_REDIS_OPTIONS } from './redis.module-definition';
import { REDIS_CLIENT } from './redis.interface';
import { RedisClientService } from './redis-client.service';
import { RedisOptionsInput, redisOptionsSchema } from './redis.schema';

@Module({
    providers: [
        {
            provide: VALIDATED_REDIS_OPTIONS,
            inject: [REDIS_OPTIONS_TOKEN],
            useFactory: (options: RedisOptionsInput) => redisOptionsSchema.parse(options),
        },
        RedisClientService,
        {
            provide: REDIS_CLIENT,
            useExisting: RedisClientService,
        },
    ],
    exports: [REDIS_CLIENT],
})
export class RedisModule extends ConfigurableModuleClass {}
