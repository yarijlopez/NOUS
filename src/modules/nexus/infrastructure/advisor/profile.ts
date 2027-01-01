import { lstat, mkdir, opendir, realpath } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import type { AdvisorProvider, AdvisorFrame } from '../../../../shared/contracts/advisor/v1';
import { buildChildEnv, isWithin, pathKey, PathGuard } from '../../../sentinel/public';
import { Failure, requirePolicy, type ProcessSpec } from './transport';

type Start = Exclude<AdvisorFrame, { type: 'cancel' }>;
export interface Profile extends ProcessSpec {
  config: string;
  provider: AdvisorProvider;
  root: string;
}

// No se busca en PATH ni en el proyecto. Se permiten únicamente las distribuciones nativas conocidas.
export async function locateAdvisor(provider: AdvisorProvider, base: NodeJS.ProcessEnv = process.env) {
  const local = base['USERPROFILE'];
  const roaming = base['APPDATA'];
  const npm = roaming ? join(roaming, 'npm', 'node_modules', '@openai') : null;
  const vendor = ['codex-win32-x64', 'vendor', 'x86_64-pc-windows-msvc', 'bin', 'codex.exe'];
  const candidates =
    provider === 'codex'
      ? [
          npm && join(npm, 'codex', 'node_modules', '@openai', ...vendor),
          npm && join(npm, ...vendor),
          local && join(local, '.local', 'bin', 'codex.exe'),
        ]
      : [local && join(local, '.local', 'bin', 'claude.exe')];
  for (const file of candidates) {
    if (!file || PathGuard.checkSyntax(file)) continue;
    try {
      if ((await lstat(file)).isFile() && pathKey(await realpath(file)) === pathKey(resolve(file)))
        return file;
    } catch {
      /* Probar otra ubicación conocida. */
    }
  }
  return null;
}

export async function checkDirectory(dir: string) {
  const checked = await new PathGuard({ protectedRoots: [], protectedExact: [] }).canonicalDirectory(dir);
  requirePolicy(checked.ok && checked.value.key === pathKey(resolve(dir)));
  requirePolicy((await lstat(dir)).isDirectory());
  return checked.value.canonical;
}
async function folder(parent: string, name: string) {
  const path = join(parent, name);
  requirePolicy(isWithin(parent, path));
  try {
    await mkdir(path, { mode: 0o700 });
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e;
  }
  return checkDirectory(path);
}
async function absent(path: string) {
  try {
    await lstat(path);
    return false;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === 'ENOENT';
  }
}
export function paths(root: string, provider: AdvisorProvider, projectId: string) {
  const home = join(root, 'profiles', provider, projectId);
  return { home, config: join(home, 'config'), cwd: join(home, 'workspace') };
}

const markers = [
  '.codex',
  '.claude',
  '.claude-plugin',
  '.mcp.json',
  '.agents',
  '.git',
  'AGENTS.md',
  'AGENTS.override.md',
  'CLAUDE.md',
  'CLAUDE.local.md',
];
const configMarkers = [
  ...markers,
  'config.toml',
  'settings.json',
  'settings.local.json',
  'hooks.json',
  'hooks',
  'plugins',
  'commands',
  'rules',
  'output-styles',
  'managed-settings.json',
  'managed-settings.d',
  'requirements.toml',
  'policies',
  'instructions.md',
  'skills',
  'agents',
];
// Solo se comprueban nombres concretos en los ancestros que pertenecen a NOUS y en config.
// No se enumeran los archivos del perfil ni se abre ningún archivo de autenticación.
async function checkMarkers(dir: string, names: string[]) {
  for (const name of names) requirePolicy(await absent(join(dir, name)));
}
async function emptyWorkspace(cwd: string) {
  const directory = await opendir(cwd);
  try {
    requirePolicy((await directory.read()) === null);
  } finally {
    await directory.close();
  }
}

