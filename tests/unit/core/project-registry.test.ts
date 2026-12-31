import { describe, expect, it } from 'vitest';
import { ProjectRegistry } from '../../../src/modules/core/public';
import type { AuditRecordInput } from '../../../src/modules/sentinel/public';
import { memoryProjectRepository } from '../../support/memory-fakes';

let n = 0;
const uuid = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;

function setup() {
  const repo = memoryProjectRepository();
  const audit: AuditRecordInput[] = [];
  const registry = new ProjectRegistry({
    repo,
    canonicalDirectory: (p) =>
      Promise.resolve(
        p.startsWith('C:\\proyectos\\')
          ? {
              ok: true as const,
              value: {
                canonical: p.replace(/\\+$/, ''),
                key: p.replace(/\\+$/, '').toLowerCase(),
                baseName: p.replace(/\\+$/, '').split('\\').at(-1) ?? '',
              },
            }
          : { ok: false as const, problem: 'ruta_protegida' as const },
      ),
    detectGit: () => Promise.resolve({ kind: 'sin_repositorio' }),
    audit: (e) => Promise.resolve(audit.push(e)),
    ids: { newId: uuid },
    clock: { now: () => 0 },
  });
  return { repo, audit, registry };
}

describe('ProjectRegistry', () => {
  it('[RF-PROJ-001] [RF-PROJ-002] registra una carpeta una sola vez, sin distinguir mayúsculas', async () => {
    const { registry, audit } = setup();
    const a = await registry.register('C:\\proyectos\\Alfa', 'c');
    const b = await registry.register('C:\\PROYECTOS\\alfa\\'.replace('PROYECTOS', 'proyectos'), 'c');
    expect(a.ok && a.value.outcome).toBe('nuevo');
    expect(b.ok && b.value.outcome).toBe('existente');
    expect((await registry.list()).map((p) => p.name)).toEqual(['Alfa']);
    expect(audit.map((x) => x.action)).toEqual(['proyecto.registrado']);
  });

  it('[RF-PROJ-001] rechaza rutas protegidas con un motivo comprensible', async () => {
    const { registry } = setup();
    const r = await registry.register('C:\\Windows', 'c');
    expect(!r.ok && r.error.code).toBe('E-VALIDATION');
  });

  it('[RF-PROJ-016] desregistra sin borrar, conserva el historial y permite reactivarlo', async () => {
    const { registry, repo } = setup();
    const a = await registry.register('C:\\proyectos\\Beta', 'c');
    if (!a.ok) throw new Error('no registró');
    repo.runCounts.set(a.value.project.id, 3);
    const u = await registry.unregister(a.value.project.id, 'c');
    expect(u.ok && u.value.conservedRuns).toBe(3);
    expect(await registry.list()).toEqual([]);
    const back = await registry.register('C:\\proyectos\\Beta', 'c');
    expect(back.ok && back.value.outcome).toBe('reactivado');
    expect(back.ok && back.value.project.id).toBe(a.value.project.id);
  });

  it('[RF-PROJ-016] [RN-027] el desregistro exige la versión confirmada: un cambio posterior lo rechaza y se audita', async () => {
    const { registry, audit } = setup();
    const a = await registry.register('C:\\proyectos\\Delta', 'c');
    if (!a.ok) throw new Error('no registró');
    const id = a.value.project.id;
    const shown = (await registry.forConfirmation(id))?.version;
    if (shown === undefined) throw new Error('sin versión');
    // Se renombra entre el diálogo y la orden.
    expect((await registry.rename(id, 'Otro nombre', 'c')).ok).toBe(true);
    const stale = await registry.unregister(id, 'c', shown);
    expect(!stale.ok && stale.error.code).toBe('E-CONFLICT');
    // Sin versión vinculada al token, también se rechaza.
    const unbound = await registry.unregister(id, 'c', null);
    expect(!unbound.ok && unbound.error.code).toBe('E-CONFLICT');
    expect(audit.filter((x) => x.action === 'proyecto.desregistro_rechazado').map((x) => x.details)).toEqual([
      { motivo: 'version_cambiada', version_confirmada: shown, version_actual: shown + 1 },
      { motivo: 'sin_version_confirmada', version_confirmada: null, version_actual: shown + 1 },
    ]);
    expect((await registry.list()).map((p) => p.id)).toEqual([id]);
    const current = await registry.forConfirmation(id);
    expect(current?.name).toBe('Otro nombre');
    expect((await registry.unregister(id, 'c', current?.version ?? -1)).ok).toBe(true);
  });

  it('[RF-PROJ-016] [RN-027] un cambio entre la lectura y la actualización del desregistro también se rechaza y se audita', async () => {
    const { registry, repo, audit } = setup();
    const a = await registry.register('C:\\proyectos\\Epsilon', 'c');
    if (!a.ok) throw new Error('no registró');
    const id = a.value.project.id;
    const shown = await registry.forConfirmation(id);
    // Un renombrado se adelanta entre la lectura y la actualización condicionada por versión.
    repo.unregister = async () => {
      await registry.rename(id, 'Renombrado a la vez', 'c');
      return null;
    };
    const r = await registry.unregister(id, 'c', shown?.version ?? -1);
    expect(!r.ok && r.error.code).toBe('E-CONFLICT');
    expect(audit.filter((x) => x.action === 'proyecto.desregistro_rechazado').map((x) => x.details)).toEqual([
      {
        motivo: 'cambio_concurrente',
        version_confirmada: shown?.version,
        version_leida: shown?.version,
        version_actual: (shown?.version ?? 0) + 1,
      },
    ]);
  });

  it('[RF-PROJ-001] normaliza y limita el nombre al renombrar', async () => {
    const { registry } = setup();
    const a = await registry.register('C:\\proyectos\\Gamma', 'c');
    if (!a.ok) throw new Error('no registró');
    const r = await registry.rename(a.value.project.id, '  Nuevo   nombre ', 'c');
    expect(r.ok && r.value.name).toBe('Nuevo nombre');
    expect((await registry.rename(a.value.project.id, 'x'.repeat(121), 'c')).ok).toBe(false);
    expect((await registry.rename(a.value.project.id, 'con\u0007control', 'c')).ok).toBe(false);
  });
});
