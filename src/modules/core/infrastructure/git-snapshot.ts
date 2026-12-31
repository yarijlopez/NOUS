// RF-PROJ-010/014. Base en Git y cotejo adicional de archivos locales solo bajo consentimiento.
import { createHash } from 'node:crypto';
import { lstat, realpath } from 'node:fs/promises';
import { win32 } from 'node:path';
import { PathGuard, pathKey } from '../../sentinel/public';
import { prepareWorkingCheck } from './working-copy';
import { indexMatches } from './git-index';
import type { GitRunner } from './git-service';

const FILE_LIMIT = 256 * 1024;
const TOTAL_LIMIT = 1024 * 1024;
const OID = /^(?!0+$)[0-9a-f]{40}(?:[0-9a-f]{24})?$/;
function samePath(value: string, expected: string) {
  return !PathGuard.checkSyntax(value) && pathKey(value.replaceAll('/', '\\')) === pathKey(expected);
}

async function missing(path: string) {
  try {
    await lstat(path);
    return false;
  } catch (err) {
    return err instanceof Error && 'code' in err && err.code === 'ENOENT';
  }
}

// Solo metadatos. Una copia enlazada, un submódulo o una base de objetos compartida no son elegibles.
async function localRepository(root: string) {
  const git = win32.join(root, '.git');
  const objects = win32.join(git, 'objects');
  const info = win32.join(objects, 'info');
  for (const dir of [root, git, objects, info, win32.join(objects, 'pack')]) {
    const stat = await lstat(dir);
    if (!stat.isDirectory() || stat.isSymbolicLink() || !samePath(await realpath(dir), dir)) return false;
  }
  return (
    (await missing(win32.join(git, 'commondir'))) &&
    (await missing(win32.join(info, 'alternates'))) &&
    (await missing(win32.join(info, 'http-alternates')))
  );
}

function parseTree(tree: string, paths: readonly string[], length: number) {
  const records = tree.split('\0');
  if (records.pop() !== '' || records.length !== paths.length) return null;
  const entries = new Map<string, { oid: string; size: number }>();
  let total = 0;
  for (const row of records) {
    const [, oid, bytes, name] = /^100644 blob ([a-f0-9]+) +(0|[1-9]\d*)\t(.+)$/u.exec(row) ?? [];
    if (
      !oid ||
      !OID.test(oid) ||
      oid.length !== length ||
      !name ||
      !paths.includes(name) ||
      entries.has(name)
    )
      return null;
    const size = Number(bytes);
    total += size;
    if (size > FILE_LIMIT || total > TOTAL_LIMIT) return null;
    entries.set(name, { oid, size });
  }
  return entries;
}

function validBlob(text: string, oid: string, size: number) {
  if (
    Buffer.byteLength(text) !== size ||
    /[\p{Cc}\p{Cf}\p{Cs}\u2028\u2029\ufffd]/u.test(text.replace(/\r?\n|\t/g, ''))
  )
    return false;
  // GitRunner entrega UTF-8. Verificar el OID permite detectar también cambios de bytes al decodificar.
  return (
    createHash(oid.length === 40 ? 'sha1' : 'sha256')
      .update('blob ' + size + '\0')
      .update(text)
      .digest('hex') === oid
  );
}

/** Se entrega únicamente al revisor en main, con raíz canónica y rutas ya autorizadas por su política. */
export async function readGitSnapshot(
  run: GitRunner,
  root: string,
  paths: readonly string[],
  verifyWorktree = false,
): Promise<{
  head: string;
  files: ReadonlyMap<string, string>;
  blobs: ReadonlyMap<string, string>;
  workingHashes?: ReadonlyMap<string, string>;
} | null> {
  try {
    const names = [...paths];
    if (
      names.length === 0 ||
      names.length > 8 ||
      !names.every(PathGuard.isReviewPath) ||
      new Set(names.map(pathKey)).size !== names.length
    )
      return null;
    const base = root.replaceAll('/', '\\');
    if (
      PathGuard.checkSyntax(base) ||
      win32.normalize(base) !== base ||
      base.endsWith('\\') ||
      !(await localRepository(base))
    )
      return null;
    async function git(...args: string[]) {
      const result = await run([
        '--no-pager',
        '--no-replace-objects',
        '--literal-pathspecs',
        '-C',
        base,
        ...args,
      ]);
      if (result.code !== 0 || result.error) throw new Error('Git no disponible');
      return result.stdout;
    }
    async function readHead() {
      const roots = await git(
        'rev-parse',
        '--path-format=absolute',
        '--show-toplevel',
        '--absolute-git-dir',
        '--git-common-dir',
      );
      const [top, dir, common, end, ...extra] = roots.split(/\r?\n/);
      const gitDir = win32.join(base, '.git');
      if (
        !top ||
        !dir ||
        !common ||
        end !== '' ||
        extra.length ||
        !samePath(top, base) ||
        !samePath(dir, gitDir) ||
        !samePath(common, gitDir)
      )
        return null;
      const line = await git('rev-parse', '--verify', 'HEAD');
      const head = line.replace(/\r?\n$/, '');
      return line !== head && OID.test(head) ? head : null;
    }
    const head = await readHead();
    if (!head || !/^commit\r?\n$/.test(await git('cat-file', '-t', head))) return null;
    const entries = parseTree(await git('ls-tree', '-zl', head, '--', ...names), names, head.length);
    if (!entries) return null;
    if (verifyWorktree && !(await indexMatches(run, base, entries))) return null;
    const verify = verifyWorktree
      ? await prepareWorkingCheck(run, base, names, FILE_LIMIT, TOTAL_LIMIT)
      : undefined;
    const files = new Map<string, string>();
    const blobs = new Map<string, string>();
    for (const [name, { oid, size }] of entries) {
      const text = await git('cat-file', 'blob', oid);
      if (!validBlob(text, oid, size)) return null;
      files.set(name, text);
      blobs.set(name, oid);
    }
    const workingHashes = await verify?.(files);
    if (!(await localRepository(base)) || (await readHead()) !== head) return null;
    if (verifyWorktree && !(await indexMatches(run, base, entries))) return null;
    return workingHashes ? { head, files, blobs, workingHashes } : { head, files, blobs };
  } catch {
    return null;
  }
}
