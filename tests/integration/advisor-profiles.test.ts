// VT-05, VT-08. Solo carpetas de laboratorio, sin ejecutables ni perfiles de uso real.
import { mkdtemp, mkdir, rm, realpath, writeFile, symlink, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it, vi } from 'vitest';
import { makeProfile, paths } from '../../src/modules/nexus/infrastructure/advisor/profile';
import { withCli } from '../../src/modules/nexus/infrastructure/advisor/transport';
import type { AdvisorProvider } from '../../src/shared/contracts/advisor/v1';

const projectA = '00000000-0000-4000-8000-000000000001';
const projectB = '00000000-0000-4000-8000-000000000002';
async function lab() {
  const root = await realpath(await mkdtemp(join(tmpdir(), 'nous-perfiles-')));
  const tempDir = join(root, 'tmp');
  await mkdir(tempDir);
  return {
    root,
    open: (provider: AdvisorProvider, projectId: string) =>
      makeProfile({
        v: 1,
        type: 'status',
        environmentRoot: root,
        tempDir,
        exe: join(root, 'inexistente.exe'),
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
        const states = await withCli(
          { ...profile, exe: process.execPath },
          ['-e', child],
          AbortSignal.timeout(10000),
          async (pipe) => [await pipe.read(), await pipe.read()],
        );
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
          join(home, 'AGENTS.md'),
          join(cwd, 'CLAUDE.md'),
          join(cwd, '.mcp.json'),
          join(config, 'config.toml'),
          join(config, 'settings.local.json'),
          join(config, 'hooks.json'),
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
        expect((await test.open(provider, projectB)).cwd).toBe(b.cwd);
      } finally {
        await test.dispose();
      }
    },
  );
}
