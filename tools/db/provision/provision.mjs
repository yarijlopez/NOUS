#!/usr/bin/env node
// Aprovisionamiento de los entornos de datos de M0 y ejecución de PoC-03 (ARCHITECTURE §16.1 y §16.4;
// DOMAIN_MODEL §11.2 y §14; docs/poc/PoC-01-02-03.md §3). Sustituye a provision-environment.sql (ver README).
//
// Uso, en una terminal interactiva propia (nunca desde un agente):
//   npm run build
//   node tools/db/provision/provision.mjs                 # nous_dev + nous_test + PoC-03
//   node tools/db/provision/provision.mjs --entornos dev  # solo nous_dev
//   node tools/db/provision/provision.mjs --solo-poc03
//   node tools/db/provision/provision.mjs --comprobar     # solo lectura: plan, sin cambios
//
// Garantías:
// - La contraseña de administración se pide con entrada oculta, vive solo en memoria y solo se usa aquí.
// - Las contraseñas de los roles se generan al azar, nunca se muestran y se guardan cifradas con safeStorage
//   (herramienta de Electron, stdin). Al servidor solo llega el verificador SCRAM calculado en el cliente.
// - Antes de modificar nada se comprueba TODO: versión 17, puerto 5432, superusuario, y cada base y cada rol por
//   separado. Un estado parcial o ajeno detiene la operación sin cambios. Nunca se reutiliza un rol en silencio.
// - Si algo falla a mitad, se deshace exactamente lo creado en esta ejecución, tras verificar su identidad.
// - Nunca se crean nous_app ni nous_app_verify (M1). Nunca se tocan otras bases ni otras instancias.
import { spawn } from 'node:child_process';
import { createHash, createHmac, pbkdf2Sync, randomBytes, randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const TOOL = join(REPO, 'out', 'main', 'credential-tool.js');
const PG_BIN = 'C:\\Program Files\\PostgreSQL\\17\\bin';
const MARK_FILE = 'nous-environment.json';
const ENVIRONMENTS = {
  dev: { db: 'nous_dev', migrator: 'nous_dev_migrator', runtime: 'nous_dev_runtime' },
  test: { db: 'nous_test', migrator: 'nous_test_migrator', runtime: 'nous_test_runtime' },
};
const ROLE_FLAGS = 'LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS NOINHERIT';

// ───────────────────────────── utilidades ─────────────────────────────

const say = (s = '') => process.stdout.write(`${s}\n`);
const ident = (s) => {
  if (!/^[a-z][a-z0-9_]{2,62}$/.test(s)) throw new Error(`Identificador no válido: ${s}`);
  return `"${s}"`;
};

function args() {
  const a = process.argv.slice(2);
  const opt = { envs: ['dev', 'test'], poc03: true, check: false, resetCredentials: false };
  for (let i = 0; i < a.length; i++) {
    if (a[i] === '--entornos') {
      opt.envs = String(a[++i] ?? '')
        .split(',')
        .filter(Boolean);
      opt.poc03 = false;
    } else if (a[i] === '--solo-poc03') {
      opt.envs = [];
      opt.poc03 = true;
    } else if (a[i] === '--comprobar') opt.check = true;
    else if (a[i] === '--restablecer-credenciales') opt.resetCredentials = true;
    else throw new Error(`Opción desconocida: ${a[i]}`);
  }
  for (const e of opt.envs) if (!(e in ENVIRONMENTS)) throw new Error(`Entorno no admitido en M0: ${e}`);
  return opt;
}

function prompt(question, hidden) {
  return new Promise((resolvePrompt, reject) => {
    const stdin = process.stdin;
    if (!stdin.isTTY) {
      reject(new Error('Se necesita una terminal interactiva.'));
      return;
    }
    process.stdout.write(question);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    let value = '';
    const finish = (err) => {
      stdin.setRawMode(false);
      stdin.pause();
      stdin.removeListener('data', onData);
      process.stdout.write('\n');
      if (err) reject(err);
      else resolvePrompt(value);
    };
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n') return finish();
        if (ch === '\u0003') return finish(new Error('Cancelado por la usuaria.'));
        if (ch === '\u0008' || ch === '\u007f') {
          if (value.length > 0) {
            value = value.slice(0, -1);
            if (!hidden) process.stdout.write('\b \b');
          }
          continue;
        }
        if (ch < ' ') continue;
        value += ch;
        if (!hidden) process.stdout.write(ch);
      }
    };
    stdin.on('data', onData);
  });
}

