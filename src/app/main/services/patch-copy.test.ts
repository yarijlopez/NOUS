// VT-10. Ninguna ruta de las pruebas pertenece a un proyecto real o a los datos de la aplicación.
import {
  existsSync,
  linkSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SettingRecord, SettingsRepository } from '../../../modules/memory/public';
import { PathGuard, SecretDetector, type AuditService } from '../../../modules/sentinel/public';
import { patchCopyInput, patchCopyOrder, patchCopyReceipt } from '../../../shared/contracts/ipc/patch-review';
import { PatchBase, type PatchSource } from './patch-base';
import { CopyJournal, planCopy } from './patch-copy';
import { checkDestination, copyFolder, digestCopy, inspectCopy, writeCopy } from './patch-copy-files';
import { PatchReviewService } from './patch-review';

const projectId = '03b81d46-fb04-4100-a579-aee9ff12abd5';
const otherId = '03b81d46-fb04-4100-a579-aee9ff12abd6';
const origin = { webContentsId: 3, frameToken: 'marco' };
const old = 'inicio\nmedio\nfin\n';
const local = old.replaceAll('\n', '\r\n');
const changed = 'inicio\r\nmedio\r\nnuevo\r\n';
const text = [
  '--- a/uno.ts',
  '+++ b/uno.ts',
  '@@ -1 +1,2 @@',
  '-inicio',
  '+descartado',
  '+extra',
  '@@ -3 +4 @@',
  '-fin',
  '+nuevo',
  '--- a/dos.ts',
  '+++ b/dos.ts',
  '@@ -1 +1 @@',
  '-inicio',
  '+otro',
].join('\n');
const guard = new PathGuard({ protectedExact: [], protectedRoots: [] });
const temp = realpathSync.native(tmpdir());
let dir: string;
let root: string;
let parent: string;

beforeEach(() => {
  dir = mkdtempSync(join(temp, 'nous-copia-'));
  root = join(dir, 'Prueba');
  parent = join(dir, 'Resultado');
  mkdirSync(root);
  mkdirSync(parent);
  writeFileSync(join(root, 'uno.ts'), local);
});

afterEach(() => {
  if (dirname(dir) !== temp || !basename(dir).startsWith('nous-copia-')) throw Error('Raíz inesperada.');
  rmSync(dir, { recursive: true, force: true });
});

async function fixture() {
  const projects = [{ id: projectId, path: root, name: 'Prueba' }];
  const detector = new SecretDetector();
  const base = new PatchBase(detector, () => 1000);
  const review = new PatchReviewService(detector);
  const request = { projectId, text, verifyHead: true, verifyWorktree: true };
  const parsed = review.preview(request, 'c');
  if (!parsed.ok) throw Error('Propuesta de prueba inválida.');
  const names = ['uno.ts', 'dos.ts'];
  const hashes = new Map(names.map((name) => [name, digestCopy(local)]));
  const source: PatchSource = {
    guard,
    snapshot: async () => ({
      head: '3'.repeat(40),
      blobs: new Map(names.map((name) => [name, '5'.repeat(40)])),
      files: new Map(names.map((name) => [name, old])),
      workingHashes: hashes,
    }),
  };
  const reference = await base.check(source, projects, origin, request, parsed.value, 'c', async () => true);
  if (!reference.ok) throw Error('Referencia de prueba inválida.');
  const input = patchCopyInput.parse({ projectId, text, reference: reference.value, selected: [2] });
  const plan = () => planCopy({ base, projects, origin, source, review, detector }, input, 'c');
  const initial = await plan();
  if (!initial.ok) throw Error('Copia de prueba inválida.');
  const target = await checkDestination(guard, parent, [root], reference.value.id, true);
  const folder = join(parent, copyFolder(reference.value.id));
  return { input, plan, detector, hashes, initial: initial.value, target, folder, id: reference.value.id };
}

