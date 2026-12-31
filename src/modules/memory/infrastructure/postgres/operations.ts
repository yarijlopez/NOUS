// Operaciones de Memory que exigen EnvironmentGuard: arranque, migración y esquemas de pruebas
// (ARCHITECTURE §16.4 y §16.5; DOMAIN_MODEL §11.2 y §14).
import type pg from 'pg';
import { fail, ok, type Result } from '../../../../shared/kernel/result';
import {
  evaluateEnvironment,
  roleName,
  type DiskMark,
  type EnvironmentName,
  type GuardDiscrepancy,
  type GuardPurpose,
  type RoleClass,
} from '../../domain/environment';
import { readDatabaseFacts } from './facts';
import { runMigrations, type MigrationFile, type MigrationOutcome } from './migrations';

export interface GuardContext {
  readonly configured: EnvironmentName;
  readonly disk: DiskMark | null;
}

export async function guardConnection(
  client: pg.ClientBase,
  purpose: GuardPurpose,
  roleClass: RoleClass,
  ctx: GuardContext,
): Promise<GuardDiscrepancy[]> {
  const facts = await readDatabaseFacts(client);
  return evaluateEnvironment({
    purpose,
    configured: ctx.configured,
    roleClass,
    disk: ctx.disk,
    database: facts,
  });
}

const guardFailure = <T>(d: readonly GuardDiscrepancy[], correlationId: string): Result<T> =>
  fail(
    'E-CONFIG',
    'El destino de datos no coincide con el entorno configurado. Operación detenida.',
    correlationId,
    d,
  );

/** Comprueba el entorno con una conexión del pool y la libera. */
export async function verifyPool(
  pool: pg.Pool,
  purpose: GuardPurpose,
  roleClass: RoleClass,
  ctx: GuardContext,
  correlationId: string,
): Promise<Result<void>> {
  const client = await pool.connect();
  try {
    const d = await guardConnection(client, purpose, roleClass, ctx);
    return d.length > 0 ? guardFailure(d, correlationId) : ok(undefined);
  } finally {
    client.release();
  }
}

/** Aplica las migraciones pendientes tras la salvaguarda, con el rol de migración. */
export async function migrateWithGuard(
  migratorPool: pg.Pool,
  ctx: GuardContext,
  files: readonly MigrationFile[],
  appVersion: string,
  correlationId: string,
  upTo?: number,
): Promise<Result<MigrationOutcome>> {
  const client = await migratorPool.connect();
  try {
    const d = await guardConnection(client, 'migracion', 'migracion', ctx);
    if (d.length > 0) return guardFailure(d, correlationId);
    return ok(await runMigrations(client, files, appVersion, upTo));
  } finally {
    client.release();
  }
}

export const TEST_SCHEMA_PATTERN = /^t_[a-z0-9]{6,32}$/;

/** Crea el esquema `t_<ejecución>` en nous_test y concede su uso al rol de ejecución de pruebas. */
export async function createTestSchema(
  migratorPool: pg.Pool,
  ctx: GuardContext,
  schema: string,
  correlationId: string,
): Promise<Result<void>> {
  if (!TEST_SCHEMA_PATTERN.test(schema))
    return fail('E-VALIDATION', 'Nombre de esquema de pruebas no válido.', correlationId);
  const client = await migratorPool.connect();
  try {
    const d = await guardConnection(client, 'suite_pruebas', 'migracion', ctx);
    if (d.length > 0) return guardFailure(d, correlationId);
    // En una transacción: si falla la concesión, el esquema no queda creado (revisión GIT-07, hallazgo 12).
    await client.query('BEGIN');
    try {
      await client.query(`CREATE SCHEMA IF NOT EXISTS "${schema}" AUTHORIZATION CURRENT_USER`);
      await client.query(`GRANT USAGE ON SCHEMA "${schema}" TO "${roleName('test', 'ejecucion')}"`);
      await client.query('COMMIT');
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    }
    return ok(undefined);
  } finally {
    client.release();
  }
}

/** Elimina un esquema de pruebas. Operación destructiva: solo con marca `test` verificada. */
export async function dropTestSchema(
  migratorPool: pg.Pool,
  ctx: GuardContext,
  schema: string,
  correlationId: string,
): Promise<Result<void>> {
  if (!TEST_SCHEMA_PATTERN.test(schema))
    return fail('E-VALIDATION', 'Nombre de esquema de pruebas no válido.', correlationId);
  const client = await migratorPool.connect();
  try {
    const d = await guardConnection(client, 'destructiva', 'migracion', ctx);
    if (d.length > 0) return guardFailure(d, correlationId);
    await client.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    return ok(undefined);
  } finally {
    client.release();
  }
}
