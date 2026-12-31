// CredentialVault (AD-15; SECURITY CT-C-01, CT-C-02, CT-C-09; PoC-03 §3.2).
// Cifra cada secreto con la API asíncrona de safeStorage (DPAPI en Windows) y lo guarda en `secrets\` de la raíz
// del entorno. Solo `main` descifra, solo cuando se necesita, y el valor descifrado se registra en el detector de
// secretos para que nunca aparezca en registros, auditoría ni respuestas IPC.
//
// Límite declarado (RF-SENTINEL-001, REQUIREMENTS §15.3): DPAPI protege frente a otras cuentas de Windows y frente
// al robo del disco, pero NO frente a procesos que se ejecutan con la misma cuenta, y no sustituye el cifrado
// completo del disco. La clave de safeStorage vive en `userData\Local State`: si se pierde o se restaura en otra
// cuenta, los secretos no se recuperan y deben volver a pedirse.
import { fail, ok, type Result } from '../../../shared/kernel/result';

/** Puerto sobre `safeStorage` de Electron. Solo lo implementa `main`. */
export interface SafeStoragePort {
  isAsyncEncryptionAvailable(): Promise<boolean>;
  encryptStringAsync(plainText: string): Promise<Uint8Array>;
  decryptStringAsync(encrypted: Uint8Array): Promise<{ shouldReEncrypt: boolean; result: string }>;
}

/** Puerto de almacenamiento de los archivos cifrados (escritura atómica, cuarentena y borrado). */
export interface SecretFileStore {
  read(id: string): Promise<Uint8Array | null>;
  writeAtomic(id: string, data: Uint8Array): Promise<void>;
  quarantine(id: string): Promise<string>;
  remove(id: string): Promise<boolean>;
  list(): Promise<string[]>;
}

export interface VaultAuditEntry {
  readonly event: 'guardado' | 'eliminado' | 'corrupto' | 'reescrito';
  readonly secretId: string;
}

export interface CredentialVaultDeps {
  readonly storage: SafeStoragePort;
  readonly files: SecretFileStore;
  /** Registra el valor descifrado en el detector de secretos (redacción exacta). */
  readonly registerKnownSecret: (value: string) => void;
  readonly audit: (entry: VaultAuditEntry) => void;
}

/** Identificadores: `postgres.runtime`, `postgres.migrator`… Sin rutas ni separadores. */
export const SECRET_ID_PATTERN = /^[a-z][a-z0-9]*(?:[._-][a-z0-9]+){0,4}$/;
const MAX_SECRET_LENGTH = 4096;

export class CredentialVault {
  readonly #deps: CredentialVaultDeps;

  constructor(deps: CredentialVaultDeps) {
    this.#deps = deps;
  }

  async isAvailable(): Promise<boolean> {
    try {
      return await this.#deps.storage.isAsyncEncryptionAvailable();
    } catch {
      return false;
    }
  }

  async store(id: string, value: string, correlationId: string): Promise<Result<void>> {
    if (!SECRET_ID_PATTERN.test(id))
      return fail('E-VALIDATION', 'Identificador de secreto no válido.', correlationId);
    // PoC-03: safeStorage cifra la cadena vacía en 0 bytes sin error; se rechaza antes de cifrar.
    if (value.length === 0) return fail('E-VALIDATION', 'No se guardan secretos vacíos.', correlationId);
    if (value.length > MAX_SECRET_LENGTH)
      return fail('E-VALIDATION', 'El secreto es demasiado largo.', correlationId);
    if (!(await this.isAvailable()))
      return fail('E-CONFIG', 'El cifrado de credenciales no está disponible en este equipo.', correlationId);
    let encrypted: Uint8Array;
    try {
      encrypted = await this.#deps.storage.encryptStringAsync(value);
    } catch {
      return fail('E-CONFIG', 'No se pudo cifrar la credencial.', correlationId);
    }
    if (encrypted.byteLength === 0)
      return fail('E-INTEGRITY', 'El cifrado devolvió un resultado vacío.', correlationId);
    try {
      await this.#deps.files.writeAtomic(id, encrypted);
    } catch {
      return fail('E-DISK', 'No se pudo guardar la credencial cifrada.', correlationId);
    }
    this.#deps.registerKnownSecret(value);
    this.#deps.audit({ event: 'guardado', secretId: id });
    return ok(undefined);
  }

  /** Descifra en memoria. Un archivo corrupto se aparta a cuarentena y la credencial debe volver a pedirse. */
  async reveal(id: string, correlationId: string): Promise<Result<string>> {
    if (!SECRET_ID_PATTERN.test(id))
      return fail('E-VALIDATION', 'Identificador de secreto no válido.', correlationId);
    let data: Uint8Array | null;
    try {
      data = await this.#deps.files.read(id);
    } catch {
      return fail('E-DISK', 'No se pudo leer la credencial cifrada.', correlationId);
    }
    if (data === null) return fail('E-CONFIG', 'La credencial no está configurada.', correlationId, [id]);
    // PoC-03: un búfer vacío se descifra a "" sin error; se trata como corrupción.
    if (data.byteLength === 0) return this.#corrupt(id, correlationId);
    if (!(await this.isAvailable()))
      return fail('E-CONFIG', 'El cifrado de credenciales no está disponible en este equipo.', correlationId);
    let decrypted: { shouldReEncrypt: boolean; result: string };
    try {
      decrypted = await this.#deps.storage.decryptStringAsync(data);
    } catch {
      return this.#corrupt(id, correlationId);
    }
    if (decrypted.result.length === 0) return this.#corrupt(id, correlationId);
    this.#deps.registerKnownSecret(decrypted.result);
    if (decrypted.shouldReEncrypt) {
      const again = await this.store(id, decrypted.result, correlationId);
      if (again.ok) this.#deps.audit({ event: 'reescrito', secretId: id });
    }
    return ok(decrypted.result);
  }

  async has(id: string): Promise<boolean> {
    if (!SECRET_ID_PATTERN.test(id)) return false;
    return (await this.#deps.files.list()).includes(id);
  }

  /** Eliminación controlada: solo por orden explícita y siempre auditada. */
  async remove(id: string, correlationId: string): Promise<Result<boolean>> {
    if (!SECRET_ID_PATTERN.test(id))
      return fail('E-VALIDATION', 'Identificador de secreto no válido.', correlationId);
    try {
      const removed = await this.#deps.files.remove(id);
      if (removed) this.#deps.audit({ event: 'eliminado', secretId: id });
      return ok(removed);
    } catch {
      return fail('E-DISK', 'No se pudo eliminar la credencial.', correlationId);
    }
  }

  async #corrupt(id: string, correlationId: string): Promise<Result<string>> {
    try {
      await this.#deps.files.quarantine(id);
    } catch {
      // Si ni siquiera puede apartarse, el error se informa igualmente; nunca se usa el contenido.
    }
    this.#deps.audit({ event: 'corrupto', secretId: id });
    return fail(
      'E-INTEGRITY',
      'La credencial cifrada no es válida en esta cuenta o está dañada. Vuelve a introducirla.',
      correlationId,
      [id],
    );
  }
}
