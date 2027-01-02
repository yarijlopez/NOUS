// Registro de los canales IPC v1 de M0 (ARCHITECTURE §12.2). Cada canal valida su entrada y su salida con Zod en el
// gateway; aquí solo se traducen las peticiones a los casos de uso y los resultados a vistas del contrato.
import { app, BrowserWindow, dialog, webContents } from 'electron';
import type { CoreServices, Runtime } from '../runtime';
import type {
  GitInfoView,
  ProjectsList,
  RunStateName,
  SystemInfo,
} from '../../../shared/contracts/ipc/channels';
import { IPC_CONTRACT_VERSION, IpcChannel } from '../../../shared/contracts/ipc/channels';
import {
  AgentsListInput,
  AgentsListSchema,
  ConfirmationRequestInput,
  EventsSubscribeInput,
  EventsSubscribeSchema,
  GitInfoSchema,
  IssuedTokenSchema,
  PreferencesGetInput,
  PreferencesSchema,
  PreferencesSetInput,
  ProjectIdInput,
  ProjectsListInput,
  ProjectsListSchema,
  ProjectsPickInput,
  ProjectsRenameInput,
  ProjectsSelectInput,
  ProjectsUnregisterInput,
  ProjectViewSchema,
  RegisterResultSchema,
  RunDecideInput,
  RunDetailSchema,
  RunRefInput,
  RunsListSchema,
  RunViewSchema,
  SimulationStartInput,
  SystemGetInfoInput,
  SystemGetStatusInput,
  SystemInfoSchema,
  SystemStatusSchema,
} from '../../../shared/contracts/ipc/schemas';
import { fail, ok, type Result } from '../../../shared/kernel/result';
import type { SecretDetector, SensitiveAction } from '../../../modules/sentinel/public';
import { PatchBase } from '../services/patch-base';
import { createNativeConfirmationPrompt } from '../confirmation/native-prompt';
import { PatchReviewService } from '../services/patch-review';
import {
  patchInputSchema,
  patchSelectionSchema,
  patchPreviewSchema,
  patchExportSchema,
} from '../../../shared/contracts/ipc/patch-review';
import { ProjectNotesService } from '../services/project-notes';
import {
  notesQuerySchema,
  noteChoicesSchema,
  noteCommandSchema,
  notesPageSchema,
  noteSchema,
} from '../../../shared/contracts/ipc/notes';
import { registerConsultations } from './consultations';
import { registerTerminal } from './terminal';
import { registerPatchCopies } from './patch-copy';
import { registerLearning, approveProcedure } from './project-learning';
import { ProjectGate } from '../services/project-gate';
import type { IpcGateway } from './gateway';

type UnregisterParams = { readonly projectId: string };

const DB_MESSAGE =
  'La base de datos no está disponible. Revisa el indicador de PostgreSQL en el Centro de control.';

