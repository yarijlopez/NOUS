import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { webContents } from 'electron';
import { z } from 'zod';
import { UNKNOWN_USAGE } from '../../../modules/cortex/public';
import { runConsultation } from '../../../modules/core/public';
import type { SecretDetector, SensitiveAction } from '../../../modules/sentinel/public';
import { AdvisorStatusSchema, AdvisorTargetSchema } from '../../../shared/contracts/advisor/v1';
import { IpcChannel } from '../../../shared/contracts/ipc/channels';
import {
  draftSchema,
  previewSchema,
  historySchema,
  replySchema,
  type ConsultationHistory,
  type Preview,
  type Reply,
} from '../../../shared/contracts/ipc/consultations';
import { ProjectIdInput, IssuedTokenSchema } from '../../../shared/contracts/ipc/schemas';
import { fail, ok } from '../../../shared/kernel/result';
import type { Runtime, CoreServices } from '../runtime';
import { AdvisorHost } from '../hosts/advisor-host';
import type { IpcGateway } from './gateway';
import type { ProjectGate } from '../services/project-gate';
import { matchesPreview, previewConsultation } from '../services/consultations';

const historyKey = 'studio.consultas.v1';
async function history(c: CoreServices, id: string) {
  const [row] = await c.memory.settings.getForProject(id, [historyKey]);
  return historySchema.parse(row?.value ?? []);
}
const action: SensitiveAction<Preview> = {
  id: 'consulta.compartir',
  describe: (p) => ({
    title: 'Enviar una consulta desde NOUS',
    message: '¿Compartir la vista previa con ' + p.providers.join(' y ') + '?',
    detail: [
      p.question,
      p.selection ? 'Selección de terminal\n' + p.selection : '',
      p.sharing ? 'Habrá intercambio de respuestas entre agentes.' : 'Sin intercambio de respuestas.',
      'Modo ' +
        p.mode +
        ' · hasta ' +
        p.calls +
        ' envíos · presupuesto estimado de ' +
        p.budgetTokens +
        ' tokens. Una llamada en curso puede excederlo.',
    ]
      .filter(Boolean)
      .join('\n\n'),
  }),
};

