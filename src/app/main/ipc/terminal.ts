import { webContents } from 'electron';
import { z } from 'zod';
import { PtyHost } from '../hosts/pty-host';
import { ProjectIdInput } from '../../../shared/contracts/ipc/schemas';
import { IpcChannel } from '../../../shared/contracts/ipc/channels';
import { PTY_PORT_CHANNEL } from '../../../shared/contracts/ipc/terminal';
import { shellIdSchema, shellInfoSchema, terminalSize } from '../../../shared/contracts/terminal/protocol';
import { fail, ok } from '../../../shared/kernel/result';
import { connectionFailure } from '../../../modules/memory/public';
import type { Runtime } from '../runtime';
import type { IpcGateway } from './gateway';
import type { ProjectGate } from '../services/project-gate';
import { projectSkills } from '../services/project-skills';

const session = z.strictObject({ id: z.uuid() });
export const terminalRequest = ProjectIdInput.extend({ shell: shellIdSchema, ...terminalSize });
export function registerTerminal(gateway: IpcGateway, rt: Runtime, gate: ProjectGate) {
  const owners = new Map<string, { windowId: number; frame: string; release: () => void }>();
  const pty = new PtyHost((id) => {
    owners.get(id)?.release();
    owners.delete(id);
  });
  async function active(projectId: string) {
    await rt.booted;
    const c = rt.core();
    if (!c || (await c.preferences.activeProject()) !== projectId) return null;
    return c.projects.get(projectId);
  }
  gateway.register({
    channel: IpcChannel.terminalCatalog,
    kind: 'consulta',
    input: ProjectIdInput,
    output: z.strictObject({
      shells: z.array(shellInfoSchema).max(4),
      skills: z.array(z.string().max(64)).max(200),
    }),
    maxPerSecond: 6,
    async handle({ projectId }, { correlationId }) {
      const project = await active(projectId);
      if (!project)
        return fail('E-CONFLICT', 'Selecciona un proyecto para abrir la terminal.', correlationId);
      return ok({ shells: await pty.listShells(), skills: await projectSkills(project.path) });
    },
  });
  gateway.register({
    channel: IpcChannel.terminalOpen,
    kind: 'orden',
    input: terminalRequest,
    output: session,
    maxPerSecond: 4,
    async handle({ projectId, shell, cols, rows }, { origin, correlationId }) {
      const wc = webContents.fromId(origin.webContentsId);
      const denied = () =>
        fail('E-POLICY', 'La terminal requiere el proyecto activo y su ventana original.', correlationId);
      if (!wc || wc.isDestroyed() || wc.mainFrame.frameToken !== origin.frameToken) return denied();
      const controller = new AbortController();
      const close = () => controller.abort();
      // Una recarga o caída puede ocurrir incluso durante la espera del turno del proyecto.
      wc.once('destroyed', close);
      wc.once('did-start-loading', close);
      wc.once('render-process-gone', close);
      const release = () => {
        wc.off('destroyed', close);
        wc.off('did-start-loading', close);
        wc.off('render-process-gone', close);
      };
      const stale = () =>
        controller.signal.aborted || wc.isDestroyed() || wc.mainFrame.frameToken !== origin.frameToken;
      let transferred = false;
      try {
        return await gate.run(async () => {
          const project = await active(projectId);
          if (!project || stale()) return denied();
          const { id, port } = await pty.open(
            { shell, cwd: project.path, cols, rows },
            projectId,
            controller.signal,
          );
          if (stale() || !pty.canTransfer(id)) {
            port.close();
            await pty.close(id);
            return fail('E-CONFLICT', 'La ventana o la sesión se cerró durante el arranque.', correlationId);
          }
          owners.set(id, { windowId: wc.id, frame: origin.frameToken, release });
          try {
            wc.postMessage(PTY_PORT_CHANNEL, id, [port]);
            transferred = true;
          } catch {
            port.close();
            await pty.close(id);
            throw new Error('port');
          }
          return ok({ id });
        });
      } catch (error) {
        if (connectionFailure(error)) throw error;
        return fail(
          'E-PTY',
          'No se pudo abrir la consola protegida. Comprueba la carpeta, el intérprete y el límite de ocho sesiones.',
          correlationId,
        );
      } finally {
        if (!transferred) {
          close();
          release();
        }
      }
    },
  });
  gateway.register({
    channel: IpcChannel.terminalClose,
    kind: 'orden',
    input: session,
    output: z.boolean(),
    maxPerSecond: 16,
    async handle({ id }, { origin, correlationId }) {
      const owner = owners.get(id);
      if (owner && (owner.windowId !== origin.webContentsId || owner.frame !== origin.frameToken))
        return fail('E-POLICY', 'La sesión pertenece a otra ventana.', correlationId);
      if (owner) await pty.close(id);
      return ok(true);
    },
  });
  return {
    busy: (project: string) => pty.busy(project),
    openCount: () => pty.openCount(),
    dispose: () => pty.dispose(),
  };
}
