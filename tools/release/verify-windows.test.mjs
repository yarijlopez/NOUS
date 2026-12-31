import { createRequire } from 'node:module';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkFuses, checkPath } from './verify-windows.mjs';

const load = createRequire(import.meta.url);
const configPath = load.resolve('../../electron-builder.config.cjs');

function config(evaluation, e2e) {
  vi.stubEnv('NOUS_EVALUATION_BUILD', evaluation);
  vi.stubEnv('NOUS_E2E_BUILD', e2e);
  Reflect.deleteProperty(load.cache, configPath);
  return load(configPath);
}

afterEach(() => {
  Reflect.deleteProperty(load.cache, configPath);
  vi.unstubAllEnvs();
});

describe('[RNF-PORT-001] Evaluación NSIS local (DP-15)', () => {
  it('aísla la evaluación del empaquetado normal y E2E', () => {
    const normal = config('0', '0');
    const evaluation = config('1', '0');
    expect(evaluation.appId).not.toBe(normal.appId);
    expect(evaluation.productName).toContain('sin firma');
    expect(evaluation.electronFuses).toEqual(normal.electronFuses);
    expect(normal.win.target).toEqual(['dir']);
    expect(evaluation.publish).toBeNull();
    expect(evaluation.allowMissingDependencies).toBe(false);
    expect(evaluation.win).toMatchObject({ target: ['nsis'], signExecutable: false });
    expect(evaluation.nsis).toMatchObject({
      oneClick: false,
      perMachine: false,
      allowElevation: false,
      runAfterFinish: false,
      deleteAppDataOnUninstall: false,
      packElevateHelper: false,
      differentialPackage: false,
      useZip: true,
    });
    expect(config('0', '1').directories.output).toBe('dist/e2e');
    expect(() => config('1', '1')).toThrow(/E2E/);
  });
});

describe('[RNF-SEC-001] Contenido de la evaluación', () => {
  it('rechaza cada fusible alterado o ausente en el ejecutable', () => {
    const valid = { version: '1', 0: 48, 1: 49, 2: 48, 3: 48, 4: 49, 5: 49, 7: 48 };
    checkFuses(valid);
    for (const key of [0, 1, 2, 3, 4, 5, 7]) {
      expect(() => checkFuses({ ...valid, [key]: 97 - valid[key] })).toThrow(/Fusible/);
      expect(() => checkFuses({ ...valid, [key]: undefined })).toThrow(/Fusible/);
    }
  });
  it.each([
    '../salida',
    '/fuera',
    'C:/fuera',
    'out/.env.local',
    'out/.npmrc',
    'out/.netrc',
    'out/.git-credentials',
    'out/auth.json',
    'data/.codex/config.toml',
    'data/.claude/settings.json',
    'tmp/id_rsa.bak',
    'tmp/id_ed25519.pub',
    'keys/archivo.jks',
    'keys/archivo.keystore',
    'data/copia.pgdump',
    'data/copia.nousbackup',
    'out/main/credential-tool.js',
    'secrets/valor',
    'resources/app-update.yml',
    'node_modules/electron-updater/package.json',
    'resources/elevate.exe',
    'data/ejemplo.PFX',
    'private/archivo.log',
    'node_modules/node-pty/prebuilds/a.pdb',
  ])('rechaza %s', (path) => expect(() => checkPath(path)).toThrow());
  it('acepta la biblioteca pgpass y el módulo ConPTY', () => {
    checkPath('node_modules/pgpass/lib/index.js');
    checkPath('node_modules/node-pty/prebuilds/win32-x64/conpty.node');
  });
});
