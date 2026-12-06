// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { z } from 'zod';
import { optionalPositiveInteger } from '@shared/foundation/config-schema';

export const messagingOptionsSchema = z.object({
    url: z.preprocess((value: string | undefined) => value, z.string({ message: 'Messaging URL is required' })
        .refine((value) => value.trim().length > 0, 'Messaging URL cannot be empty')
        .refine((val) => {
            return val.split(',').every((server) => {
                try {
                    new URL(server.trim());
                    return true;
                } catch {
                    return false;
                }
            });
        }, { message: 'Invalid Messaging URL format (e.g. nats://localhost:4222)' })),
    streamName: z.string().min(1).optional(),
    timeoutMs: optionalPositiveInteger.transform((value) => value ?? 2000),
});

export type MessagingOptionsInput = z.input<typeof messagingOptionsSchema>;
export type MessagingOptions = z.output<typeof messagingOptionsSchema>;
