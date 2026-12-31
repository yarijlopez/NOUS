// Selección del entorno, de sus raíces y de `userData` (ARCHITECTURE §16.3 y §16.4, regla 4).
//
// Desviación documentada respecto a la tabla de §16.3 (docs/entregas/M0/OBSERVACIONES.md, OBS-M0-02): en `test`,
// `userData` es estable (`entornos\test\electron\`) y no por ejecución, porque la clave de safeStorage vive en
// `userData\Local State` (PoC-03) y las credenciales cifradas de nous_test deben descifrarse en cada ejecución.
// Lo que sí es por ejecución (registros, temporales, datos) vive en NOUS_TEST_ROOT, y cada ejecución usa su
// propio esquema `t_<ejecución>` en nous_test (AD-27).
import { createHash } from 'node:crypto';
import { platformPaths, testPathKey, supportsProjectServices } from './adapters/platform';
import type { NousEnvironmentName } from '../../shared/contracts/ipc/channels';

export interface EnvironmentSelection {
  readonly name: NousEnvironmentName;
  /** null: se conserva el `userData` predeterminado de la aplicación. */
  readonly userDataDir: string | null;
  /** Raíz estable del entorno: marca en disco y `secrets\`. */
  readonly environmentRoot: string;
  /** Raíz de esta ejecución: `logs\`, `tmp\`, `data\`. Coincide con la estable salvo en `test`. */
  readonly runRoot: string;
  /** Esquema de PostgreSQL: `nous`, o `t_<ejecución>` en `test`. */
  readonly schema: string;
}

export interface EnvironmentInput {
  readonly platform?: NodeJS.Platform;
  readonly isPackaged: boolean;
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly localAppData: string | undefined;
}

const TEST_SCHEMA = /^t_[a-z0-9]{6,32}$/;

/** Esquema por defecto de una ejecución de pruebas: estable para la misma raíz (reinicios de la Demostración A). */
export const testSchemaFor = (runRoot: string, platform: NodeJS.Platform = process.platform): string =>
  `t_${createHash('sha256').update(testPathKey(runRoot, platform), 'utf8').digest('hex').slice(0, 16)}`;

export function environmentRootOf(
  localAppData: string,
  name: 'dev' | 'test',
  platform: NodeJS.Platform = process.platform,
): string {
  return platformPaths(platform).join(localAppData, 'NOUS', 'entornos', name);
}

export function selectEnvironment(input: EnvironmentInput): EnvironmentSelection {
  const platform = input.platform ?? process.platform;
  const { join, isAbsolute, resolve, parse } = platformPaths(platform);
  const local = input.localAppData;
  if (!local || !isAbsolute(local) || resolve(local) === parse(resolve(local)).root) {
    throw new Error('No se puede determinar la raíz de datos de la aplicación.');
  }

  // La aplicación empaquetada ignora cualquier variable que intente redirigirla.
  if (input.isPackaged) {
    const root = join(local, 'NOUS');
    return { name: 'app', userDataDir: null, environmentRoot: root, runRoot: root, schema: 'nous' };
  }

  if (input.env['NOUS_ENV'] === 'test') {
    const runRoot = input.env['NOUS_TEST_ROOT'];
    if (!runRoot || !isAbsolute(runRoot) || resolve(runRoot) === parse(resolve(runRoot)).root) {
      throw new Error('El entorno test exige NOUS_TEST_ROOT con una ruta absoluta');
    }
    const requested = input.env['NOUS_TEST_SCHEMA'];
    if (requested !== undefined && !TEST_SCHEMA.test(requested)) {
      throw new Error('NOUS_TEST_SCHEMA no es un esquema de pruebas válido (t_<ejecución>)');
    }
    const root = environmentRootOf(local, 'test', platform);
    return {
      name: 'test',
      userDataDir: join(root, 'electron'),
      environmentRoot: root,
      runRoot: supportsProjectServices(platform)
        ? runRoot
        : join(root, 'runs', testSchemaFor(runRoot, platform)),
      schema: requested ?? testSchemaFor(runRoot, platform),
    };
  }

  const root = environmentRootOf(local, 'dev', platform);
  return {
    name: 'dev',
    userDataDir: join(root, 'electron'),
    environmentRoot: root,
    runRoot: root,
    schema: 'nous',
  };
}
