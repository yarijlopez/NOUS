// Marca de entorno en disco `nous-environment.json` (ARCHITECTURE §16.4, punto 2; DOMAIN_MODEL §12).
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseDiskMark, type DiskMark } from '../domain/environment';

export const DISK_MARK_FILE = 'nous-environment.json';

/** Lee la marca de la raíz estable del entorno. Ausente o mal formada: `null` (EnvironmentGuard la rechaza). */
export async function readDiskMark(environmentRoot: string): Promise<DiskMark | null> {
  let raw: string;
  try {
    raw = await readFile(join(environmentRoot, DISK_MARK_FILE), 'utf8');
  } catch {
    return null;
  }
  if (raw.length > 4096) return null;
  try {
    return parseDiskMark(JSON.parse(raw));
  } catch {
    return null;
  }
}
