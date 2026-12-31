// RF-PROJ-010/014. Materialización de una selección cotejada en copias de texto independientes.
// La base local y el contenido completo nunca vuelven al proceso de interfaz.
import { z } from 'zod';
import { applySelectedChanges } from '../../../modules/core/public';
import type { SettingsRepository } from '../../../modules/memory/public';
import {
  PathGuard,
  type AuditService,
  type ConfirmationOrigin,
  type SecretDetector,
} from '../../../modules/sentinel/public';
import {
  patchCopyLast,
  patchCopyManifest,
  applicationState,
  type ApplicationState,
  type PatchCopyInput,
  type PatchCopyManifest,
  type PatchCopyReceipt,
} from '../../../shared/contracts/ipc/patch-review';
import { canonicalJson } from '../../../shared/kernel/canonical-json';
import { fail, ok, type Result } from '../../../shared/kernel/result';
import type { PatchBase, PatchSource, Snapshot } from './patch-base';
import type { PatchReviewService } from './patch-review';
import { digestCopy, inspectCopy, writeCopy, type CopyTarget, type CopyPlan } from './patch-copy-files';
import {
  classifyApplication,
  projectIdentity,
  writeSelection,
  type ApplicationTarget,
  type ProjectTarget,
} from './patch-apply-files';

type Project = { id: string; path: string; name: string };
type Context = {
  base: PatchBase;
  source: PatchSource;
  projects: readonly Project[];
  origin: ConfirmationOrigin;
  review: PatchReviewService;
  detector: Pick<SecretDetector, 'redact'>;
};

function localBytes(blob: string, hash: string) {
  const lf = blob.replaceAll('\r\n', '\n');
  const crlf = lf.replaceAll('\n', '\r\n');
  if (blob !== lf && blob !== crlf) return undefined;
  return [lf, crlf].find((value) => digestCopy(value) === hash);
}

export async function planCopy(
  context: Context,
  input: PatchCopyInput,
  correlationId: string,
): Promise<Result<CopyPlan>> {
  const { base, source, projects, origin, review, detector } = context;
  const request = { projectId: input.projectId, text: input.text, verifyHead: true, verifyWorktree: true };
  const parsed = review.preview(request, correlationId);
  if (!parsed.ok) return parsed;
  const selected = review.exportSelection(requestSelection(input), correlationId);
  if (!selected.ok) return selected;
  let verified: Snapshot | undefined;
  const check = await base.check(
    source,
    projects,
    origin,
    request,
    parsed.value,
    correlationId,
    async () => false,
    input.reference,
    (snapshot) => {
      verified = snapshot;
    },
  );
  if (!check.ok) return check;
  const blocked = () =>
    fail<CopyPlan>(
      'E-POLICY',
      'No se puede crear una copia segura. Revisa los datos sensibles, los finales de línea y los bloques sin cambios.',
      correlationId,
    );
  const files: PatchCopyManifest['files'] = [];
  const contents = new Map<string, string>([['seleccion.diff.txt', selected.value.text]]);
  for (const file of parsed.value.files) {
    const blocks = file.hunks.filter((b) => input.selected.includes(b.id));
    if (!blocks.length) continue;
    const blob = verified?.files.get(file.path);
    const before = verified?.workingHashes?.get(file.path);
    if (!before || !blob) return blocked();
    const original = localBytes(blob, before);
    if (
      original === undefined ||
      original.includes('[REDACTADO') ||
      detector.redact(original).findings.length
    )
      return blocked();
    const changed = applySelectedChanges(original, blocks);
    if (changed === null || detector.redact(changed).findings.length || changed.includes('[REDACTADO'))
      return blocked();
    files.push({ path: file.path, selected: blocks.map((b) => b.id), before, after: digestCopy(changed) });
    contents.set('antes-' + files.length + '.txt', original);
    contents.set('despues-' + files.length + '.txt', changed);
  }
  const manifest = patchCopyManifest.parse({
    version: 1,
    id: check.value.id,
    head: check.value.head,
    diff: digestCopy(selected.value.text),
    files,
  });
  return ok({ manifest, contents });
}

