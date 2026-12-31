// RN-027. Cada decisión nativa está vinculada al proyecto, al marco de Studio y a los datos revisados.
import { webContents } from 'electron';
import type { SecretDetector, SensitiveAction } from '../../../modules/sentinel/public';
import { IpcChannel } from '../../../shared/contracts/ipc/channels';
import { learningCommand, learningPage } from '../../../shared/contracts/ipc/learning';
import type { ProjectNote } from '../../../shared/contracts/ipc/notes';
import { fail, type Result } from '../../../shared/kernel/result';
import type { CoreServices, Runtime } from '../runtime';
import { digest } from '../services/learning-receipts';
import { ProjectLearning, type LearningReview } from '../services/project-learning';
import { ProjectNotesService } from '../services/project-notes';
import type { HandlerContext, IpcGateway } from './gateway';

type Exclusive = <T>(corr: string, fn: (core: CoreServices) => Promise<Result<T>>) => Promise<Result<T>>;
type Review = Omit<LearningReview, 'action'> & { action: 'verify' | 'propose' | 'activate' };
async function confirm(rt: Runtime, c: CoreServices, ctx: HandlerContext, review: Review) {
  const { origin, correlationId } = ctx;
  const { projectId } = review;
  const project = await c.projects.get(projectId);
  if (!project || (await c.preferences.activeProject()) !== projectId) return false;
  const action: SensitiveAction<Review & { name: string }> = {
    id: 'evolution.' + review.action,
    describe: (p) => ({
      title: 'Aprendizaje del proyecto',
      message: p.message,
      detail: [p.name + ' · ' + p.runId.slice(0, 8), p.detail].join('\n\n'),
    }),
  };
  const params = { ...review, name: project.name };
  const context = { projectId, runId: review.runId };
  const grant = await rt.confirmations.request(action, params, context, origin, correlationId);
  if (!grant.ok) return false;
  if ((await c.preferences.activeProject()) !== projectId || !(await c.projects.get(projectId))) return false;
  const owner = webContents.fromId(origin.webContentsId);
  if (!owner || owner.isDestroyed() || owner.mainFrame.frameToken !== origin.frameToken) return false;
  return rt.confirmations.consume(grant.value.token, action, params, context, origin, correlationId).ok;
}
export async function approveProcedure(rt: Runtime, c: CoreServices, ctx: HandlerContext, note: ProjectNote) {
  const head = note.revisions.at(-1);
  if (!head || !note.procedure || !note.source) return false;
  return confirm(rt, c, ctx, {
    action: 'activate',
    projectId: note.projectId,
    runId: note.source.id,
    fingerprint: digest(note),
    message: '¿Aprobar esta versión para su uso en el proyecto?',
    detail: [
      head.content.title + ' · v' + head.version,
      head.content.body,
      'Podrás elegir esta lección en Nueva tarea. El envío requiere otra confirmación.',
    ].join('\n\n'),
  });
}
export function registerLearning(
  gateway: IpcGateway,
  rt: Runtime,
  exclusive: Exclusive,
  detector: SecretDetector,
  busy: (projectId: string) => boolean,
) {
  gateway.register({
    channel: IpcChannel.notesLearning,
    kind: 'orden',
    input: learningCommand,
    output: learningPage,
    maxPerSecond: 4,
    handle: (input, ctx) =>
      exclusive(ctx.correlationId, async (c) => {
        const { projectId } = input;
        if ((await c.preferences.activeProject()) !== projectId || !(await c.projects.get(projectId)))
          return fail(
            'E-CONFLICT',
            'Selecciona el proyecto activo para revisar sus procedimientos.',
            ctx.correlationId,
          );
        if (input.action !== 'list' && (busy(projectId) || rt.environment.name === 'test'))
          return fail(
            'E-CONFLICT',
            'Revisa el procedimiento en el proyecto sin consultas en curso.',
            ctx.correlationId,
          );
        const store = c.memory.settings;
        const service = new ProjectLearning(
          store,
          new ProjectNotesService(store, detector),
          (review) => confirm(rt, c, ctx, review),
          (event) => {
            void rt.audit({
              actor: 'sistema',
              action: event,
              objectKind: 'proyecto',
              objectRef: projectId,
              details: {},
            });
          },
        );
        const result = await service.execute(input, ctx.correlationId);
        if (result.ok && input.action !== 'list')
          await rt.audit({
            actor: 'usuaria',
            action: input.action === 'verify' ? 'evolution.resultado_aprobado' : 'evolution.candidato',
            objectKind: 'consulta',
            objectRef: input.runId,
            details: {},
          });
        return result;
      }),
  });
}
