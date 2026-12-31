// Temporales de NOUS (RF-STORAGE-006; RNF-STOR-002): una única ubicación con una subcarpeta por ejecución.
// Se limpian al terminar cada ejecución y al arrancar, cuando superan la antigüedad máxima. Nunca se eliminan los
// de una ejecución en curso ni nada fuera de la raíz: las entradas que no son carpetas propias se ignoran.
import { lstat, mkdir, readdir, rm, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const KEY = /^[a-z0-9][a-z0-9-]{2,80}$/;
export const TEMP_MAX_AGE_MS = 24 * 60 * 60 * 1000;

export interface SweepReport {
  readonly removed: number;
  readonly kept: number;
  readonly skipped: number;
}

const OWNER = '.nous-temporal-v1';
async function owned(dir: string, key: string) {
  try {
    const folder = await lstat(dir);
    if (!folder.isDirectory() || folder.isSymbolicLink()) return false;
    const marker = join(dir, OWNER);
    const stat = await lstat(marker);
    return (
      stat.isFile() &&
      !stat.isSymbolicLink() &&
      stat.nlink === 1 &&
      stat.size === key.length &&
      (await readFile(marker, 'utf8')) === key
    );
  } catch {
    return false;
  }
}

export class TempManager {
  readonly root: string;
  readonly #active = new Set<string>();
  readonly #now: () => number;

  constructor(root: string, now: () => number = Date.now) {
    this.root = root;
    this.#now = now;
  }

  private async ensureRoot() {
    await mkdir(this.root, { recursive: true });
    const st = await lstat(this.root);
    if (!st.isDirectory() || st.isSymbolicLink()) throw new Error('Directorio temporal no válido');
  }
  /** Crea (o reutiliza) la subcarpeta de una ejecución y la marca como en curso. */
  async acquire(key: string): Promise<string> {
    if (!KEY.test(key)) throw new Error('Clave de temporal no válida');
    const dir = join(this.root, key);
    await this.ensureRoot();
    if (this.#active.has(key)) {
      if (!(await owned(dir, key))) throw new Error('La carpeta temporal cambió');
      return dir;
    }
    await mkdir(dir);
    await writeFile(join(dir, OWNER), key, { flag: 'wx' });
    this.#active.add(key);
    return dir;
  }

  /** Libera y elimina la subcarpeta al terminar la ejecución. */
  async release(key: string): Promise<void> {
    if (!KEY.test(key) || !this.#active.delete(key)) return;
    await this.ensureRoot();
    if (!(await owned(join(this.root, key), key))) return;
    await rm(join(this.root, key), { recursive: true, force: true, maxRetries: 2 });
  }

  isActive(key: string): boolean {
    return this.#active.has(key);
  }

  /** Limpieza de arranque: elimina las subcarpetas antiguas que no estén en curso. */
  async sweep(maxAgeMs = TEMP_MAX_AGE_MS): Promise<SweepReport> {
    await this.ensureRoot();
    let removed = 0;
    let kept = 0;
    let skipped = 0;
    for (const name of await readdir(this.root)) {
      const full = join(this.root, name);
      const st = await lstat(full).catch(() => null);
      // Enlaces, uniones y archivos sueltos no se siguen ni se borran: solo carpetas reales con nombre válido.
      if (!st || st.isSymbolicLink() || !st.isDirectory() || !KEY.test(name)) {
        skipped++;
        continue;
      }
      if (this.#active.has(name) || this.#now() - st.mtimeMs < maxAgeMs) {
        kept++;
        continue;
      }
      if (!(await owned(full, name))) {
        skipped++;
        continue;
      }
      await rm(full, { recursive: true, force: true, maxRetries: 2 });
      removed++;
    }
    return { removed, kept, skipped };
  }
}
