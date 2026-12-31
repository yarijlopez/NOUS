// Adaptador de `safeStorage` de Electron al puerto de CredentialVault (AD-15). Solo `main` lo instancia:
// el renderer y los procesos auxiliares nunca reciben ni este objeto ni un canal que descifre (SECURITY CT-C-02).
import { safeStorage } from 'electron';
import type { SafeStoragePort } from '../../../modules/sentinel/public';

export const electronSafeStorage: SafeStoragePort = {
  isAsyncEncryptionAvailable: () => safeStorage.isAsyncEncryptionAvailable(),
  encryptStringAsync: async (plainText) => new Uint8Array(await safeStorage.encryptStringAsync(plainText)),
  decryptStringAsync: (encrypted) => safeStorage.decryptStringAsync(Buffer.from(encrypted)),
};
