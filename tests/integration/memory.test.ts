// Integración de Memory con PostgreSQL 17 en `nous_test` (RF-MEMORY-001, RF-MEMORY-002, RF-PROJ-006, RF-SENTINEL-011).
import { createHash, randomUUID } from 'node:crypto';
import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { ProjectRegistry } from '../../src/modules/core/public';
import { guardConnection, loadMigrations, migrateWithGuard } from '../../src/modules/memory/public';
import { readAppliedMigrations } from '../../src/modules/memory/infrastructure/postgres/migrations';
import {
  createAgentRepository,
  createAuditRepository,
  createDrizzle,
  createProjectRepository,
  createRunRepository,
  createSettingsRepository,
} from '../../src/modules/memory/infrastructure/postgres/repositories';
import {
  AuditService,
  PathGuard,
  SecretDetector,
  defaultProtectedLocations,
} from '../../src/modules/sentinel/public';
import { MIGRATIONS_DIR, openTestSchema, type TestSchema } from '../support/pg-schema';

const creds = inject('pgCredentials');
const reason = inject('pgUnavailableReason');
const sha = (t: string) => createHash('sha256').update(t, 'utf8').digest('hex');
const M0_TABLES = [
  'agents',
  'audit_log',
  'projects',
  'run_transitions',
  'runs',
  'schema_migrations',
  'settings',
  'tasks',
];

