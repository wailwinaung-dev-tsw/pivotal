// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { ConfigService } from '@nestjs/config';
import { OutboundOptionsInput } from '@core/outbound/domain';

export function outboundConfig(configService: ConfigService): OutboundOptionsInput {
    return {
        transferCacheTtlMs: configService.get<string>('REDIS_CACHE_ITEM_TIMEOUT_MS'),
        oracle: {
            prefixEndpoint: configService.get<string>('PREFIX_ORACLE_ENDPOINT'),
            prefixCacheTtlMs: configService.get<string>('PREFIX_ORACLE_CACHE_TTL_MS'),
            centralRegistryEndpoint: configService.get<string>('CENTRAL_REGISTRY_ORACLE_ENDPOINT'),
            prefixTimeouts: {
                socketTimeoutMs: configService.get<string>('PREFIX_ORACLE_SOCKET_TIMEOUT_MS'),
                connectionTimeoutMs: configService.get<string>('PREFIX_ORACLE_CONNECTION_TIMEOUT_MS'),
            },
            centralRegistryTimeouts: {
                socketTimeoutMs: configService.get<string>('CENTRAL_REGISTRY_ORACLE_SOCKET_TIMEOUT_MS'),
                connectionTimeoutMs: configService.get<string>('CENTRAL_REGISTRY_ORACLE_CONNECTION_TIMEOUT_MS'),
            },
        },
        validation: {
            amountDecimalPlaces: configService.get<string>('DECIMAL_PLACES'),
            strictAmountType: configService.get<string>('STRICT_AMOUNT_TYPE'),
            checkPayerFeeAsMandatory: configService.get<string>('CHECK_PAYER_FEE_AS_MANDATORY'),
            postSendmoneyPayeeFspIdRequired: configService.get<string>('POST_SENDMONEY_PAYEE_FSPID_REQUIRED'),
        },
        suspicious: {
            enabled: configService.get<string>('SUSPICIOUS_TRANSACTION_MONITORING_ENABLED'),
            windowMinutes: configService.get<string>('SUSPICIOUS_TRANSACTION_MONITORING_DURATION_MINUTES'),
            threshold: configService.get<string>('SUSPICIOUS_TRANSACTION_THRESHOLD'),
            matchingFields: configService.get<string>('SUSPICIOUS_TRANSACTION_MATCHING_FIELDS'),
        },
    };
}
