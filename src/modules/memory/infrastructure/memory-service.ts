// Apertura de Memory (ARCHITECTURE §16.2, §16.4 y §16.5): marca en disco, esquema de pruebas, migración con el rol
// de migración (solo `dev` y `test` en M0), salvaguarda con el rol de ejecución, versión del esquema y latido.
import type pg from 'pg';
import { fail, ok, type Result } from '../../../shared/kernel/result';
import type { EnvironmentName, GuardDiscrepancy } from '../domain/environment';
import type {
  AgentRepository,
  AuditRepository,
  ProjectRepository,
  RunRepository,
  SettingsRepository,
} from '../application/ports';
import { readDiskMark } from './disk-mark';
import { createPool } from './postgres/connection';
import { loadMigrations, readAppliedMigrations, type MigrationFile } from './postgres/migrations';
import { createTestSchema, migrateWithGuard, verifyPool, type GuardContext } from './postgres/operations';
import {
  createAgentRepository,
  createAuditRepository,
  createDrizzle,
  createProjectRepository,
  createRunRepository,
  createSettingsRepository,
} from './postgres/repositories';

export interface MemoryConfig {
  readonly environment: EnvironmentName;
  readonly environmentRoot: string;
  readonly schema: string;
  readonly migrationsDir: string;
  readonly appVersion: string;
  readonly runtimePassword: () => Promise<string>;
  /** Solo se pide si hay que crear el esquema de pruebas o migrar. */
  readonly migratorPassword: () => Promise<string>;
  readonly correlationId: string;
  readonly portOverride?: number;
}

export interface SchemaInfo {
  readonly current: number;
  readonly known: number;
  readonly appliedNow: readonly string[];
}

export interface MemoryHandle {
  readonly projects: ProjectRepository;
  readonly settings: SettingsRepository;
  readonly agents: AgentRepository;
  readonly runs: RunRepository;
  readonly audit: AuditRepository;
  readonly schemaInfo: SchemaInfo;
  ping(): Promise<boolean>;
  close(): Promise<void>;
}

export type MemoryOpenError =
  | { readonly kind: 'guard'; readonly discrepancies: readonly GuardDiscrepancy[] }
  | { readonly kind: 'sin_conexion' }
  | { readonly kind: 'autenticacion' }
  | { readonly kind: 'esquema'; readonly detail: string };

function classify(e: unknown): 'sin_conexion' | 'autenticacion' | 'otro' {
  const code = (e as { code?: string } | null)?.code;
  if (code === 'ECONNREFUSED' || code === 'ETIMEDOUT' || code === 'ENOTFOUND' || code === '57P03')
    return 'sin_conexion';
  if (code === '28P01' || code === '28000') return 'autenticacion';
  if (e instanceof Error && /timeout/i.test(e.message)) return 'sin_conexion';
  return 'otro';
}

const PG_ERROR: Record<'sin_conexion' | 'autenticacion', string> = {
  sin_conexion: 'PostgreSQL no está disponible en 127.0.0.1:5432.',
  autenticacion: 'PostgreSQL rechazó las credenciales del entorno. Vuelve a aprovisionarlas.',
};

/**
 * Abre Memory. Nunca migra ni escribe si EnvironmentGuard encuentra una discrepancia.
 * Los mensajes de error no contienen credenciales ni rutas completas.
 */
export async function openMemory(cfg: MemoryConfig): Promise<Result<MemoryHandle>> {
  const disk = await readDiskMark(cfg.environmentRoot);
  const ctx: GuardContext = { configured: cfg.environment, disk };
  const common = {
    environment: cfg.environment,
    schema: cfg.schema,
    ...(cfg.portOverride !== undefined ? { portOverride: cfg.portOverride } : {}),
  };
  let files: MigrationFile[];
  try {
    files = await loadMigrations(cfg.migrationsDir);
  } catch {
    return fail('E-CONFIG', 'No se pudieron leer las migraciones de la aplicación.', cfg.correlationId);
  }

  const appliedNow: string[] = [];
  if (cfg.environment === 'dev' || cfg.environment === 'test') {
    const migrator = createPool({
      ...common,
      schema: cfg.schema,
      role: 'migracion',
      password: cfg.migratorPassword,
    });
    try {
      if (cfg.environment === 'test') {
        const created = await createTestSchema(migrator, ctx, cfg.schema, cfg.correlationId);
        if (!created.ok) return created;
      }
      const migrated = await migrateWithGuard(migrator, ctx, files, cfg.appVersion, cfg.correlationId);
      if (!migrated.ok) return migrated;
      const outcome = migrated.value;
      if (outcome.kind === 'esquema_mas_nuevo')
        return fail(
          'E-CONFIG',
          'El esquema de la base es más nuevo que esta versión de NOUS.',
          cfg.correlationId,
        );
      if (outcome.kind === 'deriva')
        return fail(
          'E-INTEGRITY',
          `La migración aplicada ${outcome.version} no coincide con la conocida.`,
          cfg.correlationId,
        );
      if (outcome.kind === 'rechazada')
        return fail('E-INTEGRITY', 'Hay migraciones que no superan la revisión estática.', cfg.correlationId);
      appliedNow.push(...outcome.applied.map((a) => a.name));
    } catch (e) {
      const k = classify(e);
      return fail(
        k === 'otro' ? 'E-DB' : k === 'autenticacion' ? 'E-AUTH' : 'E-DB',
        k === 'otro' ? 'No se pudo preparar el esquema de la base.' : PG_ERROR[k],
        cfg.correlationId,
      );
    } finally {
      await migrator.end().catch(() => undefined);
    }
  }

  const pool: pg.Pool = createPool({ ...common, role: 'ejecucion', password: cfg.runtimePassword });
  try {
    const guard = await verifyPool(pool, 'arranque', 'ejecucion', ctx, cfg.correlationId);
    if (!guard.ok) {
      await pool.end().catch(() => undefined);
      return guard;
    }
    const client = await pool.connect();
    let current = 0;
    try {
      current = (await readAppliedMigrations(client))?.at(-1)?.version ?? 0;
    } finally {
      client.release();
    }
    if (current !== files.length) {
      await pool.end().catch(() => undefined);
      return fail(
        'E-CONFIG',
        current < files.length
          ? 'El esquema de la base no está al día; ejecuta las migraciones.'
          : 'El esquema de la base es más nuevo que esta versión de NOUS.',
        cfg.correlationId,
      );
    }
  } catch (e) {
    await pool.end().catch(() => undefined);
    const k = classify(e);
    return fail(
      k === 'autenticacion' ? 'E-AUTH' : 'E-DB',
      k === 'otro' ? 'No se pudo abrir la base de datos.' : PG_ERROR[k],
      cfg.correlationId,
    );
  }

  const db = createDrizzle(pool);
  let closed = false;
  return ok({
    projects: createProjectRepository(db),
    settings: createSettingsRepository(db),
    agents: createAgentRepository(db),
    runs: createRunRepository(db),
    audit: createAuditRepository(db),
    schemaInfo: { current: files.length, known: files.length, appliedNow },
    async ping() {
      if (closed) return false;
      try {
        await pool.query('SELECT 1');
        return true;
      } catch {
        return false;
      }
    },
    async close() {
      if (closed) return;
      closed = true;
      await pool.end();
    },
  });
}
