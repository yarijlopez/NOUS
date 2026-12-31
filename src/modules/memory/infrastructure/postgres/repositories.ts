// Repositorios de M0 sobre Drizzle (ARCHITECTURE §16.6; DOMAIN_MODEL §11.4). Consultas parametrizadas (COD-37).
import { and, asc, count, desc, eq, gt, inArray, isNull, sql } from 'drizzle-orm';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import type pg from 'pg';
import { isUuid } from '../../../../shared/kernel/ids';
import type {
  AgentRecord,
  AgentRepository,
  AuditRepository,
  AuditRow,
  NewTask,
  NewTransition,
  ProjectRecord,
  ProjectRepository,
  RunRecord,
  RunRepository,
  SettingsRepository,
  TaskRecord,
  TransitionRecord,
} from '../../application/ports';
import * as schema from './schema';
import { agents, auditLog, projects, runs, runTransitions, settings, tasks } from './schema';

export type Db = NodePgDatabase<typeof schema>;

/** Primera fila de un `RETURNING` que siempre devuelve una (inserción o actualización sin condición). */
function first<T>(rows: readonly T[]): T {
  const row = rows[0];
  if (row === undefined) throw new Error('La operación no devolvió la fila esperada');
  return row;
}

export const createDrizzle = (pool: pg.Pool): Db => drizzle(pool, { schema });

// RF-MEMORY-002. Un ámbito ausente es un error del llamador, incluso para lotes vacíos.
// En SQL «project_id = NULL» daría un resultado vacío indistinguible de un proyecto sin datos.
function requireProject(id: string): void {
  if (typeof id !== 'string' || !isUuid(id.toLowerCase()))
    throw new TypeError('Se requiere un identificador de proyecto válido.');
}

const ACTIVE_STATES = [
  'preparando_contexto',
  'en_ejecucion',
  'esperando_aprobacion',
  'aplicando_cambios',
  'cancelando',
] as const;

const toProject = (r: typeof projects.$inferSelect): ProjectRecord => ({
  id: r.id,
  name: r.name,
  canonicalPath: r.canonicalPath,
  pathKey: r.pathKey,
  status: r.status as ProjectRecord['status'],
  registeredAt: r.registeredAt,
  unregisteredAt: r.unregisteredAt,
  gitRoot: r.gitRoot,
  gitCheckedAt: r.gitCheckedAt,
  rowVersion: r.rowVersion,
});

export function createProjectRepository(db: Db): ProjectRepository {
  const one = async (rows: (typeof projects.$inferSelect)[]) => (rows[0] ? toProject(rows[0]) : null);
  return {
    async findByPathKey(pathKey) {
      return one(await db.select().from(projects).where(eq(projects.pathKey, pathKey)).limit(1));
    },
    async get(id) {
      requireProject(id);
      return one(await db.select().from(projects).where(eq(projects.id, id)).limit(1));
    },
    async listRegistered() {
      const rows = await db
        .select()
        .from(projects)
        .where(eq(projects.status, 'registrado'))
        .orderBy(asc(projects.name), asc(projects.id));
      return rows.map(toProject);
    },
    async insert(p) {
      requireProject(p.id);
      const rows = await db
        .insert(projects)
        .values({
          id: p.id,
          name: p.name,
          canonicalPath: p.canonicalPath,
          pathKey: p.pathKey,
          status: 'registrado',
          registeredAt: p.at,
          updatedAt: p.at,
        })
        .returning();
      return toProject(first(rows));
    },
    async reactivate(id, rowVersion, at) {
      requireProject(id);
      return one(
        await db
          .update(projects)
          .set({ status: 'registrado', unregisteredAt: null, rowVersion: rowVersion + 1, updatedAt: at })
          .where(and(eq(projects.id, id), eq(projects.rowVersion, rowVersion)))
          .returning(),
      );
    },
    async unregister(id, rowVersion, at) {
      requireProject(id);
      return one(
        await db
          .update(projects)
          .set({ status: 'desregistrado', unregisteredAt: at, rowVersion: rowVersion + 1, updatedAt: at })
          .where(
            and(eq(projects.id, id), eq(projects.rowVersion, rowVersion), eq(projects.status, 'registrado')),
          )
          .returning(),
      );
    },
    async rename(id, rowVersion, name, at) {
      requireProject(id);
      return one(
        await db
          .update(projects)
          .set({ name, rowVersion: rowVersion + 1, updatedAt: at })
          .where(and(eq(projects.id, id), eq(projects.rowVersion, rowVersion)))
          .returning(),
      );
    },
    async recordGitDetection(id, gitRoot, at) {
      requireProject(id);
      await db.update(projects).set({ gitRoot, gitCheckedAt: at }).where(eq(projects.id, id));
    },
    async countRuns(projectId) {
      requireProject(projectId);
      const r = await db.select({ n: count() }).from(runs).where(eq(runs.projectId, projectId));
      return Number(r[0]?.n ?? 0);
    },
  };
}

