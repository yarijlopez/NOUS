// Obtiene las credenciales de `nous_test` con la herramienta de main (safeStorage, solo por tubería y solo con la marca
// de entorno test) y las entrega a los procesos de prueba en memoria. Nunca se escriben en disco ni en la salida.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import electronPath from 'electron';
import type { TestProject } from 'vitest/node';

export interface PgTestCredentials {
  readonly runtime: string;
  readonly migrator: string;
}

declare module 'vitest' {
  export interface ProvidedContext {
    pgCredentials: PgTestCredentials | null;
    pgUnavailableReason: string;
  }
}

const RESULT_PREFIX = 'NOUS-RESULT:';

function reveal(tool: string): Promise<PgTestCredentials | string> {
  return new Promise((done) => {
    const env = { ...process.env };
    delete env['ELECTRON_RUN_AS_NODE'];
    const child = spawn(electronPath as unknown as string, [tool, 'revelar-test'], {
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let out = '';
    child.stdout.on('data', (d: Buffer) => (out += d.toString('utf8')));
    child.stderr.on('data', () => undefined);
    child.on('close', (code) => {
      const line = out.split(/\r?\n/).find((l) => l.startsWith(RESULT_PREFIX));
      if (code !== 0 || !line)
        return done(
          'la herramienta no pudo revelar las credenciales de nous_test (¿entorno sin aprovisionar?)',
        );
      const parsed = JSON.parse(line.slice(RESULT_PREFIX.length)) as {
        ok: boolean;
        runtime?: string;
        migrator?: string;
      };
      if (!parsed.ok || !parsed.runtime || !parsed.migrator)
        return done('respuesta incompleta de la herramienta');
      done({ runtime: parsed.runtime, migrator: parsed.migrator });
    });
  });
}

export default async function setup(project: TestProject): Promise<void> {
  const tool = resolve(join(__dirname, '..', '..', 'out', 'main', 'credential-tool.js'));
  let reason = '';
  let creds: PgTestCredentials | null = null;
  const marker = join(process.env['LOCALAPPDATA'] ?? '', 'NOUS', 'entornos', 'test', 'nous-environment.json');
  if (!existsSync(tool)) reason = 'falta out/main/credential-tool.js (ejecuta npm run build)';
  else if (!existsSync(marker)) reason = 'nous_test no está aprovisionada (sin marca de entorno test)';
  else {
    const r = await reveal(tool);
    if (typeof r === 'string') reason = r;
    else creds = r;
  }
  project.provide('pgCredentials', creds);
  project.provide('pgUnavailableReason', reason);
}
