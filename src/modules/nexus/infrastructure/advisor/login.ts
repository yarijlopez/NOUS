// RF-NEXUS-004, RN-034. La CLI abre el navegador y recibe la respuesta directamente.
import { spawn } from 'node:child_process';
import type { Profile } from './profile';
import { cancelled, Failure } from './transport';

export function loginArguments(provider: Profile['provider']) {
  return provider === 'codex'
    ? [
        'login',
        '-c',
        'cli_auth_credentials_store="file"',
        '-c',
        'skills.bundled.enabled=false',
        '-c',
        'analytics.enabled=false',
        '-c',
        'feedback.enabled=false',
        '-c',
        'check_for_update_on_startup=false',
      ]
    : ['--safe-mode', '--restricted', '--strict-mcp-config', '--setting-sources', '', 'auth', 'login'];
}

export async function openLogin(profile: Profile, signal: AbortSignal): Promise<void> {
  cancelled(signal);
  if (profile.beforeSpawn) {
    await profile.beforeSpawn(profile);
    cancelled(signal);
  }
  // Sin tuberías, registros ni PTY. Ni siquiera una URL temporal pasa por NOUS.
  const child = spawn(profile.exe, loginArguments(profile.provider), {
    env: profile.env,
    cwd: profile.cwd,
    windowsHide: true,
    shell: false,
    stdio: 'ignore',
  });
  const exit = new Promise<number | null>((resolve) => {
    child.on('error', () => resolve(null));
    child.once('close', (code) => resolve(code));
  });
  // La cancelación del acceso no debe cerrar un navegador personal.
  const stop = () => {
    if (child.pid && child.exitCode === null && child.signalCode === null) child.kill();
  };
  signal.addEventListener('abort', stop, { once: true });
  try {
    const code = await exit;
    cancelled(signal);
    if (code !== 0)
      throw new Failure('E-AUTH', 'No se completó el acceso. Comprueba la sesión antes de reintentar.');
  } finally {
    signal.removeEventListener('abort', stop);
  }
}
