// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { z } from 'zod';

export const redisOptionsSchema = z.object({
    url: z.preprocess(
        (value: string | undefined) => value,
        z.string({ message: 'Redis URL is required' })
            .refine((value) => value.trim().length > 0, 'Redis URL cannot be empty'),
    ),
});

export type RedisOptionsInput = z.input<typeof redisOptionsSchema>;
export type RedisOptions = z.output<typeof redisOptionsSchema>;
