import { describe, expect, it } from 'vitest';
import { selectEnvironment, testSchemaFor } from './environment';

const local = 'C:\\Users\\u\\AppData\\Local';

describe('selectEnvironment', () => {
  it('[RF-MEMORY-001] la aplicación empaquetada ignora las variables de redirección', () => {
    const r = selectEnvironment({
      isPackaged: true,
      env: { NOUS_ENV: 'test', NOUS_TEST_ROOT: 'C:\\otro' },
      localAppData: local,
    });
    expect(r).toEqual({
      name: 'app',
      userDataDir: null,
      environmentRoot: `${local}\\NOUS`,
      runRoot: `${local}\\NOUS`,
      schema: 'nous',
    });
  });

  it('[RF-MEMORY-001] el entorno test separa la raíz estable de la de cada ejecución y exige ruta absoluta', () => {
    const r = selectEnvironment({
      isPackaged: false,
      env: { NOUS_ENV: 'test', NOUS_TEST_ROOT: 'C:\\t\\run1' },
      localAppData: local,
    });
    expect(r.name).toBe('test');
    expect(r.userDataDir).toBe(`${local}\\NOUS\\entornos\\test\\electron`);
    expect(r.environmentRoot).toBe(`${local}\\NOUS\\entornos\\test`);
    expect(r.runRoot).toBe('C:\\t\\run1');
    expect(r.schema).toBe(testSchemaFor('C:\\t\\run1'));
    expect(r.schema).toMatch(/^t_[0-9a-f]{16}$/);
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

  it('[RF-MEMORY-001] el esquema de pruebas explícito se valida y nunca puede ser nous', () => {
    const ok = selectEnvironment({
      isPackaged: false,
      env: { NOUS_ENV: 'test', NOUS_TEST_ROOT: 'C:\\t\\run1', NOUS_TEST_SCHEMA: 't_abc123' },
      localAppData: local,
    });
    expect(ok.schema).toBe('t_abc123');
    for (const bad of ['nous', 'public', 't_', 't_ABC123', 't_abc;drop', 'x_abc123']) {
      expect(() =>
        selectEnvironment({
          isPackaged: false,
          env: { NOUS_ENV: 'test', NOUS_TEST_ROOT: 'C:\\t\\run1', NOUS_TEST_SCHEMA: bad },
          localAppData: local,
        }),
      ).toThrow();
    }
  });

  it('[RF-MEMORY-001] el desarrollo usa entornos\\dev dentro de la raíz de NOUS', () => {
    const r = selectEnvironment({ isPackaged: false, env: {}, localAppData: local });
    expect(r).toEqual({
      name: 'dev',
      userDataDir: `${local}\\NOUS\\entornos\\dev\\electron`,
      environmentRoot: `${local}\\NOUS\\entornos\\dev`,
      runRoot: `${local}\\NOUS\\entornos\\dev`,
      schema: 'nous',
    });
  });

  it('[RF-MEMORY-001] sin LOCALAPPDATA absoluto no arranca', () => {
    expect(() => selectEnvironment({ isPackaged: false, env: {}, localAppData: undefined })).toThrow();
    expect(() => selectEnvironment({ isPackaged: true, env: {}, localAppData: 'rel' })).toThrow();
  });
});
