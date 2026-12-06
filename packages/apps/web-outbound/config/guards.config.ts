// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { ConfigService } from '@nestjs/config';
import { JwtPolicy } from '../component/jwt-policy';
import { readOptionalBoolean } from './environment';

export function jwtPolicy(configService: ConfigService): JwtPolicy {
    return { enabled: readOptionalBoolean(configService, 'ACCESS_JWT_ENABLED') ?? true };
}

export function dfspFacingMutualTlsMandatory(configService: ConfigService): boolean {
    return readOptionalBoolean(configService, 'DFSP_FACING_MTLS_MANDATORY') ?? false;
}
