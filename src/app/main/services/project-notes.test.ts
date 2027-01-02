import { describe, expect, it } from 'vitest';
import type { SettingRecord, SettingsRepository } from '../../../modules/memory/public';
import { SecretDetector } from '../../../modules/sentinel/public';
import {
  noteCommandSchema,
  notesPageSchema,
  noteSchema,
  type NoteCommand,
  type ProjectNote,
  type NotesQuery,
} from '../../../shared/contracts/ipc/notes';
import type { Result } from '../../../shared/kernel/result';
import { ProjectNotesService } from './project-notes';

const A = '32a3304c-1162-4775-8235-24ac50a833ac';
const B = 'f9e21a87-23ea-4304-b792-e4ab9fee328a';
const reference = 'a4287506-dfc7-4702-86c6-26c028aad1ef';
const at = '2026-12-31T07:00:00.000Z';
const content = {
  title: 'Base de datos',
  body: 'Usar PostgreSQL',
  context: 'Conservar la concurrencia',
  alternatives: 'Un archivo local',
  validUntil: '2026-12-31',
};
const create = { action: 'create', projectId: A, kind: 'decision', content, consultationId: null } as const;
const approve = (note: ProjectNote) =>
  ({
    action: 'approve',
    projectId: note.projectId,
    id: note.id,
    expectedVersion: note.version,
    reason: 'Revisión manual en el proyecto',
  }) as const;
const restore = (note: ProjectNote, sourceVersion = 1) =>
  ({
    ...approve(note),
    action: 'restore',
    sourceVersion,
    reason: 'Conservar la versión anterior',
  }) as const;
const revise = (note: ProjectNote, patch: Partial<typeof content> | { body: string; validUntil: null }) =>
  ({
    action: 'revise',
    id: note.id,
    projectId: note.projectId,
    expectedVersion: note.version,
    content: { ...content, ...patch },
  }) as const;
function value<T>(r: Result<T>) {
  if (!r.ok) throw new Error(r.error.code);
  return r.value;
}
function setup() {
  let id = 0;
  let day = Date.parse(at);
  const db = new Map<string, SettingRecord>();
  const seed = (p: string, k: string, v: unknown) =>
    db.set(p + k, { value: structuredClone(v), key: k, updatedAt: new Date(day), schemaVersion: 1 });
  let down = false;
  const repo: Pick<SettingsRepository, 'getForProject' | 'setForProject'> = {
    async getForProject(project, keys) {
      const all: SettingRecord[] = [];
      for (const key of keys) {
        const row = db.get(project + key);
        if (row) all.push(structuredClone(row));
      }
      return all;
    },
    async setForProject(p, key, v, schema, via) {
      expect(via).toBe('usuaria_ipc');
      expect(schema).toBe(1);
      if (down) throw new Error('motivo privado');
      seed(p, key, v);
    },
  };
  const filter = new SecretDetector();
  const service = new ProjectNotesService(repo, filter, {
    now: () => day,
    newId: () => '00000000-0000-4000-8000-' + String(++id).padStart(12, '0'),
  });
  const change = (cmd: NoteCommand) => service.change(cmd, 'corr');
  const list = (q: Partial<NotesQuery> = {}) => service.list({ projectId: A, ...q }, 'corr');
  return {
    service,
    change,
    list,
    seed,
    db,
    filter,
    expire: () => {
      day += 86400000;
    },
    disconnect: (v: boolean) => {
      down = v;
    },
  };
}

