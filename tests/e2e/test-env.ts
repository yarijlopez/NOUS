// Entorno `test` de las E2E (ARCHITECTURE §16.3; OBS-M0-02): cada archivo usa su propia raíz de ejecución y su
// propio esquema `t_<ejecución>` en nous_test, derivado de la raíz como en main, y lo elimina al terminar con la
// herramienta de credenciales (EnvironmentGuard destructiva). Si la limpieza falla, la suite lo informa como fallo:
// un esquema huérfano es un defecto de aislamiento.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { ElectronApplication } from '@playwright/test';
import electronPath from 'electron';
import { testSchemaFor } from '../../src/app/main/environment';

export const REPO = resolve(__dirname, '../..');

/**
 * Mantiene delante las ventanas de NOUS durante la prueba. Si otra ventana del escritorio las tapa, Windows las da
 * por ocultas: Chromium ralentiza sus temporizadores y el mapa se detiene, y el resultado dependería del escritorio.
 * Solo en las pruebas; la aplicación conserva ese ahorro.
 */
export async function keepInFront(app: ElectronApplication): Promise<void> {
  await app.evaluate(({ BrowserWindow }) => {
    for (const w of BrowserWindow.getAllWindows()) w.setAlwaysOnTop(true);
  });
}

/** Cierra NOUS y acepta su aviso si quedan consolas o una demostración en curso. */
export async function closeApp(app: ElectronApplication | null | undefined): Promise<void> {
  await app?.evaluate(({ dialog }) => {
    dialog.showMessageBox = (() =>
      Promise.resolve({ response: 1, checkboxChecked: false })) as unknown as typeof dialog.showMessageBox;
  });
  await app?.close();
}

/** ¿Existe la marca de entorno de nous_test? Sin ella, la aplicación arranca en modo degradado. */
/**
 * Ejecuta todos los pasos de limpieza aunque alguno falle. Si fallan varios, informa de todos con un
 * `AggregateError`, sin que el último oculte al primero (revisión GIT-07, tercera ronda).
 */
export async function cleanupAll(steps: readonly (() => unknown)[]): Promise<void> {
  const errors: unknown[] = [];
  for (const step of steps) {
    try {
      await step();
    } catch (e) {
      errors.push(e);
    }
  }
  if (errors.length === 1) throw errors[0];
  if (errors.length > 1) throw new AggregateError(errors, 'Limpieza incompleta de la prueba');
}

export const provisioned = existsSync(
  join(process.env['LOCALAPPDATA'] ?? '', 'NOUS', 'entornos', 'test', 'nous-environment.json'),
);

// Misma tubería de pruebas que en tests/integration/global-setup.ts. Nunca se incluye
// stdout en una aserción, una excepción o una línea de comandos.
export function testCredentials(): { runtime: string; migrator: string } {
  const env = { ...process.env };
  delete env['ELECTRON_RUN_AS_NODE'];
  const tool = join(REPO, 'out', 'main', 'credential-tool.js');
  const result = spawnSync(electronPath as unknown as string, [tool, 'revelar-test'], {
    env,
    stdio: ['ignore', 'pipe', 'ignore'],
    windowsHide: true,
    timeout: 15000,
  });
  const prefix = 'NOUS-RESULT:';
  try {
    const line = result.stdout
      ?.toString('utf8')
      .split(/\r?\n/)
      .find((s) => s.startsWith(prefix));
    if (result.status !== 0 || !line) throw new Error();
    const creds = JSON.parse(line.slice(prefix.length));
    if (
      !creds.ok ||
      typeof creds.runtime !== 'string' ||
      typeof creds.migrator !== 'string' ||
      !creds.runtime ||
      !creds.migrator
    )
      throw new Error();
    return { runtime: creds.runtime, migrator: creds.migrator };
  } catch {
    throw new Error('No se pudo abrir la conexión aislada de pruebas.');
  } finally {
    result.stdout?.fill(0);
  }
}

export interface TestRun {
  /** Raíz de esta ejecución (`NOUS_TEST_ROOT`): registros, temporales y datos. */
  readonly root: string;
  /** Esquema `t_<ejecución>` que main crea en nous_test para esta raíz. */
  readonly schema: string;
  /** Variables de entorno para lanzar NOUS en el entorno `test` con esta raíz. */
  env(): Record<string, string>;
  /** Elimina el esquema (si la base está aprovisionada) y la raíz. */
  dispose(): void;
}

export function createTestRun(prefix: string): TestRun {
  const root = mkdtempSync(join(tmpdir(), prefix));
  const schema = testSchemaFor(root);
  return {
    root,
    schema,
    env() {
      // El esquema se fija explícitamente: uno heredado del entorno (NOUS_TEST_SCHEMA) haría que la aplicación
      // escribiera en otro esquema y que la limpieza borrara este (revisión GIT-07, hallazgo 3).
      const env: Record<string, string> = {
        NOUS_ENV: 'test',
        NOUS_TEST_ROOT: root,
        NOUS_TEST_SCHEMA: schema,
      };
      for (const [k, v] of Object.entries(process.env))
        if (v !== undefined && k !== 'ELECTRON_RENDERER_URL') env[k] ??= v;
      return env;
    },
    dispose() {
      try {
        if (provisioned) {
          const env = { ...process.env };
          delete env['ELECTRON_RUN_AS_NODE'];
          const r = spawnSync(
            electronPath as unknown as string,
            [join(REPO, 'out', 'main', 'credential-tool.js'), 'limpiar-esquema', schema],
            { stdio: 'ignore', env },
          );
          if (r.status !== 0)
            throw new Error(
              `No se pudo eliminar el esquema de pruebas ${schema} (código ${String(r.status)})`,
            );
        }
      } finally {
        rmSync(root, { recursive: true, force: true });
      }
    },
  };
}
