import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { isDestructive, lintMigrations, loadMigrations, sha256Hex, type MigrationFile } from './migrations';

const DIR = join(process.cwd(), 'db', 'migrations');
const file = (version: number, sql: string): MigrationFile => ({
  version,
  name: `000${version}_x`,
  sql,
  sha256: sha256Hex(sql),
});

// Las nueve tablas de M0 (DOMAIN_MODEL §11.8). environment la crea el aprovisionamiento y schema_migrations el ejecutor.
const M0_TABLES_IN_MIGRATIONS = [
  'projects',
  'settings',
  'agents',
  'tasks',
  'runs',
  'run_transitions',
  'audit_log',
];

describe('migraciones de M0', () => {
  it('[RF-MEMORY-001] se cargan en el orden del diario, con versiones consecutivas y hash estable', async () => {
    const files = await loadMigrations(DIR);
    expect(files.map((f) => f.version)).toEqual(files.map((_, i) => i + 1));
    expect(files.length).toBeGreaterThanOrEqual(3);
    for (const f of files) {
      expect(f.sha256).toMatch(/^[0-9a-f]{64}$/);
      expect(f.sql).not.toContain('\r\n');
    }
  });

  it('[RF-MEMORY-001] no contienen nombres calificados (AD-27) ni operaciones destructivas sin anotación', async () => {
    expect(lintMigrations(await loadMigrations(DIR))).toEqual([]);
  });

  it('[RF-MEMORY-001] crean exactamente las tablas de M0 y ninguna de entregas posteriores', async () => {
    const sql = (await loadMigrations(DIR)).map((f) => f.sql).join('\n');
    const created = [...sql.matchAll(/CREATE TABLE "?([a-z_]+)"?/g)].map((m) => m[1]).sort();
    expect(created).toEqual([...M0_TABLES_IN_MIGRATIONS].sort());
    expect(sql).not.toMatch(/ON DELETE CASCADE/i);
  });

  it('[RF-SENTINEL-011] protegen las tablas de solo anexado frente a UPDATE, DELETE y TRUNCATE', async () => {
    const sql = (await loadMigrations(DIR)).map((f) => f.sql).join('\n');
    for (const t of ['tasks', 'run_transitions', 'audit_log']) {
      expect(sql).toContain(`BEFORE UPDATE OR DELETE ON ${t}`);
      expect(sql).toContain(`BEFORE TRUNCATE ON ${t}`);
    }
    expect(sql).toContain('GRANT SELECT, INSERT ON TABLE tasks, run_transitions, audit_log');
    expect(sql).not.toMatch(/GRANT[^;]*(UPDATE|DELETE)[^;]*audit_log/);
  });

  it('[RF-MEMORY-001] la revisión estática detecta nombres calificados y destructivas sin aprobar', () => {
    expect(lintMigrations([file(1, 'CREATE TABLE "public"."x" (id int);')])).toEqual([
      { version: 1, problem: 'calificada' },
    ]);
    expect(lintMigrations([file(1, 'ALTER TABLE x ADD y int REFERENCES nous.z(id);')])).toEqual([
      { version: 1, problem: 'calificada' },
    ]);
    expect(lintMigrations([file(1, 'DROP TABLE x;')])).toEqual([
      { version: 1, problem: 'destructiva_sin_aprobacion' },
    ]);
    expect(
      lintMigrations([file(1, '-- nous:destructiva-aprobada 2026-12-09 usuaria\nDROP TABLE x;')]),
    ).toEqual([]);
    expect(lintMigrations([file(1, "SELECT * FROM nous_ext.unaccent('a');")])).toEqual([]);
    expect(isDestructive('-- DROP TABLE solo en un comentario\nCREATE TABLE y (id int);')).toBe(false);
    expect(isDestructive('ALTER TABLE x ALTER COLUMN y TYPE bigint;')).toBe(true);
    expect(isDestructive('TRUNCATE x;')).toBe(true);
  });
});
