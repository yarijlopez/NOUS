import { lstat, mkdir, realpath } from 'node:fs/promises';
import { join, resolve, relative } from 'node:path';
import type { AdvisorProvider, AdvisorFrame } from '../../../../shared/contracts/advisor/v1';
import { buildChildEnv, isWithin, pathKey, PathGuard } from '../../../sentinel/public';
import { requirePolicy, type ProcessSpec } from './transport';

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
  requirePolicy(!(await lstat(path)).isSymbolicLink());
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

export async function makeProfile(frame: Start): Promise<Profile> {
  const { provider, projectId } = frame.data;
  const root = await checkDirectory(frame.environmentRoot);
  const profiles = await folder(root, 'profiles');
  const p = await folder(profiles, provider);
  const home = await folder(p, projectId);
  const config = await folder(home, 'config');
  const cwd = await folder(home, 'workspace');
  const temp = await folder(await checkDirectory(frame.tempDir), 'advisor-' + projectId + '-' + provider);
  // No se abre ningún archivo de autenticación, ni siquiera durante el diagnóstico.
  for (const key of ['.codex', '.claude', '.mcp.json', 'AGENTS.md', 'CLAUDE.md', '.agents', '.git']) {
    requirePolicy(await absent(join(cwd, key)));
    requirePolicy(await absent(join(home, key)));
  }
  for (const key of [
    'config.toml',
    'AGENTS.md',
    'CLAUDE.md',
    'settings.json',
    'settings.local.json',
    'hooks.json',
    'hooks',
    'skills',
    'agents',
  ]) {
    requirePolicy(await absent(join(config, key)));
  }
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
      APPDATA: await folder(home, 'roaming'),
      LOCALAPPDATA: await folder(home, 'local'),
      ...(provider === 'codex'
        ? { CODEX_HOME: config }
        : {
            CLAUDE_CONFIG_DIR: config,
            DISABLE_AUTOUPDATER: '1',
            DISABLE_TELEMETRY: '1',
            DISABLE_ERROR_REPORTING: '1',
            CLAUDE_CODE_SAFE_MODE: '1',
            CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1',
            CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1',
          }),
    },
  });
  return { root, provider, exe: frame.exe, config, cwd, env };
}

// Texto copiable en PowerShell. Solo main lo construye, con los valores validados por main.
// El perfil solo afecta al proceso hijo y NOUS no recibe ni analiza la respuesta al login.
export function loginInstruction(root: string, exe: string, provider: AdvisorProvider, projectId: string) {
  const { home, config, cwd } = paths(root, provider, projectId);
  const quote = (s: string) => "'" + s.replaceAll("'", "''") + "'";
  const psPath = (value: string) => {
    for (const key of ['LOCALAPPDATA', 'APPDATA', 'USERPROFILE']) {
      const prefix = process.env[key];
      if (prefix && !PathGuard.checkSyntax(value) && isWithin(prefix, value))
        return '(Join-Path $env:' + key + ' ' + quote(relative(prefix, value)) + ')';
    }
    return quote(value);
  };
  const configName = provider === 'codex' ? 'CODEX_HOME' : 'CLAUDE_CONFIG_DIR';
  const args =
    provider === 'codex'
      ? 'login -c cli_auth_credentials_store=file -c skills.bundled.enabled=false -c analytics.enabled=false'
      : '--safe-mode --restricted --strict-mcp-config auth login --claudeai';
  const env: Record<string, string> = {
    USERPROFILE: home,
    HOME: home,
    APPDATA: join(home, 'roaming'),
    LOCALAPPDATA: join(home, 'local'),
    [configName]: config,
    ...(provider === 'claude-code'
      ? {
          CLAUDE_CODE_SAFE_MODE: '1',
          DISABLE_AUTOUPDATER: '1',
          CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1',
        }
      : {}),
  };
  return [
    '& { $p = [System.Diagnostics.ProcessStartInfo]::new()',
    '$p.UseShellExecute = $false',
    '$p.FileName = ' + psPath(exe),
    '$p.WorkingDirectory = ' + psPath(cwd),
    '$p.Arguments = ' + quote(args),
    '$p.EnvironmentVariables.Clear()',
    "foreach ($n in 'SystemRoot','windir','ComSpec','TEMP','TMP','OS','PROCESSOR_ARCHITECTURE') { $p.EnvironmentVariables[$n] = [Environment]::GetEnvironmentVariable($n) }",
    '$p.EnvironmentVariables["PATH"] = "$env:SystemRoot\\System32;$env:SystemRoot"',
    ...Object.entries(env).map(([k, v]) => '$p.EnvironmentVariables[' + quote(k) + '] = ' + psPath(v)),
    '[System.Diagnostics.Process]::Start($p).WaitForExit() }',
  ].join('; ');
}