/** Verificador SCRAM-SHA-256 (RFC 5802/7677) calculado en el cliente: la contraseña nunca viaja al servidor. */
function scramVerifier(password) {
  const iterations = 4096;
  const salt = randomBytes(16);
  const salted = pbkdf2Sync(Buffer.from(password, 'utf8'), salt, iterations, 32, 'sha256');
  const clientKey = createHmac('sha256', salted).update('Client Key').digest();
  const storedKey = createHash('sha256').update(clientKey).digest();
  const serverKey = createHmac('sha256', salted).update('Server Key').digest();
  return `SCRAM-SHA-256$${iterations}:${salt.toString('base64')}$${storedKey.toString('base64')}:${serverKey.toString('base64')}`;
}

const newPassword = () => randomBytes(32).toString('base64url');

/** Entorno mínimo para la herramienta de Electron: sin PG*, sin NOUS_*, sin ELECTRON_RUN_AS_NODE. */
function toolEnv() {
  const keep = [
    'SystemRoot',
    'windir',
    'ComSpec',
    'PATH',
    'PATHEXT',
    'LOCALAPPDATA',
    'APPDATA',
    'USERPROFILE',
    'TEMP',
    'TMP',
    'NUMBER_OF_PROCESSORS',
    'PROCESSOR_ARCHITECTURE',
    'OS',
  ];
  const env = {};
  for (const k of keep) if (process.env[k] !== undefined) env[k] = process.env[k];
  return env;
}

function runTool(toolArgs, stdinJson) {
  const require = createRequire(join(REPO, 'package.json'));
  const electron = require('electron');
  return new Promise((resolveTool, reject) => {
    const child = spawn(electron, [TOOL, ...toolArgs], {
      cwd: REPO,
      env: toolEnv(),
      stdio: ['pipe', 'pipe', 'ignore'],
      windowsHide: true,
    });
    let out = '';
    child.stdout.on('data', (d) => (out += d.toString('utf8')));
    child.on('error', reject);
    child.on('close', () => {
      const line = out.split(/\r?\n/).find((l) => l.startsWith('NOUS-RESULT:'));
      if (!line) return reject(new Error(`La herramienta de credenciales no respondió (${toolArgs[0]}).`));
      const result = JSON.parse(line.slice('NOUS-RESULT:'.length));
      if (!result.ok)
        return reject(new Error(`Herramienta de credenciales: ${result.error?.message ?? result.error}`));
      resolveTool(result);
    });
    child.stdin.end(stdinJson === undefined ? '' : JSON.stringify(stdinJson));
  });
}

function connect(database, user, password) {
  // Configuración completa y explícita: pg no toma nada de PGHOST, PGUSER, PGPASSWORD ni pgpass.
  return new pg.Client({
    host: '127.0.0.1',
    port: 5432,
    database,
    user,
    password,
    ssl: false,
    application_name: 'nous-aprovisionamiento',
    connectionTimeoutMillis: 8000,
  });
}

// ───────────────────────────── comprobaciones ─────────────────────────────

