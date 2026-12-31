// RF-PROJ-010, VT-08/10. El destino lo elige la usuaria, nunca el diff ni el renderer.
// Todos los nombres son internos y no ejecutables. No hay reemplazos, limpieza ni reaplicación.
import { createHash } from 'node:crypto';
import { lstat, mkdir, open, realpath } from 'node:fs/promises';
import { win32 } from 'node:path';
import { isWithin, pathKey, PathGuard } from '../../../modules/sentinel/public';
import { canonicalJson } from '../../../shared/kernel/canonical-json';
import type { PatchCopyManifest, PatchCopyReceipt } from '../../../shared/contracts/ipc/patch-review';

const MAX_BYTES = 1024 * 1024;
export const digestCopy = (value: string | Buffer) => createHash('sha256').update(value).digest('hex');
export const copyFolder = (id: string) => 'NOUS-' + id;
export type CopyTarget = { parent: string; identity: string };
export type CopyPlan = { manifest: PatchCopyManifest; contents: ReadonlyMap<string, string> };

function requireSafe(condition: unknown): asserts condition {
  if (!condition) throw new Error('Destino de la copia no válido.');
}
function absent(error: unknown) {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT';
}
export async function directory(path: string) {
  const s = await lstat(path, { bigint: true });
  requireSafe(!PathGuard.checkSyntax(path) && s.isDirectory() && !s.isSymbolicLink() && s.ino > 0n);
  requireSafe((await realpath(path)) === path);
  return digestCopy([pathKey(path), s.dev, s.ino, s.birthtimeNs].join('/'));
}

export async function checkDestination(
  guard: Pick<PathGuard, 'canonicalDirectory' | 'isProtected'>,
  parent: string,
  excluded: readonly string[],
  id: string,
  mustBeNew: boolean,
): Promise<CopyTarget> {
  requireSafe(
    !PathGuard.checkSyntax(parent) &&
      win32.normalize(parent) === parent &&
      !/[\p{Cf}\p{Zl}\p{Zp}]/u.test(parent) &&
      !parent.slice(2).includes(':'),
  );
  const canonical = await guard.canonicalDirectory(parent);
  requireSafe(canonical.ok && canonical.value.canonical === parent);
  const root = win32.join(parent, copyFolder(id));
  requireSafe(isWithin(parent, root) && !guard.isProtected(root) && !PathGuard.checkSyntax(root));
  requireSafe(!excluded.some((p) => isWithin(p, root) || isWithin(root, p)));
  for (let current = parent; current !== win32.dirname(current); current = win32.dirname(current)) {
    requireSafe(!/^(?:\.|node_modules$|secrets?$|credentials?$|psreadline$)/i.test(win32.basename(current)));
    // Tampoco escribir en repositorios locales que la usuaria aún no haya registrado.
    try {
      await lstat(win32.join(current, '.git'));
      throw new Error('El destino está dentro de un repositorio.');
    } catch (error) {
      if (!absent(error)) throw error;
    }
  }
  if (mustBeNew) {
    try {
      await lstat(root);
      throw new Error('Ya existe la carpeta de la copia.');
    } catch (error) {
      if (!absent(error)) throw error;
    }
  }
  return { parent, identity: await directory(parent) };
}

function expected(manifest: PatchCopyManifest) {
  const entries = new Map<string, string>([['seleccion.diff.txt', manifest.diff]]);
  manifest.files.forEach((file, index) => {
    entries.set('antes-' + (index + 1) + '.txt', file.before);
    entries.set('despues-' + (index + 1) + '.txt', file.after);
  });
  entries.set('indice.json', digestCopy(canonicalJson(manifest)));
  return entries;
}

export async function writeCopy(
  target: CopyTarget,
  plan: CopyPlan,
  confirm: (count: number) => Promise<void>,
  authorized: () => boolean,
) {
  const root = win32.join(target.parent, copyFolder(plan.manifest.id));
  requireSafe((await directory(target.parent)) === target.identity);
  requireSafe(authorized());
  await mkdir(root, { mode: 0o700 });
  const stamp = await directory(root);
  let count = 0;
  for (const [name, hash] of expected(plan.manifest)) {
    const value = name === 'indice.json' ? canonicalJson(plan.manifest) : plan.contents.get(name);
    requireSafe(value !== undefined && digestCopy(value) === hash && Buffer.byteLength(value) <= MAX_BYTES);
    const path = win32.join(root, name);
    requireSafe(!PathGuard.checkSyntax(path) && isWithin(root, path) && (await directory(root)) === stamp);
    requireSafe(authorized());
    const file = await open(path, 'wx', 0o600);
    try {
      const s = await file.stat({ bigint: true });
      requireSafe(
        s.isFile() && s.nlink === 1n && (await realpath(path)) === path && (await directory(root)) === stamp,
      );
      requireSafe(authorized());
      await file.writeFile(value, 'utf8');
      await file.sync();
    } finally {
      await file.close();
    }
    await confirm(++count);
  }
}

export async function fileHash(path: string) {
  requireSafe(!PathGuard.checkSyntax(path));
  const s = await lstat(path, { bigint: true });
  requireSafe(
    s.isFile() &&
      s.nlink === 1n &&
      !s.isSymbolicLink() &&
      s.ino > 0n &&
      s.size <= BigInt(MAX_BYTES) &&
      (await realpath(path)) === path,
  );
  const file = await open(path, 'r');
  try {
    const valid = async () => {
      const now = await file.stat({ bigint: true });
      requireSafe(
        s.dev === now.dev &&
          s.ino === now.ino &&
          s.size === now.size &&
          s.ctimeNs === now.ctimeNs &&
          s.mtimeNs === now.mtimeNs &&
          now.nlink === 1n,
      );
    };
    await valid();
    const bytes = Buffer.alloc(Number(s.size) + 1);
    let offset = 0;
    while (offset < bytes.length) {
      const result = await file.read(bytes, offset, bytes.length - offset, offset);
      if (!result.bytesRead) break;
      offset += result.bytesRead;
    }
    requireSafe(offset === Number(s.size) && (await realpath(path)) === path);
    await valid();
    const current = await lstat(path, { bigint: true });
    requireSafe(current.dev === s.dev && current.ino === s.ino && current.ctimeNs === s.ctimeNs);
    return digestCopy(bytes.subarray(0, offset));
  } finally {
    await file.close();
  }
}

export async function inspectCopy(
  target: CopyTarget,
  manifest: PatchCopyManifest,
): Promise<PatchCopyReceipt> {
  requireSafe((await directory(target.parent)) === target.identity);
  const root = win32.join(target.parent, copyFolder(manifest.id));
  const missing: string[] = [];
  const changed: string[] = [];
  const files = expected(manifest);
  let stamp: string;
  try {
    stamp = await directory(root);
  } catch (error) {
    if (!absent(error)) throw error;
    return { ...manifest, status: 'ausente', missing: [...files.keys()], changed };
  }
  for (const [name, hash] of files) {
    requireSafe((await directory(root)) === stamp);
    try {
      if ((await fileHash(win32.join(root, name))) !== hash) changed.push(name);
    } catch (error) {
      if (absent(error)) missing.push(name);
      else changed.push(name);
    }
  }
  requireSafe((await directory(root)) === stamp);
  const status = changed.length
    ? 'alterada'
    : missing.length === files.size
      ? 'ausente'
      : missing.length
        ? 'parcial'
        : 'verificada';
  return { ...manifest, status, missing, changed };
}
