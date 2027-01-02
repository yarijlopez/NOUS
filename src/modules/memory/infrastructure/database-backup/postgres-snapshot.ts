// RF-MEMORY-013. Instantánea del esquema del entorno. No restaura, migra ni modifica datos.
// El único destino de pg_restore es stdout. El volcado y su expansión SQL viven en memoria.
import { spawn } from 'node:child_process';
import { win32 } from 'node:path';
import {
  DATABASE_BY_ENVIRONMENT,
  POSTGRES_MAJOR,
  POSTGRES_PORT,
  roleName,
  type EnvironmentName,
} from '../../domain/environment';
import { readDiskMark } from '../disk-mark';
import { createPool } from '../postgres/connection';
import { readAppliedMigrations } from '../postgres/migrations';
import { guardConnection, TEST_SCHEMA_PATTERN } from '../postgres/operations';

type BackupEnvironment = Exclude<EnvironmentName, 'verify'>;
export interface SnapshotOptions {
  readonly environment: BackupEnvironment;
  readonly environmentRoot: string;
  readonly schema: string;
  readonly runtimePassword: () => Promise<string>;
  readonly childEnv: (password?: string) => Record<string, string>;
  readonly containsSecret: (content: unknown) => boolean;
}

export interface DatabaseSnapshot {
  readonly data: Buffer;
  readonly schemaVersion: number;
  readonly postgresVersion: string;
  readonly pgDumpVersion: string;
  readonly auditMaxSeq: string;
}

export class SnapshotError extends Error {
  constructor(readonly reason: 'tools' | 'guard' | 'limit' | 'sensitive' | 'dump') {
    super(reason);
  }
}

type Tool = 'pg_dump' | 'pg_restore';
type RunTool = (tool: Tool, args: string[], env: Record<string, string>, input?: Buffer) => Promise<Buffer>;
const LIMIT = 16 * 1024 * 1024;

const runTool: RunTool = (tool, args, env, input) =>
  new Promise<Buffer>((resolve, reject) => {
    const programs = process.env['ProgramFiles'];
    if (!programs || !/^[a-z]:\\/i.test(programs)) return reject(new SnapshotError('tools'));
    const cwd = win32.join(programs, 'PostgreSQL', String(POSTGRES_MAJOR), 'bin');
    const child = spawn(win32.join(cwd, tool + '.exe'), args, {
      cwd,
      env,
      windowsHide: true,
      timeout: 60000,
      stdio: ['pipe', 'pipe', 'ignore'],
    });
    const chunks: Buffer[] = [];
    let size = 0;
    let failed = false;
    const abort = (reason: 'tools' | 'limit' | 'dump') => {
      if (failed) return;
      failed = true;
      child.kill();
      reject(new SnapshotError(reason));
    };
    child.once('error', () => abort('tools'));
    child.stdin.on('error', () => abort('dump'));
    child.stdout.on('error', () => abort('dump'));
    child.stdout.on('data', (chunk: Buffer) => {
      if (failed) return;
      size += chunk.length;
      if (size > (input ? 2 * LIMIT : LIMIT)) return abort('limit');
      chunks.push(chunk);
    });
    child.once('close', (code) => {
      if (failed) return;
      if (code !== 0 || !size) return reject(new SnapshotError('dump'));
      resolve(Buffer.concat(chunks, size));
    });
    child.stdin.end(input);
  });

function validateSchema(options: SnapshotOptions) {
  if (
    options.environment === 'test'
      ? !TEST_SCHEMA_PATTERN.test(options.schema)
      : !['dev', 'app'].includes(options.environment) || options.schema !== 'nous'
  ) {
    throw new SnapshotError('guard');
  }
}

async function version(tool: Tool, options: SnapshotOptions, run: RunTool): Promise<string> {
  const response = await run(tool, ['--version'], options.childEnv());
  const result = response
    .toString('utf8')
    .trim()
    .match(/\b(\d+\.\d+)(?:\s|$)/)?.[1];
  if (!result || Number(result.split('.')[0]) !== POSTGRES_MAJOR) throw new SnapshotError('tools');
  return result;
}

const ESCAPES: Record<string, string> = { b: '\b', f: '\f', n: '\n', r: '\r', t: '\t', v: '\v' };

