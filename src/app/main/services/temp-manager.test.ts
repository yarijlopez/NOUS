import { mkdtemp, mkdir, readdir, rm, symlink, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { TempManager } from './temp-manager';

const roots: string[] = [];
afterEach(async () => {
  for (const r of roots.splice(0)) await rm(r, { recursive: true, force: true });
});

async function fresh() {
  const base = await mkdtemp(join(tmpdir(), 'nous-temp-'));
  roots.push(base);
  return { base, mgr: new TempManager(join(base, 'tmp')) };
}

describe('TempManager', () => {
  it('[RF-STORAGE-006] crea una subcarpeta por ejecución dentro de la raíz y la elimina al terminar', async () => {
    const { mgr } = await fresh();
    const dir = await mgr.acquire('run-0001');
    expect(dir.startsWith(mgr.root)).toBe(true);
    await writeFile(join(dir, 'x.txt'), 'x');
    await mgr.release('run-0001');
    expect(await readdir(mgr.root)).toEqual([]);
  });

  it('[RF-STORAGE-006] la limpieza de arranque elimina lo antiguo y conserva lo reciente y lo que está en curso', async () => {
    const { mgr } = await fresh();
    const old = await mgr.acquire('run-antigua');
    await mgr.release('run-antigua');
    await mkdir(old);
    const busy = await mgr.acquire('run-en-curso');
    await mkdir(join(mgr.root, 'run-reciente'));
    const past = new Date(Date.now() - 48 * 3600_000);
    await utimes(old, past, past);
    await utimes(busy, past, past);
    const report = await mgr.sweep();
    const left = await readdir(mgr.root);
    expect(left.sort()).toEqual(['run-en-curso', 'run-reciente']);
    expect(report.removed).toBe(1);
  });

  it('[RF-STORAGE-006] no sigue enlaces ni borra entradas ajenas a su formato', async () => {
    const { base, mgr } = await fresh();
    const outside = join(base, 'fuera');
    await mkdir(outside);
    await writeFile(join(outside, 'importante.txt'), 'no borrar');
    await mkdir(mgr.root, { recursive: true });
    await symlink(outside, join(mgr.root, 'enlace-viejo'), 'junction');
    await writeFile(join(mgr.root, 'SUELTO.TXT'), 'x');
    const past = new Date(Date.now() - 48 * 3600_000);
    await utimes(join(mgr.root, 'SUELTO.TXT'), past, past);
    const report = await mgr.sweep(0);
    expect(report.skipped).toBe(2);
    expect(await readdir(outside)).toEqual(['importante.txt']);
  });

  it('[RF-STORAGE-006] rechaza claves que podrían salir de la raíz', async () => {
    const { mgr } = await fresh();
    await expect(mgr.acquire('..\\fuera')).rejects.toThrow();
    await expect(mgr.acquire('a/b')).rejects.toThrow();
  });
});
