// MigrationRunner propio (ARCHITECTURE §16.5; RF-MEMORY-001; RNF-TEST-003).
// Drizzle Kit solo genera el SQL; este ejecutor aplica cada migración en su transacción con el rol de migración,
// registra versión, nombre y hash en `schema_migrations` y es el único registro de lo aplicado (no se usa la tabla
// de Drizzle). `meta/_journal.json` solo aporta el orden. Una migración destructiva exige una anotación de aprobación.
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type pg from 'pg';

export interface MigrationFile {
  readonly version: number;
  readonly name: string;
  readonly sql: string;
  readonly sha256: string;
}

export interface AppliedMigration {
  readonly version: number;
  readonly name: string;
  readonly sha256: string;
}

export const DESTRUCTIVE_APPROVAL = /^--\s*nous:destructiva-aprobada\s+\S+/m;
const DESTRUCTIVE_STATEMENT = /^(?:DROP\s|TRUNCATE\s|DELETE\s+FROM\s)/i;
const DESTRUCTIVE_ALTER =
  /^ALTER\s+TABLE\s[^;]*\b(?:DROP\s+(?:COLUMN|CONSTRAINT)\b|ALTER\s+COLUMN\s[^;]*\bTYPE\b)/i;
const QUALIFIED = /"public"\.|\bpublic\.|"nous"\.|\bnous\.(?!_)/;

export const sha256Hex = (text: string): string => createHash('sha256').update(text, 'utf8').digest('hex');

/** Normaliza los finales de línea para que el hash no dependa de la copia de trabajo. */
const normalize = (sql: string): string => sql.replace(/\r\n/g, '\n');

/** Analiza sentencia a sentencia, sin comentarios ni cuerpos `$$…$$` (un disparador BEFORE TRUNCATE no es destructivo). */
export function isDestructive(sql: string): boolean {
  const code = sql.replace(/--[^\n]*/g, '').replace(/\$\$[\s\S]*?\$\$/g, "''");
  return code
    .split(';')
    .map((statement) => statement.trim())
    .some((statement) => DESTRUCTIVE_STATEMENT.test(statement) || DESTRUCTIVE_ALTER.test(statement));
}

export interface MigrationLint {
  readonly version: number;
  readonly problem: 'calificada' | 'destructiva_sin_aprobacion';
}

/** Comprobaciones estáticas (también en CI): nombres sin calificar (AD-27) y destructivas anotadas. */
export function lintMigrations(files: readonly MigrationFile[]): MigrationLint[] {
  const out: MigrationLint[] = [];
  for (const f of files) {
    const code = f.sql.replace(/--[^\n]*/g, '');
    if (QUALIFIED.test(code)) out.push({ version: f.version, problem: 'calificada' });
    if (isDestructive(f.sql) && !DESTRUCTIVE_APPROVAL.test(f.sql))
      out.push({ version: f.version, problem: 'destructiva_sin_aprobacion' });
  }
  return out;
}

/** Carga las migraciones en el orden del diario de Drizzle Kit. Versión = índice + 1. */
export async function loadMigrations(dir: string): Promise<MigrationFile[]> {
  const journal = JSON.parse(await readFile(join(dir, 'meta', '_journal.json'), 'utf8')) as {
    entries: { idx: number; tag: string }[];
  };
  const files: MigrationFile[] = [];
  for (const entry of [...journal.entries].sort((a, b) => a.idx - b.idx)) {
    if (!/^\d{4}_[a-z0-9_]+$/.test(entry.tag)) throw new Error(`Nombre de migración no válido: ${entry.tag}`);
    const sql = normalize(await readFile(join(dir, `${entry.tag}.sql`), 'utf8'));
    files.push({ version: entry.idx + 1, name: entry.tag, sql, sha256: sha256Hex(sql) });
  }
  files.forEach((f, i) => {
    if (f.version !== i + 1) throw new Error('El diario de migraciones no es consecutivo');
  });
  return files;
}

