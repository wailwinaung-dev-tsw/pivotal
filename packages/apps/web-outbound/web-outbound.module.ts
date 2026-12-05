// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { DynamicModule, MiddlewareConsumer, Module, NestModule, Provider, RequestMethod } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GovernmentPayerDisplayNameStore, OutboundDomainModule, OutboundOptionsInput } from '@core/outbound/domain';
import {
    ParticipantAccessKeyStore,
    ParticipantCertRepository,
    ParticipantDomainModule,
    ParticipantJwsPrivateKeyStore,
} from '@core/participant/domain';
import { AccessGuard, DfspCertificateGuard, JwtPolicy, ParticipantGovernmentPayerDisplayNameStore, RequestLogMiddleware } from './component';
import { CentralRegistryController, CurrentFxRateController, DfspListController, SendMoneyController, TransferStatusController } from './controllers';
import { WebOutboundSettings } from './required.settings';
import { AccessKeyStore, PrivateKeyStore } from '@shared/security';
import { IRedisClient, REDIS_CLIENT, RedisModule, RedisOptionsInput } from '@shared/redis';
import { MessagingModule } from '@shared/messaging';
import { FspiopClientModule, FspiopSettingsOptionsInput } from '@shared/fspiop';
import { CatalystModule, CatalystOptionsInput } from '@shared/catalyst';
import { ParticipantSigningKeysCache } from "@core/participant/domain/component/store/participant-signing-keys-cache";

const REQUIRED_SETTINGS = Symbol('WebOutboundRequiredSettings');

@Module({})
class WebOutboundSettingsModule {}

@Module({})
export class WebOutboundModule implements NestModule {

    configure(consumer: MiddlewareConsumer): void {
        consumer.apply(RequestLogMiddleware).forRoutes({
            path: '*',
            method: RequestMethod.ALL,
        });
    }

    static forRoot(): DynamicModule {
        return WebOutboundModule.forRootAsync({
            useFactory: (): WebOutboundModule.RequiredSettings => new WebOutboundSettings(),
        });
    }

    static forRootAsync(asyncOptions: WebOutboundModule.AsyncOptions): DynamicModule {

        const settingsModule: DynamicModule = {
            module: WebOutboundSettingsModule,
            imports: asyncOptions.imports,
            providers: [{
                provide: REQUIRED_SETTINGS,
                inject: asyncOptions.inject ?? [],
                useFactory: asyncOptions.useFactory,
            }],
            exports: [REQUIRED_SETTINGS],
        };
        const settingsSource = { imports: [settingsModule], inject: [REQUIRED_SETTINGS] };
        const messaging = MessagingModule.registerAsync({
            ...settingsSource,
            useFactory: (settings: WebOutboundModule.RequiredSettings) => ({
                url: settings.natsUrl(),
                timeoutMs: settings.natsTimeoutMs?.(),
            }),
        });
        const redis = RedisModule.registerAsync({
            ...settingsSource,
            useFactory: (settings: WebOutboundModule.RequiredSettings) => settings.redisOptions(),
        });
        const catalyst = CatalystModule.registerAsync({
            ...settingsSource,
            useFactory: (settings: WebOutboundModule.RequiredSettings) => settings.catalystOptions(),
        });
        const participantDomainModule = ParticipantDomainModule.forRootAsync({
            ...settingsSource,
            useFactory: (settings: WebOutboundModule.RequiredSettings) => settings,
        });
        const fspiop = FspiopClientModule.registerAsync({
            imports: [settingsModule, participantDomainModule],
            inject: [REQUIRED_SETTINGS],
            useFactory: (settings: WebOutboundModule.RequiredSettings) => settings.fspiopOptions(),
        });
        const outboundDomainModule = OutboundDomainModule.registerAsync({
            imports: [settingsModule, participantDomainModule],
            inject: [REQUIRED_SETTINGS],
            useFactory: (settings: WebOutboundModule.RequiredSettings) => settings.outboundOptions(),
            dependencies: { messaging, redis, catalyst, fspiop },
            providers: WebOutboundModule.createOutboundDomainProviders(),
        });

        return {
            module: WebOutboundModule,
            imports: [
                participantDomainModule,
                settingsModule,
                redis,
                outboundDomainModule,
                ...(asyncOptions.imports ?? []),
            ],
            controllers: [
                SendMoneyController,
                DfspListController,
                CentralRegistryController,
                TransferStatusController,
                CurrentFxRateController,
            ],
            providers: [
                ...WebOutboundModule.createProviders(),
            ],
        };
    }

    private static createProviders(): Provider[] {
        return [
            {
                provide: AccessKeyStore,
                useFactory: (cache: ParticipantSigningKeysCache): AccessKeyStore => {
                    return new ParticipantAccessKeyStore(cache);
                },
                inject: [ParticipantSigningKeysCache],
            },
            {
                provide: AccessGuard,
                useFactory: (
                    accessKeyStore: AccessKeyStore,
                    settings: WebOutboundModule.RequiredSettings,
                    reflector: Reflector,
                    redisClient: IRedisClient,
                ): AccessGuard => {
                    return new AccessGuard(accessKeyStore, settings.jwtPolicy(), reflector, redisClient);
                },
                inject: [AccessKeyStore, REQUIRED_SETTINGS, Reflector, REDIS_CLIENT],
            },
            {
                provide: DfspCertificateGuard,
                useFactory: (
                    certificates: ParticipantCertRepository,
                    settings: WebOutboundModule.RequiredSettings,
                    reflector: Reflector,
                ): DfspCertificateGuard => {
                    return new DfspCertificateGuard(
                        certificates, settings.dfspFacingMutualTlsMandatory(), reflector);
                },
                inject: [ParticipantCertRepository, REQUIRED_SETTINGS, Reflector],
            },
            RequestLogMiddleware,
        ];
    }

    private static createOutboundDomainProviders(): Provider[] {
        return [
            {
                provide: PrivateKeyStore,
                useFactory: (cache: ParticipantSigningKeysCache): PrivateKeyStore => {
                    return new ParticipantJwsPrivateKeyStore(cache);
                },
                inject: [ParticipantSigningKeysCache],
            },
            {
                provide: GovernmentPayerDisplayNameStore,
                useFactory: (cache: ParticipantSigningKeysCache): GovernmentPayerDisplayNameStore => {
                    return new ParticipantGovernmentPayerDisplayNameStore(cache);
                },
                inject: [ParticipantSigningKeysCache],
            },
        ];
    }
}

export namespace WebOutboundModule {

    export interface RequiredSettings
        extends ParticipantDomainModule.RequiredSettings {
        redisOptions(): RedisOptionsInput;
        catalystOptions(): CatalystOptionsInput;
        fspiopOptions(): FspiopSettingsOptionsInput;
        outboundOptions(): OutboundOptionsInput;
        natsUrl(): string;
        natsTimeoutMs?(): number;
        jwtPolicy(): JwtPolicy;

        /** Whether a caller may reach the DFSP-facing leg without a client certificate. */
        dfspFacingMutualTlsMandatory(): boolean;
    }

    export type AsyncOptions = {
        imports?: any[];
        useFactory: (...args: any[]) => RequiredSettings | Promise<RequiredSettings>;
        inject?: any[];
    };
}
