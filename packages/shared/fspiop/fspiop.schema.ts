// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { z } from 'zod';
import { ApiType } from '@shared/iso20022/api-type';
import { optionalBoolean, optionalPositiveInteger, requiredBoolean, requiredString } from '@shared/foundation/config-schema';
import { FspiopSettings } from './component/fspiop-settings';
import { FspiopVerifyMode } from './component/fspiop-verify-mode';

export const apiTypeSchema = z.preprocess((value: string | undefined) => {
    const normalized = typeof value === 'string' ? value.trim().toLowerCase() : value;
    return normalized === 'iso-20022' ? ApiType.ISO20022 : normalized;
}, z.enum([ApiType.FSPIOP, ApiType.ISO20022]));

export const fspiopVerifyModeSchema = z.enum([
    FspiopVerifyMode.Off,
    FspiopVerifyMode.VerifyIfPresent,
    FspiopVerifyMode.Require,
]).default(FspiopVerifyMode.Off);

export const fspiopAxiosParamsSchema = z.object({
    socketTimeoutMs: optionalPositiveInteger,
    connectionTimeoutMs: optionalPositiveInteger,
    verifyServerCertificate: optionalBoolean,
    verifyDomain: optionalBoolean,
});

export const fspiopAccessTokenProviderSchema = z.object({
    tokenUrl: requiredString,
    clientId: requiredString,
    clientSecret: requiredString,
    timeoutMs: optionalPositiveInteger,
});

const hubAccessTokenSchema = z.preprocess((value: {
    tokenUrl?: string; clientId?: string; clientSecret?: string; timeoutMs?: string | number;
} | undefined) => {
    if (value === undefined) return undefined;
    if (value === null) return value;
    if (typeof value !== 'object' || Array.isArray(value)) return value;
    const blankToUndefined = (item: string | undefined) => typeof item === 'string' && item.trim() === '' ? undefined : item;
    const tokenUrl = blankToUndefined(value.tokenUrl);
    const clientId = blankToUndefined(value.clientId);
    const clientSecret = blankToUndefined(value.clientSecret);
    if ('tokenUrl' in value && 'clientId' in value && 'clientSecret' in value
        && tokenUrl === undefined && clientId === undefined && clientSecret === undefined) return undefined;
    return { ...value, tokenUrl, clientId, clientSecret };
}, fspiopAccessTokenProviderSchema.optional());

export const fspiopSettingsSchema = z.object({
    switchId: z.preprocess((value: string | undefined) => value, z.string().refine(v => v.trim().length > 0, 'FSPIOP switch ID is required')),
    partiesUrl: requiredString,
    quotesUrl: requiredString,
    transfersUrl: requiredString,
    useJws: requiredBoolean,
    useMutualTls: requiredBoolean,
    apiType: apiTypeSchema,
    validateTarget: requiredBoolean,
    defaultJwsVerifyMode: fspiopVerifyModeSchema.default(FspiopVerifyMode.Off),
    timeouts: fspiopAxiosParamsSchema.optional(),
    hubAccessToken: hubAccessTokenSchema,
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
