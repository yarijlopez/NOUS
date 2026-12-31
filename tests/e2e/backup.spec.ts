import { _electron as electron, expect, test, type ElectronApplication } from '@playwright/test';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import electronPath from 'electron';
import { guardConnection, TEST_SCHEMA_PATTERN } from '../../src/modules/memory/public';
import { buildChildEnv } from '../../src/modules/sentinel/public';
import { openTestSchema } from '../support/pg-schema';
import { cleanupAll, createTestRun, keepInFront, provisioned, REPO } from './test-env';

const sha256 = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');

// Misma tubería de pruebas que en tests/integration/global-setup.ts. Nunca se incluye
// stdout en una aserción, una excepción o una línea de comandos.
function testCredentials(): { runtime: string; migrator: string } {
  const env = { ...process.env };
  delete env['ELECTRON_RUN_AS_NODE'];
  const tool = join(REPO, 'out', 'main', 'credential-tool.js');
  const result = spawnSync(electronPath as unknown as string, [tool, 'revelar-test'], {
    env,
    stdio: ['ignore', 'pipe', 'ignore'],
    windowsHide: true,
    timeout: 15000,
  });
  const prefix = 'NOUS-RESULT:';
  try {
    const line = result.stdout
      ?.toString('utf8')
      .split(/\r?\n/)
      .find((s) => s.startsWith(prefix));
    if (result.status !== 0 || !line) throw new Error();
    const creds = JSON.parse(line.slice(prefix.length));
    if (
      !creds.ok ||
      typeof creds.runtime !== 'string' ||
      typeof creds.migrator !== 'string' ||
      !creds.runtime ||
      !creds.migrator
    )
      throw new Error();
    return { runtime: creds.runtime, migrator: creds.migrator };
  } catch {
    throw new Error('No se pudo abrir la conexión aislada de pruebas.');
  } finally {
    result.stdout?.fill(0);
  }
}

// Descifrado exclusivo en main de pruebas. El renderer nunca ve el volcado.
async function readArchive(app: ElectronApplication, encrypted: Buffer, schema: string): Promise<Buffer> {
  if (!TEST_SCHEMA_PATTERN.test(schema)) throw new Error('Esquema de origen inesperado.');
  const payload = await app.evaluate(
    async ({ safeStorage }, arg) => {
      if (process.env['NOUS_ENV'] !== 'test' || process.env['NOUS_TEST_SCHEMA'] !== arg.schema)
        throw new Error('Se esperaba un entorno de pruebas.');
      const { result } = await safeStorage.decryptStringAsync(Buffer.from(arg.encrypted, 'base64'));
      const envelope = JSON.parse(result);
      if (
        envelope.format !== 'nous.database.v1' ||
        envelope.manifest.environment !== 'test' ||
        envelope.manifest.schema !== arg.schema ||
        envelope.manifest.verified !== false ||
        envelope.manifest.files.length !== 1 ||
        envelope.manifest.files[0].name !== 'database.dump'
      )
        throw new Error('El manifiesto no corresponde a la copia de pruebas.');
      return {
        data: envelope.dump as string,
        file: envelope.manifest.files[0] as { sha256: string; bytes: number },
      };
    },
    { encrypted: encrypted.toString('base64'), schema },
  );
  const dump = Buffer.from(payload.data, 'base64');
  expect(dump.length).toBe(payload.file.bytes);
  expect(sha256(dump)).toBe(payload.file.sha256);
  expect(dump.subarray(0, 5).toString('ascii')).toBe('PGDMP');
  return dump;
}

const columns =
  'id, name, canonical_path, path_key, status, registered_at, unregistered_at, git_root, git_checked_at, row_version, created_at, updated_at';

// Extrae exclusivamente la fila de prueba del COPY de projects. Ninguna instrucción
// SQL del volcado ni ninguna metainstrucción de psql se ejecuta sobre una base.
function extractProject(dump: Buffer, schema: string, tempDir: string) {
  const programs = process.env['ProgramFiles'];
  if (!programs || !TEST_SCHEMA_PATTERN.test(schema)) throw new Error('Falta el entorno aislado.');
  const bin = join(programs, 'PostgreSQL', '17', 'bin');
  const result = spawnSync(
    join(bin, 'pg_restore.exe'),
    ['--format=custom', '--file=-', '--no-password', '--data-only', '--schema=' + schema, '--table=projects'],
    {
      cwd: bin,
      env: buildChildEnv({ base: process.env, tempDir }),
      windowsHide: true,
      timeout: 15000,
      stdio: ['pipe', 'pipe', 'ignore'],
      input: dump,
      maxBuffer: 1024 * 1024,
    },
  );
  if (result.status !== 0) throw new Error('pg_restore no pudo leer la copia de prueba.');
  const lines = result.stdout.toString('utf8').split(/\r?\n/);
  const start = lines.indexOf('COPY ' + schema + '.projects (' + columns + ') FROM stdin;');
  const row = lines[start + 1];
  if (
    start < 0 ||
    !row ||
    lines[start + 2] !== '\\.' ||
    lines.filter((s) => s.startsWith('COPY ')).length !== 1
  )
    throw new Error('La copia no contiene exactamente un proyecto del esquema de prueba.');
  const fields = row.split('\t').map((field) => (field === '\\N' ? null : field.replaceAll('\\\\', '\\')));
  expect(fields).toHaveLength(12);
  return fields;
}

