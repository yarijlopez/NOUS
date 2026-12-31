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
          content: { ...content, title: 'Configuración ' + String(i) },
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
});
