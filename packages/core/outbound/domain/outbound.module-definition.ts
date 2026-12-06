// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { ConfigurableModuleBuilder, DynamicModule, ModuleMetadata, Type } from '@nestjs/common';
import { GovernmentPayerDisplayNameStore } from './component/government-payer-display-name-store';
import { OutboundOptionsInput } from './outbound.schema';

export const VALIDATED_OUTBOUND_OPTIONS = Symbol('ValidatedOutboundOptions');

export interface OutboundDependencies {
    messaging: DynamicModule;
    redis: DynamicModule;
    catalyst: DynamicModule;
    fspiop: DynamicModule;
    governmentPayerDisplayNameStore: Type<GovernmentPayerDisplayNameStore>;
}

export interface OutboundModuleExtras {
    imports?: ModuleMetadata['imports'];
    dependencies?: OutboundDependencies;
}

export const {
    ConfigurableModuleClass,
    MODULE_OPTIONS_TOKEN: OUTBOUND_MODULE_OPTIONS,
    OPTIONS_TYPE: OUTBOUND_OPTIONS_TYPE,
    ASYNC_OPTIONS_TYPE: OUTBOUND_ASYNC_OPTIONS_TYPE,
} = new ConfigurableModuleBuilder<OutboundOptionsInput>({ moduleName: 'OutboundDomain' })
    .setExtras<OutboundModuleExtras>(
        { imports: [], dependencies: undefined },
        (definition, extras) => {
            const deps = extras.dependencies;
            if (!deps?.messaging || !deps.redis || !deps.catalyst || !deps.fspiop) {
                throw new Error('OutboundDomainModule requires messaging, redis, catalyst and fspiop dependencies');
            }
            if (!deps.governmentPayerDisplayNameStore) {
                throw new Error('OutboundDomainModule requires a government payer display name store');
            }
            return {
                ...definition,
                imports: [...(definition.imports ?? extras.imports ?? []), deps.messaging, deps.redis, deps.catalyst, deps.fspiop],
                providers: [
                    ...(definition.providers ?? []),
                    { provide: GovernmentPayerDisplayNameStore, useClass: deps.governmentPayerDisplayNameStore },
                ],
            };
        },
    )
    .build();
