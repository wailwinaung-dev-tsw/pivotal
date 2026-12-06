// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { z } from 'zod';
import { optionalPositiveInteger, optionalString } from '@shared/foundation/config-schema';

export const catalystAxiosParamsSchema = z.object({
    socketTimeoutMs: optionalPositiveInteger,
    connectionTimeoutMs: optionalPositiveInteger,
});

export const catalystOptionsSchema = z.object({
    url: optionalString.transform((value) => value ?? 'http://localhost:4000'),
    timeouts: catalystAxiosParamsSchema.optional(),
}).default({
    url: 'http://localhost:4000',
});

export type CatalystOptionsInput = z.input<typeof catalystOptionsSchema>;
export type CatalystOptions = z.output<typeof catalystOptionsSchema>;
