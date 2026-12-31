// RF-PROJ-008 y RF-PROJ-014. Leer solo el índice de las rutas que se aceptó cotejar.
import { lstat, realpath } from 'node:fs/promises';
import { win32 } from 'node:path';
import { pathKey, PathGuard } from '../../sentinel/public';
import type { GitRunner } from './git-service';

const pending = [
  'index.lock',
  'HEAD.lock',
  'MERGE_HEAD',
  'REBASE_HEAD',
  'CHERRY_PICK_HEAD',
  'REVERT_HEAD',
  'BISECT_START',
  'rebase-apply',
  'rebase-merge',
  'sequencer',
];

async function indexStamp(root: string) {
  const dir = win32.join(root, '.git');
  for (const marker of pending) {
    try {
      await lstat(win32.join(dir, marker));
      return null;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') return null;
    }
  }
  const index = win32.join(dir, 'index');
  const s = await lstat(index, { bigint: true });
  if (
    !s.isFile() ||
    s.isSymbolicLink() ||
    s.nlink !== 1n ||
    !s.ino ||
    pathKey(await realpath(index)) !== pathKey(index)
  )
    return null;
  return [s.dev, s.ino, s.size, s.ctimeNs, s.mtimeNs].join('/');
}

// -v identifica skip-worktree (S) y assume-unchanged (minúscula).
// El único estado admisible es H, modo ordinario, etapa cero y el mismo blob que HEAD.
export async function indexMatches(
  run: GitRunner,
  root: string,
  entries: ReadonlyMap<string, { oid: string }>,
): Promise<boolean> {
  try {
    const paths = [...entries.keys()];
    if (!paths.length || paths.length > 8 || !paths.every(PathGuard.isReviewPath)) return false;
    const stamp = await indexStamp(root);
    if (!stamp) return false;
    const result = await run([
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
      ...paths,
    ]);
    if (result.code !== 0 || result.error || result.diagnostic || stamp !== (await indexStamp(root)))
      return false;
    const rows = result.stdout.split('\0');
    if (rows.pop() !== '' || rows.length !== paths.length) return false;
    const remaining = new Set(paths);
    for (const row of rows) {
      const [, oid, name] = /^H 100644 ([a-f0-9]{40}(?:[a-f0-9]{24})?) 0\t(.+)$/u.exec(row) ?? [];
      if (!name || !oid || !remaining.delete(name) || entries.get(name)?.oid !== oid) return false;
    }
    return remaining.size === 0;
  } catch {
    return false;
  }
}
