// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { z } from 'zod';

export const catalystAxiosParamsSchema = z.object({
    socketTimeoutMs: z.number().int().positive().optional(),
    connectionTimeoutMs: z.number().int().positive().optional(),
});

export const catalystOptionsSchema = z.object({
    url: z.string().min(1).default('http://localhost:4000'),
    timeouts: catalystAxiosParamsSchema.optional(),
}).default({
    url: 'http://localhost:4000',
});

export type CatalystOptionsInput = z.input<typeof catalystOptionsSchema>;
export type CatalystOptions = z.output<typeof catalystOptionsSchema>;
