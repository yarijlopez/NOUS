import { join } from 'node:path';
import { webContents } from 'electron';
import { z } from 'zod';
import { loadHistory, openJournal } from '../services/consultation-journal';
import { closeInterrupted, recoverConsultations, retainHistory } from '../services/consultation-recovery';
import { runConsultation } from '../../../modules/core/public';
import type { SecretDetector, SensitiveAction } from '../../../modules/sentinel/public';
import { AdvisorStatusSchema, AdvisorTargetSchema } from '../../../shared/contracts/advisor/v1';
import { IpcChannel } from '../../../shared/contracts/ipc/channels';
import {
  draftSchema,
  closeInterruptedSchema,
  previewSchema,
  historySchema,
  replySchema,
  type Draft,
  type Reply,
} from '../../../shared/contracts/ipc/consultations';
import { ProjectIdInput, IssuedTokenSchema } from '../../../shared/contracts/ipc/schemas';
import { fail, ok } from '../../../shared/kernel/result';
import type { Runtime } from '../runtime';
import { AdvisorHost } from '../hosts/advisor-host';
import { registerProviderLogin } from './provider-login';
import {
  bindAdvisorWindow,
  consulting,
  registerCancellation,
  type ActiveOperation,
} from './advisor-lifetime';
import type { IpcGateway } from './gateway';
import type { ProjectGate } from '../services/project-gate';
import {
  consultationAction as action,
  matchesPreview,
  previewConsultation,
  replySteps,
} from '../services/consultations';
import { ProjectNotesService } from '../services/project-notes';

import { loadBudget, saveBudget } from '../services/project-budget';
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

