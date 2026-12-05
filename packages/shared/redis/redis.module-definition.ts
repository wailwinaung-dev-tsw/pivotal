// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { ConfigurableModuleBuilder } from '@nestjs/common';
import { RedisOptionsInput } from './redis.schema';

export const VALIDATED_REDIS_OPTIONS = Symbol('ValidatedRedisOptions');

export const {
    ConfigurableModuleClass,
    MODULE_OPTIONS_TOKEN: REDIS_OPTIONS_TOKEN,
    OPTIONS_TYPE: REDIS_OPTIONS_TYPE,
    ASYNC_OPTIONS_TYPE: REDIS_ASYNC_OPTIONS_TYPE,
} = new ConfigurableModuleBuilder<RedisOptionsInput>({ moduleName: 'Redis' }).build();
