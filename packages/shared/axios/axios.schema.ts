// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { z } from 'zod';

export const axiosClientParamsSchema = z.object({
    socketTimeoutMs: z.number().int().positive().optional(),
    connectionTimeoutMs: z.number().int().positive().optional(),
    verifyServerCertificate: z.boolean().optional(),
    verifyDomain: z.boolean().optional(),
});

export type AxiosClientParamsOptions = z.infer<typeof axiosClientParamsSchema>;
