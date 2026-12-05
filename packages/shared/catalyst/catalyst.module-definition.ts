// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { ConfigurableModuleBuilder } from '@nestjs/common';
import { CatalystOptionsInput } from './catalyst.schema';

export const VALIDATED_CATALYST_OPTIONS = Symbol('ValidatedCatalystOptions');

export const {
    ConfigurableModuleClass,
    MODULE_OPTIONS_TOKEN: CATALYST_OPTIONS_TOKEN,
    OPTIONS_TYPE: CATALYST_OPTIONS_TYPE,
    ASYNC_OPTIONS_TYPE: CATALYST_ASYNC_OPTIONS_TYPE,
} = new ConfigurableModuleBuilder<CatalystOptionsInput>({ moduleName: 'Catalyst' }).build();
