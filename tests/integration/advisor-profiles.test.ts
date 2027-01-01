// VT-05, VT-08. Solo carpetas de laboratorio, sin ejecutables ni perfiles de uso real.
import {
  mkdtemp,
  mkdir,
  rm,
  realpath,
  writeFile,
  symlink,
  readFile,
  rmdir,
  unlink,
  rename,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it, vi } from 'vitest';
import { makeProfile, paths } from '../../src/modules/nexus/infrastructure/advisor/profile';
import { capture, withCli } from '../../src/modules/nexus/infrastructure/advisor/transport';
import { openLogin } from '../../src/modules/nexus/infrastructure/advisor/login';
import type { AdvisorProvider } from '../../src/shared/contracts/advisor/v1';

const projectA = '00000000-0000-4000-8000-000000000001';
const projectB = '00000000-0000-4000-8000-000000000002';
async function lab() {
  const exe = await realpath(process.execPath);
  const root = await realpath(await mkdtemp(join(tmpdir(), 'nous-perfiles-')));
  const tempDir = join(root, 'tmp');
  await mkdir(tempDir);
  return {
    root,
    open: (provider: AdvisorProvider, projectId: string, temporary = tempDir, executable = exe) =>
      makeProfile({
        v: 1,
        type: 'status',
        environmentRoot: root,
        tempDir: temporary,
        exe: executable,
        data: { projectId, provider },
      }),
    dispose: () => rm(root, { recursive: true, force: true, maxRetries: 3 }),
  };
}

