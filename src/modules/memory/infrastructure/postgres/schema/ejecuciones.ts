// Tareas, ejecuciones, transiciones y auditoría (DOMAIN_MODEL §11.4.3 y §11.4.7). Incrementos M0.5 y M0.7.
import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { MODES_SQL, RUN_STATES_SQL, sha256, tstz } from './common';
import { projects } from './memoria';

export const tasks = pgTable(
  'tasks',
  {
    id: uuid('id').primaryKey(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'restrict', onUpdate: 'no action' }),
    description: text('description').notNull(),
    mode: text('mode').notNull(),
    requestedParticipants: jsonb('requested_participants').notNull(),
    constraints: jsonb('constraints').notNull(),
    successCriteria: jsonb('success_criteria'),
    effectiveBudget: jsonb('effective_budget').notNull(),
    simulated: boolean('simulated').notNull().default(false),
    createdVia: text('created_via').notNull(),
    createdAt: tstz('created_at').notNull().defaultNow(),
  },
  (t) => [
    check('tasks_mode', sql`${t.mode} IN (${MODES_SQL})`),
    check('tasks_created_via', sql`${t.createdVia} IN ('usuaria_ipc','prueba','demostracion')`),
    check('tasks_demo_is_simulated', sql`${t.createdVia} <> 'demostracion' OR ${t.simulated}`),
    index('tasks_project_created_idx').on(t.projectId, t.createdAt.desc()),
  ],
);

export const runs = pgTable(
  'runs',
  {
    id: uuid('id').primaryKey(),
    taskId: uuid('task_id')
      .notNull()
      .references(() => tasks.id, { onDelete: 'restrict', onUpdate: 'no action' }),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'restrict', onUpdate: 'no action' }),
    mode: text('mode').notNull(),
    state: text('state').notNull(),
    stateReason: text('state_reason'),
    simulated: boolean('simulated').notNull().default(false),
    planTemplate: text('plan_template'),
    queueReason: text('queue_reason'),
    queuedAt: tstz('queued_at'),
    startedAt: tstz('started_at'),
    endedAt: tstz('ended_at'),
    lastEventSeq: bigint('last_event_seq', { mode: 'number' }).notNull().default(0),
    verificationStatus: text('verification_status').notNull(),
    verifiedAt: tstz('verified_at'),
    pinned: boolean('pinned').notNull().default(false),
    rowVersion: integer('row_version').notNull().default(0),
    createdAt: tstz('created_at').notNull().defaultNow(),
    updatedAt: tstz('updated_at').notNull(),
  },
  (t) => [
    check('runs_mode', sql`${t.mode} IN (${MODES_SQL})`),
    check('runs_state', sql`${t.state} IN (${RUN_STATES_SQL})`),
    check(
      'runs_verification_status',
      sql`${t.verificationStatus} IN ('no_aplica','pendiente','superada','fallida')`,
    ),
    check(
      'runs_terminal_ended',
      sql`(${t.state} IN ('completada','rechazada','cancelada','fallida')) = (${t.endedAt} IS NOT NULL)`,
    ),
    // En M1 se añade la condición sobre `result_approval_id` al crear esa columna (DOMAIN_MODEL §11.4).
    check(
      'runs_verified_coherence',
      sql`${t.verifiedAt} IS NULL OR (${t.state} = 'completada' AND ${t.verificationStatus} IN ('superada','no_aplica') AND NOT ${t.simulated})`,
    ),
    index('runs_project_created_idx').on(t.projectId, t.createdAt.desc()),
    index('runs_task_idx').on(t.taskId),
    index('runs_recovery_idx')
      .on(t.state)
      .where(
        sql`${t.state} IN ('borrador','en_cola','preparando_contexto','en_ejecucion','esperando_aprobacion','aplicando_cambios','cancelando')`,
      ),
    index('runs_project_verified_idx')
      .on(t.projectId, t.verifiedAt)
      .where(sql`${t.verifiedAt} IS NOT NULL`),
  ],
);

export const runTransitions = pgTable(
  'run_transitions',
  {
    runId: uuid('run_id')
      .notNull()
      .references(() => runs.id, { onDelete: 'restrict', onUpdate: 'no action' }),
    seq: integer('seq').notNull(),
    fromState: text('from_state'),
    toState: text('to_state').notNull(),
    eventType: text('event_type').notNull(),
    cause: text('cause').notNull(),
    actor: text('actor').notNull(),
    actorRef: text('actor_ref'),
    at: tstz('at').notNull(),
  },
  (t) => [
    primaryKey({ name: 'run_transitions_pk', columns: [t.runId, t.seq] }),
    check('run_transitions_to_state', sql`${t.toState} IN (${RUN_STATES_SQL})`),
    check('run_transitions_from_state', sql`${t.fromState} IS NULL OR ${t.fromState} IN (${RUN_STATES_SQL})`),
    check('run_transitions_actor', sql`${t.actor} IN ('usuaria','sistema','agente','recuperacion')`),
    check('run_transitions_seq_positive', sql`${t.seq} >= 1`),
  ],
);

export const auditLog = pgTable(
  'audit_log',
  {
    seq: bigint('seq', { mode: 'number' }).primaryKey().generatedByDefaultAsIdentity(),
    at: tstz('at').notNull(),
    actor: text('actor').notNull(),
    actorRef: text('actor_ref'),
    action: text('action').notNull(),
    projectRef: uuid('project_ref'),
    objectKind: text('object_kind'),
    objectRef: text('object_ref'),
    details: jsonb('details').notNull(),
    prevHash: sha256('prev_hash'),
    hash: sha256('hash').notNull(),
  },
  (t) => [
    check('audit_log_actor', sql`${t.actor} IN ('usuaria','sistema','planificador','agente')`),
    check('audit_log_chain_start', sql`(${t.seq} = 1) = (${t.prevHash} IS NULL)`),
    unique('audit_log_hash_uq').on(t.hash),
    index('audit_log_at_idx').on(t.at),
    index('audit_log_project_at_idx').on(t.projectRef, t.at),
    index('audit_log_action_at_idx').on(t.action, t.at),
  ],
);