describe.skipIf(!creds)(`Memory sobre nous_test${creds ? '' : ` (omitida: ${reason})`}`, () => {
  let t: TestSchema;
  let db: ReturnType<typeof createDrizzle>;

  beforeAll(async () => {
    if (!creds) return;
    t = await openTestSchema(creds);
    db = createDrizzle(t.runtime);
  });
  afterAll(async () => {
    await t?.drop();
  });

  it('[RF-MEMORY-001] las migraciones crean exactamente las tablas de M0 (8 en el esquema + nous_meta.environment)', async () => {
    const r = await t.migrator.query<{ table_name: string }>(
      'SELECT table_name FROM information_schema.tables WHERE table_schema = current_schema() ORDER BY 1',
    );
    expect(r.rows.map((x) => x.table_name)).toEqual(M0_TABLES);
    const meta = await t.migrator.query<{ n: string }>(
      "SELECT count(*)::text AS n FROM information_schema.tables WHERE table_schema = 'nous_meta'",
    );
    expect(meta.rows[0]?.n).toBe('1');
  });

  it('[RF-MEMORY-001] volver a migrar no aplica nada y las sumas coinciden (sin deriva)', async () => {
    const files = await loadMigrations(MIGRATIONS_DIR);
    const again = await migrateWithGuard(
      t.migrator,
      { configured: 'test', disk: t.disk },
      files,
      '0.0.0-it',
      'it',
    );
    expect(again.ok && again.value.kind).toBe('aplicadas');
    if (again.ok && again.value.kind === 'aplicadas') expect(again.value.applied).toEqual([]);
    const client = await t.migrator.connect();
    try {
      const applied = await readAppliedMigrations(client);
      expect(applied?.map((m) => m.sha256)).toEqual(files.map((f) => f.sha256));
    } finally {
      client.release();
    }
  });

  it('[RF-MEMORY-001] actualiza desde la versión anterior del esquema', async () => {
    if (!creds) return;
    const old = await openTestSchema(creds, 2);
    try {
      const files = await loadMigrations(MIGRATIONS_DIR);
      const up = await migrateWithGuard(
        old.migrator,
        { configured: 'test', disk: old.disk },
        files,
        '0.0.0-it',
        'it',
      );
      expect(up.ok && up.value.kind === 'aplicadas' && up.value.applied.length).toBe(1);
    } finally {
      await old.drop();
    }
  });

  it('[RNF-SEC-005] el rol de ejecución no puede migrar ni modificar la auditoría', async () => {
    const expectDenied = async (sql: string) => {
      await expect(t.runtime.query(sql)).rejects.toMatchObject({
        code: expect.stringMatching(/^(42501|P0001)$/),
      });
    };
    await expectDenied('CREATE TABLE intrusa (id int)');
    await expectDenied('UPDATE audit_log SET action = action');
    await expectDenied('DELETE FROM audit_log');
    await expectDenied('TRUNCATE audit_log');
    await expectDenied('DELETE FROM run_transitions');
    const su = await t.runtime.query<{ rolsuper: boolean; rolcreaterole: boolean }>(
      'SELECT rolsuper, rolcreaterole FROM pg_roles WHERE rolname = current_user',
    );
    expect(su.rows[0]).toEqual({ rolsuper: false, rolcreaterole: false });
  });

  it('[RF-SENTINEL-011] la cadena de auditoría se verifica y detecta una alteración hecha con privilegios de propietario', async () => {
    const audit = new AuditService({
      store: createAuditRepository(db),
      hash: sha,
      detector: new SecretDetector(),
      now: Date.now,
    });
    for (const action of ['prueba.uno', 'prueba.dos', 'prueba.tres'])
      await audit.record({ actor: 'sistema', action });
    expect((await audit.verify()).ok).toBe(true);
    // Un proceso con privilegios de propietario puede desactivar el disparador: la cadena no es inalterable,
    // pero la alteración se detecta (SECURITY: riesgo residual).
    await t.migrator.query('ALTER TABLE audit_log DISABLE TRIGGER USER');
    try {
      await t.migrator.query(
        "UPDATE audit_log SET action = 'prueba.alterada' WHERE seq = (SELECT min(seq) + 1 FROM audit_log)",
      );
    } finally {
      await t.migrator.query('ALTER TABLE audit_log ENABLE TRIGGER USER');
    }
    const v = await audit.verify();
    expect(v.ok).toBe(false);
    if (!v.ok) expect(v.reason).toBe('hash');
  });

  it('[RF-PROJ-001] [RF-PROJ-016] [RF-PROJ-006] registro, duplicado, desregistro sin borrar archivos y aislamiento', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'nous-it-proyecto-'));
    await writeFile(join(dir, 'archivo.txt'), 'contenido');
    try {
      const projects = createProjectRepository(db);
      const guard = new PathGuard(defaultProtectedLocations(process.env));
      const audit = new AuditService({
        store: createAuditRepository(db),
        hash: sha,
        detector: new SecretDetector(),
        now: Date.now,
      });
      const registry = new ProjectRegistry({
        repo: projects,
        canonicalDirectory: (p) => guard.canonicalDirectory(p),
        detectGit: () => Promise.resolve({ kind: 'sin_repositorio' }),
        audit: (e) => audit.record(e),
        ids: { newId: randomUUID },
        clock: { now: Date.now },
      });
      const a = await registry.register(dir, 'c');
      expect(a.ok && a.value.outcome).toBe('nuevo');
      const again = await registry.register(`${dir}\\`, 'c');
      expect(again.ok && again.value.outcome).toBe('existente');
      if (!a.ok) return;
      const b = await registry.register(await mkdtemp(join(tmpdir(), 'nous-it-otro-')), 'c');
      if (!b.ok) throw new Error('no registró B');

      // Aislamiento: una ejecución de A no es visible ni modificable desde B.
      const runs = createRunRepository(db);
      const agents = createAgentRepository(db);
      const agent = await agents.upsertBySlug(
        {
          id: randomUUID(),
          slug: 'it-simulado',
          displayName: 'Simulado',
          provider: 'nous',
          adapterKind: 'simulated',
          adapterVersion: null,
          identityColor: 'agent.codex',
          identityIcon: 'hexagono',
          identityLabel: 'S',
          specialization: null,
          enabled: true,
          simulated: true,
        },
        new Date(),
      );
      const at = new Date();
      const run = await runs.createTaskAndRun(
        {
          id: randomUUID(),
          projectId: a.value.project.id,
          description: 'x',
          mode: 'manual',
          requestedParticipants: [agent.id],
          constraints: {},
          effectiveBudget: {},
          simulated: true,
          createdVia: 'prueba',
          at,
        },
        { id: randomUUID(), state: 'borrador', planTemplate: 'manual@1' },
        {
          fromState: null,
          toState: 'borrador',
          eventType: 'crear',
          cause: 'prueba',
          actor: 'usuaria',
          actorRef: null,
          at,
        },
      );
      expect(await runs.get(b.value.project.id, run.id)).toBeNull();
      expect(await runs.transitions(b.value.project.id, run.id)).toEqual([]);
      const cross = await runs.appendTransition(
        b.value.project.id,
        run.id,
        0,
        {
          fromState: 'borrador',
          toState: 'en_cola',
          eventType: 'enviar',
          cause: 'x',
          actor: 'usuaria',
          actorRef: null,
          at,
        },
        false,
      );
      expect(cross).toBeNull();
      // Control optimista: una versión obsoleta no aplica la transición.
      const stale = await runs.appendTransition(
        a.value.project.id,
        run.id,
        5,
        {
          fromState: 'borrador',
          toState: 'en_cola',
          eventType: 'enviar',
          cause: 'x',
          actor: 'usuaria',
          actorRef: null,
          at,
        },
        false,
      );
      expect(stale).toBeNull();

      const un = await registry.unregister(a.value.project.id, 'c');
      expect(un.ok && un.value.conservedRuns).toBe(1);
      expect(await readdir(dir)).toEqual(['archivo.txt']);
      const back = await registry.register(dir, 'c');
      expect(back.ok && back.value.outcome).toBe('reactivado');
      expect(back.ok && back.value.project.id).toBe(a.value.project.id);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('[RF-STUDIO-012] las preferencias globales persisten', async () => {
    const settings = createSettingsRepository(db);
    await settings.setGlobal('ui.tema', 'oscuro', 1, 'usuaria_ipc', new Date());
    await settings.setGlobal('ui.tema', 'claro', 1, 'usuaria_ipc', new Date());
    const rows = await settings.getGlobal(['ui.tema']);
    expect(rows.map((r) => r.value)).toEqual(['claro']);
  });

  it('[RF-MEMORY-001] EnvironmentGuard rechaza la base de pruebas si se configura otro entorno', async () => {
    const client = await t.runtime.connect();
    try {
      const wrong = await guardConnection(client, 'arranque', 'ejecucion', {
        configured: 'dev',
        disk: t.disk,
      });
      expect(wrong.length).toBeGreaterThan(0);
      const right = await guardConnection(client, 'arranque', 'ejecucion', {
        configured: 'test',
        disk: t.disk,
      });
      expect(right).toEqual([]);
    } finally {
      client.release();
    }
  });
});