// Compara los arranques de una misma operación. La huella del acta se comprueba aparte.
async function executableStamp(exe: string) {
  requirePolicy(!PathGuard.checkSyntax(exe));
  const file = await lstat(exe, { bigint: true });
  requirePolicy(file.isFile() && pathKey(await realpath(exe)) === pathKey(resolve(exe)));
  return [file.dev, file.ino, file.size, file.mtimeNs, file.ctimeNs, file.birthtimeNs].join('/');
}

export async function makeProfile(frame: Start): Promise<Profile> {
  const { provider, projectId } = frame.data;
  const exe = frame.exe;
  const root = await checkDirectory(frame.environmentRoot);
  const requestedTemp = resolve(frame.tempDir);
  requirePolicy(
    isWithin(root, requestedTemp) &&
      pathKey(root) !== pathKey(requestedTemp) &&
      !isWithin(join(root, 'profiles'), requestedTemp),
  );
  const tempRoot = await checkDirectory(frame.tempDir);
  const profiles = await folder(root, 'profiles');
  const p = await folder(profiles, provider);
  const home = await folder(p, projectId);
  const config = await folder(home, 'config');
  const cwd = await folder(home, 'workspace');
  const temp = await folder(tempRoot, 'advisor-' + projectId + '-' + provider);
  const roaming = await folder(home, 'roaming');
  const local = await folder(home, 'local');
  const sys = process.env['SystemRoot'];
  requirePolicy(sys && !PathGuard.checkSyntax(sys));
  const env = buildChildEnv({
    base: process.env,
    tempDir: temp,
    set: {
      PATH: [join(sys, 'System32'), sys].join(';'),
      ComSpec: join(sys, 'System32', 'cmd.exe'),
      USERPROFILE: home,
      HOME: home,
      APPDATA: roaming,
      LOCALAPPDATA: local,
      ...(provider === 'codex'
        ? { CODEX_HOME: config }
        : {
            CLAUDE_CONFIG_DIR: config,
            DISABLE_AUTOUPDATER: '1',
            DISABLE_TELEMETRY: '1',
            DISABLE_ERROR_REPORTING: '1',
            CLAUDE_CODE_SAFE_MODE: '1',
            // La restricción general puede omitir los contadores de la suscripción.
            // Se desactivan por separado telemetría, informes, encuestas y actualizaciones.
            ...(frame.type === 'login' ? { CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1' } : {}),
            CLAUDE_CODE_DISABLE_FEEDBACK_SURVEY: '1',
            CLAUDE_CODE_DISABLE_OFFICIAL_MARKETPLACE_AUTOINSTALL: '1',
            CLAUDE_CODE_DISABLE_FAST_MODE: '1',
            DISABLE_EXTRA_USAGE_COMMAND: '1',
            DO_NOT_TRACK: '1',
            CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1',
          }),
    },
  });
  // Cada proceso puede haber dejado cambios, incluso el que solo devolvió la versión.
  // Revalidar sin crear ni borrar nada y sin recorrer directorios ajenos a este perfil.
  const expectedEnv = Object.entries(env);
  let initialStamp: string | undefined;
  const beforeSpawn = async (spec: ProcessSpec) => {
    try {
      for (const dir of [root, profiles, p, home, config, roaming, local, tempRoot, temp, cwd])
        await checkDirectory(dir);
      for (const dir of [root, profiles, p, home]) await checkMarkers(dir, markers);
      await checkMarkers(config, configMarkers);
      await emptyWorkspace(cwd);
      const stamp = await executableStamp(exe);
      initialStamp ??= stamp;
      requirePolicy(
        stamp === initialStamp &&
          spec.exe === exe &&
          spec.cwd === cwd &&
          Object.keys(spec.env).length === expectedEnv.length &&
          expectedEnv.every(([key, value]) => spec.env[key] === value),
      );
    } catch {
      throw new Failure('E-CONFIG');
    }
  };
  const profile = { root, provider, exe, config, cwd, env, beforeSpawn };
  await beforeSpawn(profile);
  return profile;
}