// Separa el SQL en los datos que se guardaron. En el texto en bruto, el final de un campo y el principio del
// siguiente parecían una credencial, y una nota terminada en «token:» impedía todas las copias.
function dumpContents(sql: string): unknown[] {
  const contents: unknown[] = [];
  const statements: string[] = [];
  let rows = false;
  for (const line of sql.split(/\r?\n/)) {
    if (!rows || line === '\\.') {
      rows = /^COPY .+ FROM stdin;$/.test(line);
      statements.push(line);
      continue;
    }
    for (const field of line.split('\t')) {
      const text = field.replace(/\\(.)/g, (_, char: string) => ESCAPES[char] ?? char);
      try {
        contents.push(/^[[{"]/.test(text) ? JSON.parse(text) : text);
      } catch {
        contents.push(text);
      }
    }
  }
  return [statements.join('\n'), ...contents];
}

// En M0 el rol de ejecución lee audit_log pero no su secuencia de identidad. Se conserva
// la definición, se excluye solo el valor de la secuencia y se guarda el máximo de la
// instantánea para que una restauración posterior pueda reposicionarla sin duplicar filas.
export async function readDump(
  options: SnapshotOptions,
  snapshot: string,
  run: RunTool = runTool,
): Promise<Buffer> {
  validateSchema(options);
  if (!/^[a-f0-9]+-[a-f0-9]+-\d+$/i.test(snapshot)) throw new SnapshotError('guard');
  const args = [
    '--host=127.0.0.1',
    '--port=' + POSTGRES_PORT,
    '--username=' + roleName(options.environment, 'ejecucion'),
    '--dbname=' + DATABASE_BY_ENVIRONMENT[options.environment],
    '--no-password',
    '--format=custom',
    '--encoding=UTF8',
    '--strict-names',
    '--schema=' + options.schema,
    '--snapshot=' + snapshot,
    '--exclude-table-data=' + options.schema + '.audit_log_seq_seq',
  ];
  const password = await options.runtimePassword();
  if (!password) throw new SnapshotError('guard');
  const dump = await run('pg_dump', args, options.childEnv(password));
  if (dump.subarray(0, 5).toString('ascii') !== 'PGDMP') throw new SnapshotError('dump');
  const sql = await run(
    'pg_restore',
    ['--format=custom', '--file=-', '--no-password'],
    options.childEnv(),
    dump,
  );
  try {
    const text = sql.toString('utf8');
    if (text.includes(password) || options.containsSecret(dumpContents(text)))
      throw new SnapshotError('sensitive');
    for (const table of ['projects', 'settings', 'audit_log', 'schema_migrations']) {
      if (!text.includes('COPY ' + options.schema + '.' + table + ' (')) throw new SnapshotError('dump');
    }
    return dump;
  } finally {
    sql.fill(0);
  }
}

export async function captureDatabaseSnapshot(
  options: SnapshotOptions,
  run: RunTool = runTool,
): Promise<DatabaseSnapshot> {
  validateSchema(options);
  const disk = await readDiskMark(options.environmentRoot);
  if (!disk || disk.environment !== options.environment) throw new SnapshotError('guard');
  const pgDumpVersion = await version('pg_dump', options, run);
  await version('pg_restore', options, run);
  const pool = createPool({
    environment: options.environment,
    schema: options.schema,
    role: 'ejecucion',
    password: options.runtimePassword,
    maxConnections: 1,
  });
  try {
    const client = await pool.connect();
    try {
      await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
      await client.query("SET LOCAL idle_in_transaction_session_timeout = '150s'");
      const issues = await guardConnection(
        client,
        options.environment === 'test' ? 'suite_pruebas' : 'arranque',
        'ejecucion',
        {
          configured: options.environment,
          disk,
        },
      );
      if (issues.length) throw new SnapshotError('guard');
      const schemaVersion = (await readAppliedMigrations(client))?.at(-1)?.version;
      if (!schemaVersion) throw new SnapshotError('guard');
      const facts = await client.query<{ snapshot: string; postgres: string; seq: string }>(
        "SELECT pg_export_snapshot() AS snapshot, current_setting('server_version') AS postgres, " +
          '(SELECT COALESCE(max(seq), 0)::text FROM audit_log) AS seq',
      );
      const row = facts.rows[0];
      if (!row || !/^\d+$/.test(row.seq)) throw new SnapshotError('guard');
      const data = await readDump(options, row.snapshot, run);
      return { data, schemaVersion, postgresVersion: row.postgres, pgDumpVersion, auditMaxSeq: row.seq };
    } finally {
      // Se descarta la conexión de un solo uso y su transacción de lectura incluso si falla la herramienta.
      client.release(true);
    }
  } finally {
    await pool.end();
  }
}
