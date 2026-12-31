import { describe, expect, it } from 'vitest';
import { classifyStorage, probeStorage } from './storage-probe';

const GB = 1024 ** 3;

describe('indicador de almacenamiento', () => {
  it('[RF-STUDIO-011] clasifica con los umbrales candidatos de P6', () => {
    expect(classifyStorage(400 * GB, 1000 * GB)).toBe('correcto');
    expect(classifyStorage(150 * GB, 1000 * GB)).toBe('bajo');
    expect(classifyStorage(40 * GB, 100 * GB)).toBe('bajo');
    expect(classifyStorage(90 * GB, 1000 * GB)).toBe('critico');
    expect(classifyStorage(20 * GB, 50 * GB)).toBe('critico');
    expect(classifyStorage(0, 0)).toBe('desconocido');
  });

  it('[RF-STUDIO-011] mide el disco real y devuelve desconocido si la ruta no existe', async () => {
    const real = await probeStorage(process.cwd());
    expect(real.totalBytes).toBeGreaterThan(0);
    expect(await probeStorage('Z:\\no\\existe\\nous')).toEqual({
      state: 'desconocido',
      freeBytes: null,
      totalBytes: null,
    });
  });
});