export function registerConsultations(
  gateway: IpcGateway,
  rt: Runtime,
  gate: ProjectGate,
  detector: SecretDetector,
) {
  let closing = false;
  const running = new Map<string, ActiveOperation>();
  const host = new AdvisorHost({
    entry: join(__dirname, 'advisor-host.js'),
    environmentRoot: rt.environment.environmentRoot,
    tempDir: join(rt.environment.runRoot, 'tmp'),
    enabled: rt.environment.name !== 'test',
  });
  registerProviderLogin(gateway, rt, gate, host, running, () => closing);
  const redact = (s: string) => detector.redact(s).text;
  async function active(id: string) {
    await rt.booted;
    const c = rt.core();
    return c && (await c.preferences.activeProject()) === id && (await c.projects.get(id)) ? c : null;
  }
  const conflict = (id: string) =>
    fail('E-CONFLICT', 'El proyecto activo cambió o ya hay una consulta en curso.', id);
  // Releer la versión durante las tres fases. Solo el envío mantiene la referencia
  // ocupada, nunca una vista previa o un diálogo nativo que puede quedar abierto.
  const contextFor = ({ projectId, note }: Draft, correlationId: string, starting = false) =>
    gate.run(async () => {
      const core = await active(projectId);
      if (!core) return conflict(correlationId);
      const store = core.memory.settings;
      // El envío ya reservó su lugar en running, pero aún no ha abierto el diario.
      if (starting || !running.has(projectId)) {
        const { history } = await recoverConsultations(store, projectId);
        if (!retainHistory(history))
          return fail(
            'E-CONFLICT',
            'Hay 50 interrupciones pendientes. Revisa una en el historial antes de continuar.',
            correlationId,
          );
      }
      const result = await new ProjectNotesService(store, detector).forConsultation(
        projectId,
        note,
        correlationId,
      );
      if (!result.ok) return result;
      return ok({ store, note: result.value, ledger: await loadBudget(store, projectId) });
    });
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
        if (!running.has(projectId)) await recoverConsultations(c.memory.settings, projectId);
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
        await recoverConsultations(core.memory.settings, projectId);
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
    handle: ({ projectId }, { correlationId }) =>
      gate.run(async () => {
        const c = await active(projectId);
        if (!c) return conflict(correlationId);
        const store = c.memory.settings;
        return ok(
          running.has(projectId)
            ? await loadHistory(store, projectId)
            : (await recoverConsultations(store, projectId)).history,
        );
      }),
  });
  gateway.register({
    channel: IpcChannel.consultCloseInterrupted,
    kind: 'orden',
    input: closeInterruptedSchema,
    output: z.boolean(),
    maxPerSecond: 4,
    handle: ({ projectId, id }, { correlationId }) =>
      gate.run(async () => {
        const c = await active(projectId);
        if (!c || closing || running.has(projectId)) return conflict(correlationId);
        const changed = await closeInterrupted(c.memory.settings, projectId, id);
        if (changed)
          await rt.audit({
            actor: 'usuaria',
            action: 'consulta.interrupcion.cerrada',
            objectKind: 'consulta',
            objectRef: id,
            details: { projectId },
          });
        return ok(changed);
      }),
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
      const context = await contextFor(draft, correlationId);
      if (!context.ok) return context;
      const { ledger, note } = context.value;
      const preview = previewConsultation({ ...draft, provider }, redact, ledger, note);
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
      const context = await contextFor(p, correlationId);
      if (!context.ok) return context;
      if (running.has(p.projectId)) return conflict(correlationId);
      if (!matchesPreview(p, redact, context.value.ledger, context.value.note))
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
  registerCancellation(gateway, running);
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
      if (closing || running.has(projectId)) return conflict(correlationId);
      const done = Promise.withResolvers<undefined>();
      const participants = new Map(
        (p.mode === 'comparar' ? p.providers : []).map((provider) => [provider, new AbortController()]),
      );
      running.set(projectId, {
        controller,
        participants,
        noteId: p.note?.id,
        windowId: origin.webContentsId,
        frame: origin.frameToken,
        done: done.promise,
      });
      const owner = webContents.fromId(origin.webContentsId);
      const releaseWindow = bindAdvisorWindow(owner, controller);
      try {
        const context = await contextFor(p, correlationId, true);
        if (!context.ok) return context;
        const { store, ledger, note } = context.value;
        if (
          controller.signal.aborted ||
          !owner ||
          owner.isDestroyed() ||
          owner.mainFrame.frameToken !== origin.frameToken ||
          p.estimate.blocked ||
          !matchesPreview(p, redact, ledger, note)
        )
          return fail('E-POLICY', 'La vista previa ya no es válida.', correlationId);
        const profiles = await Promise.all(
          p.providers.map((provider) => host.status({ projectId, provider }, controller.signal)),
        );
        if (controller.signal.aborted)
          return fail('E-CONFLICT', 'Consulta cancelada antes del envío.', correlationId);
        const blocked = profiles.find((profile) => !profile.available);
        if (blocked)
          return fail(
            'E-POLICY',
            blocked.detail || 'Comprueba la sesión, el aislamiento y la cuota de los perfiles elegidos.',
            correlationId,
          );
        const journal = await openJournal(store, ledger, p, (req, signal) => host.ask(req, signal));
        if (!(await journal.begin()))
          return fail('E-BUDGET', 'Cambió el día. Prepara otra vista previa.', correlationId);
        let warned = false;
        const result = await runConsultation(
          {
            projectId,
            mode: p.mode,
            providers: p.providers,
            question: p.question,
            selection: p.selection,
            ...(note ? { noteBody: note.body } : {}),
            budgetTokens: p.budgetTokens,
            allowSharing: p.sharing,
            softBudgetTokens: Math.ceil((p.budgetTokens * ledger.policy.warningPercent) / 100),
            ...(p.mode === 'fusion' ? { synthesizer: p.provider } : {}),
          },
          {
            onBudgetWarning: () => {
              warned = true;
            },
            participantSignal: (provider) => participants.get(provider)?.signal,
            ask: (req, signal, phase) =>
              journal.ask(req, signal, phase).finally(() => participants.delete(req.provider)),
            monotonicMs: () => performance.now(),
            redact,
          },
          controller.signal,
        );
        const entry = await journal.finish(result, 'advisor');
        if (!entry)
          return fail(
            'E-DB',
            'No se confirmó el registro de consumo. Revisa el historial antes de repetir.',
            correlationId,
          );
        warned ||= entry.warned;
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
          steps: replySteps(result.steps, redact),
        };
        await rt.audit({
          actor: 'sistema',
          action: 'consulta.finalizada',
          objectKind: 'consulta',
          objectRef: entry.id,
          details: { modo: p.mode, resultado: entry.message },
        });
        return ok(response);
      } finally {
        releaseWindow();
        running.delete(projectId);
        done.resolve(undefined);
      }
    },
  });
  return {
    busy: (project: string) => running.has(project),
    active: () => consulting(running),
    usesNote: (project: string, id: string) => running.get(project)?.noteId === id,
    async dispose() {
      closing = true;
      const current = [...running.values()];
      for (const item of current) item.controller.abort();
      await host.dispose();
      if (!current.length) return;
      // El host puede haber terminado mientras sigue en curso la liquidación en PostgreSQL.
      const grace = Promise.withResolvers<undefined>();
      const timer = setTimeout(() => grace.resolve(undefined), 3000);
      try {
        await Promise.race([Promise.allSettled(current.map((item) => item.done)), grace.promise]);
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