const BOOTSTRAP = `
DO $$
BEGIN
  IF to_regtype('sha256') IS NULL OR NOT EXISTS (
       SELECT 1 FROM pg_catalog.pg_type t JOIN pg_catalog.pg_namespace n ON n.oid = t.typnamespace
        WHERE t.typname = 'sha256' AND n.nspname = current_schema()) THEN
    EXECUTE 'CREATE DOMAIN sha256 AS text CHECK (VALUE ~ ''^[0-9a-f]{64}$'')';
  END IF;
END
$$;
CREATE TABLE IF NOT EXISTS schema_migrations (
  version integer PRIMARY KEY CHECK (version >= 1),
  name text NOT NULL,
  sha256 sha256 NOT NULL,
  app_version text NOT NULL,
  applied_by text NOT NULL,
  applied_at timestamptz NOT NULL,
  duration_ms integer NOT NULL CHECK (duration_ms >= 0)
);
DO $$
DECLARE r text := (SELECT CASE environment WHEN 'verify' THEN 'nous_app_runtime'
                                            ELSE 'nous_' || environment || '_runtime' END
                     FROM nous_meta.environment WHERE id = 1);
BEGIN
  IF r IS NULL THEN RAISE EXCEPTION 'Falta la marca de entorno en nous_meta.environment'; END IF;
  EXECUTE format('GRANT SELECT ON TABLE schema_migrations TO %I', r);
END
$$;`;

export type MigrationOutcome =
  | { readonly kind: 'aplicadas'; readonly applied: readonly AppliedMigration[]; readonly current: number }
  | { readonly kind: 'esquema_mas_nuevo'; readonly current: number; readonly known: number }
  | { readonly kind: 'deriva'; readonly version: number }
  | { readonly kind: 'rechazada'; readonly lint: readonly MigrationLint[] };

const LOCK_KEY = 0x4e4f5553; // "NOUS"

export async function readAppliedMigrations(client: pg.ClientBase): Promise<AppliedMigration[] | null> {
  const present = await client.query<{ t: string | null }>(
    `SELECT to_regclass('schema_migrations')::text AS t`,
  );
  if (!present.rows[0]?.t) return null;
  const r = await client.query<AppliedMigration>(
    'SELECT version, name, sha256 FROM schema_migrations ORDER BY version',
  );
  return r.rows;
}

/**
 * Aplica las migraciones pendientes. Debe llamarse con una conexión del rol de migración, después de
 * EnvironmentGuard. `upTo` limita la versión (pruebas de actualización sobre la versión anterior).
 */
export async function runMigrations(
  client: pg.ClientBase,
  files: readonly MigrationFile[],
  appVersion: string,
  upTo: number = Number.MAX_SAFE_INTEGER,
): Promise<MigrationOutcome> {
  const lint = lintMigrations(files);
  if (lint.length > 0) return { kind: 'rechazada', lint };
  await client.query('SELECT pg_advisory_lock($1)', [LOCK_KEY]);
  try {
    await client.query('BEGIN');
    try {
      await client.query(BOOTSTRAP);
      await client.query('COMMIT');
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    }
    const applied = (await readAppliedMigrations(client)) ?? [];
    const known = files.length;
    const current = applied.at(-1)?.version ?? 0;
    if (current > known) return { kind: 'esquema_mas_nuevo', current, known };
    for (const a of applied) {
      const f = files[a.version - 1];
      if (!f || f.sha256 !== a.sha256) return { kind: 'deriva', version: a.version };
    }
    const done: AppliedMigration[] = [];
    for (const f of files) {
      if (f.version <= current || f.version > upTo) continue;
      const started = performance.now();
      await client.query('BEGIN');
      try {
        for (const statement of f.sql.split('--> statement-breakpoint')) {
          if (statement.trim().length > 0) await client.query(statement);
        }
        await client.query(
          `INSERT INTO schema_migrations (version, name, sha256, app_version, applied_by, applied_at, duration_ms)
           VALUES ($1, $2, $3, $4, current_user, now(), $5)`,
          [f.version, f.name, f.sha256, appVersion, Math.round(performance.now() - started)],
        );
        await client.query('COMMIT');
      } catch (e) {
        await client.query('ROLLBACK');
        throw e;
      }
      done.push({ version: f.version, name: f.name, sha256: f.sha256 });
    }
    return { kind: 'aplicadas', applied: done, current: done.at(-1)?.version ?? current };
  } finally {
    await client.query('SELECT pg_advisory_unlock($1)', [LOCK_KEY]);
  }
}
