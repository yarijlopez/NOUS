import { beforeEach, describe, expect, it, vi } from 'vitest';
import { captureDatabaseSnapshot, readDump, type SnapshotOptions } from './postgres-snapshot';

const db = vi.hoisted(() => ({
  query: vi.fn(async () => ({ rows: [{ snapshot: '00000003-0000022D-1', postgres: '17.11', seq: '72' }] })),
  guard: vi.fn(async (): Promise<string[]> => []),
  release: vi.fn(),
  end: vi.fn(async () => undefined),
}));
vi.mock('../disk-mark', () => ({ readDiskMark: async () => ({ environment: 'test' }) }));
vi.mock('../postgres/connection', () => ({
  createPool: () => ({
    connect: async () => ({ query: db.query, release: db.release }),
    end: db.end,
  }),
}));
vi.mock('../postgres/operations', () => ({
  guardConnection: db.guard,
  TEST_SCHEMA_PATTERN: /^t_[a-z0-9]{6,32}$/,
}));
vi.mock('../postgres/migrations', () => ({ readAppliedMigrations: async () => [{ version: 3 }] }));

function setup() {
  const contents = ['projects', 'settings', 'audit_log', 'schema_migrations']
    .map((table) => 'COPY t_ejemplo1.' + table + ' (id) FROM stdin;')
    .join('\n');
  const password = 'canario-de-prueba';
  const options: SnapshotOptions = {
    environment: 'test',
    schema: 't_ejemplo1',
    environmentRoot: 'C:\\ejemplo',
    runtimePassword: vi.fn(async () => password),
    childEnv: (value) => (value ? { PGPASSWORD: value } : {}),
    containsSecret: (content) => JSON.stringify(content).includes('reservado'),
  };
  const run = vi.fn(async (tool: string, args: string[], env: Record<string, string>, input?: Buffer) => {
    expect(JSON.stringify(args)).not.toContain(password);
    if (args.includes('--version')) {
      expect(env['PGPASSWORD']).toBeUndefined();
      return Buffer.from(tool + ' (PostgreSQL) 17.11');
    }
    if (tool === 'pg_dump') {
      expect(env['PGPASSWORD']).toBe(password);
      return Buffer.from('PGDMP-ejemplo');
    }
    expect(input?.toString()).toBe('PGDMP-ejemplo');
    expect(env['PGPASSWORD']).toBeUndefined();
    expect(args).toEqual(['--format=custom', '--file=-', '--no-password']);
    return Buffer.from(contents);
  });
  return { options, run };
}

describe('[RF-MEMORY-013] volcado por instantánea con PostgreSQL y ejecutables simulados', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  it('[RF-SENTINEL-001] usa solo el rol runtime y pasa la contraseña únicamente al entorno de pg_dump', async () => {
    const { options, run } = setup();
    const result = await captureDatabaseSnapshot(options, run);
    expect(result).toMatchObject({ auditMaxSeq: '72', schemaVersion: 3, pgDumpVersion: '17.11' });
    expect(db.query).toHaveBeenCalledWith('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    expect(run.mock.calls[2]?.[1]).toEqual(
      expect.arrayContaining([
        '--snapshot=00000003-0000022D-1',
        '--username=nous_test_runtime',
        '--dbname=nous_test',
        '--schema=t_ejemplo1',
        '--exclude-table-data=t_ejemplo1.audit_log_seq_seq',
        '--format=custom',
      ]),
    );
    expect(db.release).toHaveBeenCalledWith(true);
    expect(db.end).toHaveBeenCalledOnce();
  });
  it('no pide la contraseña si falla la validación del esquema antes de abrir el pool', async () => {
    const { options, run } = setup();
    await expect(captureDatabaseSnapshot({ ...options, schema: 'nous' }, run)).rejects.toMatchObject({
      reason: 'guard',
    });
    expect(options.runtimePassword).not.toHaveBeenCalled();
    expect(run).not.toHaveBeenCalled();
  });
  it('detiene la copia antes del volcado si EnvironmentGuard bloquea la conexión', async () => {
    const { options, run } = setup();
    db.guard.mockResolvedValueOnce(['rol_no_esperado']);
    await expect(captureDatabaseSnapshot(options, run)).rejects.toMatchObject({ reason: 'guard' });
    expect(run).toHaveBeenCalledTimes(2);
    expect(db.release).toHaveBeenCalledWith(true);
    expect(db.end).toHaveBeenCalledOnce();
  });
  it('rechaza binarios incompatibles', async () => {
    const { options, run } = setup();
    run.mockResolvedValueOnce(Buffer.from('pg_dump (PostgreSQL) 18.1'));
    await expect(captureDatabaseSnapshot(options, run)).rejects.toMatchObject({ reason: 'tools' });
    expect(db.query).not.toHaveBeenCalled();
  });
  it('[RF-SENTINEL-022] aborta si la expansión en memoria contiene un secreto', async () => {
    const { options, run } = setup();
    run.mockResolvedValueOnce(Buffer.from('PGDMP')).mockResolvedValueOnce(Buffer.from('reservado'));
    await expect(readDump(options, '00000003-0000022D-1', run)).rejects.toMatchObject({
      reason: 'sensitive',
    });
  });
  it('[RF-SENTINEL-022] revisa cada dato por separado, tal como se guardó', async () => {
    const { options, run } = setup();
    const notes = { body: 'Línea\ncon "comillas", tab\t y C:\\ruta. Uso de token:', context: 'pagos' };
    const field = JSON.stringify(notes).replaceAll('\\', '\\\\');
    const sql = [
      'COPY t_ejemplo1.projects (id, name) FROM stdin;',
      '1\tdos\\tpartes',
      '2\t\\N',
      '\\.',
      '',
      'COPY t_ejemplo1.settings (key, value) FROM stdin;',
      'notas\t' + field,
      'rota\t{sin cerrar',
      '\\.',
      'COPY t_ejemplo1.audit_log (id) FROM stdin;',
      '\\.',
      'COPY t_ejemplo1.schema_migrations (id) FROM stdin;',
      '\\.',
    ].join('\r\n');
    const containsSecret = vi.fn(() => false);
    run.mockResolvedValueOnce(Buffer.from('PGDMP')).mockResolvedValueOnce(Buffer.from(sql));
    await readDump({ ...options, containsSecret }, '00000003-0000022D-1', run);
    expect(containsSecret).toHaveBeenCalledExactlyOnceWith([
      expect.stringContaining('COPY t_ejemplo1.settings'),
      ...['1', 'dos\tpartes', '2', 'N', 'notas', notes, 'rota', '{sin cerrar'],
    ]);
  });
  it('rechaza archivos que no contienen las tablas mínimas', async () => {
    const { options, run } = setup();
    run.mockResolvedValueOnce(Buffer.from('PGDMP')).mockResolvedValueOnce(Buffer.from('sin tablas'));
    await expect(readDump(options, '00000003-0000022D-1', run)).rejects.toMatchObject({ reason: 'dump' });
  });
});