async function restoreProject(fields: (string | null)[], origin: string) {
  const dest = await openTestSchema(testCredentials());
  try {
    expect(dest.schema).not.toBe(origin);
    const client = await dest.runtime.connect();
    try {
      const guard = await guardConnection(client, 'suite_pruebas', 'ejecucion', {
        configured: 'test',
        disk: dest.disk,
      });
      expect(guard).toEqual([]);
      const scope = await client.query('SELECT current_schema() AS schema');
      expect(scope.rows[0].schema).toBe(dest.schema);
      const count = async () => Number((await client.query('SELECT count(*) AS n FROM projects')).rows[0].n);
      expect(await count()).toBe(0);
      await client.query('BEGIN');
      try {
        const saved = await client.query(
          'INSERT INTO projects (' +
            columns +
            ') VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) ' +
            'RETURNING id, name, canonical_path, path_key, status',
          fields,
        );
        expect(saved.rowCount).toBe(1);
        expect(await count()).toBe(1);
        const row = saved.rows[0];
        const recovered = [row.id, row.name, row.canonical_path, row.path_key, row.status];
        expect(sha256(Buffer.from(JSON.stringify(recovered)))).toBe(
          sha256(Buffer.from(JSON.stringify(fields.slice(0, 5)))),
        );
      } finally {
        await client.query('ROLLBACK');
      }
      expect(await count()).toBe(0);
    } finally {
      client.release();
    }
  } finally {
    await dest.drop();
  }
}

test('[RF-MEMORY-013] [RF-MEMORY-014] consentimiento, cifrado y recuperación de un proyecto en otro esquema de nous_test', async () => {
  test.skip(!provisioned, 'nous_test no está aprovisionada');
  test.setTimeout(90000);
  const run = createTestRun('nous-backup-');
  const project = join(run.root, 'Centinela-' + run.schema);
  const folder = mkdtempSync(join(tmpdir(), 'nous-destino-'));
  let app: ElectronApplication | undefined;
  try {
    mkdirSync(project);
    app = await electron.launch({ args: [REPO], env: run.env() });
    const page = await app.firstWindow();
    await keepInFront(app);
    await page.waitForSelector('[data-view-title]');
    await app.evaluate(({ dialog }, dir) => {
      dialog.showOpenDialog = (() =>
        Promise.resolve({ canceled: false, filePaths: [dir] })) as typeof dialog.showOpenDialog;
    }, project);
    const registration = await page.evaluate(() => window.nous.projects.pickAndRegister());
    if (!registration.ok || !registration.value.project) throw new Error('Falta el proyecto centinela.');
    const expected = registration.value.project;
    expect(expected.name).toBe(basename(project));
    await app.evaluate(({ dialog }, dir) => {
      dialog.showOpenDialog = (() =>
        Promise.resolve({ canceled: false, filePaths: [dir] })) as typeof dialog.showOpenDialog;
      let n = 0;
      dialog.showMessageBox = (() =>
        Promise.resolve({
          response: n++,
          checkboxChecked: false,
        })) as unknown as typeof dialog.showMessageBox;
    }, folder);
    const denied = await page.evaluate(() => window.nous.backup.create());
    expect(denied.ok).toBe(false);
    expect(readdirSync(folder)).toEqual([]);
    await page.locator('[data-view=configuracion]').click();
    await expect(page.getByRole('button', { name: 'Crear copia local' })).toBeVisible();
    await expect
      .poll(
        async () => {
          const response = await page.evaluate(() => window.nous.backup.create());
          if (!response.ok && response.error.code === 'E-RATE') return 'limitado';
          if (!response.ok) throw Error(response.error.message);
          if (!response.value) throw Error('Copia cancelada');
          expect(response.value.fileName).toMatch(/^NOUS-test-[\da-f-]+\.nousbackup$/);
          const bytes = readFileSync(join(folder, response.value.fileName));
          expect(bytes.length).toBe(response.value.bytes);
          expect(bytes.includes(Buffer.from('PGDMP'))).toBe(false);
          expect(bytes.includes(Buffer.from(expected.name))).toBe(false);
          expect(sha256(bytes)).toBe(response.value.sha256);
          expect(response.value.verified).toBe(false);
          return 'ok';
        },
        { timeout: 15000 },
      )
      .toBe('ok');
    const files = readdirSync(folder);
    expect(files).toHaveLength(1);
    const archive = await readArchive(app, readFileSync(join(folder, files[0] ?? '')), run.schema);
    const fields = extractProject(archive, run.schema, run.root);
    expect(fields.slice(0, 3)).toEqual([expected.id, expected.name, expected.path]);
    await app.close();
    app = undefined;
    await restoreProject(fields, run.schema);
  } finally {
    await cleanupAll([
      () => app?.close(),
      () => run.dispose(),
      () => rmSync(folder, { recursive: true, force: true }),
    ]);
  }
});