async function inspectEnvironment(admin, name, localAppData) {
  const spec = ENVIRONMENTS[name];
  const root = join(localAppData, 'NOUS', 'entornos', name);
  const q = await admin.query(
    `SELECT
       (SELECT oid FROM pg_database WHERE datname = $1) AS db_oid,
       (SELECT shobj_description(oid, 'pg_database') FROM pg_database WHERE datname = $1) AS db_comment,
       (SELECT pg_get_userbyid(datdba) FROM pg_database WHERE datname = $1) AS db_owner`,
    [spec.db],
  );
  const roles = {};
  for (const key of ['migrator', 'runtime']) {
    const r = await admin.query(
      `SELECT rolname, rolsuper, rolcreatedb, rolcreaterole, rolreplication, rolbypassrls, rolinherit, rolcanlogin,
              shobj_description(oid, 'pg_authid') AS comment,
              (SELECT count(*) FROM pg_auth_members m WHERE m.member = r.oid OR m.roleid = r.oid)::int AS memberships
         FROM pg_roles r WHERE rolname = $1`,
      [spec[key]],
    );
    roles[key] = r.rows[0] ?? null;
  }
  let disk = null;
  if (existsSync(join(root, MARK_FILE))) {
    try {
      disk = JSON.parse(await readFile(join(root, MARK_FILE), 'utf8'));
    } catch {
      disk = { invalid: true };
    }
  }
  const row = q.rows[0];
  const state = {
    name,
    spec,
    root,
    dbExists: row.db_oid !== null,
    dbComment: row.db_comment,
    dbOwner: row.db_owner,
    roles,
    disk,
    problems: [],
    plan: 'crear',
  };

  const nothing = !state.dbExists && !roles.migrator && !roles.runtime;
  const everything = state.dbExists && roles.migrator && roles.runtime;
  if (nothing) {
    if (disk)
      state.problems.push(
        `existe ${MARK_FILE} sin base ni roles (marca huérfana); revísala y apártala a mano`,
      );
    state.plan = 'crear';
  } else if (everything) {
    state.plan = 'existente';
    const expected = disk?.installationId ? `NOUS:${name}:${disk.installationId}` : null;
    if (!expected) state.problems.push(`la base y los roles existen pero falta una marca en disco válida`);
    if (state.dbOwner !== spec.migrator)
      state.problems.push(`el propietario de ${spec.db} no es ${spec.migrator}`);
    if (expected && state.dbComment !== expected)
      state.problems.push(`${spec.db} no lleva la identidad esperada`);
    for (const key of ['migrator', 'runtime']) {
      const r = roles[key];
      if (expected && r.comment !== expected)
        state.problems.push(`${r.rolname} no lleva la identidad esperada`);
      if (
        r.rolsuper ||
        r.rolcreatedb ||
        r.rolcreaterole ||
        r.rolreplication ||
        r.rolbypassrls ||
        r.rolinherit ||
        !r.rolcanlogin
      )
        state.problems.push(`${r.rolname} tiene atributos distintos de los esperados`);
      if (r.memberships > 0)
        state.problems.push(`${r.rolname} pertenece a otros roles o los tiene como miembros`);
    }
  } else {
    state.plan = 'parcial';
    state.problems.push(
      `estado parcial: base ${state.dbExists ? 'existe' : 'no existe'}, ${spec.migrator} ${roles.migrator ? 'existe' : 'no existe'}, ${spec.runtime} ${roles.runtime ? 'existe' : 'no existe'}`,
    );
  }
  return state;
}

async function verifyDatabaseMark(adminPassword, adminUser, state) {
  const c = connect(state.spec.db, adminUser, adminPassword);
  await c.connect();
  try {
    const r = await c.query(
      `SELECT environment, installation_id::text AS id, database_name FROM nous_meta.environment WHERE id = 1`,
    );
    const m = r.rows[0];
    if (!m) return 'sin marca en la base';
    if (
      m.environment !== state.name ||
      m.database_name !== state.spec.db ||
      m.id !== state.disk?.installationId
    )
      return 'la marca de la base no coincide con la marca en disco';
    return null;
  } catch {
    return 'no se pudo leer la marca de la base';
  } finally {
    await c.end();
  }
}

// ───────────────────────────── creación ─────────────────────────────

