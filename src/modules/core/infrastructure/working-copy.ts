// RF-PROJ-010/014, CT-A-07. Cotejo de solo lectura, interno a readGitSnapshot.
// La ruta canónica y el consentimiento se comprueban en main. Solo se devuelven huellas.
import { createHash } from 'node:crypto';
import { constants, type BigIntStats } from 'node:fs';
import { access, lstat, open, realpath } from 'node:fs/promises';
import { win32 } from 'node:path';
import { PathGuard, isWithin } from '../../sentinel/public';
import type { GitRunner } from './git-service';

function requireSafe(ok: unknown): asserts ok {
  if (!ok) throw new Error('No se pudo comprobar la copia de trabajo.');
}

function identity(s: BigIntStats) {
  return [s.dev, s.ino, s.birthtimeNs, s.ctimeNs, s.mtimeNs, s.nlink, s.size, s.mode].join('/');
}

async function inspect(path: string, kind: 'directory' | 'file' | 'rule' | 'absent', optional = false) {
  let stat: BigIntStats;
  try {
    stat = await lstat(path, { bigint: true });
  } catch (error) {
    if (optional && error instanceof Error && 'code' in error && error.code === 'ENOENT') return;
    throw error;
  }
  requireSafe(kind !== 'absent' && !stat.isSymbolicLink() && stat.ino > 0n);
  requireSafe(kind === 'directory' ? stat.isDirectory() : stat.isFile() && stat.nlink === 1n);
  requireSafe((await realpath(path)) === path);
  if (kind === 'rule') {
    requireSafe(stat.size <= 65536n);
    await access(path, constants.R_OK);
  }
  return stat;
}

async function metadata(root: string, names: readonly string[], maxFile: number, maxTotal: number) {
  const directories = new Set<string>([root]);
  const stamps = new Map<string, string>();
  const record = async (p: string, kind: Parameters<typeof inspect>[1], optional = false) => {
    const s = await inspect(p, kind, optional);
    if (s) stamps.set(p, identity(s));
    return s;
  };
  await record(root, 'directory');
  const git = win32.join(root, '.git');
  await record(git, 'directory');
  const info = win32.join(git, 'info');
  if (await record(info, 'directory', true)) await record(win32.join(info, 'exclude'), 'rule', true);
  let bytes = 0;
  const files = new Map<string, BigIntStats>();
  for (const name of names) {
    const parts = name.split('/');
    requireSafe(parts.length <= 16 && PathGuard.isReviewPath(name));
    const target = win32.join(root, name);
    requireSafe(isWithin(root, target) && !PathGuard.checkSyntax(target));
    let parent = root;
    for (const segment of parts.slice(0, -1)) {
      parent = win32.join(parent, segment);
      if (directories.has(parent)) continue;
      await record(parent, 'directory');
      await record(win32.join(parent, '.git'), 'absent', true);
      directories.add(parent);
    }
    const s = await record(target, 'file');
    requireSafe(s && s.size <= BigInt(maxFile));
    bytes += Number(s.size);
    requireSafe(bytes <= maxTotal);
    files.set(name, s);
  }
  for (const dir of directories) await record(win32.join(dir, '.gitignore'), 'rule', true);
  return { files, stamp: JSON.stringify([...stamps]) };
}

async function checkIgnore(run: GitRunner, root: string, names: readonly string[]) {
  // Solo reglas de este repositorio. --no-index comprueba también archivos ya versionados.
  // Las excepciones con ! también cambian al ignorar mayúsculas. Exigir ambas interpretaciones.
  for (const ignoreCase of ['false', 'true']) {
    const result = await run([
      '--no-pager',
      '--no-replace-objects',
      '-c',
      'core.ignoreCase=' + ignoreCase,
      '-c',
      'core.excludesFile=',
      '-C',
      root,
      'check-ignore',
      '--no-index',
      '--',
      ...names,
    ]);
    requireSafe(result.code === 1 && !result.error && !result.diagnostic && result.stdout === '');
  }
}

function matches(bytes: Buffer, base: string) {
  if (bytes.equals(Buffer.from(base))) return true;
  // Git puede haber convertido todos los finales de línea al extraer la copia.
  const lf = base.replaceAll('\r\n', '\n');
  const crlf = lf.replaceAll('\n', '\r\n');
  return (base === lf && bytes.equals(Buffer.from(crlf))) || (base === crlf && bytes.equals(Buffer.from(lf)));
}

async function compare(path: string, expected: BigIntStats, base: string) {
  const stamp = identity(expected);
  const current = await inspect(path, 'file');
  requireSafe(current && identity(current) === stamp);
  const handle = await open(path, 'r');
  try {
    requireSafe(identity(await handle.stat({ bigint: true })) === stamp && (await realpath(path)) === path);
    // Evitar readFile: un cambio de tamaño después de stat no debe permitir una lectura ilimitada.
    const size = Number(expected.size);
    const bytes = Buffer.alloc(size + 1);
    let offset = 0;
    while (offset < bytes.length) {
      const { bytesRead } = await handle.read(bytes, offset, bytes.length - offset, offset);
      if (!bytesRead) break;
      offset += bytesRead;
    }
    requireSafe(offset === size && identity(await handle.stat({ bigint: true })) === stamp);
    const raw = bytes.subarray(0, offset);
    requireSafe(matches(raw, base));
    return createHash('sha256').update(raw).digest('hex');
  } finally {
    await handle.close();
  }
}

export async function prepareWorkingCheck(
  run: GitRunner,
  root: string,
  names: readonly string[],
  maxFile: number,
  maxTotal: number,
) {
  const probe = () => metadata(root, names, maxFile, maxTotal);
  const first = await probe();
  await checkIgnore(run, root, names);
  return async (files: ReadonlyMap<string, string>) => {
    requireSafe((await probe()).stamp === first.stamp);
    const hashes = new Map<string, string>();
    for (const [name, stat] of first.files) {
      const text = files.get(name);
      requireSafe(text !== undefined);
      hashes.set(name, await compare(win32.join(root, name), stat, text));
    }
    requireSafe((await probe()).stamp === first.stamp);
    return hashes;
  };
}
