// CT-E-07. El permiso vincula el diff, la selección, la ventana y la huella del destino.
// La carpeta nunca procede de IPC. Solo se conserva el último permiso de copia en main.
import { BrowserWindow, dialog, webContents } from 'electron';
import { win32 } from 'node:path';
import type { SecretDetector, SensitiveAction } from '../../../modules/sentinel/public';
import { IpcChannel } from '../../../shared/contracts/ipc/channels';
import {
  copyPermission,
  patchCopyInput,
  patchCopyOrder,
  patchCopyReceipt,
  patchCopyLast,
  type PatchCopyInput,
  type PatchCopyManifest,
} from '../../../shared/contracts/ipc/patch-review';
import { ProjectIdInput } from '../../../shared/contracts/ipc/schemas';
import { canonicalJson } from '../../../shared/kernel/canonical-json';
import { fail, ok, type Result } from '../../../shared/kernel/result';
import type { CoreServices, Runtime } from '../runtime';
import type { PatchBase } from '../services/patch-base';
import { CopyJournal, planCopy } from '../services/patch-copy';
import { checkDestination, copyFolder, digestCopy, type CopyTarget } from '../services/patch-copy-files';
import type { PatchReviewService } from '../services/patch-review';
import type { HandlerContext, IpcGateway } from './gateway';

type Exclusive = <T>(corr: string, fn: (core: CoreServices) => Promise<Result<T>>) => Promise<Result<T>>;
const permissionContext = (input: PatchCopyInput) => ({
  projectId: input.projectId,
  approvalId: input.reference.id,
});
type Summary = { manifest: PatchCopyManifest; root: string; parent: string };

async function pick(ctx: HandlerContext, previous?: string) {
  const sender = webContents.fromId(ctx.origin.webContentsId);
  const owner = sender && BrowserWindow.fromWebContents(sender);
  if (!owner || !sender || sender.mainFrame.frameToken !== ctx.origin.frameToken) return;
  const result = await dialog.showOpenDialog(owner, {
    title: previous
      ? 'Selecciona una copia o la carpeta que contiene ' + copyFolder(previous)
      : 'Crear una copia de texto fuera del proyecto',
    buttonLabel: previous ? 'Comprobar archivos' : 'Elegir destino',
    properties: ['openDirectory', 'dontAddToRecent'],
  });
  return result.canceled ? undefined : result.filePaths[0];
}

const copyAction: SensitiveAction<{ summary: Summary; input: PatchCopyInput; seal: string }> = {
  id: 'cambios.crear_copia',
  describe: ({ summary: { manifest, root, parent } }) => ({
    title: 'Aplicar selección a una copia',
    message: '¿Guardar los archivos completos antes y después del cambio?',
    detail: [
      'Studio · Solo se crearán copias de texto y el parche aceptado. Tu proyecto no cambiará. La carpeta contendrá código sin cifrar.',
      'Origen · ' + root,
      'Commit · ' + manifest.head,
      'Destino · ' + win32.join(parent, copyFolder(manifest.id)),
      ...manifest.files.map((f) => f.path + ' · bloques ' + f.selected.join(', ')),
      'SHA-256 del parche · ' + manifest.diff,
    ].join('\n\n'),
  }),
};

