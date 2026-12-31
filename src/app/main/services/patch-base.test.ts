import { describe, expect, it, vi } from 'vitest';
import { SecretDetector, pathKey } from '../../../modules/sentinel/public';
import { patchInputSchema, type PatchPreview } from '../../../shared/contracts/ipc/patch-review';
import { PatchReviewService } from './patch-review';
import { PatchBase, type PatchSource } from './patch-base';

const owner = { webContentsId: 7, frameToken: 'main' };
const project = { id: '672f7bb3-5ebd-4f87-87ad-8989ddaaeb36', name: 'Atlas', path: 'C:\\Atlas' };
const file = 'src/total.ts';
const input = {
  projectId: project.id,
  verifyHead: true,
  text: [
    'diff --git a/' + file + ' b/' + file,
    'index abcd123..4567def 100644',
    '--- a/' + file,
    '+++ b/' + file,
    '@@ -2,2 +2,2 @@',
    ' igual',
    '-antes',
    '+nuevo',
  ].join('\n'),
};
const detector = new SecretDetector();
const parse = (text: string): PatchPreview => {
  const parsed = new PatchReviewService(detector).preview({ ...input, text }, 'c');
  if (!parsed.ok) throw Error('Falta la propuesta');
  return parsed.value;
};
const preview = parse(input.text);
type Reference = NonNullable<PatchPreview['reference']>;
function fixture() {
  let time = 0;
  const check = new PatchBase(detector, () => time);
  const files = new Map([[file, 'privado\r\nigual\r\nantes\r\n']]);
  const blobs = new Map([[file, 'abcd123'.padEnd(40, '0')]]);
  const snapshot = { head: '8'.repeat(40), files, blobs };
  const load = vi.fn<PatchSource['snapshot']>(async () => snapshot);
  const consent = vi.fn(async () => true);
  const source: PatchSource = {
    guard: {
      isProtected: () => false,
      canonicalDirectory: async (path) => ({
        ok: true,
        value: { canonical: path, key: pathKey(path), baseName: 'Atlas' },
      }),
    },
    snapshot: load,
  };
  const read = (ref?: Reference, request = input, origin = owner, projects = [project]) =>
    check.check(source, projects, origin, request, parse(request.text), 'c', consent, ref);
  const verify = async () => {
    const r = await read();
    if (!r.ok) throw Error('No se emitió referencia');
    return r.value;
  };
  return {
    source,
    read,
    verify,
    load,
    consent,
    files,
    blobs,
    snapshot,
    expire: () => {
      time += 600000;
    },
    invalidate: () => check.invalidate(),
  };
}
describe('Comparación de propuestas con HEAD', () => {
  it('[RF-PROJ-010] respeta CRLF y no devuelve contenido de Git al proceso de interfaz', async () => {
    const ctx = fixture();
    expect(preview.files[0]?.oldBlob).toBe('abcd123');
    const ref = await ctx.verify();
    expect(ref.head).toBe(ctx.snapshot.head);
    expect(Object.keys(ref).sort()).toEqual(['head', 'id']);
    expect((await ctx.read(ref)).ok).toBe(true);
    expect(ctx.load).toHaveBeenCalledTimes(2);
    expect(ctx.consent).toHaveBeenCalledTimes(1);
  });
  it('[RF-PROJ-010] la denegación en el diálogo evita la lectura', async () => {
    const ctx = fixture();
    ctx.consent.mockResolvedValue(false);
    expect((await ctx.read()).ok).toBe(false);
    expect(ctx.load).not.toHaveBeenCalled();
  });
  it('[RF-PROJ-014] rechaza otra ventana, otro marco, otra propuesta y otra referencia antes de consultar Git', async () => {
    const ctx = fixture();
    const ref = await ctx.verify();
    expect((await ctx.read(ref, input, { ...owner, frameToken: 'otra' })).ok).toBe(false);
    expect((await ctx.read(ref, input, { ...owner, webContentsId: 42 })).ok).toBe(false);
    expect((await ctx.read(ref, { ...input, text: input.text.replace('+nuevo', '+otro') })).ok).toBe(false);
    expect((await ctx.read({ ...ref, id: 'otro' })).ok).toBe(false);
    expect(ctx.load).toHaveBeenCalledTimes(1);
  });
  it('[RF-PROJ-010] no amplía ni degrada el permiso local al preparar y nunca devuelve huellas de trabajo', async () => {
    const ctx = fixture();
    const request = { ...input, verifyWorktree: true };
    expect(patchInputSchema.safeParse({ ...request, verifyHead: false }).success).toBe(false);
    const head = await ctx.verify();
    expect((await ctx.read({ ...head, worktree: true }, request)).ok).toBe(false);
    expect(ctx.load).toHaveBeenCalledTimes(1);
    expect((await ctx.read(undefined, request)).ok).toBe(false);
    ctx.load.mockResolvedValue({ ...ctx.snapshot, workingHashes: new Map([[file, 'a'.repeat(64)]]) });
    const local = await ctx.read(undefined, request);
    if (!local.ok) throw Error('Falta comprobante local');
    expect(local.value).toEqual({ head: ctx.snapshot.head, id: expect.any(String), worktree: true });
    expect((await ctx.read({ head: local.value.head, id: local.value.id })).ok).toBe(false);
    expect(ctx.load).toHaveBeenCalledTimes(3);
    expect((await ctx.read(local.value, request)).ok).toBe(true);
    expect(ctx.load).toHaveBeenLastCalledWith(project.path, [file], true);
  });
  it('[RF-PROJ-014] un cambio de bytes locales revoca el comprobante aunque se recupere el contenido original', async () => {
    const ctx = fixture();
    const request = { ...input, verifyWorktree: true };
    const workingHashes = new Map([[file, 'a'.repeat(64)]]);
    ctx.load.mockResolvedValue({ ...ctx.snapshot, workingHashes });
    const initial = await ctx.read(undefined, request);
    if (!initial.ok) throw Error('Falta comprobante local');
    workingHashes.set(file, 'b'.repeat(64));
    expect((await ctx.read(initial.value, request)).ok).toBe(false);
    workingHashes.set(file, 'a'.repeat(64));
    expect((await ctx.read(initial.value, request)).ok).toBe(false);
    expect(ctx.load).toHaveBeenCalledTimes(2);
    expect(ctx.consent).toHaveBeenCalledTimes(1);
  });
  it('[RF-PROJ-014] invalida una referencia al expirar o cambiar el proyecto', async () => {
    const ctx = fixture();
    const ref = await ctx.verify();
    ctx.expire();
    expect((await ctx.read(ref)).ok).toBe(false);
    const fresh = await ctx.verify();
    ctx.invalidate();
    expect((await ctx.read(fresh)).ok).toBe(false);
    expect(ctx.load).toHaveBeenCalledTimes(2);
  });
  it('[RF-PROJ-014] rechaza otra huella aunque coincidan las líneas del fragmento', async () => {
    const ctx = fixture();
    const ref = await ctx.verify();
    ctx.files.set(file, 'cambio\nigual\nantes\n');
    expect((await ctx.read(ref)).ok).toBe(false);
  });
  it('[RF-PROJ-010] no acepta prefijos de objeto incorrectos ni cambios de contexto', async () => {
    const ctx = fixture();
    ctx.blobs.set(file, '6'.repeat(40));
    expect((await ctx.read()).ok).toBe(false);
    ctx.blobs.set(file, 'abcd123'.padEnd(40, '0'));
    for (const text of [
      'antes\n',
      'privado\ndistinto\nantes\n',
      'privado\nigual\nantes',
      'privado\nigual\notro\n',
    ]) {
      ctx.files.set(file, text);
      expect((await ctx.read()).ok).toBe(false);
    }
  });
  it('[RF-PROJ-010] sin contexto una inserción no acredita la base', async () => {
    const ctx = fixture();
    expect(
      (
        await ctx.read(undefined, {
          ...input,
          text: '--- a/src/total.ts\n+++ b/src/total.ts\n@@ -1,0 +2 @@\n+nuevo\n',
        })
      ).ok,
    ).toBe(false);
  });
  it('[RF-STUDIO-009] rechaza proyectos superpuestos, carpetas sustituidas y rutas protegidas', async () => {
    const ctx = fixture();
    const other = { ...project, id: 'otro', path: project.path + '\\src' };
    expect((await ctx.read(undefined, input, owner, [project, other])).ok).toBe(false);
    ctx.source.guard.isProtected = () => true;
    expect((await ctx.read()).ok).toBe(false);
    ctx.source.guard.isProtected = () => false;
    ctx.source.guard.canonicalDirectory = async () => ({ ok: false, problem: 'no_existe' });
    expect((await ctx.read()).ok).toBe(false);
    expect(ctx.load).not.toHaveBeenCalled();
  });
});
