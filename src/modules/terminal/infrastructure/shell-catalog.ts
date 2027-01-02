// RF-TERMINAL-002, CT-E-11. Nunca se busca en el directorio del proyecto ni se ejecuta
// el primer resultado de PATH. Solo se exponen identificadores y disponibilidad.
import { stat } from 'node:fs/promises';
import { win32 } from 'node:path';
import type { ShellId, ShellInfo } from '../../../shared/contracts/terminal/protocol';
import { buildChildEnv, defaultProtectedLocations, PathGuard } from '../../sentinel/public';

type Env = Readonly<Record<string, string | undefined>>;

const SHELLS: Record<ShellId, { label: string; args: string[] }> = {
  pwsh: { label: 'PowerShell 7', args: ['-NoLogo', '-NoProfile'] },
  powershell: { label: 'Windows PowerShell', args: ['-NoLogo', '-NoProfile'] },
  cmd: { label: 'CMD', args: ['/d'] },
  'git-bash': { label: 'Git Bash', args: ['--noprofile', '--norc', '-i'] },
};

export function terminalEnvironment(base: Env): Record<string, string> {
  return buildChildEnv({
    base,
    inherit: [
      'SystemDrive',
      'ProgramFiles',
      'ProgramW6432',
      'ProgramData',
      'CommonProgramFiles',
      'USERPROFILE',
      'USERNAME',
      'USERDOMAIN',
      'HOMEDRIVE',
      'HOMEPATH',
      'LOCALAPPDATA',
      'APPDATA',
      'COMPUTERNAME',
      'PUBLIC',
      'ALLUSERSPROFILE',
      'TEMP',
      'TMP',
      // nvm para Windows localiza con ellas su configuración. Solo contienen rutas.
      'NVM_HOME',
      'NVM_SYMLINK',
    ],
  });
}

function at(base: string | undefined, ...parts: string[]): string[] {
  return base && /^[a-z]:\\/i.test(base) ? [win32.join(base, ...parts)] : [];
}

export function shellCandidates(id: ShellId, env: Env): string[] {
  const programs = env['ProgramFiles'];
  const local = env['LOCALAPPDATA'];
  const profile = env['USERPROFILE'];
  switch (id) {
    case 'pwsh':
      return [
        ...at(programs, 'PowerShell', '7', 'pwsh.exe'),
        ...at(profile, 'scoop', 'apps', 'pwsh', 'current', 'pwsh.exe'),
      ];
    case 'powershell':
      return at(env['SystemRoot'], 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    case 'cmd':
      return at(env['SystemRoot'], 'System32', 'cmd.exe');
    case 'git-bash':
      return [
        ...at(programs, 'Git', 'bin', 'bash.exe'),
        ...at(local, 'Programs', 'Git', 'bin', 'bash.exe'),
        ...at(profile, 'scoop', 'apps', 'git', 'current', 'bin', 'bash.exe'),
      ];
  }
}

export async function resolveShell(id: ShellId, base: Env) {
  for (const file of shellCandidates(id, base)) {
    const metadata = await stat(file).catch(() => null);
    if (!metadata?.isFile()) continue;
    const env = terminalEnvironment(base);
    env['TERM'] = 'xterm-256color';
    env['COLORTERM'] = 'truecolor';
    if (id === 'git-bash') {
      const git = win32.dirname(win32.dirname(file));
      env['PATH'] = [win32.join(git, 'mingw64', 'bin'), win32.join(git, 'usr', 'bin'), env['PATH']]
        .filter(Boolean)
        .join(';');
      env['MSYSTEM'] = 'MINGW64';
      env['CHERE_INVOKING'] = '1';
      env['LANG'] = 'es_ES.UTF-8';
    }
    return { file, args: [...SHELLS[id].args], env };
  }
  return null;
}

export async function listShells(base: Env): Promise<ShellInfo[]> {
  return Promise.all(
    (Object.keys(SHELLS) as ShellId[]).map(async (id) => ({
      id,
      label: SHELLS[id].label,
      available: Boolean(await resolveShell(id, base)),
    })),
  );
}

// La raíz guardada ya era canónica. Si ahora es una unión a otra ubicación se rechaza.
export async function validateTerminalDirectory(cwd: string, base: Env): Promise<boolean> {
  const result = await new PathGuard(defaultProtectedLocations(base)).canonicalDirectory(cwd);
  return result.ok && result.value.canonical === cwd;
}
