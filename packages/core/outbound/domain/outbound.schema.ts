// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { z } from 'zod';
import { axiosClientParamsSchema } from '@shared/axios';
import { fspiopSettingsSchema } from '@shared/fspiop';
import { catalystOptionsSchema } from '@shared/catalyst';
import { SuspiciousTransactionMatchField } from './component/suspicious-transaction-monitor';

export const oracleOptionsSchema = z.object({
    prefixEndpoint: z.string().min(1, 'Prefix Oracle endpoint is required'),
    prefixCacheTtlMs: z.number().int().positive().default(180_000),
    centralRegistryEndpoint: z.string().optional(),
    prefixTimeouts: axiosClientParamsSchema.optional(),
    centralRegistryTimeouts: axiosClientParamsSchema.optional(),
});

export const validationOptionsSchema = z.object({
    amountDecimalPlaces: z.number().int().min(0).default(0),
    strictAmountType: z.boolean().default(false),
    checkPayerFeeAsMandatory: z.boolean().default(false),
    postSendmoneyPayeeFspIdRequired: z.boolean().default(true),
}).default({
    amountDecimalPlaces: 0,
    strictAmountType: false,
    checkPayerFeeAsMandatory: false,
    postSendmoneyPayeeFspIdRequired: true,
});

export const suspiciousOptionsSchema = z.object({
    enabled: z.boolean().default(true),
    windowMinutes: z.number().int().min(0).default(3),
    threshold: z.number().int().min(0).default(10),
    matchingFields: z.array(z.nativeEnum(SuspiciousTransactionMatchField)).default([
        SuspiciousTransactionMatchField.PAYER_FSP_ID,
        SuspiciousTransactionMatchField.PAYER_ID_VALUE,
        SuspiciousTransactionMatchField.PAYEE_FSP_ID,
        SuspiciousTransactionMatchField.PAYEE_ID_VALUE,
        SuspiciousTransactionMatchField.AMOUNT,
    ]),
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
    transferCacheTtlMs: z.number().int().positive(),
    fspiop: fspiopSettingsSchema,
    oracle: oracleOptionsSchema,
    validation: validationOptionsSchema,
    suspicious: suspiciousOptionsSchema,
    catalyst: catalystOptionsSchema,
});

export type OutboundOptions = z.infer<typeof outboundOptionsSchema>;
export type OutboundOptionsInput = z.input<typeof outboundOptionsSchema>;
