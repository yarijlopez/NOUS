// RNF-PORT-002. La plataforma se determina en main, nunca mediante IPC ni variables de redirección.
import { posix, win32 } from 'node:path';
import { buildChildEnv } from '../../../modules/sentinel/public';

type Env = Readonly<Record<string, string | undefined>>;

export function platformPaths(platform: NodeJS.Platform = process.platform) {
  if (platform === 'win32') return win32;
  if (platform === 'darwin') return posix;
  throw new Error('Esta plataforma no tiene adaptador de datos.');
}

export function localDataDirectory(
  platform: NodeJS.Platform,
  env: Env,
  appData: () => string,
): string | undefined {
  if (platform === 'win32') return env['LOCALAPPDATA'];
  if (platform !== 'darwin') return undefined;
  // En macOS la base pertenece a Electron. No reutilizamos perfiles Windows ni un HOME del proyecto.
  const base = appData();
  return base.startsWith('/') && base !== '/' && posix.normalize(base) === base && !base.includes('\\')
    ? base
    : undefined;
}

export function testPathKey(root: string, platform: NodeJS.Platform) {
  return platform === 'win32' ? root.toLowerCase() : root;
}

// Solo hay un transporte de consultas comprobado en Windows. No heredar el shell del usuario en otros sistemas.
export function advisorEnvironment(platform: NodeJS.Platform, base: Env, tempDir: string) {
  const system = base['SystemRoot'];
  if (platform !== 'win32' || !system || !win32.isAbsolute(system)) return null;
  return buildChildEnv({
    base,
    tempDir,
    set: {
      PATH: win32.join(system, 'System32') + ';' + system,
      ComSpec: win32.join(system, 'System32', 'cmd.exe'),
    },
  });
}

export function supportsProjectServices(platform: NodeJS.Platform) {
  return platform === 'win32';
}