export function createSettingsRepository(db: Db): SettingsRepository {
  // Una sola sentencia INSERT … ON CONFLICT evita estados parciales entre claves relacionadas.
  const writeProject: SettingsRepository['setProjectBatch'] = async (projectId, entries, via, at) => {
    requireProject(projectId);
    if (!entries.length) return;
    if (new Set(entries.map((e) => e.key)).size !== entries.length)
      throw new Error('Claves duplicadas en la configuración del proyecto.');
    await db
      .insert(settings)
      .values(
        entries.map(({ key, value, schemaVersion }) => ({
          id: crypto.randomUUID(),
          scope: 'proyecto',
          projectId,
          key,
          value,
          schemaVersion,
          updatedVia: via,
          updatedAt: at,
        })),
      )
      .onConflictDoUpdate({
        target: [settings.scope, settings.projectId, settings.agentId, settings.key],
        set: {
          value: sql`excluded."value"`,
          schemaVersion: sql`excluded."schema_version"`,
          updatedVia: via,
          updatedAt: at,
        },
      });
  };
  const map = (r: typeof settings.$inferSelect) => ({
    key: r.key,
    value: r.value,
    schemaVersion: r.schemaVersion,
    updatedAt: r.updatedAt,
  });
  return {
    async getGlobal(keys) {
      if (keys.length === 0) return [];
      const rows = await db
        .select()
        .from(settings)
        .where(and(eq(settings.scope, 'global'), inArray(settings.key, [...keys])));
      return rows.map(map);
    },
    async setGlobal(key, value, schemaVersion, via, at) {
      await db
        .insert(settings)
        .values({
          id: crypto.randomUUID(),
          scope: 'global',
          key,
          value,
          schemaVersion,
          updatedVia: via,
          updatedAt: at,
        })
        .onConflictDoUpdate({
          target: [settings.scope, settings.projectId, settings.agentId, settings.key],
          set: { value, schemaVersion, updatedVia: via, updatedAt: at },
        });
    },
    async resetGlobal(key) {
      const r = await db
        .delete(settings)
        .where(and(eq(settings.scope, 'global'), eq(settings.key, key), isNull(settings.projectId)))
        .returning({ id: settings.id });
      return r.length > 0;
    },
    async getForProject(projectId, keys) {
      requireProject(projectId);
      if (keys.length === 0) return [];
      const rows = await db
        .select()
        .from(settings)
        .where(
          and(
            eq(settings.scope, 'proyecto'),
            eq(settings.projectId, projectId),
            inArray(settings.key, [...keys]),
          ),
        );
      return rows.map(map);
    },
    async setForProject(projectId, key, value, schemaVersion, via, at) {
      await writeProject(projectId, [{ key, value, schemaVersion }], via, at);
    },
    setProjectBatch: writeProject,
  };
}

const toAgent = (r: typeof agents.$inferSelect): AgentRecord => ({
  id: r.id,
  slug: r.slug,
  displayName: r.displayName,
  provider: r.provider,
  adapterKind: r.adapterKind,
  adapterVersion: r.adapterVersion,
  identityColor: r.identityColor,
  identityIcon: r.identityIcon,
  identityLabel: r.identityLabel,
  specialization: r.specialization,
  enabled: r.enabled,
  simulated: r.simulated,
});

