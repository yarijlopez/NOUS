import { webContents } from 'electron';
import { z } from 'zod';
import type { SensitiveAction } from '../../../modules/sentinel/public';
import {
  AdvisorStatusSchema,
  AdvisorTargetSchema,
  type AdvisorTarget,
} from '../../../shared/contracts/advisor/v1';
import { IpcChannel } from '../../../shared/contracts/ipc/channels';
import { fail, ok } from '../../../shared/kernel/result';
import type { AdvisorHost } from '../hosts/advisor-host';
import type { Runtime } from '../runtime';
import type { ProjectGate } from '../services/project-gate';
import type { IpcGateway } from './gateway';

const loginAction: SensitiveAction<AdvisorTarget & { name: string }> = {
  id: 'agente.acceso',
  describe: ({ provider, name }) => ({
    title: 'Acceso al perfil del proyecto',
    message: '¿Abrir el acceso oficial de ' + (provider === 'codex' ? 'Codex' : 'Claude Code') + '?',
    detail: [
      'Completa el acceso en el navegador. La aplicación del proveedor gestiona la sesión de este proyecto.',
      'NOUS no enviará consultas ni activará una API de pago. El aislamiento se comprueba por separado.',
      'Proyecto · ' + name,
    ].join('\n\n'),
  }),
};

export interface ActiveOperation {
  login?: AdvisorTarget['provider'];
  controller: AbortController;
  windowId: number;
  frame: string;
  done: Promise<void>;
}

// RF-NEXUS-004. El token queda en main. La UI solo puede seleccionar un proveedor y el proyecto activo.
export function registerProviderLogin(
  gateway: IpcGateway,
  rt: Runtime,
  gate: ProjectGate,
  host: Pick<AdvisorHost, 'login'>,
  running: Map<string, ActiveOperation>,
  closing: () => boolean,
) {
  gateway.register({
    channel: IpcChannel.consultCancelLogin,
    kind: 'orden',
    input: AdvisorTargetSchema,
    output: z.boolean(),
    maxPerSecond: 4,
    handle({ projectId, provider }, { origin, correlationId }) {
      const op = running.get(projectId);
      if (!op || op.login !== provider) return ok(false);
      if (op.windowId !== origin.webContentsId || op.frame !== origin.frameToken)
        return fail('E-POLICY', 'Acceso de otra ventana.', correlationId);
      op.controller.abort();
      return ok(true);
    },
  });
  gateway.register({
    channel: IpcChannel.consultLogin,
    kind: 'orden',
    input: AdvisorTargetSchema,
    output: AdvisorStatusSchema,
    maxPerSecond: 1,
    async handle(target, { correlationId, origin }) {
      const { projectId, provider } = target;
      if (rt.environment.name === 'test' || process.platform !== 'win32')
        return fail('E-POLICY', 'Este entorno no admite inicios de sesión.', correlationId);
      const conflict = () =>
        fail('E-CONFLICT', 'El proyecto cambió o hay otra operación en curso.', correlationId);
      const owner = webContents.fromId(origin.webContentsId);
      if (!owner || closing() || running.has(projectId)) return conflict();
      const current = async () => {
        await rt.booted;
        const core = rt.core();
        if (!core || (await core.preferences.activeProject()) !== projectId) return null;
        return core.projects.get(projectId);
      };
      const controller = new AbortController();
      const done = Promise.withResolvers<undefined>();
      const cancel = () => controller.abort();
      owner.once('destroyed', cancel);
      owner.once('did-start-loading', cancel);
      owner.once('render-process-gone', cancel);
      running.set(projectId, {
        login: provider,
        controller,
        windowId: origin.webContentsId,
        frame: origin.frameToken,
        done: done.promise,
      });
      const valid = () =>
        !closing() &&
        !controller.signal.aborted &&
        !owner.isDestroyed() &&
        owner.mainFrame.frameToken === origin.frameToken;
      try {
        const project = await gate.run(current);
        if (!project || !valid()) return conflict();
        const params = { ...target, name: project.name };
        const context = { projectId };
        const grant = await rt.confirmations.request(loginAction, params, context, origin, correlationId);
        if (!grant.ok) return grant;
        const fresh = await gate.run(current);
        if (!fresh || fresh.name !== params.name || !valid()) return conflict();
        const permission = rt.confirmations.consume(
          grant.value.token,
          loginAction,
          params,
          context,
          origin,
          correlationId,
        );
        if (!permission.ok) return permission;
        const state = await host.login(target, controller.signal);
        await rt.audit({
          actor: 'usuaria',
          action: 'agente.acceso',
          objectKind: 'proyecto',
          objectRef: projectId,
          details: { provider, authentication: state.authentication, isolation: state.isolation },
        });
        if (controller.signal.aborted)
          return fail('E-CONFLICT', 'Acceso cancelado. Vuelve a comprobar la sesión.', correlationId);
        return valid() ? ok(state) : conflict();
      } finally {
        owner.off('destroyed', cancel);
        owner.off('did-start-loading', cancel);
        owner.off('render-process-gone', cancel);
        running.delete(projectId);
        done.resolve(undefined);
      }
    },
  });
}
