import { describe, expect, it, vi } from 'vitest';
import { selectEnvironment, testSchemaFor } from '../environment';
import { advisorEnvironment, localDataDirectory, supportsProjectServices } from './platform';

describe('Adaptador de directorios y procesos de escritorio', () => {
  const base = '/Users/demo/Library/Application Support';
  const env = { LOCALAPPDATA: 'C:\\Perfil\\Local', HOME: '/tmp/perfil', SystemRoot: 'C:\\Windows' };
  it('[RNF-PORT-002] en Windows conserva los perfiles y no consulta el directorio de Electron', () => {
    const get = vi.fn(() => base);
    expect(localDataDirectory('win32', env, get)).toBe(env.LOCALAPPDATA);
    expect(localDataDirectory('win32', {}, get)).toBeUndefined();
    expect(get).not.toHaveBeenCalled();
  });
  it('[RNF-PORT-002] en macOS usa el directorio de Electron para datos empaquetados y descarta redirecciones', () => {
    const localAppData = localDataDirectory('darwin', env, () => base);
    const result = selectEnvironment({
      platform: 'darwin',
      isPackaged: true,
      env: { ...env, NOUS_ENV: 'test', NOUS_TEST_ROOT: '/tmp/redireccion' },
      localAppData,
    });
    expect(result).toEqual({
      name: 'app',
      userDataDir: null,
      environmentRoot: base + '/NOUS',
      runRoot: base + '/NOUS',
      schema: 'nous',
    });
  });
  it('[RNF-PORT-002] separa pruebas y desarrollo en rutas POSIX con Unicode y espacios', () => {
    const common = { platform: 'darwin' as const, isPackaged: false, localAppData: base };
    const dev = selectEnvironment({ ...common, env });
    const runRoot = '/tmp/Café de prueba';
    const test = selectEnvironment({ ...common, env: { NOUS_ENV: 'test', NOUS_TEST_ROOT: runRoot } });
    expect(dev.userDataDir).toBe(base + '/NOUS/entornos/dev/electron');
    expect(test.userDataDir).toBe(base + '/NOUS/entornos/test/electron');
    expect(test.runRoot).toBe(base + '/NOUS/entornos/test/runs/' + test.schema);
    expect(test.runRoot).not.toContain(runRoot);
    expect(test.schema).not.toBe(testSchemaFor(runRoot.toLowerCase(), 'darwin'));
    expect(testSchemaFor('A', 'win32')).toBe(testSchemaFor('a', 'win32'));
    expect(() =>
      selectEnvironment({ ...common, env: { NOUS_ENV: 'test', NOUS_TEST_ROOT: 'C:\\perfil' } }),
    ).toThrow();
  });
  it('[RNF-PORT-002] evita aceptar raíces ambiguas, relativas o de una plataforma sin soporte', () => {
    for (const path of ['', '/', 'relativa', '/tmp/../datos', 'C:\\perfil', '/tmp\\datos'])
      expect(localDataDirectory('darwin', env, () => path)).toBeUndefined();
    expect(localDataDirectory('linux', env, () => base)).toBeUndefined();
    expect(() =>
      selectEnvironment({ isPackaged: true, localAppData: base, platform: 'linux', env }),
    ).toThrow();
  });
  it('[RF-STORAGE-006] rechaza la raíz del volumen y sus equivalentes como directorio de prueba', () => {
    for (const platform of ['win32', 'darwin'] as const) {
      const localAppData = localDataDirectory(platform, env, () => base);
      for (const path of platform === 'win32' ? ['C:/', 'C:/tmp/..'] : ['/', '/tmp/..']) {
        expect(() =>
          selectEnvironment({
            isPackaged: false,
            localAppData,
            platform,
            env: { NOUS_ENV: 'test', NOUS_TEST_ROOT: path },
          }),
        ).toThrow();
      }
    }
  });
  it('[RF-SENTINEL-021] no habilita un proceso de Windows en otra plataforma ni hereda la ruta de herramientas del usuario', () => {
    const temp = 'C:\\Temp';
    expect(supportsProjectServices('darwin')).toBe(false);
    expect(supportsProjectServices('win32')).toBe(true);
    expect(advisorEnvironment('darwin', env, temp)).toBeNull();
    expect(advisorEnvironment('win32', {}, temp)).toBeNull();
    const child = advisorEnvironment('win32', { ...env, PATH: 'C:\\basura' }, temp);
    expect(child?.['PATH']).toBe('C:\\Windows\\System32;C:\\Windows');
    expect(child?.['ComSpec']).toBe('C:\\Windows\\System32\\cmd.exe');
    expect(child?.['HOME']).toBeUndefined();
  });
});
