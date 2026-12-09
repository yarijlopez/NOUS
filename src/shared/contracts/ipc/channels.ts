// Nombres de los canales IPC v1 y forma de `window.nous`. Sin Zod: el preload lo importa y debe
// quedar autocontenido en el sandbox (ARCHITECTURE §12.2).
import type { Result } from '../../kernel/result';

export const IPC_CONTRACT_VERSION = 1;

export const IpcChannel = {
  systemGetInfo: 'system.getInfo',
} as const;

export type IpcChannelName = (typeof IpcChannel)[keyof typeof IpcChannel];

export type NousEnvironmentName = 'app' | 'dev' | 'test';

export interface SystemInfo {
  readonly appName: 'NOUS';
  readonly appVersion: string;
  readonly contractVersion: number;
  readonly environment: NousEnvironmentName;
  readonly packaged: boolean;
  readonly platform: string;
  readonly versions: { readonly electron: string; readonly chrome: string; readonly node: string };
}

/** API expuesta al renderer por el preload: una función por operación del contrato. */
export interface NousApi {
  readonly contractVersion: number;
  readonly system: {
    readonly getInfo: () => Promise<Result<SystemInfo>>;
  };
}
