import { beforeEach, describe, expect, it, vi } from 'vitest';
import { indexMatches } from './git-index';
import type { GitRunner } from './git-service';

const disk = vi.hoisted(() => ({ marker: '', link: false, version: 1 }));
vi.mock('node:fs/promises', async (load) => ({
  ...(await load<typeof import('node:fs/promises')>()),
  realpath: async (p: string) => p,
  lstat: async (p: string) => {
    if (p.endsWith('\\index') || p.endsWith('\\' + disk.marker))
      return {
        dev: 1n,
        ino: 3n,
        mtimeNs: BigInt(disk.version),
        nlink: 1n,
        isFile: () => true,
        isSymbolicLink: () => disk.link,
      };
    throw Object.assign(Error(), { code: 'ENOENT' });
  },
}));
const path = 'src/función.ts';
const root = 'C:\\Atlas';
const oid = 'b'.repeat(40);
const files = new Map([[path, { oid }]]);
const row = 'H 100644 ' + oid + ' 0\t' + path + '\0';
const result = (stdout: string) => ({ code: 0, stdout });

describe('Índice de la copia local', () => {
  beforeEach(() => Object.assign(disk, { marker: '', link: false, version: 1 }));
  it('[RF-PROJ-008] solo admite archivos explícitos rastreados sin banderas, conflictos ni cambios preparados', async () => {
    const run = vi.fn<GitRunner>(async () => result(row));
    expect(await indexMatches(run, root, files)).toBe(true);
    expect(run).toHaveBeenCalledWith([
      '--no-pager',
      '--no-replace-objects',
      '--literal-pathspecs',
      '-C',
      root,
      'ls-files',
      '--stage',
      '-v',
      '-z',
      '--full-name',
      '--',
      path,
    ]);
    for (const invalid of [
      '',
      row.slice(0, -1),
      row + row,
      row.replace('H', 'S'),
      row.replace('H', 'h'),
      row.replace('644', '755'),
      row.replace(oid, 'c'.repeat(40)),
      row.replace(' 0\t', ' 1\t'),
      row.replace(path, 'src/otro.ts'),
    ]) {
      expect(await indexMatches(async () => result(invalid), root, files)).toBe(false);
    }
    expect(await indexMatches(async () => ({ ...result(row), diagnostic: true }), root, files)).toBe(false);
  });
  it('[RF-PROJ-014] bloquea operaciones en curso y cambios de identidad durante la lectura', async () => {
    const run = vi.fn<GitRunner>(async () => result(row));
    for (const marker of [
      'MERGE_HEAD',
      'rebase-apply',
      'rebase-merge',
      'index.lock',
      'sequencer',
      'CHERRY_PICK_HEAD',
    ]) {
      disk.marker = marker;
      expect(await indexMatches(run, root, files)).toBe(false);
    }
    disk.marker = '';
    disk.link = true;
    expect(await indexMatches(run, root, files)).toBe(false);
    expect(run).not.toHaveBeenCalled();
    disk.link = false;
    expect(
      await indexMatches(
        async () => {
          disk.version++;
          return result(row);
        },
        root,
        files,
      ),
    ).toBe(false);
    expect(
      await indexMatches(
        async () => {
          disk.marker = 'index.lock';
          return result(row);
        },
        root,
        files,
      ),
    ).toBe(false);
  });
});
