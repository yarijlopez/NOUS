import { describe, expect, it } from 'vitest';
import { selectEnvironment } from './environment';

const local = 'C:\\Users\\u\\AppData\\Local';

describe('selectEnvironment', () => {
  it('[RF-MEMORY-001] la aplicación empaquetada ignora las variables de redirección', () => {
    const r = selectEnvironment({
      isPackaged: true,
      env: { NOUS_ENV: 'test', NOUS_TEST_ROOT: 'C:\\otro' },
      localAppData: local,
    });
    expect(r).toEqual({ name: 'app', userDataDir: null });
  });

  it('[RF-MEMORY-001] el entorno test usa su propia raíz y exige ruta absoluta', () => {
    const r = selectEnvironment({
      isPackaged: false,
      env: { NOUS_ENV: 'test', NOUS_TEST_ROOT: 'C:\\t\\run1' },
      localAppData: local,
    });
    expect(r.name).toBe('test');
    expect(r.userDataDir).toBe('C:\\t\\run1\\electron');
    expect(() =>
      selectEnvironment({ isPackaged: false, env: { NOUS_ENV: 'test' }, localAppData: local }),
    ).toThrow();
    expect(() =>
      selectEnvironment({
        isPackaged: false,
        env: { NOUS_ENV: 'test', NOUS_TEST_ROOT: 'relativa' },
        localAppData: local,
      }),
    ).toThrow();
  });

  it('[RF-MEMORY-001] el desarrollo usa entornos\\dev dentro de la raíz de NOUS', () => {
    const r = selectEnvironment({ isPackaged: false, env: {}, localAppData: local });
    expect(r).toEqual({ name: 'dev', userDataDir: `${local}\\NOUS\\entornos\\dev\\electron` });
  });
});
