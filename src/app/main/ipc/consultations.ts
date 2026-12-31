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

import { loadBudget, saveBudget, reserveTurn, settleTurn } from '../services/project-budget';
import {
  budgetSchema,
  budgetChangeSchema,
  type BudgetChange,
} from '../../../shared/contracts/ipc/project-budget';

const limitAction: SensitiveAction<BudgetChange & { name: string }> = {
  id: 'consulta.presupuesto',
  describe: (p) => ({
    title: 'Cambiar presupuesto de IA',
    message: '¿Actualizar los límites de ' + p.name + '?',
    detail: [
      'Día UTC · ' + (p.policy.daily ?? 'sin límite'),
      'Codex · ' + (p.policy.codex ?? 'sin límite'),
      'Claude Code · ' + (p.policy['claude-code'] ?? 'sin límite'),
      'Turno · ' + (p.policy.perTurn ?? 'sin límite'),
      'Aviso · ' + p.policy.warningPercent + ' %',
      'Las cantidades se expresan en tokens. Una respuesta en curso puede superar el límite.',
    ].join('\n'),
  }),
};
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
      'Plan base estimado · ' + p.estimate.base + ' tokens',
      p.estimate.warning,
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
    channel: IpcChannel.budgetGet,
    kind: 'consulta',
    maxPerSecond: 8,
    input: ProjectIdInput,
    output: budgetSchema,
    handle: ({ projectId }, { correlationId }) =>
      gate.run(async () => {
        const c = await active(projectId);
        if (!c) return conflict(correlationId);
        return ok(await loadBudget(c.memory.settings, projectId));
      }),
  });
  gateway.register({
    channel: IpcChannel.budgetSet,
    kind: 'orden',
    maxPerSecond: 2,
    input: budgetChangeSchema,
    output: budgetSchema,
    async handle(input, { correlationId, origin }) {
      const { projectId } = input;
      const c = await active(projectId);
      const project = await c?.projects.get(projectId);
      if (!project || running.has(projectId)) return conflict(correlationId);
      const context = { projectId };
      const params = { ...input, name: project.name };
      const grant = await rt.confirmations.request(limitAction, params, context, origin, correlationId);
      if (!grant.ok) return grant;
      return gate.run(async () => {
        const owner = webContents.fromId(origin.webContentsId);
        if (!owner || owner.mainFrame.frameToken !== origin.frameToken) return conflict(correlationId);
        const permission = rt.confirmations.consume(
          grant.value.token,
          limitAction,
          params,
          context,
          origin,
          correlationId,
        );
        if (!permission.ok) return permission;
        const core = await active(projectId);
        if (!core || running.has(projectId)) return conflict(correlationId);
        const before = await loadBudget(core.memory.settings, projectId);
        if (before.date !== input.date || before.revision !== input.revision)
          return fail('E-CONFLICT', 'Cambió el consumo. Actualiza el presupuesto.', correlationId);
        const state = { ...before, policy: input.policy, revision: before.revision + 1 };
        await saveBudget(core.memory.settings, state, 'usuaria_ipc');
        await rt.audit({
          actor: 'usuaria',
          action: 'consulta.presupuesto',
          objectKind: 'proyecto',
          objectRef: projectId,
          details: { revision: state.revision, ...state.policy },
        });
        return ok(state);
      });
    },
  });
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
      const c = await active(draft.projectId);
      if (!c) return conflict(correlationId);
      const preview = previewConsultation(
        { ...draft, provider },
        redact,
        await loadBudget(c.memory.settings, draft.projectId),
      );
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
      const c = await active(p.projectId);
      if (!c || running.has(p.projectId)) return conflict(correlationId);
      if (!matchesPreview(p, redact, await loadBudget(c.memory.settings, p.projectId)))
        return fail(
          'E-POLICY',
          'Cambió el presupuesto o la consulta. Prepara otra vista previa.',
          correlationId,
        );
      if (p.estimate.blocked) return fail('E-BUDGET', p.estimate.blocked, correlationId);
      if (!p.question.trim())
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
        let ledger = await loadBudget(c.memory.settings, projectId);
        if (
          !owner ||
          owner.mainFrame.frameToken !== origin.frameToken ||
          p.estimate.blocked ||
          !matchesPreview(p, redact, ledger)
        )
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
        let warned = false;
        const result = await runConsultation(
          {
            projectId,
            mode: p.mode,
            providers: p.providers,
            question: p.question,
            selection: p.selection,
            budgetTokens: p.budgetTokens,
            allowSharing: p.sharing,
            softBudgetTokens: Math.ceil((p.budgetTokens * ledger.policy.warningPercent) / 100),
            ...(p.mode === 'fusion' ? { synthesizer: p.provider } : {}),
          },
          {
            onBudgetWarning: () => {
              warned = true;
            },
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
              if (signal?.aborted) {
                entry.turns.pop();
                await save();
                return {
                  ok: false as const,
                  notSent: true,
                  code: 'E-CANCELLED',
                  message: 'Cancelado antes del envío.',
                };
              }
              const reserve = reserveTurn(ledger, req.provider, req.prompt);
              if (!reserve) {
                entry.turns.pop();
                await save();
                return {
                  ok: false as const,
                  notSent: true,
                  code: 'E-BUDGET',
                  message: 'Presupuesto insuficiente o cambio de día. Prepara una vista previa nueva.',
                };
              }
              await saveBudget(c.memory.settings, reserve.next);
              if (signal?.aborted) {
                entry.turns.pop();
                await saveBudget(c.memory.settings, { ...ledger, revision: reserve.next.revision + 1 });
                await save();
                return {
                  ok: false as const,
                  notSent: true,
                  code: 'E-CANCELLED',
                  message: 'Cancelado antes de enviar.',
                };
              }
              const response = await host.ask(req, signal);
              turn.status = response.ok ? 'confirmado' : 'incierto';
              if (response.ok) {
                turn.usage = response.usage;
                const settled = settleTurn(
                  reserve,
                  response.text,
                  response.usage,
                  turn.phase !== 'independiente',
                );
                ledger = settled.state;
                warned ||= settled.warning;
                await saveBudget(c.memory.settings, ledger);
                if (settled.exceeded) {
                  await save();
                  return { ...response, budgetExceeded: true };
                }
              }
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
          message: result.ok
            ? warned
              ? 'Consulta completada. Se alcanzó el umbral de aviso previsto o medido.'
              : 'Consulta completada'
            : redact(result.message).slice(0, 800),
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