export function registerChannels(gateway: IpcGateway, rt: Runtime, detector: SecretDetector) {
  /** Espera al arranque y devuelve los servicios con base de datos, o un fallo E-DB explicativo. */
  const withCore = async <T>(
    corr: string,
    fn: (c: CoreServices) => Promise<Result<T>>,
  ): Promise<Result<T>> => {
    await rt.booted;
    const c = rt.core();
    if (!c) return fail('E-DB', rt.dbProblem().detail ?? DB_MESSAGE, corr);
    return fn(c);
  };

  const gate = new ProjectGate();
  const advisor = registerConsultations(gateway, rt, gate, detector);
  const terminal = registerTerminal(gateway, rt, gate);
  const exclusive = <T>(corr: string, fn: (c: CoreServices) => Promise<Result<T>>) =>
    gate.run(() => withCore(corr, fn));
  const hasWork = async (c: CoreServices, projectId: string) =>
    advisor.busy(projectId) ||
    terminal.busy(projectId) ||
    c.orchestrator.hasLiveProject(projectId) ||
    (await c.memory.runs.listActive(projectId)).length > 0;

  const listProjects = async (c: CoreServices): Promise<ProjectsList> => {
    const projects = await c.projects.list();
    const active = await c.preferences.activeProject();
    return { projects, activeProjectId: projects.some((p) => p.id === active) ? active : null };
  };

  const patches = new PatchReviewService(detector);
  const base = new PatchBase(detector);
  registerPatchCopies(gateway, rt, exclusive, detector, base, patches, hasWork);
  registerLearning(gateway, rt, exclusive, detector, advisor.busy);
  const prompt = createNativeConfirmationPrompt();
  gateway.register({
    channel: IpcChannel.patchPreview,
    kind: 'consulta',
    maxPerSecond: 5,
    input: patchInputSchema,
    output: patchPreviewSchema,
    handle: (input, { correlationId, origin }) =>
      exclusive(correlationId, async (c) => {
        if (
          (await c.preferences.activeProject()) !== input.projectId ||
          !(await c.projects.get(input.projectId))
        )
          return fail('E-CONFLICT', 'El proyecto activo cambió.', correlationId);
        const result = patches.preview(input, correlationId);
        if (!result.ok || !input.verifyHead) return result;
        const reference = await base.check(
          c.patchBase,
          await c.projects.list(),
          origin,
          input,
          result.value,
          correlationId,
          (name, paths, root) =>
            prompt.confirm(origin, {
              title: input.verifyWorktree
                ? 'Comparar con Git y la copia local · Solo lectura'
                : 'Comparar con Git · Solo lectura',
              message: input.verifyWorktree
                ? '¿Leer los archivos locales de «' +
                  name +
                  '» para comprobar que coinciden con el último commit?'
                : '¿Comparar estos archivos de «' + name + '» con el último commit?',
              detail:
                root +
                (input.verifyWorktree
                  ? '\n\nNOUS comprobará el índice, las operaciones Git pendientes y las exclusiones. Leerá los archivos en Git y en tu carpeta ahora, al preparar la selección y al solicitar copias durante los próximos 10 minutos. El proyecto no cambiará. Guardar una copia externa exige otra confirmación. No se enviará el contenido a la IA.\n\n'
                  : '\n\nNOUS leerá la versión guardada en Git ahora y al preparar la selección durante los próximos 10 minutos. No se leerán cambios sin confirmar ni se enviará contenido a la IA.\n\n') +
                paths.join('\n'),
            }),
        );
        return reference.ok ? ok({ ...result.value, reference: reference.value }) : reference;
      }),
  });
  gateway.register({
    channel: IpcChannel.patchExport,
    kind: 'orden',
    maxPerSecond: 3,
    input: patchSelectionSchema,
    output: patchExportSchema,
    handle: (input, { correlationId, origin }) =>
      exclusive(correlationId, async (c) => {
        if (
          (await c.preferences.activeProject()) !== input.projectId ||
          !(await c.projects.get(input.projectId))
        )
          return fail('E-CONFLICT', 'El proyecto activo cambió.', correlationId);
        if (input.reference) {
          const request = {
            projectId: input.projectId,
            text: input.text,
            verifyHead: true,
            verifyWorktree: input.reference.worktree === true,
          };
          const parsed = patches.preview(request, correlationId);
          if (!parsed.ok) return parsed;
          const checked = await base.check(
            c.patchBase,
            await c.projects.list(),
            origin,
            request,
            parsed.value,
            correlationId,
            async () => false,
            input.reference,
          );
          if (!checked.ok) return checked;
        }
        const result = patches.exportSelection(input, correlationId);
        if (result.ok)
          await rt.audit({
            actor: 'usuaria',
            action: 'cambios.seleccion_preparada',
            objectKind: 'proyecto',
            objectRef: input.projectId,
            details: {
              bloques: input.selected.length,
              cotejoGit: !!input.reference,
              cotejoLocal: input.reference?.worktree === true,
            },
          });
        return result;
      }),
  });
  gateway.register({
    channel: IpcChannel.notesChoices,
    kind: 'consulta',
    input: ProjectIdInput,
    output: noteChoicesSchema,
    maxPerSecond: 8,
    handle: ({ projectId }, { correlationId }) =>
      exclusive(correlationId, async (c) => {
        if ((await c.preferences.activeProject()) !== projectId || !(await c.projects.get(projectId)))
          return fail('E-CONFLICT', 'Selecciona el proyecto para consultar su memoria.', correlationId);
        return new ProjectNotesService(c.memory.settings, detector).choices(projectId, correlationId);
      }),
  });
  gateway.register({
    channel: IpcChannel.notesList,
    kind: 'consulta',
    input: notesQuerySchema,
    output: notesPageSchema,
    maxPerSecond: 10,
    handle: (input, { correlationId }) =>
      exclusive(correlationId, async (c) => {
        if ((await c.preferences.activeProject()) !== input.projectId)
          return fail('E-VALIDATION', 'Selecciona el proyecto para consultar su memoria.', correlationId);
        return new ProjectNotesService(c.memory.settings, detector).list(input, correlationId);
      }),
  });
  gateway.register({
    channel: IpcChannel.notesChange,
    kind: 'orden',
    input: noteCommandSchema,
    output: noteSchema,
    maxPerSecond: 3,
    handle: (input, { correlationId, origin }) =>
      exclusive(correlationId, async (c) => {
        if ((await c.preferences.activeProject()) !== input.projectId)
          return fail('E-VALIDATION', 'Selecciona el proyecto para actualizar su memoria.', correlationId);
        if ('id' in input && advisor.usesNote(input.projectId, input.id))
          return fail(
            'E-CONFLICT',
            'Espera a que termine la consulta que usa esta nota o cancélala.',
            correlationId,
          );
        const result = await new ProjectNotesService(c.memory.settings, detector).change(
          input,
          correlationId,
          (note) => approveProcedure(rt, c, { origin, correlationId }, note),
        );
        if (result.ok)
          await rt.audit({
            actor: 'usuaria',
            action: 'memoria.' + input.action,
            objectKind: 'nota',
            objectRef: result.value.id,
            details: {
              version: result.value.version,
              ...(input.action === 'restore' ? { origen: input.sourceVersion } : {}),
            },
          });
        return result;
      }),
  });
  const projectNames = new Map<string, string>();
  // Versión del proyecto mostrada en el diálogo, ligada al token que emite esa misma confirmación: el desregistro con
  // ese token exige esa versión (ARCHITECTURE §12.3). Una solicitud posterior o denegada no la sustituye.
  const confirmedVersions = new Map<string, { projectId: string; version: number; expiresAt: number }>();
  const unregisterAction: SensitiveAction<UnregisterParams> = {
    id: 'proyecto.desregistrar',
    describe: (p) => ({
      title: 'Desregistrar proyecto',
      message: `¿Desregistrar «${projectNames.get(p.projectId) ?? 'proyecto'}» de NOUS?`,
      detail:
        'NOUS dejará de mostrarlo. No se borra ningún archivo de la carpeta y el historial se conserva. Puedes volver a registrarlo más tarde.',
    }),
  };

  gateway.register({
    channel: IpcChannel.systemGetInfo,
    kind: 'consulta',
    input: SystemGetInfoInput,
    output: SystemInfoSchema,
    maxPerSecond: 10,
    handle: () =>
      ok<SystemInfo>({
        appName: 'NOUS',
        appVersion: app.getVersion(),
        contractVersion: IPC_CONTRACT_VERSION,
        environment: rt.environment.name,
        packaged: app.isPackaged,
        platform: process.platform,
        versions: {
          electron: process.versions.electron,
          chrome: process.versions.chrome,
          node: process.versions.node,
        },
      }),
  });

  gateway.register({
    channel: IpcChannel.systemGetStatus,
    kind: 'consulta',
    input: SystemGetStatusInput,
    output: SystemStatusSchema,
    maxPerSecond: 5,
    handle: async () => {
      await rt.booted;
      return ok(await rt.status());
    },
  });

  gateway.register({
    channel: IpcChannel.projectsList,
    kind: 'consulta',
    input: ProjectsListInput,
    output: ProjectsListSchema,
    maxPerSecond: 20,
    handle: (_i, { correlationId }) => withCore(correlationId, async (c) => ok(await listProjects(c))),
  });

  gateway.register({
    channel: IpcChannel.projectsPickAndRegister,
    kind: 'orden',
    input: ProjectsPickInput,
    output: RegisterResultSchema,
    maxPerSecond: 2,
    handle: (_i, { correlationId, origin }) =>
      exclusive(correlationId, async (c) => {
        const contents = webContents.fromId(origin.webContentsId);
        const owner = contents ? BrowserWindow.fromWebContents(contents) : null;
        if (!owner)
          return fail('E-POLICY', 'No hay una ventana de NOUS para mostrar el diálogo.', correlationId);
        const picked = await dialog.showOpenDialog(owner, {
          title: 'Registrar un proyecto',
          buttonLabel: 'Registrar',
          properties: ['openDirectory', 'dontAddToRecent'],
        });
        const path = picked.filePaths[0];
        if (picked.canceled || !path) return ok({ outcome: 'cancelado' as const, project: null });
        const r = await c.projects.register(path, correlationId);
        if (!r.ok) return r;
        if ((await c.preferences.activeProject()) === null)
          await c.preferences.setActiveProject(r.value.project.id);
        return ok({ outcome: r.value.outcome, project: r.value.project });
      }),
  });

  gateway.register({
    channel: IpcChannel.projectsSelect,
    kind: 'orden',
    input: ProjectsSelectInput,
    output: ProjectsListSchema,
    maxPerSecond: 10,
    handle: ({ projectId }, { correlationId }) =>
      exclusive(correlationId, async (c) => {
        const current = await c.preferences.activeProject();
        if (current && current !== projectId && (await hasWork(c, current))) {
          // RF-STUDIO-009, criterio 2: una ejecución activa impide el cambio.
          return fail(
            'E-CONFLICT',
            'Termina la ejecución o cierra las sesiones de terminal antes de cambiar de proyecto.',
            correlationId,
          );
        }
        if (projectId && !(await c.projects.get(projectId)))
          return fail('E-VALIDATION', 'El proyecto no está registrado.', correlationId);
        if (current !== projectId) base.invalidate();
        await c.preferences.setActiveProject(projectId);
        return ok(await listProjects(c));
      }),
  });

  gateway.register({
    channel: IpcChannel.projectsRename,
    kind: 'orden',
    input: ProjectsRenameInput,
    output: ProjectViewSchema,
    maxPerSecond: 5,
    handle: ({ projectId, name }, { correlationId }) =>
      withCore(correlationId, (c) => c.projects.rename(projectId, name, correlationId)),
  });

  gateway.register({
    channel: IpcChannel.projectsGit,
    kind: 'consulta',
    input: ProjectIdInput,
    output: GitInfoSchema,
    maxPerSecond: 2,
    handle: ({ projectId }, { correlationId }) =>
      withCore(correlationId, async (c) => {
        const r = await c.projects.git(projectId, correlationId);
        return r.ok
          ? ok<GitInfoView>(
              r.value.kind === 'repositorio' ? { ...r.value, remotes: [...r.value.remotes] } : r.value,
            )
          : r;
      }),
  });

  gateway.register({
    channel: IpcChannel.confirmationsRequest,
    kind: 'orden',
    input: ConfirmationRequestInput,
    output: IssuedTokenSchema,
    maxPerSecond: 2,
    handle: ({ projectId }, { correlationId, origin }) =>
      withCore(correlationId, async (c) => {
        const target = await c.projects.forConfirmation(projectId);
        if (!target) return fail('E-VALIDATION', 'El proyecto no está registrado.', correlationId);
        projectNames.set(projectId, target.name);
        const issued = await rt.confirmations.request(
          unregisterAction,
          { projectId },
          { projectId },
          origin,
          correlationId,
        );
        const now = Date.now();
        for (const [token, v] of confirmedVersions) if (v.expiresAt < now) confirmedVersions.delete(token);
        if (issued.ok)
          confirmedVersions.set(issued.value.token, {
            projectId,
            version: target.version,
            expiresAt: issued.value.expiresAt,
          });
        return issued;
      }),
  });

  gateway.register({
    channel: IpcChannel.projectsUnregister,
    kind: 'sensible',
    input: ProjectsUnregisterInput,
    output: ProjectsListSchema,
    maxPerSecond: 2,
    sensitive: {
      action: unregisterAction as SensitiveAction<unknown>,
      params: (i) => ({ projectId: i.projectId }),
      context: (i) => ({ projectId: i.projectId }),
      token: (i) => i.confirmationToken,
    },
    handle: ({ projectId, confirmationToken }, { correlationId }) =>
      exclusive(correlationId, async (c) => {
        // El gateway ya consumió el token; aquí se recupera la versión que se confirmó con él.
        // Sin versión vinculada a este token y proyecto, el registro rechaza la orden y la audita.
        const bound = confirmedVersions.get(confirmationToken);
        confirmedVersions.delete(confirmationToken);
        const confirmed = bound?.projectId === projectId ? bound.version : null;
        if (confirmed !== null && (await hasWork(c, projectId)))
          return fail(
            'E-CONFLICT',
            'Cierra las terminales y cancela las ejecuciones del proyecto antes de desregistrarlo.',
            correlationId,
          );
        const r = await c.projects.unregister(projectId, correlationId, confirmed);
        if (!r.ok) return r;
        if ((await c.preferences.activeProject()) === projectId) {
          base.invalidate();
          await c.preferences.setActiveProject(null);
        }
        return ok(await listProjects(c));
      }),
  });

  gateway.register({
    channel: IpcChannel.preferencesGet,
    kind: 'consulta',
    input: PreferencesGetInput,
    output: PreferencesSchema,
    maxPerSecond: 10,
    handle: (_i, { correlationId }) => withCore(correlationId, async (c) => ok(await c.preferences.get())),
  });

  gateway.register({
    channel: IpcChannel.preferencesSet,
    kind: 'orden',
    input: PreferencesSetInput,
    output: PreferencesSchema,
    maxPerSecond: 10,
    handle: ({ key, value }, { correlationId }) =>
      withCore(correlationId, (c) => c.preferences.set(key, value, correlationId)),
  });

  gateway.register({
    channel: IpcChannel.agentsList,
    kind: 'consulta',
    input: AgentsListInput,
    output: AgentsListSchema,
    maxPerSecond: 10,
    handle: (_i, { correlationId }) =>
      withCore(correlationId, async (c) =>
        ok(
          (await c.agents.list()).map((a) => ({
            id: a.id,
            slug: a.slug,
            displayName: a.displayName,
            identityColor: a.identityColor,
            identityLabel: a.identityLabel,
            specialization: a.specialization,
            enabled: a.enabled,
            simulated: a.simulated,
          })),
        ),
      ),
  });

  gateway.register({
    channel: IpcChannel.simulationStart,
    kind: 'orden',
    input: SimulationStartInput,
    output: RunViewSchema,
    maxPerSecond: 2,
    handle: (input, { correlationId }) =>
      exclusive(correlationId, async (c) => {
        if ((await c.preferences.activeProject()) !== input.projectId)
          return fail('E-VALIDATION', 'La demostración se ejecuta sobre el proyecto activo.', correlationId);
        const bySlug = new Map((await c.agents.list()).map((a) => [a.slug, a]));
        const participants = [];
        for (const slug of input.participants) {
          const a = bySlug.get(slug);
          if (!a) return fail('E-VALIDATION', `Agente desconocido: ${slug}.`, correlationId);
          // Los agentes reales no están disponibles en M0 (RN-021): solo se aceptan simulados.
          if (!a.simulated)
            return fail(
              'E-CONFIG',
              'Los agentes reales no están disponibles en esta entrega.',
              correlationId,
            );
          participants.push({ agentId: a.id, slug: a.slug, kind: 'simulated' as const });
        }
        if (!(await rt.ensureHost()))
          return fail('E-PROVIDER', 'No se pudo iniciar el proceso de agentes simulados.', correlationId);
        const pace = (await c.preferences.get()).ritmoSimulacion;
        const r = await c.orchestrator.start(
          {
            projectId: input.projectId,
            mode: input.mode,
            description: `Demostración simulada · ${input.mode}`,
            participants,
            ...(input.synthesizer !== undefined ? { synthesizer: input.synthesizer } : {}),
            pace,
            seed: rt.simulationSeed(),
          },
          correlationId,
        );
        return r.ok ? ok(rt.toRunView(r.value)) : r;
      }),
  });

  gateway.register({
    channel: IpcChannel.runsList,
    kind: 'consulta',
    input: ProjectIdInput,
    output: RunsListSchema,
    maxPerSecond: 10,
    handle: ({ projectId }, { correlationId }) =>
      withCore(correlationId, async (c) => ok((await c.runs.list(projectId, 50)).map(rt.toRunView))),
  });

  gateway.register({
    channel: IpcChannel.runsGet,
    kind: 'consulta',
    input: RunRefInput,
    output: RunDetailSchema,
    maxPerSecond: 20,
    handle: ({ projectId, runId }, { correlationId }) =>
      withCore(correlationId, async (c) => {
        const run = await c.runs.get(projectId, runId);
        if (!run) return fail('E-VALIDATION', 'La ejecución no existe en este proyecto.', correlationId);
        const transitions = (await c.runs.transitions(projectId, runId)).map((t) => ({
          seq: t.seq,
          from: t.fromState as RunStateName | null,
          to: t.toState as RunStateName,
          event: t.eventType,
          cause: t.cause,
          actor: t.actor,
          at: t.at.toISOString(),
        }));
        return ok({ run: rt.toRunView(run), transitions });
      }),
  });

  const runOrder = (
    channel: typeof IpcChannel.runsCancel | typeof IpcChannel.runsClose,
    op: (
      c: CoreServices,
      projectId: string,
      runId: string,
      corr: string,
    ) => ReturnType<CoreServices['orchestrator']['cancel']>,
  ) =>
    gateway.register({
      channel,
      kind: 'orden',
      input: RunRefInput,
      output: RunViewSchema,
      maxPerSecond: 5,
      handle: ({ projectId, runId }, { correlationId }) =>
        withCore(correlationId, async (c) => {
          const r = await op(c, projectId, runId, correlationId);
          return r.ok ? ok(rt.toRunView(r.value)) : r;
        }),
    });
  runOrder(IpcChannel.runsCancel, (c, p, r, corr) => c.orchestrator.cancel(p, r, corr));
  runOrder(IpcChannel.runsClose, (c, p, r, corr) => c.orchestrator.close(p, r, corr));

  gateway.register({
    channel: IpcChannel.runsDecide,
    kind: 'orden',
    input: RunDecideInput,
    output: RunViewSchema,
    maxPerSecond: 5,
    handle: ({ projectId, runId, decision }, { correlationId }) =>
      withCore(correlationId, async (c) => {
        const r = await c.orchestrator.decide(projectId, runId, decision, correlationId);
        return r.ok ? ok(rt.toRunView(r.value)) : r;
      }),
  });

  gateway.register({
    channel: IpcChannel.eventsSubscribe,
    kind: 'orden',
    input: EventsSubscribeInput,
    output: EventsSubscribeSchema,
    maxPerSecond: 2,
    handle: (_i, { origin, correlationId }) => {
      const contents = webContents.fromId(origin.webContentsId);
      if (!contents) return fail('E-POLICY', 'Remitente no disponible.', correlationId);
      rt.events.attach(contents);
      return ok({ subscribed: true as const });
    },
  });
  return {
    ongoing: () => ({ consoles: terminal.openCount(), consultation: advisor.active() }),
    async dispose() {
      await Promise.all([advisor.dispose(), terminal.dispose()]);
    },
  };
}
