// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { z } from 'zod';
import { ApiType } from '@shared/iso20022/api-type';
import { axiosClientParamsSchema } from '@shared/axios';
import { FspiopSettings } from './component/fspiop-settings';
import { FspiopVerifyMode } from './component/fspiop-verify-mode';

export const apiTypeSchema = z.enum([ApiType.FSPIOP, ApiType.ISO20022]).default(ApiType.FSPIOP);

export const fspiopVerifyModeSchema = z.enum([
    FspiopVerifyMode.Off,
    FspiopVerifyMode.VerifyIfPresent,
    FspiopVerifyMode.Require,
]).default(FspiopVerifyMode.Off);

export const fspiopAxiosParamsSchema = axiosClientParamsSchema;

export const fspiopAccessTokenProviderSchema = z.object({
    tokenUrl: z.string().min(1),
    clientId: z.string().min(1),
    clientSecret: z.string().min(1),
    timeoutMs: z.number().int().positive().optional(),
});

export const fspiopSettingsSchema = z.object({
    switchId: z.string().min(1, 'FSPIOP switch ID is required'),
    partiesUrl: z.string().min(1, 'FSPIOP parties URL is required'),
    quotesUrl: z.string().min(1, 'FSPIOP quotes URL is required'),
    transfersUrl: z.string().min(1, 'FSPIOP transfers URL is required'),
    useJws: z.boolean().default(false),
    useMutualTls: z.boolean().default(false),
    apiType: apiTypeSchema,
    validateTarget: z.boolean().default(false),
    defaultJwsVerifyMode: fspiopVerifyModeSchema.default(FspiopVerifyMode.Off),
    timeouts: fspiopAxiosParamsSchema.optional(),
    hubAccessToken: fspiopAccessTokenProviderSchema.optional(),
});

export type FspiopSettingsOptions = z.infer<typeof fspiopSettingsSchema>;
export type FspiopSettingsOptionsInput = z.input<typeof fspiopSettingsSchema>;

/**
 * Adapter converting Zod options (or input) into legacy FspiopSettings instance.
 */
export function toFspiopSettings(options: FspiopSettingsOptionsInput): FspiopSettings {
    return fromValidatedFspiopSettings(fspiopSettingsSchema.parse(options));
}

export function fromValidatedFspiopSettings(validated: FspiopSettingsOptions): FspiopSettings {
    return new FspiopSettings(
        validated.switchId,
        validated.partiesUrl,
        validated.quotesUrl,
        validated.transfersUrl,
        validated.useJws,
        validated.useMutualTls,
        validated.apiType,
        validated.validateTarget,
        validated.defaultJwsVerifyMode,
    );
}
