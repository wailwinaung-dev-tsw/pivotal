// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { Module } from '@nestjs/common';
import { Iso20022Transformer } from '@shared/iso20022/iso20022-transformer';
import { FspiopAxios } from './component/axios/fspiop-axios';
import { FspiopBearerTokenInterceptor } from './component/axios/interceptor/fspiop-bearer-token.interceptor';
import { FspiopSigningInterceptor } from './component/axios/interceptor/fspiop-signing.interceptor';
import { FspiopSettings } from './component/fspiop-settings';
import { FspiopAccessTokenProvider } from './component/security/fspiop-access-token-provider';
import { JwsSigner } from './component/jws-signer';
import { MutualTlsAgent } from './component/security/mutual-tls-agent';
import { ConfigurableModuleClass, FSPIOP_CLIENT_OPTIONS, VALIDATED_FSPIOP_CLIENT_OPTIONS } from './fspiop-client.module-definition';
import { FspiopSettingsOptions, FspiopSettingsOptionsInput, fspiopSettingsSchema, fromValidatedFspiopSettings } from './fspiop.schema';

@Module({
    providers: [
        {
            provide: VALIDATED_FSPIOP_CLIENT_OPTIONS,
            inject: [FSPIOP_CLIENT_OPTIONS],
            useFactory: (options: FspiopSettingsOptionsInput): FspiopSettingsOptions =>
                fspiopSettingsSchema.parse(options),
        },
        {
            provide: FspiopSettings,
            inject: [VALIDATED_FSPIOP_CLIENT_OPTIONS],
            useFactory: (options: FspiopSettingsOptions): FspiopSettings => fromValidatedFspiopSettings(options),
        },
        {
            provide: Iso20022Transformer,
            inject: [FspiopSettings],
            useFactory: (settings: FspiopSettings): Iso20022Transformer => new Iso20022Transformer(settings),
        },
        {
            provide: MutualTlsAgent,
            inject: [VALIDATED_FSPIOP_CLIENT_OPTIONS],
            useFactory: (options: FspiopSettingsOptions): MutualTlsAgent | null => {
                if (!options.useMutualTls) {
                    return null;
                }
                const params = options.timeouts ?? {};
                const agent = MutualTlsAgent.create({
                    rejectUnauthorized: params.verifyServerCertificate ?? true,
                    connectionTimeoutMs: params.connectionTimeoutMs,
                    verifyDomain: params.verifyDomain,
                });
                if (agent == null) {
                    throw new Error('Mutual TLS is enabled but no certificate or trust anchor is configured.');
                }
                agent.start();
                return agent;
            },
        },
        {
            provide: FspiopAxios,
            inject: [VALIDATED_FSPIOP_CLIENT_OPTIONS, FspiopSettings, JwsSigner, Iso20022Transformer, MutualTlsAgent],
            useFactory: (
                options: FspiopSettingsOptions,
                settings: FspiopSettings,
                signer: JwsSigner,
                transformer: Iso20022Transformer,
                mutualTls: MutualTlsAgent | null,
            ): FspiopAxios => {
                const interceptors = [
                    ...(options.hubAccessToken != null
                        ? [new FspiopBearerTokenInterceptor(new FspiopAccessTokenProvider(options.hubAccessToken)).build()]
                        : []),
                    ...(settings.useJws ? [new FspiopSigningInterceptor(signer).build()] : []),
                ];
                return new FspiopAxios(settings, transformer, options.timeouts ?? {}, interceptors, {}, mutualTls?.httpsAgent());
            },
        },
    ],
    exports: [FspiopAxios],
})
export class FspiopClientModule extends ConfigurableModuleClass {}
