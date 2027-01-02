import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  listShells,
  resolveShell,
  shellCandidates,
  terminalEnvironment,
  validateTerminalDirectory,
} from './shell-catalog';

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
  it('busca PowerShell 7 también donde lo instala Microsoft Store, con el nombre fijo de su editor', () => {
    expect(shellCandidates('pwsh', { ...fake, LOCALAPPDATA: 'C:\\Users\\Ejemplo\\AppData\\Local' })).toEqual([
      'C:\\Users\\Ejemplo\\scoop\\apps\\pwsh\\current\\pwsh.exe',
      'C:\\Users\\Ejemplo\\AppData\\Local\\Microsoft\\WindowsApps\\Microsoft.PowerShell_8wekyb3d8bbwe\\pwsh.exe',
    ]);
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

describe('[RF-TERMINAL-002] PowerShell 7 de Microsoft Store', () => {
  const folders: string[] = [];
  afterEach(() => {
    for (const dir of folders.splice(0)) rmSync(dir, { recursive: true, force: true });
  });
  // El alias real es un enlace que Node puede leer, pero no seguir. Una unión que apunta a un archivo se comporta
  // igual y Windows permite crearla sin privilegios.
  function install(...target: string[]) {
    const root = mkdtempSync(join(realpathSync.native(tmpdir()), 'nous-pwsh-'));
    folders.push(root);
    const program = join(root, ...target, 'pwsh.exe');
    const alias = join(root, 'Microsoft', 'WindowsApps', 'Microsoft.PowerShell_8wekyb3d8bbwe', 'pwsh.exe');
    mkdirSync(dirname(program), { recursive: true });
    writeFileSync(program, '');
    mkdirSync(dirname(alias), { recursive: true });
    symlinkSync(program, alias, 'junction');
    const env = { SystemRoot: 'C:\\Windows', LOCALAPPDATA: root, ProgramFiles: join(root, 'Programas') };
    return { root, program, alias, env };
  }
  const STORE = 'Microsoft.PowerShell_7.7.1.0_x64__8wekyb3d8bbwe';
  it('[RF-TERMINAL-011] la ofrece, inicia su programa y avisa de que no queda en el Job de la sesión', async () => {
    const { program, env } = install('Programas', 'WindowsApps', STORE);
    expect(await resolveShell('pwsh', env)).toMatchObject({
      file: program,
      args: ['-NoLogo', '-NoProfile'],
      staysInJob: false,
    });
    expect(await listShells(env)).toContainEqual({ id: 'pwsh', label: 'PowerShell 7', available: true });
    rmSync(program);
    expect(await resolveShell('pwsh', env)).toBeNull();
  });
  it('[RF-TERMINAL-003] [RF-TERMINAL-011] prefiere otra instalación, que sí queda en el Job de la sesión', async () => {
    const { root, env } = install('Programas', 'WindowsApps', STORE);
    const scoop = join(root, 'scoop', 'apps', 'pwsh', 'current', 'pwsh.exe');
    mkdirSync(dirname(scoop), { recursive: true });
    writeFileSync(scoop, '');
    expect(await resolveShell('pwsh', { ...env, USERPROFILE: root })).toMatchObject({
      file: scoop,
      staysInJob: true,
    });
  });
  it.each([
    [['Programas', 'WindowsApps', 'Microsoft.PowerShell_7.7.1.0_x64__otroeditor000']],
    [['Programas', 'WindowsApps', 'OtraAplicacion_1.0.0.0_x64__8wekyb3d8bbwe']],
    [['Programas', STORE]],
    [['WindowsApps', STORE]],
  ])('no acepta un alias que apunta a otro programa (%j)', async (target) => {
    const { env } = install(...target);
    expect(await resolveShell('pwsh', env)).toBeNull();
    expect(await listShells(env)).toContainEqual({ id: 'pwsh', label: 'PowerShell 7', available: false });
  });
  it('no acepta un archivo cualquiera en el lugar del alias', async () => {
    const { alias, env } = install('Programas', 'WindowsApps', STORE);
    rmSync(alias);
    writeFileSync(alias, '');
    expect(await resolveShell('pwsh', env)).toBeNull();
  });
});