it.runIf(process.platform === 'win32')(
  '[RF-NEXUS-020] [RF-SENTINEL-023] cuatro perfiles separados y entorno sin secretos heredados',
  async () => {
    const test = await lab();
    const canary = 'prueba-inerte-de-herencia';
    try {
      for (const key of [
        'NOUS_DECOY_TOKEN',
        'PGPASSWORD',
        'ANTHROPIC_API_KEY',
        'OPENAI_API_KEY',
        'CLAUDE_CONFIG_DIR',
        'CODEX_HOME',
      ])
        vi.stubEnv(key, canary);
      const all = await Promise.all([
        test.open('codex', projectA),
        test.open('codex', projectB),
        test.open('claude-code', projectA),
        test.open('claude-code', projectB),
      ]);
      for (const dirs of [
        all.map((p) => p.config),
        all.map((p) => p.cwd),
        ...['HOME', 'USERPROFILE', 'APPDATA', 'LOCALAPPDATA', 'TEMP'].map((k) => all.map((p) => p.env[k])),
      ]) {
        expect(dirs.every((dir) => dir?.startsWith(test.root + '\\'))).toBe(true);
        expect(new Set(dirs).size).toBe(4);
      }
      for (const { env, provider, config } of all) {
        expect(Object.values(env).every((v) => !v.includes(canary))).toBe(true);
        expect(env[provider === 'codex' ? 'CODEX_HOME' : 'CLAUDE_CONFIG_DIR']).toBe(config);
        expect(env[provider === 'codex' ? 'CLAUDE_CONFIG_DIR' : 'CODEX_HOME']).toBeUndefined();
      }
    } finally {
      vi.unstubAllEnvs();
      await test.dispose();
    }
  },
);
for (const provider of ['codex', 'claude-code'] as const) {
  it.runIf(process.platform === 'win32')(
    '[RF-NEXUS-020] ' + provider + ' detecta si el archivo cambia bajo la misma ruta antes del arranque',
    async () => {
      const test = await lab();
      const file = join(test.root, 'testigo.txt');
      try {
        await writeFile(file, 'ejemplo', { flag: 'wx' });
        const before = await test.open(provider, projectA, undefined, file);
        // Solo metadatos del testigo. No se lo entrega al sistema para su ejecución.
        await before.beforeSpawn?.(before);
        await rename(file, join(test.root, 'anterior.txt'));
        await writeFile(file, 'ejemplo', { flag: 'wx' });
        await expect(before.beforeSpawn?.(before)).rejects.toMatchObject({ code: 'E-CONFIG' });
        const next = await test.open(provider, projectA, undefined, file);
        await writeFile(file, 'tamaño diferente');
        await expect(next.beforeSpawn?.(next)).rejects.toMatchObject({ code: 'E-CONFIG' });
      } finally {
        await test.dispose();
      }
    },
  );
  it.runIf(process.platform === 'win32')(
    '[RF-SENTINEL-023] [RF-NEXUS-020] ' + provider + ' aísla el entorno recibido por el hijo y el nieto',
    async () => {
      const test = await lab();
      try {
        for (const name of ['NOUS_DECOY_TOKEN', 'PGPASSWORD', 'OPENAI_API_KEY', 'ANTHROPIC_API_KEY'])
          vi.stubEnv(name, 'marcador-inerte');
        const profile = await test.open(provider, projectA);
        // El testigo solo devuelve indicadores. No serializa rutas ni valores del entorno.
        const probe = `
          const { join, dirname } = require('node:path');
          const home = dirname(process.cwd());
          const env = process.env;
          const absent = ['PGPASSWORD','NOUS_DECOY_TOKEN','OPENAI_API_KEY','ANTHROPIC_API_KEY']
            .every(key => env[key] === undefined);
          const own = env.USERPROFILE === home && env.HOME === home
            && env.APPDATA === join(home, 'roaming') && env.LOCALAPPDATA === join(home, 'local');
          console.log(JSON.stringify({
            absent, own,
            codex: env.CODEX_HOME === join(home, 'config') && env.CLAUDE_CONFIG_DIR === undefined,
            claude: env.CLAUDE_CONFIG_DIR === join(home, 'config') && env.CODEX_HOME === undefined
          }));
        `;
        const child =
          probe +
          `
          require('node:child_process').execFileSync(process.execPath, ['-e', ${JSON.stringify(probe)}], {
            stdio: ['ignore', 'inherit', 'ignore'], windowsHide: true, timeout: 5000
          });
        `;
        const states = await withCli(profile, ['-e', child], AbortSignal.timeout(10000), async (pipe) => [
          await pipe.read(),
          await pipe.read(),
        ]);
        const expected = {
          absent: true,
          own: true,
          codex: provider === 'codex',
          claude: provider === 'claude-code',
        };
        expect(states).toEqual([expected, expected]);
      } finally {
        vi.unstubAllEnvs();
        await test.dispose();
      }
    },
  );
  it.runIf(process.platform === 'win32')(
    '[RF-NEXUS-020] ' + provider + ' rechaza instrucciones, configuración y hooks antes de iniciar la CLI',
    async () => {
      const test = await lab();
      try {
        const { home, cwd, config } = paths(test.root, provider, projectA);
        await test.open(provider, projectA);
        for (const file of [
          join(test.root, 'CLAUDE.local.md'),
          join(test.root, 'profiles', 'AGENTS.override.md'),
          join(test.root, 'profiles', provider, '.mcp.json'),
          join(home, 'AGENTS.md'),
          join(home, 'CLAUDE.local.md'),
          join(cwd, 'CLAUDE.md'),
          join(cwd, '.mcp.json'),
          join(cwd, 'cualquier-archivo.txt'),
          join(config, 'config.toml'),
          join(config, 'AGENTS.override.md'),
          join(config, 'CLAUDE.local.md'),
          join(config, 'settings.local.json'),
          join(config, 'hooks.json'),
          join(config, 'managed-settings.json'),
          join(config, 'requirements.toml'),
          join(config, 'instructions.md'),
        ]) {
          await writeFile(file, 'marcador de prueba', { flag: 'wx' });
          await expect(test.open(provider, projectA)).rejects.toMatchObject({ code: 'E-CONFIG' });
          await rm(file);
        }
        const other = await test.open(provider, projectB);
        expect(other.cwd).not.toBe(cwd);
      } finally {
        await test.dispose();
      }
    },
  );
  it.runIf(process.platform === 'win32')(
    '[RF-NEXUS-020] [RF-SENTINEL-023] ' +
      provider +
      ' bloquea extensiones entre arranques y conserva el proyecto vecino',
    async () => {
      const test = await lab();
      try {
        const a = await test.open(provider, projectA);
        const b = await test.open(provider, projectB);
        const signal = AbortSignal.timeout(20000);
        for (const name of [
          'plugins',
          'commands',
          'rules',
          'output-styles',
          'managed-settings.d',
          'policies',
          '.claude-plugin',
        ]) {
          const dir = join(a.config, name);
          await mkdir(dir);
          await expect(capture(a, ['--version'], signal)).rejects.toMatchObject({ code: 'E-CONFIG' });
          await expect(openLogin(a, signal)).rejects.toMatchObject({ code: 'E-CONFIG' });
          await expect(test.open(provider, projectA)).rejects.toMatchObject({ code: 'E-CONFIG' });
          await expect(capture(b, ['--version'], signal)).resolves.toBe(process.version);
          await rmdir(dir);
        }
        await expect(capture(a, ['--version'], signal)).resolves.toBe(process.version);
      } finally {
        await test.dispose();
      }
    },
  );
  it.runIf(process.platform === 'win32')(
    '[RF-NEXUS-020] ' + provider + ' vuelve a comprobar el perfil entre procesos, incluido el acceso',
    async () => {
      const test = await lab();
      try {
        const profile = await test.open(provider, projectA);
        const signal = AbortSignal.timeout(10_000);
        await capture(
          profile,
          ['-e', "require('node:fs').writeFileSync('testigo.txt', 'conservar')"],
          signal,
        );
        await expect(capture(profile, ['--version'], signal)).rejects.toMatchObject({ code: 'E-CONFIG' });
        await expect(openLogin(profile, signal)).rejects.toMatchObject({ code: 'E-CONFIG' });
        const marker = join(profile.cwd, 'testigo.txt');
        expect(await readFile(marker, 'utf8')).toBe('conservar');
        await unlink(marker);
        const ancestor = join(test.root, 'profiles', provider, 'AGENTS.override.md');
        await writeFile(ancestor, 'testigo');
        await expect(capture(profile, ['--version'], signal)).rejects.toMatchObject({ code: 'E-CONFIG' });
        await unlink(ancestor);
        const otherExe = { ...profile, exe: join(test.root, 'inexistente.exe') };
        await expect(capture(otherExe, ['--version'], signal)).rejects.toMatchObject({ code: 'E-CONFIG' });
        await expect(openLogin(otherExe, signal)).rejects.toMatchObject({ code: 'E-CONFIG' });
        expect(await capture(profile, ['--version'], signal)).toBe(process.version);
      } finally {
        await test.dispose();
      }
    },
  );
  it.runIf(process.platform === 'win32')(
    '[RF-SENTINEL-007] [RF-NEXUS-020] ' + provider + ' impide redirigir subdirectorios tras crear el perfil',
    async () => {
      const test = await lab();
      try {
        const profile = await test.open(provider, projectA);
        const other = await test.open(provider, projectB);
        for (const dir of [
          profile.cwd,
          profile.config,
          profile.env['APPDATA'],
          profile.env['LOCALAPPDATA'],
          profile.env['TEMP'],
        ]) {
          if (!dir) throw new Error('Falta una carpeta del perfil sintético.');
          await rmdir(dir);
          await symlink(other.cwd, dir, 'junction');
          await expect(capture(profile, ['--version'], AbortSignal.timeout(5000))).rejects.toMatchObject({
            code: 'E-CONFIG',
          });
          await expect(test.open(provider, projectA)).rejects.toMatchObject({ code: 'E-CONFIG' });
          await unlink(dir);
          await mkdir(dir);
        }
        expect((await test.open(provider, projectB)).cwd).toBe(other.cwd);
      } finally {
        await test.dispose();
      }
    },
  );
  it.runIf(process.platform === 'win32')(
    '[RF-SENTINEL-023] ' + provider + ' limita los temporales a su raíz exclusiva y mantiene TEMP y TMP',
    async () => {
      const test = await lab();
      const other = await lab();
      try {
        const temp = join(test.root, 'temp');
        await mkdir(temp);
        const profile = await test.open(provider, projectA, temp);
        expect(profile.env['TEMP']).toBe(join(temp, 'advisor-' + projectA + '-' + provider));
        expect(profile.env['TMP']).toBe(profile.env['TEMP']);
        for (const dir of [test.root, profile.cwd, other.root]) {
          await expect(test.open(provider, projectA, dir)).rejects.toMatchObject({ code: 'E-CONFIG' });
        }
        for (const key of ['TEMP', 'TMP', 'HOME']) {
          const spec = { ...profile, env: { ...profile.env, [key]: other.root } };
          await expect(capture(spec, ['--version'], AbortSignal.timeout(5000))).rejects.toMatchObject({
            code: 'E-CONFIG',
          });
        }
      } finally {
        await test.dispose();
        await other.dispose();
      }
    },
  );
  it.runIf(process.platform === 'win32')(
    '[RF-SENTINEL-007] [RF-NEXUS-020] ' +
      provider +
      ' corta la redirección de un perfil a la carpeta de otro proyecto',
    async () => {
      const test = await lab();
      try {
        const b = await test.open(provider, projectB);
        const marker = join(b.cwd, 'señuelo.txt');
        await writeFile(marker, 'solo B', { flag: 'wx' });
        const a = paths(test.root, provider, projectA);
        await symlink(b.cwd, a.home, 'junction');
        await expect(test.open(provider, projectA)).rejects.toMatchObject({ code: 'E-CONFIG' });
        expect(await readFile(marker, 'utf8')).toBe('solo B');
        // El testigo también impide abrir B hasta que el propio laboratorio lo retira.
        await expect(test.open(provider, projectB)).rejects.toMatchObject({ code: 'E-CONFIG' });
        await unlink(marker);
        expect((await test.open(provider, projectB)).cwd).toBe(b.cwd);
      } finally {
        await test.dispose();
      }
    },
  );
}
