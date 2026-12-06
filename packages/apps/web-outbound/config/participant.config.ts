// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { ConfigService } from '@nestjs/config';
import { ParticipantDomainModule } from '@core/participant/domain';
import { CentralLedgerAxiosParams } from '@shared/central-ledger';
import { TypeOrmSettings } from '@shared/typeorm/component/typeorm-settings';
import { KeyProvider, VaultAuthMethod, VaultSettings } from '@shared/vault';
import { Pkcs11Settings } from '@shared/pkcs11';
import { readRequiredString, readRequiredBoolean, readPort, readPositiveInteger } from './environment';

function writeTypeOrmSettings(configService: ConfigService): TypeOrmSettings {
    return new TypeOrmSettings(
        readRequiredString(configService, 'DB_WRITE_HOST'),
        readPort(configService, 'DB_WRITE_PORT'),
        readRequiredString(configService, 'DB_WRITE_USERNAME'),
        readRequiredString(configService, 'DB_WRITE_PASSWORD'),
        readRequiredString(configService, 'DB_WRITE_NAME'),
    );
}

function readTypeOrmSettings(configService: ConfigService): TypeOrmSettings {
    return new TypeOrmSettings(
        readRequiredString(configService, 'DB_READ_HOST'),
        readPort(configService, 'DB_READ_PORT'),
        readRequiredString(configService, 'DB_READ_USERNAME'),
        readRequiredString(configService, 'DB_READ_PASSWORD'),
        readRequiredString(configService, 'DB_READ_NAME'),
    );
}

function centralLedgerUrl(configService: ConfigService): string {
    return readRequiredString(configService, 'CENTRAL_LEDGER_URL');
}

function centralLedgerAxiosParams(configService: ConfigService): CentralLedgerAxiosParams {
    const socketTimeoutMs = readPositiveInteger(configService, 'CENTRAL_LEDGER_SOCKET_TIMEOUT_MS');
    const connectionTimeoutMs = readPositiveInteger(configService, 'CENTRAL_LEDGER_CONNECTION_TIMEOUT_MS');

    return {
        socketTimeoutMs,
        connectionTimeoutMs,
    };
}

function keyProvider(configService: ConfigService): KeyProvider {
    const keyProvider = KeyProvider.parse(
        configService.get<string>('KEY_PROVIDER'), KeyProvider.None);

    if (!readRequiredBoolean(configService, 'FSPIOP_USE_JWS')) {
        return keyProvider;
    }

    if (keyProvider === KeyProvider.None) {
        throw new Error(
            'FSPIOP_USE_JWS is true but KEY_PROVIDER is not set. Set it to vault-kv or pkcs11, '
            + 'the profile that holds the tenants\' signing keys.');
    }

    if (keyProvider === KeyProvider.Pkcs11
        && (configService.get<string>('HSM_CRED_PATH') ?? '').trim().length === 0) {
        throw new Error(
            `KEY_PROVIDER is '${KeyProvider.Pkcs11}' and FSPIOP_USE_JWS is true, so this service `
            + 'signs and needs its own crypto user. Set HSM_CRED_PATH to the Vault path holding '
            + 'that credential.');
    }

    return keyProvider;
}

function vaultSettings(configService: ConfigService): VaultSettings {
    return new VaultSettings(
        configService.get<string>('VAULT_ADDRESS') ?? '',
        configService.get<string>('VAULT_ROLE') ?? '',
        configService.get<string>('VAULT_KUBERNETES_AUTH_PATH') ?? 'kubernetes',
        configService.get<string>('VAULT_KV_MOUNT') ?? 'secret',
        configService.get<string>('VAULT_JWS_KEY_PATH_PREFIX') ?? 'pivotal/jwskey',
        configService.get<string>('VAULT_SERVICE_ACCOUNT_TOKEN_PATH')
            ?? VaultSettings.DEFAULT_SERVICE_ACCOUNT_TOKEN_PATH,
        10_000,
        readVaultAuthMethod(configService),
        configService.get<string>('VAULT_TOKEN') ?? '',
    );
}

function keyRefPathPrefix(configService: ConfigService): string {
    return configService.get<string>('KEY_REF_PATH') ?? 'pivotal/keyref';
}

function pkcs11Settings(configService: ConfigService): Pkcs11Settings {
    return new Pkcs11Settings(
        configService.get<string>('PKCS11_MODULE_PATH') ?? '',
        configService.get<string>('PKCS11_TOKEN_LABEL') ?? '',
        configService.get<string>('HSM_CRED_PATH') ?? '',
        keyRefPathPrefix(configService),
        readPositiveInteger(configService, 'PKCS11_SESSION_POOL_SIZE') ?? Pkcs11Settings.DEFAULT_POOL_SIZE,
    );
}

function readVaultAuthMethod(configService: ConfigService): VaultAuthMethod {
    const value = configService.get<string>('VAULT_AUTH_METHOD');

    if (value == null || value.trim().length === 0) {
        return VaultAuthMethod.Kubernetes;
    }

    const normalized = value.trim().toLowerCase();

    if (normalized !== VaultAuthMethod.Kubernetes && normalized !== VaultAuthMethod.Token) {
        throw new Error(
            `Invalid VAULT_AUTH_METHOD: '${value}'. Expected `
            + `${VaultAuthMethod.Kubernetes} or ${VaultAuthMethod.Token}.`,
        );
    }

    return normalized as VaultAuthMethod;
}

export function participantConfig(configService: ConfigService): ParticipantDomainModule.RequiredSettings & { natsUrl(): string } {
    return {
        natsUrl: () => readRequiredString(configService, 'NATS_URL'),
        writeTypeOrmSettings: () => writeTypeOrmSettings(configService),
        readTypeOrmSettings: () => readTypeOrmSettings(configService),
        centralLedgerUrl: () => centralLedgerUrl(configService),
        centralLedgerAxiosParams: () => centralLedgerAxiosParams(configService),
        keyProvider: () => keyProvider(configService),
        vaultSettings: () => vaultSettings(configService),
        keyRefPathPrefix: () => keyRefPathPrefix(configService),
        pkcs11Settings: () => pkcs11Settings(configService),
    };
}
