import { describe, expect, it } from 'vitest';
import { shellCandidates, terminalEnvironment, validateTerminalDirectory } from './shell-catalog';

describe('[RF-TERMINAL-002] detección de shells en Windows', () => {
  const root = 'C:\\Windows';
  const fake = {
    SystemRoot: root,
    PATH: 'C:\\proyecto',
    ComSpec: 'C:\\proyecto\\cmd.exe',
    USERPROFILE: 'C:\\Users\\Ejemplo',
  };
  it('usa ejecutables fijos en lugar de confiar en PATH o ComSpec del proyecto', () => {
    expect(shellCandidates('cmd', fake)).toEqual(['C:\\Windows\\System32\\cmd.exe']);
    expect(shellCandidates('powershell', fake)).toEqual([
      'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe',
    ]);
    expect(shellCandidates('git-bash', fake)).toEqual([
      'C:\\Users\\Ejemplo\\scoop\\apps\\git\\current\\bin\\bash.exe',
    ]);
    expect(shellCandidates('pwsh', { ProgramFiles: '.\\instalado' })).toEqual([]);
  });
  it('[RF-SENTINEL-023] excluye credenciales, opciones del runtime y variables internas', () => {
    const env = terminalEnvironment({
      ...fake,
      PGPASSWORD: 'canario',
      NOUS_ENV: 'test',
      NOUS_TEST_ROOT: 'test',
      NODE_OPTIONS: 'canario',
      ELECTRON_RUN_AS_NODE: 'canario',
      OPENAI_API_KEY: 'canario',
      OTHER_SECRET: 'canario',
      PTY_OWNER_PID: 'canario',
    });
    expect(Object.values(env)).not.toContain('canario');
    expect(Object.keys(env).filter((name) => name.startsWith('NOUS_'))).toEqual([]);
    expect(env['USERPROFILE']).toBe(fake.USERPROFILE);
  });
  it('[RF-TERMINAL-007] hereda la ubicación de nvm, sin la que sus órdenes fallan dentro de NOUS', () => {
    const nvm = { NVM_HOME: 'C:\\Users\\Ejemplo\\nvm', NVM_SYMLINK: 'C:\\nvm4w\\nodejs' };
    expect(terminalEnvironment({ ...fake, ...nvm })).toMatchObject(nvm);
    expect(terminalEnvironment(fake)).not.toHaveProperty('NVM_HOME');
  });
  it('[RF-TERMINAL-006] rechaza rutas relativas, de red y protegidas', async () => {
    for (const invalid of ['..\\externo', '\\\\red\\compartido', 'C:\\Windows']) {
      expect(await validateTerminalDirectory(invalid, fake)).toBe(false);
    }
  });
});
