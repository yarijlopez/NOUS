// RF-PROJ-008/010/014. Se materializan los bytes aprobados, sin interpretar comandos,
// invocar filtros de Git ni intentar desplazar los bloques a otro contexto.
import { constants, type BigIntStats } from 'node:fs';
import { lstat, open, realpath, rename, unlink } from 'node:fs/promises';
import { win32 } from 'node:path';
import { isWithin, PathGuard } from '../../../modules/sentinel/public';
import type { ApplicationState, PatchCopyManifest } from '../../../shared/contracts/ipc/patch-review';
import type { PatchSource } from './patch-base';
import {
  digestCopy,
  directory,
  fileHash,
  inspectCopy,
  type CopyPlan,
  type CopyTarget,
} from './patch-copy-files';

export type ProjectTarget = { source: PatchSource; root: string };
export type ApplicationTarget = ProjectTarget & {
  stamp: string;
  active(): Promise<boolean>;
};

function check(value: unknown): asserts value {
  if (!value) throw new Error('Cambió el estado de la selección.');
}

function ownerId(s: BigIntStats) {
  return [s.dev, s.ino, s.birthtimeNs].join('/');
}

async function identity(path: string, owned?: string) {
  const s = await lstat(path, { bigint: true });
  check(s.isFile() && !s.isSymbolicLink() && s.nlink === 1n && s.ino > 0n && (await realpath(path)) === path);
  check(!owned || ownerId(s) === owned);
  return [ownerId(s), s.ctimeNs, s.mtimeNs, s.size, s.mode].join('/');
}

// UV_FS_O_EXLOCK de libuv, que Node no publica: abre sin compartir el archivo con nadie.
const EXCLUSIVE = 0x10000000;

/** Falla si Windows no dejaría sustituirlo: de solo lectura o abierto en otro programa. No lo modifica. */
async function replaceable(file: string) {
  const handle = await open(file, constants.O_RDWR | EXCLUSIVE);
  await handle.close();
}

async function canonical({ root, source }: ProjectTarget) {
  const valid = await source.guard.canonicalDirectory(root);
  check(valid.ok && valid.value.canonical === root && !source.guard.isProtected(root));
  return directory(root);
}

export async function projectIdentity(project: ProjectTarget) {
  return digestCopy((await canonical(project)) + '/' + (await directory(win32.join(project.root, '.git'))));
}

// Incluye la referencia simbólica. Cambiar a otra rama con el mismo commit invalida el permiso.
export async function applicationStamp(project: ProjectTarget) {
  const git = win32.join(project.root, '.git');
  return digestCopy(
    [
      await projectIdentity(project),
      await fileHash(win32.join(git, 'HEAD')),
      await identity(win32.join(git, 'index')),
    ].join('/'),
  );
}

async function checkedPath(project: ProjectTarget, name: string) {
  const { root, source } = project;
  const parts = name.split('/');
  check(PathGuard.isReviewPath(name) && parts.length <= 16);
  const file = win32.join(root, name);
  check(!PathGuard.checkSyntax(file) && isWithin(root, file) && !source.guard.isProtected(file));
  let parent = root;
  const stamps = [await canonical(project)];
  for (const segment of parts.slice(0, -1)) {
    parent = win32.join(parent, segment);
    stamps.push(await directory(parent));
    try {
      await lstat(win32.join(parent, '.git'));
      throw new Error('Repositorio anidado.');
    } catch (err) {
      check(err instanceof Error && 'code' in err && err.code === 'ENOENT');
    }
  }
  return { file, parent, stamp: stamps.join('/') };
}

export async function classifyApplication(
  project: ProjectTarget,
  manifest: PatchCopyManifest,
): Promise<ApplicationState> {
  const files: ApplicationState['files'] = [];
  for (const { path, before, after } of manifest.files) {
    let hash: string | undefined;
    try {
      const target = await checkedPath(project, path);
      hash = await fileHash(target.file);
      check((await checkedPath(project, path)).stamp === target.stamp);
    } catch {
      hash = undefined;
    }
    files.push({ path, state: hash === before ? 'previa' : hash === after ? 'aplicada' : 'conflicto' });
  }
  const status = files.some((f) => f.state === 'conflicto')
    ? 'conflicto'
    : files.every((f) => f.state === 'previa')
      ? 'previa'
      : files.every((f) => f.state === 'aplicada')
        ? 'aplicada'
        : 'parcial';
  return { status, files };
}

export async function writeSelection(
  project: ApplicationTarget,
  plan: CopyPlan,
  backup: CopyTarget,
  authorized: () => boolean,
  progress: (state: ApplicationState) => Promise<void>,
) {
  const { manifest, contents } = plan;
  const { source, root, stamp } = project;
  for (const [i, selected] of manifest.files.entries()) {
    const remaining = manifest.files.slice(i);
    const changed = contents.get('despues-' + (i + 1) + '.txt');
    check(changed !== undefined && digestCopy(changed) === selected.after);
    const { file, parent, stamp: ancestors } = await checkedPath(project, selected.path);
    const before = await identity(file);
    const temp = win32.join(parent, '.nous-' + manifest.id + '-' + (i + 1) + '.tmp');
    check(isWithin(parent, temp) && !PathGuard.checkSyntax(temp) && !source.guard.isProtected(temp));
    const verify = async () => {
      check((await inspectCopy(backup, manifest)).status === 'verificada');
      if (i > 0) {
        const state = await classifyApplication(project, manifest);
        check(state.files.every((f, j) => f.state === (j < i ? 'aplicada' : 'previa')));
      }
      const snapshot = await source.snapshot(
        root,
        remaining.map((f) => f.path),
        true,
      );
      check(
        snapshot?.head === manifest.head &&
          remaining.every((f) => snapshot.workingHashes?.get(f.path) === f.before),
      );
      check((await project.active()) && (await applicationStamp(project)) === stamp);
      check((await checkedPath(project, selected.path)).stamp === ancestors);
      // Todos los pendientes, no solo este: uno bloqueado más adelante dejaría la selección a medias.
      for (const { path } of remaining) await replaceable((await checkedPath(project, path)).file);
      check((await fileHash(file)) === selected.before && (await identity(file)) === before && authorized());
    };
    await verify();
    const handle = await open(temp, 'wx', 0o600);
    let owner: string | undefined;
    let replaced = false;
    try {
      try {
        const current = await handle.stat({ bigint: true });
        check(
          current.isFile() && current.nlink === 1n && current.ino > 0n && (await realpath(temp)) === temp,
        );
        owner = ownerId(current);
        await identity(temp, owner);
        check((await checkedPath(project, selected.path)).stamp === ancestors && authorized());
        await handle.writeFile(changed, 'utf8');
        await handle.sync();
        const final = await handle.stat({ bigint: true });
        check(current.dev === final.dev && current.ino === final.ino && final.nlink === 1n);
      } finally {
        await handle.close();
      }
      const written = await identity(temp, owner);
      await verify();
      check((await fileHash(temp)) === selected.after && (await identity(temp, owner)) === written);
      check((await identity(file)) === before && authorized());
      await rename(temp, file);
      replaced = true;
      const state = await classifyApplication(project, manifest);
      await progress(state);
      check(state.files.every((f, j) => f.state === (j <= i ? 'aplicada' : 'previa')));
    } finally {
      // Nunca borrar un archivo ajeno si el temporal o sus padres fueron sustituidos.
      if (
        !replaced &&
        owner &&
        (await checkedPath(project, selected.path)).stamp === ancestors &&
        (await identity(temp, owner)) &&
        (await fileHash(temp)) === selected.after
      )
        await unlink(temp);
    }
  }
}
