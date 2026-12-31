// La herramienta de credenciales solo revela las de nous_test por una tubería (revisión GIT-07, hallazgo 7).
import { spawnSync } from 'node:child_process';
import { closeSync, mkdtempSync, openSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import electronPath from 'electron';
import { describe, expect, inject, it } from 'vitest';

const TOOL = resolve(join(__dirname, '..', '..', 'out', 'main', 'credential-tool.js'));
const creds = inject('pgCredentials');

describe('credential-tool revelar-test', () => {
  it.skipIf(!creds)(
    '[RF-SENTINEL-001] [RNF-SEC-002] se niega a escribir las credenciales en un archivo redirigido',
    () => {
      const dir = mkdtempSync(join(tmpdir(), 'nous-revelar-'));
      const file = join(dir, 'salida.txt');
      const fd = openSync(file, 'w');
      try {
        const env = { ...process.env };
        delete env['ELECTRON_RUN_AS_NODE'];
        const r = spawnSync(electronPath as unknown as string, [TOOL, 'revelar-test'], {
          env,
          stdio: ['ignore', fd, 'ignore'],
          timeout: 60_000,
        });
        closeSync(fd);
        const out = readFileSync(file, 'utf8');
        expect(r.status).not.toBe(0);
        expect(out).toContain('nunca en una consola ni en un archivo');
        expect(out).not.toContain(creds?.runtime ?? '\0');
        expect(out).not.toContain(creds?.migrator ?? '\0');
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    },
  );
});
