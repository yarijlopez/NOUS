// Herramienta de credenciales de NOUS (solo desarrollo; nunca en la aplicación empaquetada).
// Se ejecuta como proceso principal de Electron porque safeStorage solo existe ahí (AD-15). La invoca
// tools/db/provision.mjs y, en el entorno de pruebas, los preparativos de Vitest y Playwright.
//
//   electron out/main/credential-tool.js comprobar <dev|test>
//   electron out/main/credential-tool.js guardar <dev|test>          (stdin: {"postgres.runtime": "...", ...})
//   electron out/main/credential-tool.js revelar-test                 (stdout no interactivo; solo nous_test)
//   electron out/main/credential-tool.js limpiar-esquema <t_...>      (solo nous_test, con EnvironmentGuard)
//   electron out/main/credential-tool.js poc03 <raíz desechable>      (stdin: rol, base, credencial y bin)
//
// Las credenciales entran solo por stdin. `revelar-test` es la única orden que devuelve un secreto: el de nous_test,
// que protege datos sintéticos, y solo hacia una tubería (nunca a una consola). Ver OBS-M0-03.
import { spawn } from 'node:child_process';
import { isAbsolute, join, relative } from 'node:path';
import { app } from 'electron';
import {
  createPool,
  dropTestSchema,
  readDiskMark,
  TEST_SCHEMA_PATTERN,
} from '../../../modules/memory/public';
import {
  buildChildEnv,
  createFileSecretStore,
  CredentialVault,
  SECRET_ID_PATTERN,
  SecretDetector,
} from '../../../modules/sentinel/public';
import { supportsProjectServices } from '../adapters/platform';
import { electronSafeStorage } from '../adapters/safe-storage';
import { environmentRootOf } from '../environment';
import { parsePoc03Input, runPoc03 } from './poc03';
import { readStdin, stdoutIsPipe, writeResult } from './tool-io';

const ALLOWED_IDS = new Set(['postgres.runtime', 'postgres.migrator']);

function fatal(message: string): never {
  process.stderr.write(`${message}\n`);
  app.exit(2);
  throw new Error(message);
}

if (app.isPackaged) fatal('La herramienta de credenciales no está disponible en la aplicación empaquetada.');

if (!supportsProjectServices(process.platform))
  fatal('El aprovisionamiento no se ha validado en este sistema.');
const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const [command, target] = args;
const localEnv = process.env['LOCALAPPDATA'];
const local: string =
  localEnv && isAbsolute(localEnv) ? localEnv : fatal('LOCALAPPDATA no es una ruta absoluta.');
const script: string = process.argv[1] ?? fatal('No se pudo determinar la ruta de la herramienta.');

function envArg(value: string | undefined): 'dev' | 'test' {
  if (value === 'dev' || value === 'test') return value;
  return fatal('Entorno no válido: usa dev o test.');
}

/** Raíz desechable de PoC-03: debe estar en entornos\poc03\ y no puede ser la carpeta misma. */
function poc03Root(value: string | undefined): string {
  const base = join(local, 'NOUS', 'entornos', 'poc03');
  if (!value || !isAbsolute(value)) return fatal('Raíz de PoC-03 no válida.');
  const rel = relative(base, value);
  if (
    rel === '' ||
    rel.startsWith('..') ||
    isAbsolute(rel) ||
    rel.includes('\\') ||
    !/^[0-9a-f]{8}(-ajena)?$/.test(rel)
  )
    return fatal('La raíz de PoC-03 debe ser entornos\\poc03\\<id>.');
  return value;
}

let root: string;
switch (command) {
  case 'comprobar':
  case 'guardar':
    root = environmentRootOf(local, envArg(target));
    break;
  case 'revelar-test':
  case 'limpiar-esquema':
    root = environmentRootOf(local, 'test');
    break;
  case 'poc03':
  case 'poc03-ajena':
    root = poc03Root(target);
    break;
  default:
    root = fatal('Orden no reconocida.');
}
// Antes de `ready`: el `userData` determina la clave de safeStorage (Local State).
app.setPath('userData', join(root, 'electron'));
app.disableHardwareAcceleration();

const detector = new SecretDetector();
const vault = new CredentialVault({
  storage: electronSafeStorage,
  files: createFileSecretStore(root),
  registerKnownSecret: (v) => detector.registerKnownSecret(v),
  audit: () => undefined,
});

async function reveal(id: string): Promise<string> {
  const r = await vault.reveal(id, 'herramienta');
  if (!r.ok) throw new Error(`${r.error.code}: ${r.error.message}`);
  return r.value;
}