async function createEnvironment(admin, adminUser, adminPassword, state, created) {
  const { spec, name, root } = state;
  const installationId = randomUUID();
  const identity = `NOUS:${name}:${installationId}`;
  const passwords = { migrator: newPassword(), runtime: newPassword() };

  // 1. Primero las credenciales cifradas: si safeStorage falla, no se ha tocado PostgreSQL.
  await runTool(['guardar', name], {
    'postgres.migrator': passwords.migrator,
    'postgres.runtime': passwords.runtime,
  });

  // 2. Roles con mínimo privilegio y verificador SCRAM.
  await admin.query(
    `CREATE ROLE ${ident(spec.migrator)} ${ROLE_FLAGS} CONNECTION LIMIT 5 PASSWORD ${admin.escapeLiteral(scramVerifier(passwords.migrator))}`,
  );
  created.push({ kind: 'role', name: spec.migrator, identity });
  await admin.query(`COMMENT ON ROLE ${ident(spec.migrator)} IS ${admin.escapeLiteral(identity)}`);
  await admin.query(
    `CREATE ROLE ${ident(spec.runtime)} ${ROLE_FLAGS} CONNECTION LIMIT 20 PASSWORD ${admin.escapeLiteral(scramVerifier(passwords.runtime))}`,
  );
  created.push({ kind: 'role', name: spec.runtime, identity });
  await admin.query(`COMMENT ON ROLE ${ident(spec.runtime)} IS ${admin.escapeLiteral(identity)}`);

  // 3. Base propiedad del rol de migración; CONNECT solo para sus dos roles.
  await admin.query(
    `CREATE DATABASE ${ident(spec.db)} OWNER ${ident(spec.migrator)} TEMPLATE template0 ENCODING 'UTF8'`,
  );
  created.push({ kind: 'database', name: spec.db, identity });
  await admin.query(`COMMENT ON DATABASE ${ident(spec.db)} IS ${admin.escapeLiteral(identity)}`);
  await admin.query(`REVOKE ALL ON DATABASE ${ident(spec.db)} FROM PUBLIC`);
  await admin.query(`GRANT CONNECT ON DATABASE ${ident(spec.db)} TO ${ident(spec.runtime)}`);

  // 4. Esquemas, extensión y marca de entorno (la crea el rol de migración: ARCHITECTURE §16.4, punto 1).
  const c = connect(spec.db, adminUser, adminPassword);
  await c.connect();
  try {
    await c.query('BEGIN');
    await c.query(`REVOKE ALL ON SCHEMA public FROM PUBLIC`);
    await c.query(`CREATE SCHEMA nous_ext`);
    await c.query(`CREATE EXTENSION unaccent WITH SCHEMA nous_ext`);
    await c.query(`GRANT USAGE ON SCHEMA nous_ext TO ${ident(spec.migrator)}, ${ident(spec.runtime)}`);
    await c.query(`CREATE SCHEMA nous_meta AUTHORIZATION ${ident(spec.migrator)}`);
    await c.query(`CREATE SCHEMA nous AUTHORIZATION ${ident(spec.migrator)}`);
    await c.query(`SET LOCAL ROLE ${ident(spec.migrator)}`);
    await c.query(`CREATE TABLE nous_meta.environment (
      id smallint PRIMARY KEY CHECK (id = 1),
      environment text NOT NULL CHECK (environment IN ('app', 'dev', 'test', 'verify')),
      installation_id uuid NOT NULL,
      database_name text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now())`);
    await c.query(
      `INSERT INTO nous_meta.environment (id, environment, installation_id, database_name) VALUES (1, $1, $2, current_database())`,
      [name, installationId],
    );
    await c.query(`GRANT USAGE ON SCHEMA nous_meta, nous TO ${ident(spec.runtime)}`);
    await c.query(`GRANT SELECT ON nous_meta.environment TO ${ident(spec.runtime)}`);
    await c.query('COMMIT');
  } catch (e) {
    await c.query('ROLLBACK').catch(() => undefined);
    throw e;
  } finally {
    await c.end();
  }

  // 5. Marca en disco (nunca sobrescribe).
  await mkdir(root, { recursive: true });
  const markPath = join(root, MARK_FILE);
  await writeFile(
    markPath,
    `${JSON.stringify({ environment: name, installationId, database: spec.db, createdAt: new Date().toISOString(), format: 1 }, null, 2)}\n`,
    { flag: 'wx' },
  );
  created.push({ kind: 'mark', name: markPath, identity });

  // 6. Verificación con las credenciales nuevas (desde memoria; nunca se muestran).
  for (const key of ['migrator', 'runtime']) {
    const v = connect(spec.db, spec[key], passwords[key]);
    await v.connect();
    try {
      const r = await v.query(
        `SELECT current_user AS u, r.rolsuper, r.rolcreatedb, r.rolcreaterole,
                has_schema_privilege('nous', 'CREATE') AS create_nous,
                (SELECT environment FROM nous_meta.environment WHERE id = 1) AS env
           FROM pg_roles r WHERE r.rolname = current_user`,
      );
      const row = r.rows[0];
      if (row.u !== spec[key] || row.rolsuper || row.rolcreatedb || row.rolcreaterole || row.env !== name)
        throw new Error(`La verificación de ${spec[key]} no coincide con lo esperado`);
      if (key === 'runtime' && row.create_nous)
        throw new Error('El rol de ejecución puede crear objetos en nous');
    } finally {
      await v.end();
    }
  }
  passwords.migrator = '';
  passwords.runtime = '';
  return installationId;
}

