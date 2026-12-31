// Temporales de NOUS (RF-STORAGE-006; RNF-STOR-002): una única ubicación con una subcarpeta por ejecución.
// Se limpian al terminar cada ejecución y al arrancar, cuando superan la antigüedad máxima. Nunca se eliminan los
// de una ejecución en curso ni nada fuera de la raíz: las entradas que no son carpetas propias se ignoran.
import { lstat, mkdir, readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';

const KEY = /^[a-z0-9][a-z0-9-]{2,80}$/;
export const TEMP_MAX_AGE_MS = 24 * 60 * 60 * 1000;

export interface SweepReport {
  readonly removed: number;
  readonly kept: number;
  readonly skipped: number;
}

export class TempManager {
  readonly root: string;
  readonly #active = new Set<string>();
  readonly #now: () => number;

  constructor(root: string, now: () => number = Date.now) {
    this.root = root;
    this.#now = now;
  }

  /** Crea (o reutiliza) la subcarpeta de una ejecución y la marca como en curso. */
  async acquire(key: string): Promise<string> {
    if (!KEY.test(key)) throw new Error('Clave de temporal no válida');
    const dir = join(this.root, key);
    await mkdir(dir, { recursive: true });
    this.#active.add(key);
    return dir;
  }

  /** Libera y elimina la subcarpeta al terminar la ejecución. */
  async release(key: string): Promise<void> {
    if (!KEY.test(key)) return;
    this.#active.delete(key);
    await rm(join(this.root, key), { recursive: true, force: true, maxRetries: 2 });
  }

  isActive(key: string): boolean {
    return this.#active.has(key);
  }

  /** Limpieza de arranque: elimina las subcarpetas antiguas que no estén en curso. */
  async sweep(maxAgeMs = TEMP_MAX_AGE_MS): Promise<SweepReport> {
    await mkdir(this.root, { recursive: true });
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
      await rm(full, { recursive: true, force: true, maxRetries: 2 });
      removed++;
    }
    return { removed, kept, skipped };
  }
}
