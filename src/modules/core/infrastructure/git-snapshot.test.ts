import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { GitRunner } from './git-service';
import { readGitSnapshot } from './git-snapshot';

// Proyecto enteramente sintético, sin usar el checkout de NOUS ni credenciales de Git.
const disk = vi.hoisted(() => ({ present: '', link: '' }));
vi.mock('node:fs/promises', async (original) => ({
  ...(await original<typeof import('node:fs/promises')>()),
  realpath: async (path: string) => path,
  lstat: async (path: string) => {
    if (/\\(?:commondir|alternates|http-alternates)$/.test(path) && !path.endsWith('\\' + disk.present)) {
      throw Object.assign(new Error(), { code: 'ENOENT' });
    }
    return { isDirectory: () => true, isSymbolicLink: () => path.endsWith('\\' + disk.link) };
  },
}));

const root = 'C:\\Proyecto';
const path = 'src/visión.ts';
const text = 'const café = 1;\r\n';
const roots = 'C:/Proyecto\nC:/Proyecto/.git\nC:/Proyecto/.git\n';
const head = 'a'.repeat(40);
function blob(value: string, hash = 'sha1') {
  return createHash(hash)
    .update('blob ' + Buffer.byteLength(value) + '\0')
    .update(value)
    .digest('hex');
}
function record(name = path, value = text, size = Buffer.byteLength(value), oid = blob(value)) {
  return '100644 blob ' + oid + '    ' + size + '\t' + name + '\0';
}
function fixture(
  opts: { roots?: string; head?: string; end?: string; tree?: string; body?: string; kind?: string } = {},
) {
  let reads = 0;
  return vi.fn<GitRunner>(async (args) => {
    const [op, mode] = args.slice(5);
    if (op === 'rev-parse' && mode === '--path-format=absolute')
      return { code: 0, stdout: opts.roots ?? roots };
    if (op === 'rev-parse' && mode === '--verify')
      return { code: 0, stdout: ((reads++ ? opts.end : undefined) ?? opts.head ?? head) + '\n' };
    if (op === 'ls-tree') return { code: 0, stdout: opts.tree ?? record() };
    if (op === 'cat-file' && mode === '-t') return { code: 0, stdout: opts.kind ?? 'commit\n' };
    if (op === 'cat-file' && mode === 'blob') return { code: 0, stdout: opts.body ?? text };
    return { code: 1, stdout: '' };
  });
}
describe('RF-PROJ-010/014 · base local de solo lectura', () => {
  beforeEach(() => {
    disk.link = '';
    disk.present = '';
  });
  it('[RF-PROJ-010] [RF-PROJ-014] fija el commit, lee por OID sin transformaciones y conserva bytes UTF-8 y CRLF', async () => {
    const run = fixture();
    expect(await readGitSnapshot(run, root, [path])).toEqual({
      head,
      files: new Map([[path, text]]),
      blobs: new Map([[path, blob(text)]]),
    });
    for (const [args] of run.mock.calls)
      expect(args.slice(0, 5)).toEqual([
        '--no-pager',
        '--no-replace-objects',
        '--literal-pathspecs',
        '-C',
        root,
      ]);
    const calls = run.mock.calls.map(([args]) => args.slice(5));
    expect(calls).toContainEqual(['ls-tree', '-zl', head, '--', path]);
    expect(calls).toContainEqual(['cat-file', 'blob', blob(text)]);
    expect(calls.filter((args) => args.includes('HEAD'))).toHaveLength(2);
  });
  it('[RF-PROJ-010] [RF-PROJ-014] admite SHA-256 y texto vacío', async () => {
    const oid = blob('', 'sha256');
    const run = fixture({ head: 'd'.repeat(64), tree: record(path, '', 0, oid), body: '' });
    expect((await readGitSnapshot(run, root, [path]))?.blobs.get(path)).toBe(oid);
  });
  it('[RF-PROJ-010] [RF-PROJ-014] excluye rutas ambiguas, duplicados y lotes fuera de rango antes de llamar a Git', async () => {
    const run = fixture();
    for (const names of [
      [],
      [path, path.toUpperCase()],
      ['../a'],
      ['.git/config'],
      ['src\\a'],
      ['AUX.txt'],
      ['a/../b'],
      ['a:b'],
      ['a.'],
      ['a*'],
      [path.normalize('NFD')],
      Array.from({ length: 9 }, (_, i) => i + '.ts'),
    ]) {
      expect(await readGitSnapshot(run, root, names)).toBeNull();
    }
    expect(run).not.toHaveBeenCalled();
  });
  it('[RF-PROJ-010] [RF-PROJ-014] descarta directorios enlazados y objetos compartidos antes de consultar la base', async () => {
    const run = fixture();
    for (const entry of ['alternates', 'http-alternates', 'commondir']) {
      disk.present = entry;
      expect(await readGitSnapshot(run, root, [path])).toBeNull();
    }
    disk.present = '';
    for (const dir of ['.git', 'objects', 'pack', 'info']) {
      disk.link = dir;
      expect(await readGitSnapshot(run, root, [path])).toBeNull();
    }
    expect(run).not.toHaveBeenCalled();
  });
  it('[RF-PROJ-010] [RF-PROJ-014] rechaza cambios de raíz, tipos, OID o HEAD y fallos del proceso', async () => {
    for (const opts of [
      { roots: roots.replace('Proyecto', 'Otro') },
      { roots: roots.replace('/.git', '/otro') },
      { roots: roots + 'extra\n' },
      { kind: 'tree\n' },
      { head: 'abc' },
      { head: '0'.repeat(40) },
      { end: 'b'.repeat(40) },
      { body: text.replace('1', '2') },
    ]) {
      expect(await readGitSnapshot(fixture(opts), root, [path])).toBeNull();
    }
    expect(
      await readGitSnapshot(
        async () => {
          throw new Error();
        },
        root,
        [path],
      ),
    ).toBeNull();
    expect(await readGitSnapshot(async () => ({ code: 1, stdout: roots }), root, [path])).toBeNull();
  });
  it('[RF-PROJ-010] [RF-PROJ-014] rechaza ejecutables, enlaces, entradas extra, truncadas y rutas distintas', async () => {
    for (const tree of [
      record().replace('100644', '120000'),
      record().replace('100644', '100755'),
      record() + record(),
      record().slice(0, -1),
      record(path.toUpperCase()),
      record().replace('blob', 'tree'),
      record().replace(blob(text), 'a'.repeat(39)),
    ]) {
      expect(await readGitSnapshot(fixture({ tree }), root, [path])).toBeNull();
    }
  });
  it('[RF-PROJ-010] [RF-PROJ-014] limita bytes por archivo y por lote antes de leer los blobs', async () => {
    for (const { count, size } of [
      { count: 1, size: 262145 },
      { count: 5, size: 262144 },
    ]) {
      const names = Array.from({ length: count }, (_, i) => i + '.ts');
      const run = fixture({ tree: names.map((name) => record(name, text, size)).join('') });
      expect(await readGitSnapshot(run, root, names)).toBeNull();
      expect(run.mock.calls.some(([args]) => args.includes('blob'))).toBe(false);
    }
  });
  it('[RF-PROJ-010] [RF-PROJ-014] descarta binarios, caracteres ocultos y UTF-8 ambiguo', async () => {
    for (const body of ['x\0y', 'x\ry', '\u202e', '\ufffd', '\u0001']) {
      expect(await readGitSnapshot(fixture({ tree: record(path, body), body }), root, [path])).toBeNull();
    }
  });
});