function memory(interrupt?: number) {
  let n = 0;
  const rows = new Map<string, SettingRecord>();
  const store: Pick<SettingsRepository, 'getForProject' | 'setProjectBatch'> = {
    async getForProject(_project, keys) {
      return [...rows.values()].filter((row) => keys.includes(row.key)).map((row) => structuredClone(row));
    },
    async setProjectBatch(_project, entries, _via, updatedAt) {
      if (++n === interrupt) throw Error('Interrupción de prueba.');
      for (const entry of entries) rows.set(entry.key, structuredClone({ ...entry, updatedAt }));
    },
  };
  const record = vi.fn<AuditService['record']>();
  return {
    open: (authorized = () => true) => new CopyJournal(store, { record }, authorized, () => new Date(0)),
    record,
    persisted: () => JSON.stringify([...rows.values()]),
  };
}

describe('Aplicación confirmada sobre copias de texto', () => {
  it('[RF-SENTINEL-003] exige cotejo local, token y huella de autorización y rechaza un destino por IPC', async () => {
    const { input } = await fixture();
    expect(
      patchCopyInput.safeParse({ ...input, reference: { ...input.reference, worktree: undefined } }).success,
    ).toBe(false);
    expect(patchCopyInput.safeParse({ ...input, destination: parent }).success).toBe(false);
    expect(patchCopyInput.safeParse({ ...input, text: 'a'.repeat(100001) }).success).toBe(false);
    expect(patchCopyOrder.safeParse({ input }).success).toBe(false);
  });
  it('[RF-PROJ-010] reconstruye solo lo aprobado con los bytes locales y detecta una orden repetida', async () => {
    const { initial, target, folder, id } = await fixture();
    const db = memory();
    const result = await db.open().apply(projectId, initial, target, 'c');
    expect(result).toMatchObject({
      ok: true,
      value: { status: 'verificada', id, files: [{ path: 'uno.ts', selected: [2] }] },
    });
    if (!result.ok) throw Error('Falta resultado.');
    expect(patchCopyReceipt.safeParse(result.value).success).toBe(true);
    expect(readFileSync(join(folder, 'antes-1.txt'), 'utf8')).toBe(local);
    expect(readFileSync(join(folder, 'despues-1.txt'), 'utf8')).toBe(changed);
    expect(readFileSync(join(folder, 'seleccion.diff.txt'), 'utf8')).not.toContain('descartado');
    expect(readFileSync(join(root, 'uno.ts'), 'utf8')).toBe(local);
    expect(readdirSync(folder)).toHaveLength(4);
    expect(db.persisted()).not.toContain('medio');
    expect(db.persisted()).not.toContain('nuevo');
    expect(db.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'cambios.copia_aprobada' }));
    expect(await db.open().apply(projectId, initial, target, 'c')).toMatchObject({
      ok: false,
      error: { code: 'E-CONFLICT' },
    });
    await expect(
      writeCopy(
        target,
        initial,
        async () => {},
        () => true,
      ),
    ).rejects.toThrow();
    await expect(db.open().latest(otherId)).rejects.toThrow();
  });
  it('[RF-PROJ-014] revoca la copia si cambian los bytes locales incluso en un archivo omitido', async () => {
    const { plan, hashes } = await fixture();
    hashes.set('dos.ts', digestCopy(old));
    expect(await plan()).toMatchObject({ ok: false, error: { code: 'E-CONFLICT' } });
    hashes.set('dos.ts', digestCopy(local));
    expect((await plan()).ok).toBe(false);
  });
  it('[RF-SENTINEL-022] bloquea un canario que solo aparece al reconstruir el archivo entero', async () => {
    const { plan, detector } = await fixture();
    detector.registerKnownSecret('medio\r\nnuevo');
    expect(await plan()).toMatchObject({ ok: false, error: { code: 'E-POLICY' } });
  });
  it('[RF-PROJ-010] si no se confirma la intención no crea ni la carpeta de salida', async () => {
    const { initial, target, folder } = await fixture();
    const result = await memory(1).open().apply(projectId, initial, target, 'c');
    expect(result).toMatchObject({ ok: false, error: { code: 'E-DB' } });
    expect(existsSync(folder)).toBe(false);
    expect((await inspectCopy(target, initial.manifest)).status).toBe('ausente');
  });
  it('[RF-SENTINEL-002] detiene una autorización si desaparece el marco durante el registro en Memory', async () => {
    const { initial, target, folder } = await fixture();
    const db = memory();
    const result = await db.open(() => false).apply(projectId, initial, target, 'c');
    expect(result.ok).toBe(false);
    expect(existsSync(folder)).toBe(false);
    expect((await db.open().latest(projectId))?.status).toBe('registrada');
  });
  it('[RF-SENTINEL-002] deja de crear archivos si se pierde el marco a mitad de la operación', async () => {
    const { initial, target, folder } = await fixture();
    await expect(
      writeCopy(
        target,
        initial,
        async () => {},
        () =>
          !existsSync(join(folder, 'seleccion.diff.txt')) ||
          readFileSync(join(folder, 'seleccion.diff.txt')).length === 0,
      ),
    ).rejects.toThrow();
    expect(readdirSync(folder)).toEqual(['seleccion.diff.txt']);
  });
  it('[RF-CORE-009] identifica la interrupción con otro diario sin reanudar la escritura', async () => {
    const { initial, target, folder } = await fixture();
    const db = memory(3);
    expect((await db.open().apply(projectId, initial, target, 'c')).ok).toBe(false);
    const next = db.open();
    const second = await fixture();
    expect((await next.apply(projectId, second.initial, second.target, 'c')).ok).toBe(true);
    const entry = await next.find(projectId, initial.manifest.id);
    if (!entry) throw Error('Falta intención.');
    expect(entry.status).toBe('registrada');
    expect(await next.verify(entry, target, 'c')).toMatchObject({
      ok: true,
      value: { status: 'parcial', missing: ['despues-1.txt', 'indice.json'] },
    });
    expect(readdirSync(folder).sort()).toEqual(['antes-1.txt', 'seleccion.diff.txt']);
    expect((await next.latest(projectId))?.manifest.id).toBe(second.id);
    expect((await next.apply(projectId, initial, target, 'c')).ok).toBe(false);
    expect(readFileSync(join(root, 'uno.ts'), 'utf8')).toBe(local);
  });
  it('[RF-PROJ-010] detecta una copia completa tras perder la respuesta y rechaza sustituciones y enlaces', async () => {
    const { initial, target, folder } = await fixture();
    const db = memory(5);
    expect((await db.open().apply(projectId, initial, target, 'c')).ok).toBe(false);
    const entry = await db.open().latest(projectId);
    if (!entry) throw Error('Falta intención.');
    expect(await db.open().verify(entry, target, 'c')).toMatchObject({
      ok: true,
      value: { status: 'verificada' },
    });
    const path = join(folder, 'antes-1.txt');
    writeFileSync(path, 'alterado');
    expect(await inspectCopy(target, initial.manifest)).toMatchObject({
      status: 'alterada',
      changed: ['antes-1.txt'],
    });
    unlinkSync(path);
    linkSync(join(root, 'uno.ts'), path);
    expect((await inspectCopy(target, initial.manifest)).status).toBe('alterada');
    expect(readFileSync(join(root, 'uno.ts'), 'utf8')).toBe(local);
  });
  it('[RF-SENTINEL-007] descarta proyectos, enlaces, carpetas preexistentes y repositorios no registrados', async () => {
    const { id, folder } = await fixture();
    const check = (dir: string) => checkDestination(guard, dir, [root], id, true);
    await expect(check(root)).rejects.toThrow();
    const alias = join(dir, 'enlace');
    symlinkSync(parent, alias, 'junction');
    await expect(check(alias)).rejects.toThrow();
    mkdirSync(folder);
    await expect(check(parent)).rejects.toThrow();
    mkdirSync(join(parent, '.git'));
    await expect(checkDestination(guard, parent, [], id, false)).rejects.toThrow();
  });
});
