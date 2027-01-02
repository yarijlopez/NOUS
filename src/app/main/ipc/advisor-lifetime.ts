import type { WebContents } from 'electron';
import { z } from 'zod';
import { AdvisorTargetSchema, type AdvisorTarget } from '../../../shared/contracts/advisor/v1';
import { IpcChannel } from '../../../shared/contracts/ipc/channels';
import { ProjectIdInput } from '../../../shared/contracts/ipc/schemas';
import { fail, ok } from '../../../shared/kernel/result';
import type { IpcGateway } from './gateway';

export interface ActiveOperation {
  participants?: Map<AdvisorTarget['provider'], AbortController>;
  login?: AdvisorTarget['provider'];
  noteId?: string | undefined;
  controller: AbortController;
  windowId: number;
  frame: string;
  done: Promise<void>;
}

/** Un inicio de sesión reserva el proyecto igual que una consulta, pero no lo es. */
export const consulting = (running: ReadonlyMap<string, ActiveOperation>) =>
  [...running.values()].some((operation) => !operation.login);

export function registerCancellation(gateway: IpcGateway, running: Map<string, ActiveOperation>) {
  gateway.register({
    channel: IpcChannel.consultCancel,
    kind: 'orden',
    input: z.union([ProjectIdInput, AdvisorTargetSchema]),
    output: z.boolean(),
    maxPerSecond: 6,
    handle(input, { correlationId, origin }) {
      const c = running.get(input.projectId);
      if (!c || c.login || c.controller.signal.aborted) return ok(false);
      if (c.windowId !== origin.webContentsId || c.frame !== origin.frameToken)
        return fail('E-POLICY', 'Consulta de otra ventana.', correlationId);
      const target = 'provider' in input ? c.participants?.get(input.provider) : c.controller;
      if (!target || target.signal.aborted) return ok(false);
      target.abort();
      return ok(true);
    },
  });
}

// Ni el acceso ni una consulta conservan permiso para continuar sin su vista de origen.
export function bindAdvisorWindow(owner: WebContents | undefined, controller: AbortController) {
  const cancel = () => controller.abort();
  if (!owner || owner.isDestroyed()) {
    cancel();
    return () => {};
  }
  owner.once('destroyed', cancel);
  owner.once('did-start-loading', cancel);
  owner.once('render-process-gone', cancel);
  return () => {
    owner.off('destroyed', cancel);
    owner.off('did-start-loading', cancel);
    owner.off('render-process-gone', cancel);
  };
}