export function createAgentRepository(db: Db): AgentRepository {
  return {
    async list() {
      return (await db.select().from(agents).orderBy(asc(agents.createdAt), asc(agents.slug))).map(toAgent);
    },
    async get(id) {
      const r = await db.select().from(agents).where(eq(agents.id, id)).limit(1);
      return r[0] ? toAgent(r[0]) : null;
    },
    async upsertBySlug(a, at) {
      const values = {
        slug: a.slug,
        displayName: a.displayName,
        provider: a.provider,
        adapterKind: a.adapterKind,
        adapterVersion: a.adapterVersion,
        identityColor: a.identityColor,
        identityIcon: a.identityIcon,
        identityLabel: a.identityLabel,
        specialization: a.specialization,
        enabled: a.enabled,
        simulated: a.simulated,
        disabledAt: a.enabled ? null : at,
        updatedAt: at,
      };
      const rows = await db
        .insert(agents)
        .values({ id: a.id, ...values })
        .onConflictDoUpdate({
          target: agents.slug,
          set: { ...values, rowVersion: sql`${agents.rowVersion} + 1` },
        })
        .returning();
      return toAgent(first(rows));
    },
  };
}

const toRun = (r: typeof runs.$inferSelect): RunRecord => ({
  id: r.id,
  taskId: r.taskId,
  projectId: r.projectId,
  mode: r.mode,
  state: r.state,
  stateReason: r.stateReason,
  simulated: r.simulated,
  planTemplate: r.planTemplate,
  startedAt: r.startedAt,
  endedAt: r.endedAt,
  rowVersion: r.rowVersion,
  createdAt: r.createdAt,
  updatedAt: r.updatedAt,
});

const toTransition = (r: typeof runTransitions.$inferSelect): TransitionRecord => ({
  runId: r.runId,
  seq: r.seq,
  fromState: r.fromState,
  toState: r.toState,
  eventType: r.eventType,
  cause: r.cause,
  actor: r.actor as TransitionRecord['actor'],
  actorRef: r.actorRef,
  at: r.at,
});

const toTask = (r: typeof tasks.$inferSelect): TaskRecord => ({
  id: r.id,
  projectId: r.projectId,
  description: r.description,
  mode: r.mode,
  requestedParticipants: r.requestedParticipants,
  simulated: r.simulated,
  createdVia: r.createdVia as TaskRecord['createdVia'],
  createdAt: r.createdAt,
});

