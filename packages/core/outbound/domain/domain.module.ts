// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { Module, Provider } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { TypeOrmModule as NestJsTypeOrmModule } from '@nestjs/typeorm';
import { Transaction } from '@core/audit/domain/model';
import { PIVOTAL_DB_READ_CONNECTION_NAME } from '@core/audit/domain/repository';
import {
    AmountTypeConstraint,
    FspiopAccessTokenProvider,
    FspiopAxios,
    FspiopBearerTokenInterceptor,
    FspiopSettings,
    FspiopSigningInterceptor,
    JwsSigner,
    MutualTlsAgent,
    toFspiopSettings,
} from '@shared/fspiop';
import { IRedisClient, REDIS_CLIENT } from '@shared/redis';
import {
    PostSendMoneyHandler,
    PutAcceptPartyHandler,
    PutAcceptQuoteHandler,
    RegisterMsisdnHandler,
} from './command';
import {
    GetCurrentFxRateHandler,
    GetDfspListByUsecaseHandler,
    GetDfspListHandler,
    GetTransferStatusHandler,
} from './query';
import { Iso20022Transformer } from '@shared/iso20022/iso20022-transformer';
import {
    AmountDecimalValidator,
    GovernmentPayerNameResolver,
    HasPayeeFspIdConstraint,
    OracleCentralRegistryClient,
    PayerProvidedFeesValidator,
    PrefixOracleClient,
    SuspiciousTransactionMonitor,
    TransferStatusRepository,
} from './component';
import { CatalystAxios } from '@shared/catalyst';
import {
    ConfigurableModuleClass,
    OUTBOUND_MODULE_OPTIONS,
} from './outbound.module-definition';
import {
    OutboundOptions,
    OutboundOptionsInput,
    outboundOptionsSchema,
} from './outbound.schema';

export const OUTBOUND_PARSED_OPTIONS = Symbol('OUTBOUND_PARSED_OPTIONS');

const CommandHandlers = [
    PostSendMoneyHandler,
    PutAcceptPartyHandler,
    PutAcceptQuoteHandler,
    RegisterMsisdnHandler,
];
const QueryHandlers = [
    GetDfspListByUsecaseHandler,
    GetDfspListHandler,
    GetTransferStatusHandler,
    GetCurrentFxRateHandler,
];

@Module({
    imports: [
        CqrsModule,
        NestJsTypeOrmModule.forFeature([Transaction], PIVOTAL_DB_READ_CONNECTION_NAME),
    ],
    providers: [
        {
            provide: OUTBOUND_PARSED_OPTIONS,
            useFactory: (options: OutboundOptionsInput): OutboundOptions =>
                outboundOptionsSchema.parse(options),
            inject: [OUTBOUND_MODULE_OPTIONS],
        },
        ...OutboundDomainModule.createProviders(),
        ...CommandHandlers,
        ...QueryHandlers,
    ],
    exports: [CqrsModule],
})
export class OutboundDomainModule extends ConfigurableModuleClass {

