import { describe, expect, it } from 'vitest';
import { buildChildEnv, describeEnv } from './env-builder';

const base = {
  SystemRoot: 'C:\\Windows',
  Path: 'C:\\Windows\\System32',
  PATHEXT: '.EXE',
  PGPASSWORD: 'no-debe-heredarse',
  PGHOST: 'otra-maquina',
  OPENAI_API_KEY: 'sintetica',
  GITHUB_TOKEN: 'sintetica',
  NOUS_ENV: 'test',
  ELECTRON_RUN_AS_NODE: '1',
  USERPROFILE: 'C:\\Users\\u',
};

describe('buildChildEnv', () => {
  it('[RF-SENTINEL-023] solo hereda la lista blanca y nunca credenciales ni variables de PostgreSQL o de NOUS', () => {
    const env = buildChildEnv({ base });
    expect(env['SystemRoot']).toBe('C:\\Windows');
    expect(env['PATH']).toBe('C:\\Windows\\System32');
    for (const k of [
      'PGPASSWORD',
      'PGHOST',
      'OPENAI_API_KEY',
      'GITHUB_TOKEN',
      'NOUS_ENV',
      'ELECTRON_RUN_AS_NODE',
      'USERPROFILE',
    ])
      expect(env).not.toHaveProperty(k);
  });

  it('[RF-SENTINEL-023] rechaza heredar nombres sensibles aunque se pidan', () => {
    expect(() => buildChildEnv({ base, inherit: ['PGPASSWORD'] })).toThrow();
    expect(() => buildChildEnv({ base, inherit: ['GITHUB_TOKEN'] })).toThrow();
    expect(() => buildChildEnv({ base, inherit: ['NOUS_ENV'] })).toThrow();
    expect(buildChildEnv({ base, inherit: ['USERPROFILE'] })['USERPROFILE']).toBe('C:\\Users\\u');
  });

  it('[RNF-SEC-005] las variables explícitas solo llegan al proceso al que se pasan; el diagnóstico muestra nombres', () => {
    const env = buildChildEnv({ base, set: { PGPASSWORD: 'solo-para-este-hijo' }, tempDir: 'C:\\t' });
    expect(env['PGPASSWORD']).toBe('solo-para-este-hijo');
    expect(env['TEMP']).toBe('C:\\t');
    expect(describeEnv(env)).toContain('PGPASSWORD');
    expect(describeEnv(env).join()).not.toContain('solo-para-este-hijo');
    expect(() => buildChildEnv({ base, set: { 'A=B': 'x' } })).toThrow();
  });
});