export function createRunRepository(db: Db): RunRepository {
  return {
    async createTaskAndRun(task: NewTask, run, initial: NewTransition) {
      requireProject(task.projectId);
      return db.transaction(async (tx) => {
        await tx.insert(tasks).values({
          id: task.id,
          projectId: task.projectId,
          description: task.description,
          mode: task.mode,
          requestedParticipants: task.requestedParticipants,
          constraints: task.constraints,
          effectiveBudget: task.effectiveBudget,
          simulated: task.simulated,
          createdVia: task.createdVia,
          createdAt: task.at,
        });
        const rows = await tx
          .insert(runs)
          .values({
            id: run.id,
            taskId: task.id,
            projectId: task.projectId,
            mode: task.mode,
            state: run.state,
            simulated: task.simulated,
            planTemplate: run.planTemplate,
            verificationStatus: 'no_aplica',
            createdAt: task.at,
            updatedAt: task.at,
          })
          .returning();
        await tx.insert(runTransitions).values({ runId: run.id, seq: 1, ...initial });
        return toRun(first(rows));
      });
    },
    async appendTransition(projectId, runId, expectedRowVersion, t, terminal) {
      requireProject(projectId);
      return db.transaction(async (tx) => {
        const updated = await tx
          .update(runs)
          .set({
            state: t.toState,
            stateReason: t.cause,
            rowVersion: expectedRowVersion + 1,
            updatedAt: t.at,
            ...(t.toState === 'preparando_contexto'
              ? { startedAt: sql`coalesce(${runs.startedAt}, ${t.at})` }
              : {}),
            ...(terminal ? { endedAt: t.at } : {}),
          })
          .where(
            and(
              eq(runs.id, runId),
              eq(runs.projectId, projectId),
              eq(runs.rowVersion, expectedRowVersion),
              eq(runs.state, t.fromState ?? ''),
            ),
          )
          .returning();
        if (!updated[0]) return null;
        const last = await tx
          .select({ seq: runTransitions.seq })
          .from(runTransitions)
          .where(eq(runTransitions.runId, runId))
          .orderBy(desc(runTransitions.seq))
          .limit(1);
        await tx.insert(runTransitions).values({ runId, seq: (last[0]?.seq ?? 0) + 1, ...t });
        return toRun(updated[0]);
      });
    },
    async get(projectId, runId) {
      requireProject(projectId);
      const r = await db
        .select()
        .from(runs)
        .where(and(eq(runs.projectId, projectId), eq(runs.id, runId)))
        .limit(1);
      return r[0] ? toRun(r[0]) : null;
    },
    async getTask(projectId, taskId) {
      requireProject(projectId);
      const r = await db
        .select()
        .from(tasks)
        .where(and(eq(tasks.projectId, projectId), eq(tasks.id, taskId)))
        .limit(1);
      return r[0] ? toTask(r[0]) : null;
    },
    async list(projectId, limit) {
      requireProject(projectId);
      const rows = await db
        .select()
        .from(runs)
        .where(eq(runs.projectId, projectId))
        .orderBy(desc(runs.createdAt), desc(runs.id))
        .limit(Math.max(1, Math.min(limit, 200)));
      return rows.map(toRun);
    },
    async listActive(projectId) {
      requireProject(projectId);
      const rows = await db
        .select()
        .from(runs)
        .where(and(eq(runs.projectId, projectId), inArray(runs.state, [...ACTIVE_STATES])))
        .orderBy(asc(runs.createdAt));
      return rows.map(toRun);
    },
    async listActiveForRecovery() {
      const rows = await db
        .select()
        .from(runs)
        .where(inArray(runs.state, [...ACTIVE_STATES]))
        .orderBy(asc(runs.createdAt));
      return rows.map(toRun);
    },
    async transitions(projectId, runId) {
      requireProject(projectId);
      const owner = await db
        .select({ id: runs.id })
        .from(runs)
        .where(and(eq(runs.projectId, projectId), eq(runs.id, runId)))
        .limit(1);
      if (!owner[0]) return [];
      const rows = await db
        .select()
        .from(runTransitions)
        .where(eq(runTransitions.runId, runId))
        .orderBy(asc(runTransitions.seq));
      return rows.map(toTransition);
    },
  };
}

const AUDIT_LOCK = 0x4e415544; // "NAUD"

const toAudit = (r: typeof auditLog.$inferSelect): AuditRow => ({
  seq: r.seq,
  at: r.at,
  actor: r.actor as AuditRow['actor'],
  actorRef: r.actorRef,
  action: r.action,
  projectRef: r.projectRef,
  objectKind: r.objectKind,
  objectRef: r.objectRef,
  details: r.details as Record<string, unknown>,
  prevHash: r.prevHash,
  hash: r.hash,
});

export function createAuditRepository(db: Db): AuditRepository {
  return {
    async append(build) {
      return db.transaction(async (tx) => {
        // Serializa los escritores de la cadena sin privilegio de UPDATE (bloqueo consultivo de transacción).
        await tx.execute(sql`SELECT pg_advisory_xact_lock(${AUDIT_LOCK})`);
        const last = await tx
          .select({ seq: auditLog.seq, hash: auditLog.hash })
          .from(auditLog)
          .orderBy(desc(auditLog.seq))
          .limit(1);
        const row = build(last[0] ?? null);
        const inserted = await tx
          .insert(auditLog)
          .values({
            seq: row.seq,
            at: row.at,
            actor: row.actor,
            actorRef: row.actorRef,
            action: row.action,
            projectRef: row.projectRef,
            objectKind: row.objectKind,
            objectRef: row.objectRef,
            details: row.details,
            prevHash: row.prevHash,
            hash: row.hash,
          })
          .returning();
        return toAudit(first(inserted));
      });
    },
    async readChain(afterSeq, limit) {
      const rows = await db
        .select()
        .from(auditLog)
        .where(gt(auditLog.seq, afterSeq))
        .orderBy(asc(auditLog.seq))
        .limit(Math.max(1, Math.min(limit, 5000)));
      return rows.map(toAudit);
    },
    async recent(limit) {
      const rows = await db
        .select()
        .from(auditLog)
        .orderBy(desc(auditLog.seq))
        .limit(Math.max(1, Math.min(limit, 500)));
      return rows.map(toAudit);
    },
  };
}
