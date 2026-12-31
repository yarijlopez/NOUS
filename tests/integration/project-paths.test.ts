// RF-PROJ-002, RF-PROJ-003. Identidad en disco con directorios y junctions reales de Windows.
import { mkdir, mkdtemp, rename, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProjectRegistry, type ProjectRegistryDeps } from '../../src/modules/core/public';
import { PathGuard } from '../../src/modules/sentinel/public';
import { memoryProjectRepository } from '../support/memory-fakes';

let root: string;
let a: string;
let b: string;
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'nous-identidad-'));
  a = join(root, 'Proyecto Á');
  b = join(root, 'Proyecto B');
  await mkdir(a);
  await mkdir(b);
});
afterEach(async () => rm(root, { recursive: true, force: true }));

async function redirect() {
  await rename(a, join(root, 'original'));
  await symlink(b, a, 'junction');
}

function setup() {
  const guard = new PathGuard({ protectedRoots: [], protectedExact: [] });
  const repo = memoryProjectRepository();
  const audit = vi.fn(async () => {});
  const detectGit = vi.fn<ProjectRegistryDeps['detectGit']>().mockResolvedValue({ kind: 'sin_repositorio' });
  const record = vi.spyOn(repo, 'recordGitDetection');
  let next = 0;
  const registry = new ProjectRegistry({
    repo,
    canonicalDirectory: (dir) => guard.canonicalDirectory(dir),
    detectGit,
    audit,
    ids: { newId: () => String(++next) },
    clock: { now: () => 0 },
  });
  return { registry, detectGit, record, audit };
}

describe('Identidad del proyecto al consultar Git', () => {
  it('[RF-PROJ-002] [RF-PROJ-003] si A ahora apunta a B, no consulta ni guarda el Git de B como propio de A', async () => {
    const { registry, detectGit, record } = setup();
    const first = await registry.register(a, 'registro-a');
    const second = await registry.register(b, 'registro-b');
    if (!first.ok || !second.ok) throw new Error('No se registraron los proyectos de prueba.');
    detectGit.mockClear();
    record.mockClear();
    await redirect();
    const result = await registry.git(first.value.project.id, 'consulta');
    expect(result).toMatchObject({ ok: false, error: { code: 'E-DISK', correlationId: 'consulta' } });
    expect(detectGit).not.toHaveBeenCalled();
    expect(record).not.toHaveBeenCalled();
    // El alias se puede elegir de nuevo. Como ahora resuelve a B, abre el registro existente de B.
    const alias = await registry.register(a, 'registro-alias');
    expect(alias.ok && alias.value.project.id).toBe(second.value.project.id);
    expect(detectGit).toHaveBeenCalledExactlyOnceWith(second.value.project.path);
    expect(await registry.list()).toHaveLength(2);
  });

  it('[RF-PROJ-002] [RF-PROJ-003] si cambia la ruta durante el registro, conserva el alta sin consultar Git', async () => {
    const { registry, detectGit, record, audit } = setup();
    audit.mockImplementationOnce(redirect);
    const result = await registry.register(a, 'alta');
    expect(result).toMatchObject({ ok: true, value: { outcome: 'nuevo', project: { gitCheckedAt: null } } });
    expect(detectGit).not.toHaveBeenCalled();
    expect(record).not.toHaveBeenCalled();
  });

  it('[RF-PROJ-002] [RF-PROJ-003] descarta el resultado si cambia la carpeta mientras Git está en curso', async () => {
    const { registry, detectGit, record } = setup();
    const first = await registry.register(a, 'alta');
    if (!first.ok) throw new Error('No se registró el proyecto de prueba.');
    record.mockClear();
    detectGit.mockImplementationOnce(async () => {
      await redirect();
      return { kind: 'sin_repositorio' };
    });
    const result = await registry.git(first.value.project.id, 'consulta');
    expect(result).toMatchObject({ ok: false, error: { code: 'E-DISK' } });
    expect(record).not.toHaveBeenCalled();
  });
});
