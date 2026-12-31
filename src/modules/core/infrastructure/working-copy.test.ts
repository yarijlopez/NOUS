// VT-08/10. Solo archivos sintéticos en una raíz temporal. Los diagnósticos y las exclusiones se simulan aquí.
import { createHash } from 'node:crypto';
import { linkSync, mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { prepareWorkingCheck } from './working-copy';
import type { GitRunner } from './git-service';

describe('Cotejo de la copia de trabajo en Windows', () => {
  const temp = realpathSync.native(tmpdir());
  const file = 'src/guía.ts';
  const base = 'primera\nsegunda\n';
  let dir: string;
  let root: string;
  let target: string;
  const run = vi.fn<GitRunner>(async () => ({ code: 1, stdout: '' }));
  const begin = (paths = [file]) => prepareWorkingCheck(run, root, paths, 256, 320);
  beforeEach(() => {
    run.mockReset();
    dir = mkdtempSync(join(temp, 'nous-cotejo-'));
    root = join(dir, 'Taller');
    mkdirSync(join(root, '.git', 'info'), { recursive: true });
    mkdirSync(join(root, 'src'));
    target = join(root, file);
    writeFileSync(target, base);
  });
  afterEach(() => {
    if (dirname(dir) !== temp || !basename(dir).startsWith('nous-cotejo-')) throw Error('Raíz inesperada.');
    rmSync(dir, { recursive: true, force: true });
  });
  it('[RF-PROJ-010] conserva la huella de bytes locales con conversión uniforme de fin de línea', async () => {
    const crlf = base.replaceAll('\n', '\r\n');
    writeFileSync(target, crlf);
    const verify = await begin();
    expect(run).toHaveBeenCalledTimes(2);
    for (const [args] of run.mock.calls)
      expect(args.slice(-4)).toEqual(['check-ignore', '--no-index', '--', file]);
    expect(run.mock.calls.map(([args]) => args.find((a) => a.startsWith('core.ignoreCase')))).toEqual([
      'core.ignoreCase=false',
      'core.ignoreCase=true',
    ]);
    expect(await verify(new Map([[file, base]]))).toEqual(
      new Map([[file, createHash('sha256').update(crlf).digest('hex')]]),
    );
  });
  it('[RF-SENTINEL-007] deniega rutas privadas, profundas o ajenas antes de consultar las exclusiones', async () => {
    for (const name of [
      '../otro.ts',
      'src/.env.local',
      'src/credentials.json',
      'src/id_test.txt',
      'src/AGENTS.md',
      'x/'.repeat(16) + 'a.ts',
    ]) {
      await expect(begin([name])).rejects.toThrow();
    }
    expect(run).not.toHaveBeenCalled();
  });
  it('[RF-SENTINEL-007] descarta enlaces físicos y junctions, también en las reglas', async () => {
    const outside = join(dir, 'Otro');
    mkdirSync(outside);
    writeFileSync(join(outside, 'prueba.ts'), base);
    symlinkSync(outside, join(root, 'otra'), 'junction');
    await expect(begin(['otra/prueba.ts'])).rejects.toThrow();
    linkSync(join(outside, 'prueba.ts'), join(root, '.gitignore'));
    await expect(begin()).rejects.toThrow();
    expect(run).not.toHaveBeenCalled();
  });
  it('[RF-PROJ-014] rechaza un repositorio anidado y límites por archivo o lote', async () => {
    writeFileSync(target, 'a'.repeat(257));
    await expect(begin()).rejects.toThrow();
    writeFileSync(target, 'a'.repeat(210));
    writeFileSync(join(root, 'otro.ts'), 'b'.repeat(120));
    await expect(begin([file, 'otro.ts'])).rejects.toThrow();
    mkdirSync(join(root, 'src', '.git'));
    await expect(begin()).rejects.toThrow();
    expect(run).not.toHaveBeenCalled();
  });
  it('[RF-SENTINEL-007] exige que Git descarte las exclusiones sin advertencias ni errores', async () => {
    for (const result of [
      { code: 1, stdout: '', diagnostic: true },
      { code: 0, stdout: file },
      { code: 128, stdout: '' },
      { code: 1, stdout: file },
    ]) {
      run.mockResolvedValueOnce(result);
      await expect(begin()).rejects.toThrow();
    }
    run.mockResolvedValueOnce({ code: 1, stdout: '' }).mockResolvedValueOnce({ code: 0, stdout: file });
    await expect(begin()).rejects.toThrow();
  });
  it('[RF-PROJ-014] una sustitución tras la consulta de reglas o una nueva exclusión invalida la lectura', async () => {
    const verify = await begin();
    writeFileSync(target, 'cambio de tamaño\n');
    await expect(verify(new Map([[file, 'cambio de tamaño\n']]))).rejects.toThrow();
    const second = await begin();
    writeFileSync(join(root, 'src', '.gitignore'), '*.ts\n');
    await expect(second(new Map([[file, 'cambio de tamaño\n']]))).rejects.toThrow();
  });
  it('[RF-PROJ-014] no normaliza finales mezclados, binarios ni cambios fuera del bloque', async () => {
    for (const text of ['primera\r\nsegunda\n', 'primera\nsegunda\nextra\n', 'primera\nsegunda\0']) {
      writeFileSync(target, text);
      const verify = await begin();
      await expect(verify(new Map([[file, base]]))).rejects.toThrow();
    }
  });
});