    private static createProviders(): Provider[] {
        return [
            {
                provide: FspiopSettings,
                useFactory: (options: OutboundOptions): FspiopSettings =>
                    toFspiopSettings(options.fspiop),
                inject: [OUTBOUND_PARSED_OPTIONS],
            },
            {
                provide: SuspiciousTransactionMonitor,
                useFactory: (
                    options: OutboundOptions,
                    redisClient: IRedisClient,
                ): SuspiciousTransactionMonitor =>
                    new SuspiciousTransactionMonitor(
                        redisClient,
                        options.suspicious.windowMinutes * 60_000,
                        options.suspicious.threshold,
                        options.suspicious.enabled,
                        options.suspicious.matchingFields,
                    ),
                inject: [OUTBOUND_PARSED_OPTIONS, REDIS_CLIENT],
            },
            {
                provide: AmountDecimalValidator,
                useFactory: (options: OutboundOptions): AmountDecimalValidator =>
                    new AmountDecimalValidator(options.validation.amountDecimalPlaces),
                inject: [OUTBOUND_PARSED_OPTIONS],
            },
            {
                provide: PayerProvidedFeesValidator,
                useFactory: (
                    options: OutboundOptions,
                    amountDecimalValidator: AmountDecimalValidator,
                ): PayerProvidedFeesValidator =>
                    new PayerProvidedFeesValidator(
                        options.validation.checkPayerFeeAsMandatory,
                        amountDecimalValidator,
                    ),
                inject: [OUTBOUND_PARSED_OPTIONS, AmountDecimalValidator],
            },
            TransferStatusRepository,
            {
                provide: AmountTypeConstraint,
                useFactory: (options: OutboundOptions): AmountTypeConstraint =>
                    new AmountTypeConstraint(options.validation.strictAmountType),
                inject: [OUTBOUND_PARSED_OPTIONS],
            },
            {
                provide: HasPayeeFspIdConstraint,
                useFactory: (options: OutboundOptions): HasPayeeFspIdConstraint =>
                    new HasPayeeFspIdConstraint(options.validation.postSendmoneyPayeeFspIdRequired),
                inject: [OUTBOUND_PARSED_OPTIONS],
            },
            {
                provide: PrefixOracleClient,
                useFactory: (options: OutboundOptions, redisClient: IRedisClient): PrefixOracleClient => {
                    return new PrefixOracleClient(
                        options.oracle.prefixEndpoint,
                        options.oracle.prefixTimeouts ?? {},
                        redisClient,
                        options.oracle.prefixCacheTtlMs,
                    );
                },
                inject: [OUTBOUND_PARSED_OPTIONS, REDIS_CLIENT],
            },
            {
                provide: OracleCentralRegistryClient,
                useFactory: (options: OutboundOptions): OracleCentralRegistryClient => {
                    return new OracleCentralRegistryClient(
                        options.oracle.centralRegistryEndpoint,
                        options.oracle.centralRegistryTimeouts ?? {},
                    );
                },
                inject: [OUTBOUND_PARSED_OPTIONS],
            },
            {
                provide: CatalystAxios,
                useFactory: (options: OutboundOptions): CatalystAxios =>
                    new CatalystAxios(
                        options.catalyst.url,
                        options.catalyst.timeouts ?? {},
                    ),
                inject: [OUTBOUND_PARSED_OPTIONS],
            },
            GovernmentPayerNameResolver,
            {
                provide: Iso20022Transformer,
                useFactory: (settings: FspiopSettings): Iso20022Transformer => {
                    return new Iso20022Transformer(settings);
                },
                inject: [FspiopSettings],
            },
            {
                provide: FspiopAxios,
                useFactory: (
                    options: OutboundOptions,
                    fspiopSettings: FspiopSettings,
                    jwsSigner: JwsSigner,
                    iso20022Transformer: Iso20022Transformer,
                ): FspiopAxios => {
                    const params = options.fspiop.timeouts ?? {};

                    const interceptors = [
                        ...(options.fspiop.hubAccessToken != null
                            ? [new FspiopBearerTokenInterceptor(
                                new FspiopAccessTokenProvider(options.fspiop.hubAccessToken)).build()]
                            : []),
                        ...(fspiopSettings.useJws
                            ? [new FspiopSigningInterceptor(jwsSigner).build()]
                            : []),
                    ];

                    let mutualTls: MutualTlsAgent | null = null;

                    if (fspiopSettings.useMutualTls) {
                        mutualTls = MutualTlsAgent.create({
                            rejectUnauthorized: params.verifyServerCertificate ?? true,
                            connectionTimeoutMs: params.connectionTimeoutMs,
                            verifyDomain: params.verifyDomain,
                        });

                        if (mutualTls == null) {
                            throw new Error(
                                'Mutual TLS is enabled but no certificate or trust anchor is configured.');
                        }

                        mutualTls.start();
                    }

                    return new FspiopAxios(
                        fspiopSettings,
                        iso20022Transformer,
                        params,
                        interceptors,
                        {},
                        mutualTls?.httpsAgent(),
                    );
                },
                inject: [OUTBOUND_PARSED_OPTIONS, FspiopSettings, JwsSigner, Iso20022Transformer],
            },
        ];
    }
}
