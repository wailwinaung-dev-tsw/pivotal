// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { MiddlewareConsumer, Module, NestModule, RequestMethod } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { GovernmentPayerDisplayNameStore, OutboundDomainModule } from '@core/outbound/domain';
import {
    ParticipantAccessKeyStore,
    ParticipantCertRepository,
    ParticipantDomainModule,
} from '@core/participant/domain';
import { ParticipantSigningKeysCache } from '@core/participant/domain/component/store/participant-signing-keys-cache';
import { CatalystModule } from '@shared/catalyst';
import { FspiopClientModule } from '@shared/fspiop';
import { MessagingModule } from '@shared/messaging';
import { IRedisClient, REDIS_CLIENT, RedisModule } from '@shared/redis';
import { AccessKeyStore } from '@shared/security';
import { AccessGuard, DfspCertificateGuard, ParticipantGovernmentPayerDisplayNameStore, RequestLogMiddleware } from './component';
import { CentralRegistryController, CurrentFxRateController, DfspListController, SendMoneyController, TransferStatusController } from './controllers';
import { messagingConfig } from './config/messaging.config';
import { outboundConfig } from './config/outbound.config';
import { redisConfig } from './config/redis.config';
import { catalystConfig } from './config/catalyst.config';
import { fspiopConfig } from './config/fspiop.config';
import { participantConfig } from './config/participant.config';
import { dfspFacingMutualTlsMandatory, jwtPolicy } from './config/guards.config';

const configSource = { imports: [ConfigModule], inject: [ConfigService] };

const messaging = MessagingModule.registerAsync({ ...configSource, useFactory: messagingConfig });
const redis = RedisModule.registerAsync({ ...configSource, useFactory: redisConfig });
const catalyst = CatalystModule.registerAsync({ ...configSource, useFactory: catalystConfig });
const participant = ParticipantDomainModule.forRootAsync({ ...configSource, useFactory: participantConfig });
const fspiop = FspiopClientModule.registerAsync({
    imports: [ConfigModule, participant],
    inject: [ConfigService],
    useFactory: fspiopConfig,
});
const outbound = OutboundDomainModule.registerAsync({
    imports: [ConfigModule, participant],
    inject: [ConfigService],
    useFactory: outboundConfig,
    dependencies: { messaging, redis, catalyst, fspiop },
    providers: [
        {
            provide: GovernmentPayerDisplayNameStore,
            inject: [ParticipantSigningKeysCache],
            useFactory: (cache: ParticipantSigningKeysCache): GovernmentPayerDisplayNameStore =>
                new ParticipantGovernmentPayerDisplayNameStore(cache),
        },
    ],
});

@Module({
    imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
        participant,
        redis,
        outbound,
    ],
    controllers: [
        SendMoneyController,
        DfspListController,
        CentralRegistryController,
        TransferStatusController,
        CurrentFxRateController,
    ],
    providers: [
        {
            provide: AccessKeyStore,
            inject: [ParticipantSigningKeysCache],
            useFactory: (cache: ParticipantSigningKeysCache): AccessKeyStore =>
                new ParticipantAccessKeyStore(cache),
        },
        {
            provide: AccessGuard,
            inject: [AccessKeyStore, ConfigService, Reflector, REDIS_CLIENT],
            useFactory: (
                accessKeyStore: AccessKeyStore,
                config: ConfigService,
                reflector: Reflector,
                redisClient: IRedisClient,
            ): AccessGuard => new AccessGuard(accessKeyStore, jwtPolicy(config), reflector, redisClient),
        },
        {
            provide: DfspCertificateGuard,
            inject: [ParticipantCertRepository, ConfigService, Reflector],
            useFactory: (
                certificates: ParticipantCertRepository,
                config: ConfigService,
                reflector: Reflector,
            ): DfspCertificateGuard =>
                new DfspCertificateGuard(certificates, dfspFacingMutualTlsMandatory(config), reflector),
        },
        RequestLogMiddleware,
    ],
})
export class WebOutboundAppModule implements NestModule {
    configure(consumer: MiddlewareConsumer): void {
        consumer.apply(RequestLogMiddleware).forRoutes({ path: '*', method: RequestMethod.ALL });
    }
}