describe('Historial de notas manuales', () => {
  it('[RF-CORTEX-005] [RF-MEMORY-008] solo ofrece referencias vigentes y vuelve a comprobar la versión antes de compartir', async () => {
    const { service, change, expire } = setup();
    const pending = value(await change(create));
    const ref = { id: pending.id, version: 2 };
    const read = (project = A, version = ref.version) =>
      service.forConsultation(project, { ...ref, version }, 'corr');
    expect(value(await service.choices(A, 'corr'))).toEqual([]);
    expect((await read(A, 1)).ok).toBe(false);
    const approved = value(await change(approve(pending)));
    const visible = { ...ref, kind: create.kind, title: content.title, validUntil: content.validUntil };
    expect(value(await service.choices(A, 'corr'))).toEqual([visible]);
    expect(value(await read())).toEqual({ ...visible, body: content.body });
    expect(value(await service.choices(B, 'corr'))).toEqual([]);
    expect((await read(B)).ok).toBe(false);
    const next = value(await change(revise(approved, { body: 'Texto actualizado' })));
    expect((await read()).ok).toBe(false);
    const updated = value(await change(approve(next)));
    expect((await read()).ok).toBe(false);
    expect(value(await read(A, updated.version))?.body).toBe('Texto actualizado');
    expire();
    expect(value(await service.choices(A, 'corr'))).toEqual([]);
    expect((await read(A, updated.version)).ok).toBe(false);
  });
  it('[RF-SENTINEL-022] [RF-CORTEX-005] vuelve a filtrar las notas guardadas y permite seguir sin adjuntar ninguna', async () => {
    const { service, change, filter, disconnect } = setup();
    const note = value(await change(approve(value(await change(create)))));
    const ref = { id: note.id, version: note.version };
    filter.registerKnownSecret(content.body);
    expect((await service.choices(A, 'corr')).ok).toBe(false);
    const denied = await service.forConsultation(A, ref, 'corr');
    expect(denied.ok).toBe(false);
    expect(JSON.stringify(denied)).not.toContain(content.body);
    disconnect(true);
    expect(value(await service.forConsultation(A, undefined, 'corr'))).toBeUndefined();
  });
  it('[RF-MEMORY-002] exige proyecto y rechaza revisiones ajenas', async () => {
    const { change, list, db } = setup();
    const a = value(await change(create));
    expect(noteSchema.parse(a).state).toBe('pendiente');
    expect(value(await list({ projectId: B, state: 'todas' })).notes).toEqual([]);
    expect(await change({ ...approve(a), projectId: B })).toMatchObject({
      ok: false,
      error: { code: 'E-CONFLICT' },
    });
    expect(await list({ projectId: '' })).toMatchObject({ ok: false, error: { code: 'E-VALIDATION' } });
    expect(db.size).toBe(1);
  });
  it('[RF-MEMORY-006] usa solo referencias a consultas completadas del proyecto y conserva la procedencia al rotar el historial', async () => {
    const { change, list, seed } = setup();
    const history = { id: reference, at, providers: ['codex'], ok: true, detalle: 'no copiar' };
    const cmd = { ...create, consultationId: reference };
    seed(B, 'studio.consultas.v1', [history]);
    seed(A, 'studio.consultas.v1', [{ ...history, ok: false }]);
    expect((await change(cmd)).ok).toBe(false);
    for (const rows of [
      [{ ...history, projectId: B }],
      [{ ...history, learning: { projectId: B } }],
      [history, history],
      [{ ...history, lifecycle: { state: 'interrumpida' } }],
    ]) {
      seed(A, 'studio.consultas.v1', rows);
      expect((await change(cmd)).ok).toBe(false);
    }
    seed(A, 'studio.consultas.v1', [history]);
    const a = value(await change(cmd));
    expect(a.source).toEqual({ id: reference, at, providers: ['codex'] });
    seed(A, 'studio.consultas.v1', []);
    const result = value(await list({ state: 'todas' }));
    expect(result.sources).toEqual([]);
    expect(result.notes[0]?.source).toEqual(a.source);
    expect(JSON.stringify(result)).not.toContain('no copiar');
  });
  it('[RF-MEMORY-003] [RF-MEMORY-007] una nueva versión exige revisión y conserva las anteriores', async () => {
    const { change, list } = setup();
    const a = value(await change(create));
    expect(value(await list()).total).toBe(0);
    const accepted = value(await change(approve(a)));
    expect(accepted.state).toBe('vigente');
    expect(value(await list()).total).toBe(1);
    expect((await change(approve(a))).ok).toBe(false);
    const revised = value(
      await change({
        action: 'revise',
        projectId: A,
        id: a.id,
        expectedVersion: 2,
        content: { ...content, body: 'Versión 17' },
      }),
    );
    expect(revised.state).toBe('pendiente');
    expect(revised.revisions.slice(0, 2)).toEqual(accepted.revisions);
    expect(revised.revisions[2]).toMatchObject({
      version: 3,
      by: 'usuaria',
      content: { body: 'Versión 17' },
    });
    expect(value(await list()).total).toBe(0);
  });
  it('[RF-MEMORY-008] la vigencia incluye el último día UTC, después exige una revisión nueva', async () => {
    const { change, list, expire } = setup();
    const n = value(await change(create));
    value(await change(approve(n)));
    expire();
    expect(value(await list()).notes).toEqual([]);
    expect(value(await list({ state: 'caducada' })).notes[0]?.state).toBe('caducada');
    expect((await change({ ...create, kind: 'leccion' })).ok).toBe(false);
  });
  it('[RF-MEMORY-009] filtra el texto actual independientemente de mayúsculas y tildes y pagina sin repetir', async () => {
    const { list, change } = setup();
    for (let i = 0; i < 7; i++) {
      const n = value(
        await change({
          ...create,
          kind: 'leccion',
          content: {
            ...content,
            title: 'Configuración ' + String(i),
            body: 'Ajustar el parámetro ' + String(i),
          },
        }),
      );
      value(await change(approve(n)));
    }
    const q = { query: 'CONFiGURACION concurrencia', kind: 'leccion' } as const;
    const page = notesPageSchema.parse(value(await list(q)));
    expect(page.notes).toHaveLength(6);
    expect(page.total).toBe(7);
    expect(
      new Set([...page.notes, ...value(await list({ ...q, offset: 6 })).notes].map((n) => n.id)).size,
    ).toBe(7);
    expect(value(await list({ ...q, kind: 'decision' })).total).toBe(0);
  });
  it('[RF-MEMORY-003] el rechazo queda motivado y la nota archivada no se reactiva', async () => {
    const { change, list } = setup();
    const n = value(await change(create));
    const rejected = value(
      await change({ ...approve(n), action: 'reject', reason: 'No corresponde al proyecto' }),
    );
    expect(rejected.state).toBe('rechazada');
    expect((await change(approve(rejected))).ok).toBe(false);
    const archived = value(await change({ ...approve(rejected), action: 'archive', reason: 'Cerrada' }));
    expect(archived.state).toBe('archivada');
    expect((await change(approve(archived))).ok).toBe(false);
    expect(value(await list()).total).toBe(0);
  });
  it('[RF-SENTINEL-022] no guarda ni devuelve secretos conocidos, patrones o motivos sensibles', async () => {
    const { filter, change, db } = setup();
    const canary = 'señuelo de prueba';
    filter.registerKnownSecret(canary);
    for (const body of [
      canary,
      ['password', '"' + 'x'.repeat(600) + '"'].join('='),
      ['token', 'x'.repeat(513)].join('='),
      ['password', 'señuelo'].join('='),
      'texto\u202eoculto',
    ]) {
      const result = await change({ ...create, content: { ...content, body } });
      expect(result.ok).toBe(false);
      expect(JSON.stringify(result)).not.toContain(body);
    }
    expect(db.size).toBe(0);
    const n = value(await change(create));
    expect((await change({ ...approve(n), reason: canary })).ok).toBe(false);
    expect(JSON.stringify([...db.values()])).not.toContain(canary);
  });
  it('[RF-MEMORY-002] [RF-SENTINEL-022] una regla nueva no deja ilegibles los apuntes ya guardados', async () => {
    const { filter, list, change } = setup();
    const n = value(await change(create));
    filter.registerKnownSecret(content.body);
    expect(value(await list({ state: 'todas' })).total).toBe(1);
    expect(await change(approve(n))).toMatchObject({ ok: false, error: { code: 'E-POLICY' } });
    const clean = value(await change(revise(n, { body: 'Texto corregido' })));
    expect(value(await change({ ...approve(clean), action: 'archive' })).state).toBe('archivada');
  });
  it('[RF-MEMORY-015] rechaza propiedades de promoción, ejecución y procedencia impuesta', () => {
    for (const injected of [
      { scope: 'global' },
      { by: 'agente' },
      { source: { id: reference } },
      { prompt: 'adjuntar' },
      { state: 'vigente' },
      { content: { ...content, body: 'x'.repeat(801) } },
    ])
      expect(noteCommandSchema.safeParse({ ...create, ...injected }).success).toBe(false);
  });
  it('[RF-MEMORY-002] un registro con identidad incorrecta se bloquea sin sobreescribirlo', async () => {
    const { list, change, db, seed } = setup();
    const a = value(await change(create));
    seed(B, 'studio.notas.v1', db.get(A + 'studio.notas.v1')?.value);
    expect(await list({ projectId: B })).toMatchObject({ ok: false, error: { code: 'E-INTEGRITY' } });
    expect((await change({ ...create, projectId: B })).ok).toBe(false);
    expect(JSON.stringify(db.get(B + 'studio.notas.v1'))).toContain(a.id);
  });
  it('[RF-MEMORY-007] evita escrituras simultáneas, comunica fallo y deja reintentar a la usuaria', async () => {
    const { change, list, disconnect } = setup();
    const pending = change(create);
    expect((await change(create)).ok).toBe(false);
    const a = value(await pending);
    disconnect(true);
    const failed = await change(approve(a));
    expect(failed).toMatchObject({ ok: false, error: { code: 'E-DB' } });
    expect(JSON.stringify(failed)).not.toContain('motivo privado');
    expect(value(await list()).total).toBe(0);
    disconnect(false);
    expect(value(await change(approve(a))).state).toBe('vigente');
  });

  it('[RF-MEMORY-007] el límite de versiones reserva la revisión final y el archivo', async () => {
    const { change } = setup();
    let n = value(await change(create));
    const edit = (note: ProjectNote): NoteCommand => ({
      action: 'revise',
      projectId: A,
      id: note.id,
      expectedVersion: note.version,
      content: { ...content, context: 'Motivo ' + note.version },
    });
    for (let i = 2; i <= 10; i++) n = value(await change(edit(n)));
    expect(await change(edit(n))).toMatchObject({ ok: false, error: { code: 'E-RESOURCE' } });
    const accepted = value(await change(approve(n)));
    const archived = value(await change({ ...approve(accepted), action: 'archive', reason: 'Concluida' }));
    expect(archived.revisions).toHaveLength(12);
    expect(archived.state).toBe('archivada');
  });
  it('[RF-MEMORY-010] detecta el mismo título sin fusionar ni sustituir una decisión', async () => {
    const { change, list } = setup();
    const n = value(await change(create));
    const duplicate = { ...create, content: { ...content, title: '  BASE de DÁTOS  ' } };
    expect(await change(duplicate)).toMatchObject({ ok: false, error: { code: 'E-CONFLICT' } });
    expect(value(await list({ state: 'todas' })).notes).toEqual([n]);
  });

  it('[RF-MEMORY-007] restaura por referencia, conserva las versiones y exige otra aprobación', async () => {
    const { change, list } = setup();
    const first = value(await change(create));
    const second = value(await change(revise(first, { body: 'Usar PostgreSQL 17' })));
    const restored = value(await change(restore(second)));
    expect(restored.revisions.slice(0, -1)).toEqual(second.revisions);
    expect(restored).toMatchObject({ version: 3, state: 'pendiente' });
    expect(restored.revisions.at(-1)).toMatchObject({
      content,
      by: 'usuaria',
      action: 'restore',
      sourceVersion: 1,
      reason: restore(second).reason,
      sha256: first.revisions[0]?.sha256,
    });
    expect(restored.revisions.at(-1)?.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(value(await list()).total).toBe(0);
    const accepted = value(await change(approve(restored)));
    expect(accepted.revisions.at(-1)?.sha256).toBe(first.revisions[0]?.sha256);
    expect(value(await list()).notes[0]).toEqual(accepted);
  });
  it('[RF-MEMORY-007] impide restaurar contenido inyectado, fuentes ajenas, versiones actuales y cambios concurrentes', async () => {
    const { change, list } = setup();
    const first = value(await change(create));
    const newer = value(await change(revise(first, { body: 'Otra decisión' })));
    expect(noteCommandSchema.safeParse({ ...restore(newer), content }).success).toBe(false);
    expect(noteCommandSchema.safeParse({ ...restore(newer), sha256: '0'.repeat(64) }).success).toBe(false);
    for (const cmd of [
      restore(first),
      restore(newer, 0),
      restore(newer, 2),
      restore(newer, 9),
      { ...restore(newer), projectId: B },
      { ...restore(newer), reason: '' },
    ]) {
      expect((await change(cmd)).ok).toBe(false);
    }
    expect(value(await list({ state: 'todas' })).notes).toEqual([newer]);
    const archived = value(await change({ ...approve(newer), action: 'archive' }));
    expect((await change(restore(archived))).ok).toBe(false);
  });
  it('[RF-MEMORY-008] no recupera una versión caducada ni cambia su fecha en silencio', async () => {
    const { change, expire } = setup();
    const first = value(await change(create));
    const newer = value(await change(revise(first, { validUntil: '2027-10-01' })));
    expire();
    expect(await change(restore(newer))).toMatchObject({ ok: false, error: { code: 'E-VALIDATION' } });
  });
  it('[RF-MEMORY-007] permite recuperar notas anteriores sin huellas y detecta alteraciones posteriores', async () => {
    const { change, db, seed, list } = setup();
    const first = value(await change(create));
    const data = db.get(A + 'studio.notas.v1')?.value as ProjectNote[];
    const legacy = data[0]?.revisions[0];
    if (!legacy) throw new Error('Falta revisión de prueba');
    delete legacy.sha256;
    seed(A, 'studio.notas.v1', data);
    const next = value(await change(revise(first, { body: 'Otro contenido' })));
    value(await change(restore(next)));
    const saved = db.get(A + 'studio.notas.v1')?.value as ProjectNote[];
    const current = saved[0]?.revisions.at(-1);
    if (!current) throw new Error('Falta revisión de prueba');
    current.content.body = 'Contenido adulterado';
    seed(A, 'studio.notas.v1', saved);
    expect(await list({ state: 'todas' })).toMatchObject({ ok: false, error: { code: 'E-INTEGRITY' } });
  });
  it('[RF-MEMORY-010] evita duplicados con otro título al crear, editar o recuperar, sin eliminar notas anteriores', async () => {
    const { change, list } = setup();
    const first = value(await change(create));
    const twin = { ...create, content: { ...content, title: 'Otro nombre', body: 'usar   POSTGRESQL' } };
    expect(await change(twin)).toMatchObject({ ok: false, error: { code: 'E-CONFLICT' } });
    const newer = value(await change(revise(first, { title: 'Versión nueva', body: 'Una opción distinta' })));
    value(await change(twin));
    expect(await change(revise(newer, { title: 'No duplicar' }))).toMatchObject({
      ok: false,
      error: { code: 'E-CONFLICT' },
    });
    expect(await change(restore(newer))).toMatchObject({ ok: false, error: { code: 'E-CONFLICT' } });
    expect(value(await list({ state: 'todas' })).total).toBe(2);
    expect((await change({ ...twin, projectId: B })).ok).toBe(true);
  });
  it('[RN-012] [RF-MEMORY-008] propone revisar la vigencia solo tras aprobaciones distintas, sin escribir ni consultar a un agente', async () => {
    const { change, list, db } = setup();
    const first = value(await change({ ...create, content: { ...content, validUntil: null } }));
    const once = value(await change(approve(first)));
    expect(once.review).toBeUndefined();
    const same = value(await change(revise(once, { body: content.body, validUntil: null })));
    const twice = value(await change(approve(same)));
    expect(twice.review).toBeUndefined();
    const edited = value(await change(revise(twice, { body: 'Decisión revisada', validUntil: null })));
    expect(edited.review).toBeUndefined();
    const third = value(await change(approve(edited)));
    const before = JSON.stringify([...db]);
    expect(value(await list()).notes[0]?.review).toEqual({ versions: [4, 6] });
    expect(value(await list({ projectId: B })).total).toBe(0);
    expect(JSON.stringify([...db])).toBe(before);
    expect(before).not.toContain('"review"');
    const dated = value(await change(revise(third, { body: 'Decisión revisada', validUntil: '2027-01-15' })));
    expect(dated.state).toBe('pendiente');
    expect(value(await change(approve(dated))).review).toBeUndefined();
  });

  it('[RF-MEMORY-008] una aprobación con vigencia no cuenta para la sugerencia de revisión', async () => {
    const { change } = setup();
    const original = value(await change(create));
    const dated = value(await change(approve(original)));
    const open = value(await change(revise(dated, { body: 'Nueva pauta', validUntil: null })));
    expect(value(await change(approve(open))).review).toBeUndefined();
  });
});