async function rollback(admin, created) {
  for (const item of [...created].reverse()) {
    try {
      if (item.kind === 'mark') {
        const m = JSON.parse(await readFile(item.name, 'utf8'));
        if (`NOUS:${m.environment}:${m.installationId}` === item.identity) await rm(item.name);
      } else if (item.kind === 'database') {
        const r = await admin.query(
          `SELECT shobj_description(oid, 'pg_database') AS c FROM pg_database WHERE datname = $1`,
          [item.name],
        );
        if (r.rows[0]?.c === item.identity)
          await admin.query(`DROP DATABASE ${ident(item.name)} WITH (FORCE)`);
      } else if (item.kind === 'role') {
        const r = await admin.query(
          `SELECT shobj_description(oid, 'pg_authid') AS c FROM pg_roles WHERE rolname = $1`,
          [item.name],
        );
        if (r.rows[0]?.c === item.identity) await admin.query(`DROP ROLE ${ident(item.name)}`);
      }
      say(`  deshecho: ${item.kind} ${item.kind === 'mark' ? MARK_FILE : item.name}`);
    } catch (e) {
      say(`  NO se pudo deshacer ${item.kind} ${item.name}: ${e.message}`);
    }
  }
}

async function resetCredentials(admin, state) {
  const { spec, name } = state;
  const passwords = { migrator: newPassword(), runtime: newPassword() };
  await runTool(['guardar', name], {
    'postgres.migrator': passwords.migrator,
    'postgres.runtime': passwords.runtime,
  });
  for (const key of ['migrator', 'runtime'])
    await admin.query(
      `ALTER ROLE ${ident(spec[key])} PASSWORD ${admin.escapeLiteral(scramVerifier(passwords[key]))}`,
    );
}

// ───────────────────────────── PoC-03 ─────────────────────────────

