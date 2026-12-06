// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { ConfigService } from '@nestjs/config';
import { FspiopSettingsOptionsInput } from '@shared/fspiop';
import { readRequiredBoolean } from './environment';

export function fspiopConfig(configService: ConfigService): FspiopSettingsOptionsInput {
    const socketTimeoutMs = configService.get<string>('FSPIOP_SOCKET_TIMEOUT_MS');
    return {
        switchId: configService.get<string>('FSPIOP_SWITCH_ID'),
        partiesUrl: configService.get<string>('FSPIOP_PARTIES_URL'),
        quotesUrl: configService.get<string>('FSPIOP_QUOTES_URL'),
        transfersUrl: configService.get<string>('FSPIOP_TRANSFERS_URL'),
        useJws: configService.get<string>('FSPIOP_USE_JWS'),
        useMutualTls: configService.get<string>('FSPIOP_USE_MUTUAL_TLS'),
        apiType: configService.get<string>('API_TYPE'),
        validateTarget: configService.get<string>('FSPIOP_TRANSFORM_VALIDATE_TARGET'),
        timeouts: {
            socketTimeoutMs,
            connectionTimeoutMs: configService.get<string>('FSPIOP_CONNECTION_TIMEOUT_MS'),
            verifyServerCertificate: readRequiredBoolean(configService, 'FSPIOP_TLS_VERIFY_SERVER_CERT'),
            verifyDomain: readRequiredBoolean(configService, 'FSPIOP_TLS_VERIFY_DOMAIN'),
        },
        hubAccessToken: {
            tokenUrl: configService.get<string>('FSPIOP_OAUTH_TOKEN_URL'),
            clientId: configService.get<string>('FSPIOP_OAUTH_CLIENT_ID'),
            clientSecret: configService.get<string>('FSPIOP_OAUTH_CLIENT_SECRET'),
            timeoutMs: socketTimeoutMs,
        },
    };
}
