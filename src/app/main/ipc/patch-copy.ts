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
import { applicationStamp } from '../services/patch-apply-files';
import { createNativeConfirmationPrompt } from '../confirmation/native-prompt';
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
  describe: ({ summary: { manifest, root, parent }, input }) => ({
    title: input.applyToProject ? 'Guardar respaldo antes de aplicar' : 'Aplicar selección a una copia',
    message: '¿Guardar los archivos completos antes y después del cambio?',
    detail: [
      input.applyToProject
        ? 'Studio · Se guardará una copia sin cifrar. Para modificar el proyecto se pedirá otra confirmación.'
        : 'Studio · Solo se crearán copias de texto y el parche aceptado. Tu proyecto no cambiará. La carpeta contendrá código sin cifrar.',
      'Origen · ' + root,
      'Commit · ' + manifest.head,
      'Destino · ' + win32.join(parent, copyFolder(manifest.id)),
      ...manifest.files.map((f) => f.path + ' · bloques ' + f.selected.join(', ')),
      'SHA-256 del parche · ' + manifest.diff,
    ].join('\n\n'),
  }),
};

const projectWrite = (
  diff: string,
): SensitiveAction<{ summary: Summary; input: PatchCopyInput; seal: string }> => ({
  id: 'cambios.aplicar_proyecto',
  describe: ({ summary: { manifest, root, parent } }) => ({
    title: 'Aplicar al proyecto · Escritura local',
    message: '¿Reemplazar estos archivos con la selección revisada?',
    detail: [
      'Cierra los editores. Se reemplazarán archivos sin preparar en Git. Pueden perderse permisos específicos, flujos alternativos y otros metadatos de Windows. Un fallo puede dejar cambios parciales y temporales .nous-*.tmp.',
      'Antes de confirmar, coteja seleccion.diff.txt en el respaldo con tu propuesta. Si difieren, cancela.',
      'Proyecto · ' + root,
      'Commit · ' + manifest.head,
      'Respaldo verificado · ' + win32.join(parent, copyFolder(manifest.id)),
      ...manifest.files.map((f) => f.path + ' · bloques ' + f.selected.join(', ')),
      'SHA-256 del parche · ' + manifest.diff,
      // No mostrar un fragmento que pueda ocultar parte de la selección.
      ...(diff.length <= 640 &&
      diff.split('\n').length <= 10 &&
      diff.split('\n').every((line) => line.length <= 96)
        ? ['Contenido del parche · datos sin confianza\n' + diff]
        : ['El parche completo está en seleccion.diff.txt.']),
    ].join('\n\n'),
  }),
});

export function registerPatchCopies(
  gateway: IpcGateway,
  rt: Runtime,
  exclusive: Exclusive,
  detector: SecretDetector,
  base: PatchBase,
  review: PatchReviewService,
  hasWork: (c: CoreServices, projectId: string) => Promise<boolean>,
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
    if (input.applyToProject && (await hasWork(c, input.projectId)))
      return fail(
        'E-CONFLICT',
        'Cierra las terminales y espera a que terminen las consultas y ejecuciones del proyecto.',
        ctx.correlationId,
      );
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
    const stamp = input.applyToProject
      ? await applicationStamp({ source: c.patchBase, root: project.path }).catch(() => null)
      : '';
    if (stamp === null) return conflict(ctx);
    const sealFor = (target: CopyTarget) =>
      digestCopy(
        canonicalJson({
          target,
          manifest: plan.value.manifest,
          root: project.path,
          version: details.version,
          stamp,
        }),
      );
    return ok({ plan: plan.value, root: project.path, sealFor, stamp, version: details.version });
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
        const store = journal(c, ctx);
        try {
          const backup = await store.apply(input.projectId, ready.value.plan, target, ctx.correlationId);
          if (!input.applyToProject || !backup.ok || backup.value.status !== 'verificada') return backup;
          // El permiso de copia ya se consumió y no concede escritura en el proyecto.
          const diff = ready.value.plan.contents.get('seleccion.diff.txt');
          if (!diff || digestCopy(diff) !== backup.value.diff) return conflict(ctx);
          const applyAction = projectWrite(diff);
          const params = { summary: bound.summary, input, seal };
          const context = permissionContext(input);
          const { origin, correlationId } = ctx;
          if (webContents.fromId(origin.webContentsId)?.mainFrame.frameToken !== origin.frameToken)
            return conflict(ctx);
          const grant = await rt.confirmations.request(applyAction, params, context, origin, correlationId);
          if (!grant.ok) {
            await c.auditService.record({
              actor: 'usuaria',
              action: 'cambios.aplicacion_rechazada',
              projectRef: input.projectId,
              objectKind: 'copia',
              objectRef: input.reference.id,
              details: { diff: backup.value.diff },
            });
            return backup;
          }
          const checked = await prepare(c, input, ctx);
          const current = await destination(c, bound.summary.parent, input.reference.id, false);
          if (!checked.ok || !current || checked.value.sealFor(current) !== seal) return conflict(ctx);
          const { root, stamp, version, plan } = checked.value;
          const active = async () =>
            (await c.preferences.activeProject()) === input.projectId &&
            (await c.projects.forConfirmation(input.projectId))?.version === version &&
            !(await hasWork(c, input.projectId));
          return await store.integrate(
            input.projectId,
            { root, stamp, source: c.patchBase, active },
            plan,
            current,
            () =>
              rt.confirmations.consume(grant.value.token, applyAction, params, context, origin, correlationId)
                .ok,
            correlationId,
          );
        } finally {
          base.invalidate();
        }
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
        return ok(
          entry
            ? { id: entry.manifest.id, status: entry.status, application: entry.integration?.state }
            : null,
        );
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
        const backup = await store.verify(entry, target, ctx.correlationId);
        if (!backup.ok || !entry.integration) return backup;
        const project = (await c.projects.list()).find((p) => p.id === projectId);
        if (!project || digestCopy(project.path) !== entry.integration.rootHash) return conflict(ctx);
        if (
          !(await createNativeConfirmationPrompt().confirm(ctx.origin, {
            title: 'Reconciliar selección · Solo lectura',
            message: '¿Comprobar también los archivos del proyecto?',
            detail: [
              project.path,
              ...entry.manifest.files.map((f) => f.path),
              'Se compararán las huellas con el respaldo. No se repetirá ninguna escritura.',
            ].join('\n'),
          }))
        )
          return backup;
        const stored = await store.find(projectId, entry.manifest.id);
        if (!stored) return conflict(ctx);
        const application = await store.reconcile(stored, { root: project.path, source: c.patchBase });
        return ok({ ...backup.value, application });
      }),
  });
}
