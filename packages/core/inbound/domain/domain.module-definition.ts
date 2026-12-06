// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { ConfigurableModuleBuilder, DynamicModule } from '@nestjs/common';

export interface InboundDependencies {
    messaging: DynamicModule;
}

export interface InboundModuleExtras {
    dependencies?: InboundDependencies;
}

export const {
    ConfigurableModuleClass,
    MODULE_OPTIONS_TOKEN: INBOUND_DOMAIN_OPTIONS_TOKEN,
    OPTIONS_TYPE: INBOUND_DOMAIN_OPTIONS_TYPE,
    ASYNC_OPTIONS_TYPE: INBOUND_DOMAIN_ASYNC_OPTIONS_TYPE,
} = new ConfigurableModuleBuilder<{}>({ moduleName: 'InboundDomain' })
    .setExtras<InboundModuleExtras>(
        { dependencies: undefined },
        (definition, extras) => {
            if (!extras.dependencies?.messaging) {
                throw new Error('InboundDomainModule requires a messaging dependency');
            }
            return {
                ...definition,
                imports: [...(definition.imports ?? []), extras.dependencies.messaging],
            };
        },
    )
    .build();