async function main(): Promise<number> {
  switch (command) {
    case 'comprobar': {
      const available = await vault.isAvailable();
      const has = {
        'postgres.runtime': await vault.has('postgres.runtime'),
        'postgres.migrator': await vault.has('postgres.migrator'),
      };
      await writeResult({ ok: true, available, has });
      return 0;
    }
    case 'guardar': {
      const parsed = JSON.parse(readStdin()) as Record<string, unknown>;
      const ids: string[] = [];
      for (const [id, value] of Object.entries(parsed)) {
        if (!ALLOWED_IDS.has(id) || !SECRET_ID_PATTERN.test(id) || typeof value !== 'string')
          throw new Error('Identificador o valor de credencial no admitido');
        const r = await vault.store(id, value, 'herramienta');
        if (!r.ok) throw new Error(`${r.error.code}: ${r.error.message}`);
        ids.push(id);
      }
      await writeResult({ ok: true, stored: ids });
      return 0;
    }
    case 'revelar-test': {
      // Nunca en una consola ni en un archivo: un `> archivo` dejaría las credenciales en claro (revisión GIT-07, 7).
      if (!stdoutIsPipe())
        throw new Error('revelar-test solo escribe en una tubería, nunca en una consola ni en un archivo');
      const mark = await readDiskMark(root);
      if (mark?.environment !== 'test')
        throw new Error('La raíz de pruebas no tiene una marca de entorno test');
      await writeResult({
        ok: true,
        runtime: await reveal('postgres.runtime'),
        migrator: await reveal('postgres.migrator'),
      });
      return 0;
    }
    case 'limpiar-esquema': {
      const schema = args[1];
      if (!schema || !TEST_SCHEMA_PATTERN.test(schema)) throw new Error('Esquema de pruebas no válido');
      const pool = createPool({
        environment: 'test',
        role: 'migracion',
        schema: 'nous',
        password: () => reveal('postgres.migrator'),
      });
      try {
        const r = await dropTestSchema(
          pool,
          { configured: 'test', disk: await readDiskMark(root) },
          schema,
          'herramienta',
        );
        await writeResult(r.ok ? { ok: true } : { ok: false, error: r.error });
        return r.ok ? 0 : 1;
      } finally {
        await pool.end();
      }
    }
    case 'poc03': {
      const input = parsePoc03Input(readStdin());
      detector.registerKnownSecret(input.password);
      const report = await runPoc03(input, electronSafeStorage, root, (b64) => foreignDecrypt(b64));
      await writeResult({ ok: true, report });
      return 0;
    }
    case 'poc03-ajena': {
      // Otro userData (otra clave en Local State): intentar descifrar un cifrado ajeno debe fallar.
      const { ciphertext } = JSON.parse(readStdin()) as { ciphertext: string };
      let outcome: 'error' | 'vacio' | 'descifrado';
      try {
        const r = await electronSafeStorage.decryptStringAsync(
          new Uint8Array(Buffer.from(ciphertext, 'base64')),
        );
        outcome = r.result.length === 0 ? 'vacio' : 'descifrado';
      } catch {
        outcome = 'error';
      }
      await writeResult({ ok: true, outcome });
      return 0;
    }
  }
  return 2;
}

/** Lanza una segunda instancia de la herramienta con otro `userData` para el caso de clave ajena. */
function foreignDecrypt(ciphertextB64: string): Promise<{ ok: boolean; detail: string }> {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [script, 'poc03-ajena', `${root}-ajena`], {
      env: buildChildEnv({
        base: process.env,
        inherit: ['LOCALAPPDATA', 'APPDATA', 'USERPROFILE', 'TEMP', 'TMP'],
      }),
      stdio: ['pipe', 'pipe', 'ignore'],
      windowsHide: true,
    });
    let out = '';
    child.stdout.on('data', (d: Buffer) => (out += d.toString('utf8')));
    child.on('close', () => {
      const line = out.split(/\r?\n/).find((l) => l.startsWith('NOUS-RESULT:'));
      const outcome = line ? (JSON.parse(line.slice(12)) as { outcome?: string }).outcome : undefined;
      resolve({
        ok: outcome === 'error' || outcome === 'vacio',
        detail: `Con otro userData el descifrado termina en «${outcome ?? 'sin respuesta'}»; el valor no se recupera`,
      });
    });
    child.stdin.end(JSON.stringify({ ciphertext: ciphertextB64 }));
  });
}

void app.whenReady().then(async () => {
  let code: number;
  try {
    code = await main();
  } catch (e) {
    const message = detector.redact(e instanceof Error ? e.message : String(e)).text;
    await writeResult({ ok: false, error: message });
    code = 1;
  }
  app.exit(code);
});

// La herramienta no abre ventanas; si alguna se cerrase, no debe terminar el proceso antes de escribir el resultado.
app.on('window-all-closed', () => undefined);
