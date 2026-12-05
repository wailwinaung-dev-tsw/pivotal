// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { ConfigurableModuleBuilder, ModuleMetadata } from '@nestjs/common';
import { FspiopSettingsOptionsInput } from './fspiop.schema';

export const VALIDATED_FSPIOP_CLIENT_OPTIONS = Symbol('ValidatedFspiopClientOptions');

export const {
    ConfigurableModuleClass,
    MODULE_OPTIONS_TOKEN: FSPIOP_CLIENT_OPTIONS,
    OPTIONS_TYPE: FSPIOP_CLIENT_OPTIONS_TYPE,
    ASYNC_OPTIONS_TYPE: FSPIOP_CLIENT_ASYNC_OPTIONS_TYPE,
} = new ConfigurableModuleBuilder<FspiopSettingsOptionsInput>({ moduleName: 'FspiopClient' })
    .setExtras<{ imports?: ModuleMetadata['imports'] }>(
        { imports: [] },
        (definition, extras) => ({
            ...definition,
            imports: definition.imports ?? extras.imports ?? [],
        }),
    )
    .build();