const KEY = 'studio.ultima_copia.v1';
function requestSelection({ projectId, reference, selected, text }: PatchCopyInput) {
  return { projectId, reference, selected, text };
}
const operationKey = (id: string) => 'studio.copia.v1.' + z.uuid().parse(id);
const entrySchema = z.strictObject({
  projectId: z.uuid(),
  identity: z.string().regex(/^[a-f0-9]{64}$/),
  manifest: patchCopyManifest,
  count: z.int().min(0).max(18),
  status: patchCopyLast.shape.status,
  integration: z
    .strictObject({
      rootHash: z.string().regex(/^[a-f0-9]{64}$/),
      identity: z.string().regex(/^[a-f0-9]{64}$/),
      state: applicationState,
    })
    .optional(),
});
type Entry = z.infer<typeof entrySchema>;
type Store = Pick<SettingsRepository, 'getForProject' | 'setProjectBatch'>;

export class CopyJournal {
  constructor(
    private readonly store: Store,
    private readonly audit: Pick<AuditService, 'record'>,
    private readonly authorized: () => boolean,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async latest(projectId: string) {
    const [row] = await this.store.getForProject(projectId, [KEY]);
    if (!row) return null;
    if (row.key !== KEY || row.schemaVersion !== 1) throw Error('Referencia de copia inválida.');
    const entry = await this.find(projectId, z.uuid().parse(row.value));
    if (!entry) throw Error('No se encontró la última operación.');
    return entry;
  }

  async find(projectId: string, id: string) {
    const key = operationKey(id);
    const [row] = await this.store.getForProject(projectId, [key]);
    if (!row) return null;
    const entry = entrySchema.parse(row.value);
    if (
      row.key !== key ||
      row.schemaVersion !== 1 ||
      entry.projectId !== projectId ||
      entry.manifest.id !== id ||
      !entry.manifest.files.every((file) => PathGuard.isReviewPath(file.path))
    )
      throw Error('Registro de copia inválido.');
    return entry;
  }

  private async save(entry: Entry, start = false) {
    // Un nuevo destino no oculta una copia interrumpida. La carpeta NOUS-<id>
    // permite volver a localizar su operación incluso después de otra exportación.
    const values: { key: string; value: unknown; schemaVersion: number }[] = [
      { key: operationKey(entry.manifest.id), value: entrySchema.parse(entry), schemaVersion: 1 },
    ];
    if (start) values.push({ key: KEY, value: entry.manifest.id, schemaVersion: 1 });
    await this.store.setProjectBatch(entry.projectId, values, 'sistema', this.now());
  }

  async verify(entry: Entry, target: CopyTarget, correlationId: string): Promise<Result<PatchCopyReceipt>> {
    if (entry.identity !== target.identity)
      return fail(
        'E-CONFLICT',
        'Selecciona la misma carpeta de destino que elegiste al crear la copia.',
        correlationId,
      );
    try {
      const result = await inspectCopy(target, entry.manifest);
      await this.save({ ...entry, status: result.status });
      await this.audit.record({
        actor: 'sistema',
        projectRef: entry.projectId,
        objectKind: 'copia',
        objectRef: entry.manifest.id,
        action: 'cambios.copia_comprobada',
        details: { estado: result.status, ausentes: result.missing.length, alterados: result.changed.length },
      });
      return ok(result);
    } catch {
      return fail(
        'E-INTEGRITY',
        'No se pudo verificar la copia. Revisa la carpeta de destino y vuelve a comprobarla.',
        correlationId,
      );
    }
  }

  async apply(
    projectId: string,
    plan: CopyPlan,
    target: CopyTarget,
    correlationId: string,
  ): Promise<Result<PatchCopyReceipt>> {
    const { manifest } = plan;
    const entry: Entry = { projectId, identity: target.identity, manifest, count: 0, status: 'registrada' };
    try {
      if (await this.find(projectId, manifest.id))
        return fail('E-CONFLICT', 'Esta copia ya figura en el registro. Comprueba su estado.', correlationId);
      await this.audit.record({
        actor: 'usuaria',
        projectRef: projectId,
        objectKind: 'copia',
        objectRef: manifest.id,
        action: 'cambios.copia_aprobada',
        details: {
          base: manifest.head,
          diff: manifest.diff,
          archivos: manifest.files.length,
          destino: target.identity,
        },
      });
      await this.save(entry, true);
    } catch {
      return fail('E-DB', 'No se pudo registrar la aprobación. No se ha iniciado la copia.', correlationId);
    }
    try {
      await writeCopy(
        target,
        plan,
        async (count) => {
          entry.count = count;
          await this.save(entry);
        },
        this.authorized,
      );
    } catch {
      // Tras una escritura incierta, no avanzar el registro ni repetir el archivo.
      return fail(
        'E-DISK',
        'La copia pudo quedar incompleta. Usa «Comprobar copia» antes de continuar.',
        correlationId,
      );
    }
    return this.verify(entry, target, correlationId);
  }

  private async recordState(entry: Entry, state: ApplicationState) {
    if (!entry.integration) throw Error('No hay autorización registrada.');
    entry.integration.state = state;
    await this.save(entry);
  }

  // Reconciliación de solo lectura. Nunca completar ni restaurar de oficio.
  async reconcile(entry: Entry, project: ProjectTarget): Promise<ApplicationState> {
    if (
      !entry.integration ||
      digestCopy(project.root) !== entry.integration.rootHash ||
      !this.authorized() ||
      (await projectIdentity(project)) !== entry.integration.identity
    )
      throw Error('No se ha confirmado el proyecto.');
    const state = await classifyApplication(project, entry.manifest);
    await this.recordState(entry, state);
    await this.audit.record({
      actor: 'sistema',
      action: 'cambios.estado_comprobado',
      projectRef: entry.projectId,
      objectKind: 'copia',
      objectRef: entry.manifest.id,
      details: { estado: state.status },
    });
    return state;
  }

  async integrate(
    projectId: string,
    project: ApplicationTarget,
    plan: CopyPlan,
    target: CopyTarget,
    authorize: () => boolean,
    correlationId: string,
  ): Promise<Result<PatchCopyReceipt>> {
    const { manifest } = plan;
    const entry = await this.find(projectId, manifest.id);
    if (
      !entry ||
      entry.integration ||
      entry.status !== 'verificada' ||
      entry.identity !== target.identity ||
      canonicalJson(entry.manifest) !== canonicalJson(manifest) ||
      !(await project.active()) ||
      !this.authorized()
    )
      return fail(
        'E-CONFLICT',
        'La operación ya se inició o cambió el respaldo. Revisa su estado.',
        correlationId,
      );
    if (!authorize()) return fail('E-POLICY', 'No se autorizó la integración.', correlationId);
    entry.integration = {
      rootHash: digestCopy(project.root),
      identity: await projectIdentity(project),
      state: { status: 'registrada', files: [] },
    };
    try {
      await this.audit.record({
        actor: 'usuaria',
        projectRef: projectId,
        objectKind: 'copia',
        objectRef: manifest.id,
        action: 'cambios.aplicacion_aprobada',
        details: {
          base: manifest.head,
          diff: manifest.diff,
          archivos: manifest.files.length,
          destino: entry.integration.rootHash,
        },
      });
      await this.save(entry);
    } catch {
      return fail('E-DB', 'No se confirmó el registro. El proyecto no se modificó.', correlationId);
    }
    try {
      await writeSelection(project, plan, target, this.authorized, (state) => this.recordState(entry, state));
    } catch {
      // Nada se reintenta. La clasificación se obtiene del disco, no del último acuse.
    }
    try {
      const application = await this.reconcile(entry, project);
      const backup = await this.verify(entry, target, correlationId);
      return backup.ok ? ok({ ...backup.value, application }) : backup;
    } catch {
      return fail(
        'E-INTEGRITY',
        'No se pudo confirmar la aplicación. Comprueba la copia y el proyecto antes de continuar.',
        correlationId,
      );
    }
  }
}
