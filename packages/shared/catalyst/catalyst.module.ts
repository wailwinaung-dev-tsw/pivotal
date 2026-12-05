// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { Module } from '@nestjs/common';
import { CatalystAxios } from './component/catalyst-axios';
import { ConfigurableModuleClass, CATALYST_OPTIONS_TOKEN, VALIDATED_CATALYST_OPTIONS } from './catalyst.module-definition';
import { CatalystOptions, CatalystOptionsInput, catalystOptionsSchema } from './catalyst.schema';

@Module({
    providers: [
        {
            provide: VALIDATED_CATALYST_OPTIONS,
            inject: [CATALYST_OPTIONS_TOKEN],
            useFactory: (options: CatalystOptionsInput): CatalystOptions =>
                catalystOptionsSchema.parse(options),
        },
        {
            provide: CatalystAxios,
            inject: [VALIDATED_CATALYST_OPTIONS],
            useFactory: (options: CatalystOptions): CatalystAxios =>
                new CatalystAxios(options.url, options.timeouts ?? {}),
        },
    ],
    exports: [CatalystAxios],
})
export class CatalystModule extends ConfigurableModuleClass {}
