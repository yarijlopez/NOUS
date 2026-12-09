// Raíz de composición de main (ARCHITECTURE §8 y §10.2): crea los servicios y registra los canales IPC v1.
import { randomUUID } from 'node:crypto';
import { app, ipcMain, type IpcMainInvokeEvent } from 'electron';
import { ConfirmationService, createNodeConfirmationCrypto } from '../../modules/sentinel/public';
import { IPC_CONTRACT_VERSION, IpcChannel } from '../../shared/contracts/ipc/channels';
import { SystemGetInfoInput, SystemInfoSchema } from '../../shared/contracts/ipc/schemas';
import { ok } from '../../shared/kernel/result';
import { createNativeConfirmationPrompt } from './confirmation/native-prompt';
import type { EnvironmentSelection } from './environment';
import { createIpcGateway, type GatewayAuditEntry } from './ipc/gateway';
import { isTrustedSender, type TrustedSenders } from './ipc/sender';

export interface Composition {
  readonly trusted: { windowIds: Set<number>; origins: string[] };
  readonly confirmations: ConfirmationService;
}

// Pendiente de M0: auditoría persistente en Memory. Mientras tanto solo se registran códigos, sin datos.
const auditToConsole = (
  entry: GatewayAuditEntry | { event: string; action: string; correlationId: string },
) => console.warn(`[NOUS][auditoría] ${JSON.stringify(entry)}`);

export function compose(environment: EnvironmentSelection, origins: string[]): Composition {
  const trusted: TrustedSenders & { windowIds: Set<number>; origins: string[] } = {
    windowIds: new Set<number>(),
    origins,
  };

  const gateway = createIpcGateway<IpcMainInvokeEvent>({
    registrar: ipcMain,
    senderFacts: (event) => ({
      webContentsId: event.sender.id,
      frameUrl: event.senderFrame?.url ?? null,
      isMainFrame: event.senderFrame !== null && event.senderFrame.parent === null,
    }),
    isTrusted: (facts) => isTrustedSender(facts, trusted),
    audit: auditToConsole,
    now: () => Date.now(),
    newCorrelationId: () => randomUUID(),
  });

  gateway.register({
    channel: IpcChannel.systemGetInfo,
    kind: 'consulta',
    input: SystemGetInfoInput,
    output: SystemInfoSchema,
    maxPerSecond: 10,
    handle: () =>
      ok({
        appName: 'NOUS' as const,
        appVersion: app.getVersion(),
        contractVersion: IPC_CONTRACT_VERSION,
        environment: environment.name,
        packaged: app.isPackaged,
        platform: process.platform,
        versions: {
          electron: process.versions.electron,
          chrome: process.versions.chrome,
          node: process.versions.node,
        },
      }),
  });

  const confirmations = new ConfirmationService({
    prompt: createNativeConfirmationPrompt(),
    crypto: createNodeConfirmationCrypto(),
    clock: { now: () => Date.now() },
    audit: auditToConsole,
    ttlMs: 60_000,
  });

  return { trusted, confirmations };
}