export function registerPatchCopies(
  gateway: IpcGateway,
  rt: Runtime,
  exclusive: Exclusive,
  detector: SecretDetector,
  base: PatchBase,
  review: PatchReviewService,
) {
  let pending: { summary: Summary; seal: string } | undefined;
  const journal = (c: CoreServices, ctx: HandlerContext) =>
    new CopyJournal(
      c.memory.settings,
      c.auditService,
      () => webContents.fromId(ctx.origin.webContentsId)?.mainFrame.frameToken === ctx.origin.frameToken,
    );
  const conflict = (ctx: HandlerContext) =>
    fail(
      'E-CONFLICT',
      'La referencia, el proyecto o la autorización cambiaron. Revisa el diff de nuevo.',
      ctx.correlationId,
    );

  async function destination(c: CoreServices, folder: string, id: string, fresh: boolean) {
    const excluded = (await c.projects.list()).map((p) => p.path);
    excluded.push(rt.environment.environmentRoot, rt.environment.runRoot);
    if (detector.redact(folder).findings.length) return null;
    return checkDestination(c.patchBase.guard, folder, excluded, id, fresh).catch(() => null);
  }

  async function prepare(c: CoreServices, input: PatchCopyInput, ctx: HandlerContext) {
    const projects = await c.projects.list();
    const project = projects.find((p) => p.id === input.projectId);
    const details = await c.projects.forConfirmation(input.projectId);
    if (
      !project ||
      !details ||
      (await c.preferences.activeProject()) !== input.projectId ||
      /[\p{Cf}\p{Zl}\p{Zp}]/u.test(project.path)
    )
      return conflict(ctx);
    const plan = await planCopy(
      { source: c.patchBase, projects, base, review, detector, origin: ctx.origin },
      input,
      ctx.correlationId,
    );
    if (!plan.ok) return plan;
    const sealFor = (target: CopyTarget) =>
      digestCopy(
        canonicalJson({
          target,
          manifest: plan.value.manifest,
          root: project.path,
          version: details.version,
        }),
      );
    return ok({ plan: plan.value, root: project.path, sealFor });
  }

  gateway.register({
    channel: IpcChannel.patchCopyConfirm,
    kind: 'orden',
    maxPerSecond: 2,
    input: patchCopyInput,
    output: copyPermission,
    handle: (input, ctx) =>
      exclusive(ctx.correlationId, async (c) => {
        pending = undefined;
        const ready = await prepare(c, input, ctx);
        if (!ready.ok) return ready;
        const folder = await pick(ctx);
        if (!folder) return fail('E-POLICY', 'Se canceló la elección del destino.', ctx.correlationId);
        const { plan, root, sealFor } = ready.value;
        const target = await destination(c, folder, plan.manifest.id, true);
        if (!target)
          return fail(
            'E-POLICY',
            'Elige otra carpeta local, fuera de los proyectos y las rutas protegidas.',
            ctx.correlationId,
          );
        const seal = sealFor(target);
        const summary = { manifest: plan.manifest, root, parent: folder };
        const issued = await rt.confirmations.request(
          copyAction,
          { input, seal, summary },
          permissionContext(input),
          ctx.origin,
          ctx.correlationId,
        );
        if (!issued.ok) {
          await c.auditService.record({
            actor: 'usuaria',
            action: 'cambios.copia_rechazada',
            projectRef: input.projectId,
            objectKind: 'copia',
            objectRef: plan.manifest.id,
            details: { base: plan.manifest.head, diff: plan.manifest.diff },
          });
          return issued;
        }
        pending = { summary, seal };
        return ok({ token: issued.value.token, seal });
      }),
  });
  gateway.register({
    channel: IpcChannel.patchCopyApply,
    kind: 'sensible',
    maxPerSecond: 2,
    input: patchCopyOrder,
    output: patchCopyReceipt,
    sensitive: {
      action: copyAction as SensitiveAction<unknown>,
      params: ({ input, seal }) => ({ input, seal, summary: pending?.summary }),
      context: ({ input }) => permissionContext(input),
      token: (order) => order.token,
    },
    handle: ({ input, seal }, ctx) =>
      exclusive(ctx.correlationId, async (c) => {
        const bound = pending;
        pending = undefined;
        if (!bound || bound.seal !== seal) return conflict(ctx);
        const ready = await prepare(c, input, ctx);
        if (!ready.ok) return ready;
        const target = await destination(c, bound.summary.parent, input.reference.id, true);
        if (
          !target ||
          ready.value.sealFor(target) !== seal ||
          webContents.fromId(ctx.origin.webContentsId)?.mainFrame.frameToken !== ctx.origin.frameToken
        )
          return conflict(ctx);
        base.invalidate();
        return journal(c, ctx).apply(input.projectId, ready.value.plan, target, ctx.correlationId);
      }),
  });
  gateway.register({
    channel: IpcChannel.patchCopyLatest,
    kind: 'consulta',
    maxPerSecond: 8,
    input: ProjectIdInput,
    output: patchCopyLast.nullable(),
    handle: ({ projectId }, ctx) =>
      exclusive(ctx.correlationId, async (c) => {
        if ((await c.preferences.activeProject()) !== projectId || !(await c.projects.get(projectId)))
          return conflict(ctx);
        const entry = await journal(c, ctx).latest(projectId);
        return ok(entry ? { id: entry.manifest.id, status: entry.status } : null);
      }),
  });
  gateway.register({
    channel: IpcChannel.patchCopyCheck,
    kind: 'orden',
    maxPerSecond: 2,
    input: ProjectIdInput,
    output: patchCopyReceipt,
    handle: ({ projectId }, ctx) =>
      exclusive(ctx.correlationId, async (c) => {
        if ((await c.preferences.activeProject()) !== projectId || !(await c.projects.get(projectId)))
          return conflict(ctx);
        const store = journal(c, ctx);
        const latest = await store.latest(projectId);
        if (!latest)
          return fail('E-VALIDATION', 'Este proyecto aún no tiene copias registradas.', ctx.correlationId);
        const folder = await pick(ctx, latest.manifest.id);
        if (!folder) return fail('E-POLICY', 'Se canceló la comprobación de la copia.', ctx.correlationId);
        const selected = patchCopyLast.shape.id.safeParse(win32.basename(folder).replace(/^NOUS-/u, ''));
        const specific = selected.success && win32.basename(folder) === copyFolder(selected.data);
        const entry = specific ? await store.find(projectId, selected.data) : latest;
        if (!entry)
          return fail('E-CONFLICT', 'Esa copia no pertenece al proyecto activo.', ctx.correlationId);
        const target = await destination(
          c,
          specific ? win32.dirname(folder) : folder,
          entry.manifest.id,
          false,
        );
        if (!target)
          return fail('E-POLICY', 'Selecciona el destino original de la copia.', ctx.correlationId);
        return store.verify(entry, target, ctx.correlationId);
      }),
  });
}
