// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { ConfigService } from '@nestjs/config';

export function readRequiredString(configService: ConfigService, name: string): string {
    const value = configService.get<string>(name);

    if (value == null || value.trim().length === 0) {
        throw new Error(`Missing required environment variable: ${name}`);
    }

    return value;
}

export function readOptionalBoolean(configService: ConfigService, name: string): boolean | undefined {
    const value = configService.get<string>(name);
    if (value == null || value.trim().length === 0) {
        return undefined;
    }
    const normalized = value.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1' || normalized === 'yes') return true;
    if (normalized === 'false' || normalized === '0' || normalized === 'no') return false;
    return undefined;
}

export function readPositiveInteger(configService: ConfigService, name: string): number | undefined {
    const value = configService.get<string>(name);
    if (value == null) {
        return undefined;
    }

    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed <= 0) {
        return undefined;
    }

    return parsed;
}

export function readRequiredBoolean(configService: ConfigService, name: string): boolean {
    const value = readRequiredString(configService, name);

    const normalized = value.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1' || normalized === 'yes') {
        return true;
    }
    if (normalized === 'false' || normalized === '0' || normalized === 'no') {
        return false;
    }

    throw new Error(`Invalid environment variable ${name}: expected a boolean value.`);
}

export function readPort(configService: ConfigService, name: string): number {
    const value = readRequiredString(configService, name);

    const parsed = Number(value);

    if (!Number.isInteger(parsed) || parsed <= 0) {
        throw new Error(`Invalid environment variable ${name}: expected a positive integer.`);
    }

    return parsed;
}
