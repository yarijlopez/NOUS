// PoC-03 (docs/poc/PoC-01-02-03.md §3; AD-15; SECURITY CT-C-01, CT-C-02, CT-C-05, CT-A-05).
// Se ejecuta dentro de Electron con un `userData` desechable y contra una base y un rol desechables que crea y
// elimina tools/db/provision.mjs. No usa mocks: safeStorage real, PostgreSQL 17 real, pg_dump y psql reales.
// El informe solo contiene identificadores de comprobación, booleanos y descripciones; nunca la credencial.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';
import pg from 'pg';
import {
  buildChildEnv,
  createFileLogger,
  createFileSecretStore,
  CredentialVault,
  SecretDetector,
  vaultDirectory,
  type SafeStoragePort,
} from '../../../modules/sentinel/public';

export interface Poc03Input {
  readonly role: string;
  readonly database: string;
  readonly password: string;
  readonly binDir: string;
}

export interface Poc03Check {
  readonly id: string;
  readonly ok: boolean;
  readonly detail: string;
}

export interface Poc03Report {
  readonly checks: Poc03Check[];
  readonly observations: string[];
}

const IDENT = /^nous_poc03_[0-9a-f]{8}$/;

export function parsePoc03Input(raw: string): Poc03Input {
  const v = JSON.parse(raw) as Record<string, unknown>;
  const { role, database, password, binDir } = v;
  if (typeof role !== 'string' || !IDENT.test(role)) throw new Error('Rol desechable no válido');
  if (typeof database !== 'string' || !IDENT.test(database)) throw new Error('Base desechable no válida');
  if (typeof password !== 'string' || password.length < 16) throw new Error('Credencial de prueba no válida');
  if (typeof binDir !== 'string' || !isAbsolute(binDir))
    throw new Error('Directorio de PostgreSQL no válido');
  return { role, database, password, binDir };
}

interface ProcResult {
  readonly code: number | null;
  readonly stdout: string;
  readonly stderr: string;
}

function run(
  file: string,
  args: readonly string[],
  env: Record<string, string>,
  onSpawn?: (pid: number) => void,
  timeoutMs = 20_000,
): Promise<ProcResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(file, args, {
      env,
      shell: false,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d: Buffer) => (stdout += d.toString('utf8')));
    child.stderr.on('data', (d: Buffer) => (stderr += d.toString('utf8')));
    const timer = setTimeout(() => child.kill(), timeoutMs);
    child.on('error', (e) => {
      clearTimeout(timer);
      reject(e);
    });
    child.on('spawn', () => {
      if (child.pid !== undefined) onSpawn?.(child.pid);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ code, stdout, stderr });
    });
  });
}

const winDir = (): string => process.env['SystemRoot'] ?? 'C:\\Windows';

