// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { ConfigurableModuleBuilder, DynamicModule, ModuleMetadata, Provider } from '@nestjs/common';
import { OutboundOptionsInput } from './outbound.schema';

export const VALIDATED_OUTBOUND_OPTIONS = Symbol('ValidatedOutboundOptions');

export interface OutboundDependencies {
    messaging: DynamicModule;
    redis: DynamicModule;
    catalyst: DynamicModule;
    fspiop: DynamicModule;
}

export interface OutboundModuleExtras {
    imports?: ModuleMetadata['imports'];
    dependencies?: OutboundDependencies;
    providers?: Provider[];
}

export const {
    ConfigurableModuleClass,
    MODULE_OPTIONS_TOKEN: OUTBOUND_MODULE_OPTIONS,
    OPTIONS_TYPE: OUTBOUND_OPTIONS_TYPE,
    ASYNC_OPTIONS_TYPE: OUTBOUND_ASYNC_OPTIONS_TYPE,
} = new ConfigurableModuleBuilder<OutboundOptionsInput>({ moduleName: 'OutboundDomain' })
    .setExtras<OutboundModuleExtras>(
        { imports: [], providers: [], dependencies: undefined },
        (definition, extras) => {
            const deps = extras.dependencies;
            if (!deps?.messaging || !deps.redis || !deps.catalyst || !deps.fspiop) {
                throw new Error('OutboundDomainModule requires messaging, redis, catalyst and fspiop dependencies');
            }
            return {
                ...definition,
                imports: [...(definition.imports ?? extras.imports ?? []), deps.messaging, deps.redis, deps.catalyst, deps.fspiop],
                providers: [...(definition.providers ?? []), ...(extras.providers ?? [])],
            };
        },
    )
    .build();
