import { EventEmitter } from 'node:events';
import { describe, expect, it, vi } from 'vitest';
import { loginArguments, openLogin } from './login';
import type { Profile } from './profile';

const spawn = vi.hoisted(() => vi.fn());
vi.mock('node:child_process', () => ({ spawn }));
const profile: Profile = {
  exe: 'C:\\bin\\cli.exe',
  config: 'C:\\perfil\\config',
  cwd: 'C:\\perfil\\workspace',
  provider: 'codex',
  root: 'C:\\perfil',
  env: { CODEX_HOME: 'C:\\perfil\\config' },
};
function setup() {
  const child = Object.assign(new EventEmitter(), {
    pid: 7,
    exitCode: null,
    signalCode: null,
    kill: vi.fn(),
  });
  spawn.mockReset().mockReturnValue(child);
  return child;
}
describe('Proceso de autenticación simulado', () => {
  it('[RF-NEXUS-004] [RN-034] no crea tuberías y cancela solo el hijo de acceso', async () => {
    const child = setup();
    const controller = new AbortController();
    const result = openLogin(profile, controller.signal);
    expect(spawn).toHaveBeenCalledExactlyOnceWith(profile.exe, loginArguments('codex'), {
      env: profile.env,
      cwd: profile.cwd,
      windowsHide: true,
      shell: false,
      stdio: 'ignore',
    });
    controller.abort();
    expect(child.kill).toHaveBeenCalledOnce();
    child.emit('close', null);
    await expect(result).rejects.toMatchObject({ code: 'E-CANCELLED' });
    expect(spawn).toHaveBeenCalledOnce();
    await expect(openLogin(profile, controller.signal)).rejects.toMatchObject({ code: 'E-CANCELLED' });
    expect(spawn).toHaveBeenCalledOnce();
  });
  it('[RF-SENTINEL-022] descarta los detalles de errores de inicio del proveedor', async () => {
    const child = setup();
    const controller = new AbortController();
    const result = openLogin(profile, controller.signal);
    child.emit('error', Error('CANARIO_LOCAL'));
    await expect(result).rejects.toMatchObject({
      code: 'E-AUTH',
      message: expect.not.stringContaining('CANARIO_LOCAL'),
    });
    controller.abort();
    expect(child.kill).not.toHaveBeenCalled();
  });
});
