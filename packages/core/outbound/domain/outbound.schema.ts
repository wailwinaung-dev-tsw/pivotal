// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { z } from 'zod';
import { axiosClientParamsSchema } from '@shared/axios';
import { optionalBoolean, optionalNonNegativeInteger, optionalPositiveInteger, optionalString, requiredPositiveInteger, requiredString } from '@shared/foundation/config-schema';
import { SuspiciousTransactionMatchField } from './component/suspicious-transaction-monitor';

export const oracleOptionsSchema = z.object({
    prefixEndpoint: requiredString,
    prefixCacheTtlMs: requiredPositiveInteger,
    centralRegistryEndpoint: optionalString,
    prefixTimeouts: axiosClientParamsSchema.extend({ socketTimeoutMs: optionalPositiveInteger, connectionTimeoutMs: optionalPositiveInteger }).optional(),
    centralRegistryTimeouts: axiosClientParamsSchema.extend({ socketTimeoutMs: optionalPositiveInteger, connectionTimeoutMs: optionalPositiveInteger }).optional(),
});

export const validationOptionsSchema = z.object({
    amountDecimalPlaces: optionalNonNegativeInteger.transform(value => value ?? 0),
    strictAmountType: optionalBoolean.transform(value => value ?? false),
    checkPayerFeeAsMandatory: optionalBoolean.transform(value => value ?? false),
    postSendmoneyPayeeFspIdRequired: optionalBoolean.transform(value => value ?? true),
}).default({
    amountDecimalPlaces: 0,
    strictAmountType: false,
    checkPayerFeeAsMandatory: false,
    postSendmoneyPayeeFspIdRequired: true,
});

export const suspiciousOptionsSchema = z.object({
    enabled: optionalBoolean.transform(value => value ?? true),
    windowMinutes: optionalNonNegativeInteger.transform(value => value ?? 3),
    threshold: optionalNonNegativeInteger.transform(value => value ?? 10),
    matchingFields: z.preprocess((value: string | SuspiciousTransactionMatchField[] | undefined) => {
        if (typeof value !== 'string') return value;
        if (value.trim() === '') return undefined;
        return [...new Set(value.split(',').map(field => field.trim()).filter(Boolean))];
    }, z.array(z.nativeEnum(SuspiciousTransactionMatchField)).min(1).default([
        SuspiciousTransactionMatchField.PAYER_FSP_ID,
        SuspiciousTransactionMatchField.PAYER_ID_VALUE,
        SuspiciousTransactionMatchField.PAYEE_FSP_ID,
        SuspiciousTransactionMatchField.PAYEE_ID_VALUE,
        SuspiciousTransactionMatchField.AMOUNT,
    ])),
}).default({
    enabled: true,
    windowMinutes: 3,
    threshold: 10,
    matchingFields: [
        SuspiciousTransactionMatchField.PAYER_FSP_ID,
        SuspiciousTransactionMatchField.PAYER_ID_VALUE,
        SuspiciousTransactionMatchField.PAYEE_FSP_ID,
        SuspiciousTransactionMatchField.PAYEE_ID_VALUE,
        SuspiciousTransactionMatchField.AMOUNT,
    ],
});

export const outboundOptionsSchema = z.object({
    transferCacheTtlMs: requiredPositiveInteger,
    oracle: oracleOptionsSchema,
    validation: validationOptionsSchema,
    suspicious: suspiciousOptionsSchema,
});

export type OutboundOptions = z.infer<typeof outboundOptionsSchema>;
export type OutboundOptionsInput = z.input<typeof outboundOptionsSchema>;
