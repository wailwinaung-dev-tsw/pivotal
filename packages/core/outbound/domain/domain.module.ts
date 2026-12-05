// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { Module, Provider } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { TypeOrmModule as NestJsTypeOrmModule } from '@nestjs/typeorm';
import { Transaction } from '@core/audit/domain/model';
import { PIVOTAL_DB_READ_CONNECTION_NAME } from '@core/audit/domain/repository';
import { AmountTypeConstraint } from '@shared/fspiop';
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
import {
    ConfigurableModuleClass,
    OUTBOUND_MODULE_OPTIONS,
    VALIDATED_OUTBOUND_OPTIONS,
} from './outbound.module-definition';
import {
    OutboundOptions,
    OutboundOptionsInput,
    outboundOptionsSchema,
} from './outbound.schema';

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
            provide: VALIDATED_OUTBOUND_OPTIONS,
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
                inject: [VALIDATED_OUTBOUND_OPTIONS, REDIS_CLIENT],
            },
            {
                provide: AmountDecimalValidator,
                useFactory: (options: OutboundOptions): AmountDecimalValidator =>
                    new AmountDecimalValidator(options.validation.amountDecimalPlaces),
                inject: [VALIDATED_OUTBOUND_OPTIONS],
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
                inject: [VALIDATED_OUTBOUND_OPTIONS, AmountDecimalValidator],
            },
            TransferStatusRepository,
            {
                provide: AmountTypeConstraint,
                useFactory: (options: OutboundOptions): AmountTypeConstraint =>
                    new AmountTypeConstraint(options.validation.strictAmountType),
                inject: [VALIDATED_OUTBOUND_OPTIONS],
            },
            {
                provide: HasPayeeFspIdConstraint,
                useFactory: (options: OutboundOptions): HasPayeeFspIdConstraint =>
                    new HasPayeeFspIdConstraint(options.validation.postSendmoneyPayeeFspIdRequired),
                inject: [VALIDATED_OUTBOUND_OPTIONS],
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
                inject: [VALIDATED_OUTBOUND_OPTIONS, REDIS_CLIENT],
            },
            {
                provide: OracleCentralRegistryClient,
                useFactory: (options: OutboundOptions): OracleCentralRegistryClient => {
                    return new OracleCentralRegistryClient(
                        options.oracle.centralRegistryEndpoint,
                        options.oracle.centralRegistryTimeouts ?? {},
                    );
                },
                inject: [VALIDATED_OUTBOUND_OPTIONS],
            },
            GovernmentPayerNameResolver,

        ];
    }
}
