// Proyectos, agentes y configuración (DOMAIN_MODEL §11.4.1 y §11.4.2). Incremento M0.2.
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  smallint,
  text,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { tstz } from './common';

export const projects = pgTable(
  'projects',
  {
    id: uuid('id').primaryKey(),
    name: text('name').notNull(),
    canonicalPath: text('canonical_path').notNull(),
    pathKey: text('path_key').notNull(),
    status: text('status').notNull(),
    registeredAt: tstz('registered_at').notNull(),
    unregisteredAt: tstz('unregistered_at'),
    gitRoot: text('git_root'),
    gitCheckedAt: tstz('git_checked_at'),
    rowVersion: integer('row_version').notNull().default(0),
    createdAt: tstz('created_at').notNull().defaultNow(),
    updatedAt: tstz('updated_at').notNull(),
  },
  (t) => [
    check('projects_name_length', sql`length(${t.name}) BETWEEN 1 AND 200`),
    check('projects_status', sql`${t.status} IN ('registrado','desregistrado')`),
    check(
      'projects_unregistered_coherence',
      sql`(${t.status} = 'desregistrado') = (${t.unregisteredAt} IS NOT NULL)`,
    ),
    unique('projects_path_key_uq').on(t.pathKey),
    index('projects_status_name_idx').on(t.status, t.name),
  ],
);

export const agents = pgTable(
  'agents',
  {
    id: uuid('id').primaryKey(),
    slug: text('slug').notNull(),
    displayName: text('display_name').notNull(),
    provider: text('provider').notNull(),
    adapterKind: text('adapter_kind').notNull(),
    adapterVersion: text('adapter_version'),
    identityColor: text('identity_color').notNull(),
    identityIcon: text('identity_icon').notNull(),
    identityLabel: text('identity_label').notNull(),
    specialization: text('specialization'),
    enabled: boolean('enabled').notNull(),
    simulated: boolean('simulated').notNull().default(false),
    disabledAt: tstz('disabled_at'),
    rowVersion: integer('row_version').notNull().default(0),
    createdAt: tstz('created_at').notNull().defaultNow(),
    updatedAt: tstz('updated_at').notNull(),
  },
  (t) => [
    check('agents_slug_format', sql`${t.slug} ~ '^[a-z0-9][a-z0-9-]{1,40}$'`),
    check('agents_enabled_coherence', sql`${t.enabled} OR ${t.disabledAt} IS NOT NULL`),
    unique('agents_slug_uq').on(t.slug),
    uniqueIndex('agents_identity_color_real_uq')
      .on(t.identityColor)
      .where(sql`${t.enabled} AND NOT ${t.simulated}`),
  ],
);

export const settings = pgTable(
  'settings',
  {
    id: uuid('id').primaryKey(),
    scope: text('scope').notNull(),
    projectId: uuid('project_id').references(() => projects.id, {
      onDelete: 'restrict',
      onUpdate: 'no action',
    }),
    agentId: uuid('agent_id').references(() => agents.id, { onDelete: 'restrict', onUpdate: 'no action' }),
    key: text('key').notNull(),
    value: jsonb('value').notNull(),
    schemaVersion: smallint('schema_version').notNull(),
    updatedVia: text('updated_via').notNull(),
    updatedAt: tstz('updated_at').notNull(),
  },
  (t) => [
    check('settings_scope', sql`${t.scope} IN ('global','proyecto','agente','agente_proyecto')`),
    check(
      'settings_scope_coherence',
      sql`(${t.scope} = 'global' AND ${t.projectId} IS NULL AND ${t.agentId} IS NULL)
        OR (${t.scope} = 'proyecto' AND ${t.projectId} IS NOT NULL AND ${t.agentId} IS NULL)
        OR (${t.scope} = 'agente' AND ${t.projectId} IS NULL AND ${t.agentId} IS NOT NULL)
        OR (${t.scope} = 'agente_proyecto' AND ${t.projectId} IS NOT NULL AND ${t.agentId} IS NOT NULL)`,
    ),
    check('settings_updated_via', sql`${t.updatedVia} IN ('usuaria_ipc','sistema','migracion')`),
    unique('settings_scope_key_uq').on(t.scope, t.projectId, t.agentId, t.key).nullsNotDistinct(),
    index('settings_project_idx').on(t.projectId),
    index('settings_agent_idx').on(t.agentId),
  ],
);
