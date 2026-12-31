// Esquema de pruebas por archivo en `nous_test`: se crea tras EnvironmentGuard, se migra con el rol de migración y se
// elimina al terminar. Las credenciales llegan del globalSetup en memoria.
import { randomBytes } from 'node:crypto';
import { join, resolve } from 'node:path';
import type pg from 'pg';
import {
  createPool,
  createTestSchema,
  dropTestSchema,
  loadMigrations,
  migrateWithGuard,
  readDiskMark,
  type DiskMark,
} from '../../src/modules/memory/public';

export interface TestSchema {
  readonly schema: string;
  readonly disk: DiskMark | null;
  readonly runtime: pg.Pool;
  readonly migrator: pg.Pool;
  readonly admin: pg.Pool;
  drop(): Promise<void>;
}

export const MIGRATIONS_DIR = resolve(join(__dirname, '..', '..', 'db', 'migrations'));
export const testEnvironmentRoot = () => join(process.env['LOCALAPPDATA'] ?? '', 'NOUS', 'entornos', 'test');

export async function openTestSchema(
  creds: { runtime: string; migrator: string },
  upTo?: number,
): Promise<TestSchema> {
  const schema = `t_it${randomBytes(5).toString('hex')}`;
  const disk = await readDiskMark(testEnvironmentRoot());
  const ctx = { configured: 'test' as const, disk };
  const admin = createPool({
    environment: 'test',
    role: 'migracion',
    schema: 'nous',
    password: () => Promise.resolve(creds.migrator),
  });
  const created = await createTestSchema(admin, ctx, schema, 'it');
  if (!created.ok) {
    await admin.end();
    throw new Error(`No se pudo crear el esquema de pruebas: ${created.error.code}`);
  }
  const migrator = createPool({
    environment: 'test',
    role: 'migracion',
    schema,
    password: () => Promise.resolve(creds.migrator),
  });
  // Desde que el esquema existe, un fallo de la preparación lo elimina; si la limpieza también falla, se informa de
  // los dos errores, sin ocultar ninguno (revisión GIT-07, hallazgo 12).
  try {
    const files = await loadMigrations(MIGRATIONS_DIR);
    const migrated = await migrateWithGuard(migrator, ctx, files, '0.0.0-it', 'it', upTo);
    if (!migrated.ok) throw new Error(`Migración fallida: ${migrated.error.code} ${migrated.error.message}`);
  } catch (e) {
    const cleanup = await release(schema, ctx, admin, [migrator]);
    if (cleanup.length > 0)
      throw new AggregateError([e, ...cleanup], `Preparación fallida y esquema ${schema} sin limpiar`, {
        cause: e,
      });
    throw e;
  }
  const runtime = createPool({
    environment: 'test',
    role: 'ejecucion',
    schema,
    password: () => Promise.resolve(creds.runtime),
  });
  return {
    schema,
    disk,
    runtime,
    migrator,
    admin,
    async drop() {
      const errors = await release(schema, ctx, admin, [runtime, migrator]);
      if (errors.length > 0) throw new AggregateError(errors, `Limpieza incompleta del esquema ${schema}`);
    },
  };
}

/** Cierra los pools y elimina el esquema aunque falle algún paso; devuelve todos los errores. */
async function release(
  schema: string,
  ctx: Parameters<typeof dropTestSchema>[1],
  admin: pg.Pool,
  pools: readonly pg.Pool[],
): Promise<unknown[]> {
  const errors: unknown[] = [];
  for (const p of pools) await p.end().catch((e: unknown) => errors.push(e));
  try {
    const r = await dropTestSchema(admin, ctx, schema, 'it');
    if (!r.ok) errors.push(new Error(`No se pudo eliminar el esquema de pruebas ${schema}: ${r.error.code}`));
  } catch (e) {
    errors.push(e);
  }
  await admin.end().catch((e: unknown) => errors.push(e));
  return errors;
}
