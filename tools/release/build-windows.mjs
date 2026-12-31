// DP-15. Solo produce una evaluación local. No se cargan cuentas ni certificados.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { cpSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { verifyWindows } from './verify-windows.mjs';

if (process.platform !== 'win32' || process.arch !== 'x64')
  throw new Error('La evaluación requiere Windows x64.');
if (process.env.NOUS_E2E_BUILD === '1') throw new Error('La evaluación no admite NOUS_E2E_BUILD.');

const root = fileURLToPath(new URL('../../', import.meta.url));
const env = {
  NOUS_EVALUATION_BUILD: '1',
  CSC_IDENTITY_AUTO_DISCOVERY: 'false',
};
for (const name of [
  'SystemRoot',
  'WINDIR',
  'ComSpec',
  'PATHEXT',
  'PATH',
  'TEMP',
  'TMP',
  'USERPROFILE',
  'LOCALAPPDATA',
  'APPDATA',
  'ProgramFiles',
  'ProgramFiles(x86)',
  'PROCESSOR_ARCHITECTURE',
]) {
  if (process.env[name]) env[name] = process.env[name];
}

function run(...args) {
  execFileSync(process.execPath, args, { cwd: root, stdio: 'inherit', windowsHide: true, env });
}

// En un worktree con node_modules enlazado, npm list omite dependencias transitivas de pg.
// Crear una copia de producción acotada por el lockfile. El árbol compartido permanece intacto.
function copyForJunction(stage) {
  for (const path of [
    'package.json',
    'package-lock.json',
    'out/main',
    'out/preload',
    'out/renderer',
    'db/migrations',
  ]) {
    cpSync(join(root, path), join(stage, path), { recursive: true });
  }
  const { packages } = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8'));
  for (const [path, pkg] of Object.entries(packages)) {
    if (!path || pkg.dev || pkg.devOptional || pkg.peer) continue;
    if (!/^node_modules\/(?:@[\w-]+\/)?[\w.-]+$/.test(path) || path.endsWith('/..') || path.endsWith('/.'))
      throw new Error('Revisar la estructura del lockfile antes de empaquetar.');
    cpSync(join(root, path), join(stage, path), {
      recursive: true,
      filter: (source) => !source.endsWith('\\node_modules'),
    });
  }
}

run('node_modules/electron-vite/bin/electron-vite.js', 'build');
const dist = join(root, 'dist');
mkdirSync(dist, { recursive: true });
const linked = lstatSync(join(root, 'node_modules')).isSymbolicLink();
const stage = linked ? mkdtempSync(join(dist, '.release-')) : null;
try {
  if (stage) copyForJunction(stage);
  run(
    'node_modules/electron-builder/out/cli/cli.js',
    '--win',
    'nsis',
    '--x64',
    '--publish',
    'never',
    '--config',
    'electron-builder.config.cjs',
    ...(stage ? ['--config.directories.app=' + stage] : []),
  );
} finally {
  if (stage && dirname(realpathSync(stage)) === realpathSync(dist) && !lstatSync(stage).isSymbolicLink())
    rmSync(stage, { recursive: true, maxRetries: 3 });
}
await verifyWindows({ record: true });
