// Selección del entorno y de la raíz de `userData` (ARCHITECTURE §16.3 y §16.4, regla 4).
import { isAbsolute, join } from 'node:path';
import type { NousEnvironmentName } from '../../shared/contracts/ipc/channels';

export interface EnvironmentSelection {
  readonly name: NousEnvironmentName;
  /** null: se conserva el `userData` predeterminado de la aplicación. */
  readonly userDataDir: string | null;
}

export interface EnvironmentInput {
  readonly isPackaged: boolean;
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly localAppData: string | undefined;
}

export function selectEnvironment(input: EnvironmentInput): EnvironmentSelection {
  // La aplicación empaquetada ignora cualquier variable que intente redirigirla.
  if (input.isPackaged) return { name: 'app', userDataDir: null };

  if (input.env['NOUS_ENV'] === 'test') {
    const root = input.env['NOUS_TEST_ROOT'];
    if (!root || !isAbsolute(root)) {
      throw new Error('El entorno test exige NOUS_TEST_ROOT con una ruta absoluta');
    }
    return { name: 'test', userDataDir: join(root, 'electron') };
  }

  if (!input.localAppData || !isAbsolute(input.localAppData)) {
    throw new Error('No se puede determinar la raíz de datos de desarrollo (LOCALAPPDATA)');
  }
  return { name: 'dev', userDataDir: join(input.localAppData, 'NOUS', 'entornos', 'dev', 'electron') };
}