async function runPoc03(admin, adminUser, adminPassword, localAppData) {
  const id = randomBytes(4).toString('hex');
  const name = `nous_poc03_${id}`;
  const identity = `NOUS:poc03:${id}`;
  const base = join(localAppData, 'NOUS', 'entornos', 'poc03');
  const roots = [join(base, id), join(base, `${id}-ajena`)];
  const password = newPassword();
  const created = [];
  try {
    await admin.query(
      `CREATE ROLE ${ident(name)} ${ROLE_FLAGS} CONNECTION LIMIT 5 PASSWORD ${admin.escapeLiteral(scramVerifier(password))}`,
    );
    created.push({ kind: 'role', name, identity });
    await admin.query(`COMMENT ON ROLE ${ident(name)} IS ${admin.escapeLiteral(identity)}`);
    await admin.query(
      `CREATE DATABASE ${ident(name)} OWNER ${ident(name)} TEMPLATE template0 ENCODING 'UTF8'`,
    );
    created.push({ kind: 'database', name, identity });
    await admin.query(`COMMENT ON DATABASE ${ident(name)} IS ${admin.escapeLiteral(identity)}`);
    await admin.query(`REVOKE ALL ON DATABASE ${ident(name)} FROM PUBLIC`);
    await admin.query(`GRANT CONNECT ON DATABASE ${ident(name)} TO ${ident(name)}`);
    const c = connect(name, adminUser, adminPassword);
    await c.connect();
    try {
      await c.query(`SET ROLE ${ident(name)}`);
      await c.query(`CREATE TABLE public.poc03_datos (id int PRIMARY KEY, nota text NOT NULL)`);
      await c.query(`INSERT INTO public.poc03_datos VALUES (1, 'dato sintético de PoC-03')`);
    } finally {
      await c.end();
    }
    for (const r of roots) await mkdir(r, { recursive: true });
    await writeFile(join(roots[0], 'poc03-desechable.json'), JSON.stringify({ identity }), { flag: 'wx' });
    const result = await runTool(['poc03', roots[0]], {
      role: name,
      database: name,
      password,
      binDir: PG_BIN,
    });
    return result.report;
  } finally {
    await rollback(admin, created);
    for (const r of roots) {
      const rel = relative(base, r);
      if (!rel.startsWith('..') && !isAbsolute(rel) && /^[0-9a-f]{8}(-ajena)?$/.test(rel))
        await rm(r, { recursive: true, force: true });
    }
  }
}

// ───────────────────────────── principal ─────────────────────────────

