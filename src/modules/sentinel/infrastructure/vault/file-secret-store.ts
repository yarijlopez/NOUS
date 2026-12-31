// Archivos cifrados de CredentialVault en `secrets\` de la raíz del entorno (ARCHITECTURE §16.3; DOMAIN_MODEL §12).
// Escritura atómica: archivo temporal en la misma carpeta, sincronización a disco y renombrado.
// La carpeta queda fuera de exportaciones, copias y paquetes de diagnóstico (SECURITY CT-C-07): ver `isVaultPath`.
import { randomBytes } from 'node:crypto';
import { mkdir, open, readdir, readFile, rename, rm } from 'node:fs/promises';
import { join, relative, resolve, sep } from 'node:path';
import type { SecretFileStore } from '../../application/credential-vault';
import { SECRET_ID_PATTERN } from '../../application/credential-vault';

const EXTENSION = '.secreto';
export const VAULT_DIR_NAME = 'secrets';
const QUARANTINE_DIR = 'cuarentena';

export function vaultDirectory(environmentRoot: string): string {
  return join(environmentRoot, VAULT_DIR_NAME);
}

/** ¿Está la ruta dentro de la carpeta de credenciales de alguna raíz? Las copias y exportaciones la excluyen. */
export function isVaultPath(environmentRoot: string, candidate: string): boolean {
  const rel = relative(resolve(vaultDirectory(environmentRoot)), resolve(candidate));
  return rel === '' || (!rel.startsWith('..') && !rel.includes(`..${sep}`) && !/^[a-zA-Z]:/.test(rel));
}

export function createFileSecretStore(environmentRoot: string): SecretFileStore {
  const dir = vaultDirectory(environmentRoot);
  const fileOf = (id: string): string => {
    if (!SECRET_ID_PATTERN.test(id)) throw new Error('Identificador de secreto no válido');
    return join(dir, `${id}${EXTENSION}`);
  };

  return {
    async read(id) {
      try {
        return new Uint8Array(await readFile(fileOf(id)));
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null;
        throw e;
      }
    },
    async writeAtomic(id, data) {
      await mkdir(dir, { recursive: true });
      const target = fileOf(id);
      const temp = `${target}.${randomBytes(6).toString('hex')}.tmp`;
      const handle = await open(temp, 'wx', 0o600);
      try {
        await handle.writeFile(data);
        await handle.sync();
      } finally {
        await handle.close();
      }
      try {
        await rename(temp, target);
      } catch (e) {
        await rm(temp, { force: true });
        throw e;
      }
    },
    async quarantine(id) {
      const q = join(dir, QUARANTINE_DIR);
      await mkdir(q, { recursive: true });
      const target = join(q, `${id}.${Date.now()}${EXTENSION}`);
      await rename(fileOf(id), target);
      return target;
    },
    async remove(id) {
      try {
        await rm(fileOf(id));
        return true;
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === 'ENOENT') return false;
        throw e;
      }
    },
    async list() {
      try {
        return (await readdir(dir))
          .filter((n) => n.endsWith(EXTENSION))
          .map((n) => n.slice(0, -EXTENSION.length))
          .filter((n) => SECRET_ID_PATTERN.test(n));
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === 'ENOENT') return [];
        throw e;
      }
    },
  };
}