export function registerConsultations(
  gateway: IpcGateway,
  rt: Runtime,
  gate: ProjectGate,
  detector: SecretDetector,
) {
  const running = new Map<string, { controller: AbortController; windowId: number; frame: string }>();
  const host = new AdvisorHost({
    entry: join(__dirname, 'advisor-host.js'),
    environmentRoot: rt.environment.environmentRoot,
    tempDir: join(rt.environment.runRoot, 'tmp'),
    enabled: rt.environment.name !== 'test',
  });
  const redact = (s: string) => detector.redact(s).text;
  async function active(id: string) {
    await rt.booted;
    const c = rt.core();
    return c && (await c.preferences.activeProject()) === id && (await c.projects.get(id)) ? c : null;
  }
  const conflict = (id: string) =>
    fail('E-CONFLICT', 'El proyecto activo cambió o ya hay una consulta en curso.', id);
  gateway.register({
    channel: IpcChannel.consultStatus,
    kind: 'consulta',
    input: AdvisorTargetSchema,
    output: AdvisorStatusSchema,
    maxPerSecond: 4,
    async handle(input, { correlationId }) {
      if (!(await active(input.projectId))) return conflict(correlationId);
      return ok(await host.status(input));
    },
  });
  gateway.register({
    channel: IpcChannel.consultHistory,
    kind: 'consulta',
    input: ProjectIdInput,
    output: historySchema,
    maxPerSecond: 8,
    async handle({ projectId }, { correlationId }) {
      const c = await active(projectId);
      if (!c) return conflict(correlationId);
      return ok(await history(c, projectId));
    },
  });
  gateway.register({
    channel: IpcChannel.consultPreview,
    kind: 'consulta',
    input: draftSchema,
    output: previewSchema,
    maxPerSecond: 6,
    async handle(draft, { correlationId }) {
      if (!(await active(draft.projectId))) return conflict(correlationId);
      let provider = draft.provider;
      if (draft.mode === 'automatico') {
        const status = await host.status({ projectId: draft.projectId, provider });
        if (!status.available) {
          const alt = provider === 'codex' ? 'claude-code' : 'codex';
          if ((await host.status({ projectId: draft.projectId, provider: alt })).available) provider = alt;
        }
      }
      const preview = previewConsultation({ ...draft, provider }, redact);
      if (!previewSchema.safeParse(preview).success)
        return fail('E-VALIDATION', 'Reduce la selección o revisa la pregunta.', correlationId);
      return ok(preview);
    },
  });
  gateway.register({
    channel: IpcChannel.consultConfirm,
    kind: 'orden',
    input: previewSchema,
    output: IssuedTokenSchema,
    maxPerSecond: 2,
    async handle(p, { correlationId, origin }) {
      if (!(await active(p.projectId)) || running.has(p.projectId)) return conflict(correlationId);
      if (!matchesPreview(p, redact))
        return fail('E-POLICY', 'Revisa de nuevo el contenido y los destinatarios.', correlationId);
      if (rt.environment.name === 'test')
        return fail('E-POLICY', 'No se permiten envíos en pruebas.', correlationId);
      return rt.confirmations.request(action, p, { projectId: p.projectId }, origin, correlationId);
    },
  });
  gateway.register({
    channel: IpcChannel.consultCancel,
    kind: 'orden',
    input: ProjectIdInput,
    output: z.boolean(),
    maxPerSecond: 6,
    handle({ projectId }, { correlationId, origin }) {
      const c = running.get(projectId);
      if (!c) return ok(false);
      if (c.windowId !== origin.webContentsId || c.frame !== origin.frameToken)
        return fail('E-POLICY', 'Consulta de otra ventana.', correlationId);
      c.controller.abort();
      return ok(true);
    },
  });
  gateway.register({
    channel: IpcChannel.consultSubmit,
    kind: 'sensible',
    input: z.strictObject({ preview: previewSchema, token: z.string().min(16).max(200) }),
    output: replySchema,
    maxPerSecond: 2,
    sensitive: {
      action: action as SensitiveAction<unknown>,
      params: (i) => i.preview,
      context: (i) => ({ projectId: i.preview.projectId }),
      token: (i) => i.token,
    },
    async handle({ preview: p }, { correlationId, origin }) {
      const projectId = p.projectId;
      const controller = new AbortController();
      if (running.has(projectId)) return conflict(correlationId);
      running.set(projectId, { controller, windowId: origin.webContentsId, frame: origin.frameToken });
      const owner = webContents.fromId(origin.webContentsId);
      const cancel = () => controller.abort();
      owner?.once('destroyed', cancel);
      owner?.once('did-start-loading', cancel);
      try {
        const c = await gate.run(() => active(projectId));
        if (!c) return conflict(correlationId);
        if (!owner || owner.mainFrame.frameToken !== origin.frameToken || !matchesPreview(p, redact))
          return fail('E-POLICY', 'La vista previa ya no es válida.', correlationId);
        const profiles = await Promise.all(
          p.providers.map((provider) => host.status({ projectId, provider }, controller.signal)),
        );
        if (controller.signal.aborted)
          return fail('E-CONFLICT', 'Consulta cancelada antes del envío.', correlationId);
        if (profiles.some((profile) => !profile.available))
          return fail(
            'E-POLICY',
            'Los perfiles elegidos deben estar conectados y con aislamiento verificado.',
            correlationId,
          );
        const records = await history(c, projectId);
        const entry: ConsultationHistory[number] = {
          ok: false,
          id: randomUUID(),
          at: new Date().toISOString(),
          mode: p.mode,
          providers: p.providers,
          usage: UNKNOWN_USAGE,
          estimatedTokens: 0,
          message: 'Sin confirmar',
          turns: [],
        };
        const save = () =>
          c.memory.settings.setForProject(
            projectId,
            historyKey,
            [entry, ...records].slice(0, 50),
            1,
            'sistema',
            new Date(),
          );
        const result = await runConsultation(
          {
            projectId,
            mode: p.mode,
            providers: p.providers,
            question: p.question,
            selection: p.selection,
            budgetTokens: p.budgetTokens,
            allowSharing: p.sharing,
            ...(p.mode === 'fusion' ? { synthesizer: p.provider } : {}),
          },
          {
            ask: async (req, signal, phase) => {
              // El identificador y el intento quedan registrados ANTES del envío.
              // Una caída deja el turno pendiente y nunca fuerza su repetición.
              const turn: ConsultationHistory[number]['turns'][number] = {
                provider: req.provider,
                phase: phase ?? 'independiente',
                status: 'pendiente',
                inputChars: req.prompt.length,
                usage: UNKNOWN_USAGE,
              };
              entry.turns.push(turn);
              await save();
              if (signal?.aborted)
                return { ok: false as const, code: 'E-CANCELLED', message: 'Cancelado antes del envío.' };
              const response = await host.ask(req, signal);
              turn.status = response.ok ? 'confirmado' : 'incierto';
              if (response.ok) turn.usage = response.usage;
              await save();
              return response;
            },
            redact,
          },
          controller.signal,
        );
        const summary = {
          ok: result.ok,
          estimatedTokens: result.estimatedTokens,
          usage: result.usage,
          message: result.ok ? 'Consulta completada' : redact(result.message).slice(0, 800),
        };
        const response: Reply = {
          ...summary,
          steps: result.steps.map(({ provider, phase, text }) => ({ provider, phase, text: redact(text) })),
        };
        Object.assign(entry, summary, { message: result.ok ? 'Completada' : result.code });
        await save();
        await rt.audit({
          actor: 'sistema',
          action: 'consulta.finalizada',
          objectKind: 'consulta',
          objectRef: entry.id,
          details: { modo: p.mode, resultado: entry.message },
        });
        return ok(response);
      } finally {
        owner?.off('destroyed', cancel);
        owner?.off('did-start-loading', cancel);
        running.delete(projectId);
      }
    },
  });
  return {
    busy: (project: string) => running.has(project),
    async dispose() {
      for (const item of running.values()) item.controller.abort();
      await host.dispose();
    },
  };
}