async function main() {
  const opt = args();
  const localAppData = process.env.LOCALAPPDATA;
  if (!localAppData || !isAbsolute(localAppData)) throw new Error('LOCALAPPDATA no es una ruta absoluta.');
  if (!existsSync(TOOL)) throw new Error('Falta out/main/credential-tool.js: ejecuta antes «npm run build».');
  if (!existsSync(join(PG_BIN, 'pg_dump.exe')))
    throw new Error(`No se encuentra PostgreSQL 17 en ${PG_BIN}.`);

  say('NOUS · aprovisionamiento de M0 (PostgreSQL 17, 127.0.0.1:5432)');
  say('La contraseña de administración no se muestra, no se guarda y solo se usa en esta ejecución.\n');
  const adminUser =
    (await prompt('Rol administrador de PostgreSQL [postgres]: ', false)).trim() || 'postgres';
  if (!/^[A-Za-z_][A-Za-z0-9_]{0,62}$/.test(adminUser))
    throw new Error('Nombre de rol administrador no válido.');
  const adminPassword = await prompt(`Contraseña de ${adminUser}: `, true);

  const admin = connect('postgres', adminUser, adminPassword);
  await admin.connect();
  try {
    await admin.query(`SET log_statement = 'none'`).catch(() => undefined);
    const info = (
      await admin.query(
        `SELECT current_setting('server_version_num')::int AS v, current_setting('server_version') AS version,
                inet_server_port() AS port, r.rolsuper
           FROM pg_roles r WHERE r.rolname = current_user`,
      )
    ).rows[0];
    if (Math.floor(info.v / 10000) !== 17)
      throw new Error(`Se esperaba PostgreSQL 17 y la instancia es ${info.version}.`);
    if (info.port !== 5432) throw new Error('Se esperaba la instancia oficial en el puerto 5432.');
    if (!info.rolsuper) throw new Error(`${adminUser} no es superusuario; el aprovisionamiento lo necesita.`);
    say(`Instancia: PostgreSQL ${info.version} en 127.0.0.1:5432.`);

    // Comprobación completa antes de cualquier cambio.
    const states = [];
    for (const name of opt.envs) {
      const s = await inspectEnvironment(admin, name, localAppData);
      if (s.plan === 'existente' && !s.problems.length) {
        const markProblem = await verifyDatabaseMark(adminPassword, adminUser, s);
        if (markProblem) s.problems.push(markProblem);
      }
      const vault = await runTool(['comprobar', name]);
      if (!vault.available) s.problems.push('safeStorage no está disponible en esta sesión de Windows');
      s.vaultComplete = vault.has['postgres.migrator'] && vault.has['postgres.runtime'];
      if (s.plan === 'existente' && !s.vaultComplete && !opt.resetCredentials)
        s.problems.push('faltan credenciales cifradas; vuelve a ejecutar con --restablecer-credenciales');
      states.push(s);
    }
    const others = (
      await admin.query(
        `SELECT count(*)::int AS n FROM pg_database d
          WHERE NOT d.datistemplate AND d.datname NOT IN ('postgres', 'nous_dev', 'nous_test')
            AND has_database_privilege('public', d.oid, 'CONNECT')`,
      )
    ).rows[0].n;

    say('\nPlan:');
    for (const s of states) {
      const what =
        s.plan === 'crear'
          ? 'crear base, roles, esquemas, marca y credenciales cifradas'
          : s.plan === 'existente'
            ? opt.resetCredentials && !s.vaultComplete
              ? 'ya existe; restablecer credenciales'
              : 'ya existe y coincide; sin cambios'
            : 'estado parcial';
      say(`  ${s.spec.db}: ${what}`);
      for (const p of s.problems) say(`    ✗ ${p}`);
    }
    if (opt.poc03) say('  PoC-03: rol y base desechables nous_poc03_<id>; se eliminan al terminar');
    if (others > 0)
      say(
        `  Aviso: ${others} base(s) ajena(s) conceden CONNECT a PUBLIC; los roles de NOUS podrían conectarse a ellas (no se modifican).`,
      );

    if (states.some((s) => s.problems.length)) {
      say('\nHay discrepancias: no se ha modificado nada.');
      process.exitCode = 1;
      return;
    }
    if (opt.check) {
      say('\n--comprobar: no se ha modificado nada.');
      return;
    }
    const confirm = (await prompt('\nEscribe «aprovisionar» para continuar: ', false)).trim();
    if (confirm !== 'aprovisionar') {
      say('Cancelado: no se ha modificado nada.');
      return;
    }

    // PoC-03 primero: sin superar sus casos automáticos no se persiste ninguna credencial de entorno.
    if (opt.poc03) {
      say('\nPoC-03 en curso (safeStorage, pg, pg_dump, WMI, registros)…');
      const report = await runPoc03(admin, adminUser, adminPassword, localAppData);
      const outDir = join(REPO, 'out', 'poc03');
      await mkdir(outDir, { recursive: true });
      await writeFile(
        join(outDir, 'informe.json'),
        `${JSON.stringify({ at: new Date().toISOString(), ...report }, null, 2)}\n`,
      );
      for (const c of report.checks) say(`  ${c.ok ? '✓' : '✗'} ${c.id}: ${c.detail}`);
      for (const o of report.observations) say(`  · ${o}`);
      say(`  Informe sin secretos: out/poc03/informe.json`);
      if (report.checks.some((c) => !c.ok)) {
        say('\nPoC-03 no supera todos los casos automáticos: no se persiste ninguna credencial de entorno.');
        process.exitCode = 1;
        return;
      }
    }
    for (const s of states) {
      if (s.plan === 'existente') {
        if (opt.resetCredentials && !s.vaultComplete) {
          await resetCredentials(admin, s);
          say(`  ${s.spec.db}: credenciales restablecidas y cifradas.`);
        }
        continue;
      }
      const created = [];
      try {
        await createEnvironment(admin, adminUser, adminPassword, s, created);
        say(
          `  ${s.spec.db}: aprovisionada (roles ${s.spec.migrator} y ${s.spec.runtime}; credenciales cifradas).`,
        );
      } catch (e) {
        say(`  ${s.spec.db}: error (${e.message}). Deshaciendo lo creado en esta ejecución…`);
        await rollback(admin, created);
        process.exitCode = 1;
        return;
      }
    }

    say('\nTerminado.');
  } finally {
    await admin.end().catch(() => undefined);
  }
}

main().catch((e) => {
  say(`\nError: ${e instanceof Error ? e.message : String(e)}`);
  process.exitCode = 1;
});