/** Línea de órdenes de un proceso según WMI (CIM), sin pasarle ningún secreto a PowerShell. */
async function commandLineOf(pid: number): Promise<string> {
  const ps = join(winDir(), 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  const r = await run(
    ps,
    [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      `(Get-CimInstance Win32_Process -Filter 'ProcessId=${String(Math.trunc(pid))}').CommandLine`,
    ],
    buildChildEnv({ base: process.env }),
  );
  return r.stdout.trim();
}

const contains = (haystack: string | Uint8Array, secret: string): boolean => {
  if (typeof haystack === 'string') return haystack.includes(secret);
  const b = Buffer.from(haystack);
  return b.includes(Buffer.from(secret, 'utf8')) || b.includes(Buffer.from(secret, 'utf16le'));
};

export async function runPoc03(
  input: Poc03Input,
  storage: SafeStoragePort,
  root: string,
  spawnForeignDecrypt: (ciphertextB64: string) => Promise<{ ok: boolean; detail: string }>,
): Promise<Poc03Report> {
  const checks: Poc03Check[] = [];
  const observations: string[] = [];
  const check = (id: string, ok: boolean, detail: string) => checks.push({ id, ok, detail });
  const pw = input.password;
  const detector = new SecretDetector();
  const audit: string[] = [];
  const files = createFileSecretStore(root);
  const vault = new CredentialVault({
    storage,
    files,
    registerKnownSecret: (v) => detector.registerKnownSecret(v),
    audit: (e) => audit.push(`${e.event}:${e.secretId}`),
  });
  const corr = 'poc03';

  // 1. Disponibilidad y cifrado.
  const available = await vault.isAvailable();
  check('safestorage_disponible', available, 'isAsyncEncryptionAvailable() tras app.ready');
  const stored = await vault.store('postgres.poc03', pw, corr);
  check('cifrar_y_guardar', stored.ok, 'encryptStringAsync + escritura atómica en secrets\\');
  const raw = await files.read('postgres.poc03');
  check(
    'archivo_sin_texto_claro',
    raw !== null && raw.byteLength > 0 && !contains(raw, pw),
    'El archivo cifrado no contiene la credencial en UTF-8 ni UTF-16LE',
  );
  const v10 = raw !== null && Buffer.from(raw).subarray(0, 3).toString('latin1') === 'v10';
  observations.push(
    `Formato del cifrado: ${v10 ? 'prefijo v10 (AES-GCM con clave protegida por DPAPI en Local State)' : 'sin prefijo v10'}`,
  );

  // 2. Descifrado solo en memoria.
  const revealed = await vault.reveal('postgres.poc03', corr);
  check(
    'descifrar_en_memoria',
    revealed.ok && revealed.value === pw,
    'decryptStringAsync devuelve el valor original',
  );

  // 3. Conexión pg con la credencial descifrada, sin variables PG* ni pgpass.
  const client = new pg.Client({
    host: '127.0.0.1',
    port: 5432,
    database: input.database,
    user: input.role,
    password: async () => {
      const r = await vault.reveal('postgres.poc03', corr);
      if (!r.ok) throw new Error(r.error.message);
      return r.value;
    },
    ssl: false,
    application_name: 'nous-poc03',
  });
  let pgOk = false;
  try {
    await client.connect();
    const r = await client.query<{ u: string }>('SELECT current_user AS u');
    pgOk = r.rows[0]?.u === input.role;
  } catch {
    // pgOk sigue en false: la comprobación falla y el informe lo refleja.
  } finally {
    await client.end().catch(() => undefined);
  }
  check('pg_conecta', pgOk, 'node-postgres autentica con SCRAM usando la credencial descifrada');
  check(
    'entorno_main_limpio',
    !contains(JSON.stringify(process.env), pw) && process.env['PGPASSWORD'] === undefined,
    'El entorno del proceso main no contiene la credencial ni PGPASSWORD',
  );

  // 4. Credencial errónea: el error no contiene la credencial.
  const wrong = new pg.Client({
    host: '127.0.0.1',
    port: 5432,
    database: input.database,
    user: input.role,
    password: `${pw}-incorrecta`,
    ssl: false,
  });
  let wrongMessage = '';
  try {
    await wrong.connect();
  } catch (e) {
    wrongMessage = `${(e as Error).message} ${(e as { code?: string }).code ?? ''}`;
  } finally {
    await wrong.end().catch(() => undefined);
  }
  check(
    'error_autenticacion_sin_secreto',
    wrongMessage.includes('28P01') && !contains(wrongMessage, pw),
    'Una credencial errónea produce 28P01 y el mensaje no la contiene',
  );

  // 5. pg_dump: PGPASSWORD solo en el entorno de ese hijo; la credencial no aparece en sus argumentos ni en la salida.
  const tmp = join(root, 'tmp');
  await mkdir(tmp, { recursive: true });
  const dumpFile = join(tmp, 'volcado.sql');
  const pgDump = join(input.binDir, 'pg_dump.exe');
  const psql = join(input.binDir, 'psql.exe');
  const secretEnv = buildChildEnv({ base: process.env, set: { PGPASSWORD: pw }, tempDir: tmp });
  const dumpArgs = [
    '-h',
    '127.0.0.1',
    '-p',
    '5432',
    '-U',
    input.role,
    '-d',
    input.database,
    '-w',
    '--no-owner',
    '-f',
    dumpFile,
  ];
  const dump = await run(pgDump, dumpArgs, secretEnv);
  const dumpText = existsSync(dumpFile) ? await readFile(dumpFile, 'utf8') : '';
  check(
    'pg_dump_con_credencial',
    dump.code === 0 && dumpText.includes('poc03_datos'),
    'pg_dump termina con código 0 y vuelca la tabla de prueba',
  );
  check(
    'pg_dump_sin_secreto_en_args_y_salida',
    !dumpArgs.some((a) => a.includes(pw)) &&
      !contains(dumpText, pw) &&
      !contains(dump.stderr + dump.stdout, pw),
    'Ni los argumentos ni el volcado ni la salida de pg_dump contienen la credencial',
  );

  // 6. Línea de órdenes observada por el sistema (WMI) de un hijo de larga duración con PGPASSWORD en su entorno.
  let observedCmd = '';
  const longArgs = [
    '-h',
    '127.0.0.1',
    '-p',
    '5432',
    '-U',
    input.role,
    '-d',
    input.database,
    '-w',
    '-X',
    '-q',
    '-c',
    'SELECT pg_sleep(4)',
  ];
  const long = run(psql, longArgs, secretEnv, (pid) => {
    setTimeout(() => {
      void commandLineOf(pid).then((c) => (observedCmd = c));
    }, 900);
  });
  const longResult = await long;
  await new Promise((r) => setTimeout(r, 300));
  check(
    'linea_ordenes_hijo_sin_secreto',
    longResult.code === 0 && observedCmd.includes('pg_sleep') && !contains(observedCmd, pw),
    'WMI muestra la línea de órdenes de psql (incluye pg_sleep) y no contiene la credencial',
  );
  const ownCmd = await commandLineOf(process.pid);
  check(
    'linea_ordenes_main_sin_secreto',
    ownCmd.length > 0 && !contains(ownCmd, pw),
    'La línea de órdenes de Electron no contiene la credencial',
  );

  // 7. Entorno de otros procesos: un hijo construido sin variables sensibles no recibe la credencial.
  const cmd = join(winDir(), 'System32', 'cmd.exe');
  const other = await run(cmd, ['/d', '/c', 'set'], buildChildEnv({ base: process.env, tempDir: tmp }));
  check(
    'entorno_otro_hijo_limpio',
    other.code === 0 && !contains(other.stdout, pw) && !/^PGPASSWORD=/im.test(other.stdout),
    'El entorno de otro proceso hijo no contiene la credencial ni PGPASSWORD',
  );

  // 8. Registros: lo que se escribe pasa por el detector y la credencial conocida nunca llega al archivo.
  const logDir = join(root, 'logs');
  const logger = createFileLogger({ dir: logDir, detector, baseName: 'poc03' });
  logger.log({ level: 'error', module: 'poc03', event: 'conexion', message: `fallo con password=${pw}` });
  logger.log({
    level: 'error',
    module: 'poc03',
    event: 'cadena',
    // Cadena de conexión construida por partes: el escáner de secretos no debe confundir la plantilla con una credencial.
    message: ['postgresql://', input.role, ':', pw, '@127.0.0.1/x'].join(''),
  });
  logger.log({
    level: 'info',
    module: 'poc03',
    event: 'valor',
    data: { password: pw, nota: pw, anidado: [pw] },
  });
  await logger.close();
  const logText =
    (await readdir(logDir)).length > 0 ? await readFile(join(logDir, 'poc03.jsonl'), 'utf8') : '';
  check(
    'registros_sin_secreto',
    logText.includes('REDACTADO') && !contains(logText, pw),
    'Los registros redactan la credencial en mensajes, cadenas de conexión y datos estructurados',
  );

  // 9. Datos cifrados inválidos y entradas o resultados vacíos.
  const emptyStore = await vault.store('postgres.vacio', '', corr);
  check(
    'rechaza_secreto_vacio',
    !emptyStore.ok && emptyStore.error.code === 'E-VALIDATION',
    'store("") se rechaza antes de cifrar',
  );
  const direct0 = await storage.decryptStringAsync(new Uint8Array(0)).then(
    (r) => `sin error, resultado de ${r.result.length} caracteres`,
    () => 'error',
  );
  observations.push(`safeStorage.decryptStringAsync(búfer vacío): ${direct0}`);
  const enc0 = await storage.encryptStringAsync('').then(
    (b) => `${b.byteLength} bytes`,
    () => 'error',
  );
  observations.push(`safeStorage.encryptStringAsync(""): ${enc0}`);

  await files.writeAtomic('postgres.vacio', new Uint8Array(0));
  const emptyFile = await vault.reveal('postgres.vacio', corr);
  check(
    'rechaza_archivo_vacio',
    !emptyFile.ok && emptyFile.error.code === 'E-INTEGRITY' && !(await vault.has('postgres.vacio')),
    'Un archivo cifrado vacío da E-INTEGRITY y queda en cuarentena',
  );
  await files.writeAtomic(
    'postgres.basura',
    new Uint8Array(Buffer.from('v10 esto no es un cifrado válido de NOUS')),
  );
  const garbage = await vault.reveal('postgres.basura', corr);
  check(
    'rechaza_cifrado_invalido',
    !garbage.ok && garbage.error.code === 'E-INTEGRITY' && !(await vault.has('postgres.basura')),
    'Datos cifrados inválidos dan E-INTEGRITY y quedan en cuarentena',
  );
  if (raw) {
    await files.writeAtomic(
      'postgres.truncado',
      raw.subarray(0, Math.max(4, Math.floor(raw.byteLength / 2))),
    );
    const truncated = await vault.reveal('postgres.truncado', corr);
    check(
      'rechaza_cifrado_truncado',
      !truncated.ok && truncated.error.code === 'E-INTEGRITY',
      'Un cifrado truncado da E-INTEGRITY',
    );
  }
  const quarantined = await readdir(join(vaultDirectory(root), 'cuarentena')).catch(() => [] as string[]);
  observations.push(`Archivos en cuarentena tras los casos inválidos: ${quarantined.length}`);

  // 10. Otro userData (otra clave de Local State) no puede descifrar el mismo archivo.
  if (raw) {
    const foreign = await spawnForeignDecrypt(Buffer.from(raw).toString('base64'));
    check('otro_userdata_no_descifra', foreign.ok, foreign.detail);
  }

  // 11. Eliminación controlada.
  const removed = await vault.remove('postgres.poc03', corr);
  check(
    'eliminacion_controlada',
    removed.ok &&
      removed.value &&
      !(await vault.has('postgres.poc03')) &&
      audit.includes('eliminado:postgres.poc03'),
    'remove() borra el archivo y deja constancia auditada',
  );

  await writeFile(join(root, 'poc03-terminado'), new Date().toISOString(), 'utf8');
  return { checks, observations };
}
