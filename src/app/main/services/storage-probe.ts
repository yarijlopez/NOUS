// Indicador de almacenamiento local (RF-STUDIO-011, M0). Solo informa: el bloqueo de acciones por espacio crítico
// pertenece a RF-STORAGE-010 (M2). Umbrales: candidatos de P6 (aviso < 20 % o < 50 GB; crítico < 10 % o < 25 GB).
import { statfs } from 'node:fs/promises';
import type { StorageState } from '../../../shared/contracts/ipc/channels';

const GB = 1024 ** 3;

export interface StorageReading {
  readonly state: StorageState;
  readonly freeBytes: number | null;
  readonly totalBytes: number | null;
}

export function classifyStorage(freeBytes: number, totalBytes: number): StorageState {
  if (totalBytes <= 0) return 'desconocido';
  const ratio = freeBytes / totalBytes;
  if (ratio < 0.1 || freeBytes < 25 * GB) return 'critico';
  if (ratio < 0.2 || freeBytes < 50 * GB) return 'bajo';
  return 'correcto';
}

export async function probeStorage(path: string): Promise<StorageReading> {
  try {
    const s = await statfs(path);
    const free = Number(s.bavail) * Number(s.bsize);
    const total = Number(s.blocks) * Number(s.bsize);
    return { state: classifyStorage(free, total), freeBytes: free, totalBytes: total };
  } catch {
    return { state: 'desconocido', freeBytes: null, totalBytes: null };
  }
}
