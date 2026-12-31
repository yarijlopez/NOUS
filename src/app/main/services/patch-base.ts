// RF-PROJ-010/014. Comparación voluntaria y de solo lectura con objetos de HEAD.
// La copia local requiere consentimiento específico. Main retiene solo huellas. No hay escritura.
import { createHash, randomUUID } from 'node:crypto';
import { platformPaths } from '../adapters/platform';
import {
  isWithin,
  pathKey,
  type ConfirmationOrigin,
  type PathGuard,
  type SecretDetector,
} from '../../../modules/sentinel/public';
import type { PatchInput, PatchPreview } from '../../../shared/contracts/ipc/patch-review';
import { fail, ok, type Result } from '../../../shared/kernel/result';

export type Snapshot = {
  head: string;
  files: ReadonlyMap<string, string>;
  blobs: ReadonlyMap<string, string>;
  workingHashes?: ReadonlyMap<string, string>;
};
export interface PatchSource {
  readonly guard: Pick<PathGuard, 'canonicalDirectory' | 'isProtected'>;
  snapshot(root: string, paths: readonly string[], verifyWorktree: boolean): Promise<Snapshot | null>;
}
type Project = { id: string; path: string; name: string };
type Reference = NonNullable<PatchPreview['reference']>;
const conflict = 'La referencia caducó o cambió. Vuelve a revisar el diff y su base.';
const mismatch =
  'No se pudo cotejar el diff con HEAD. Comprueba el repositorio, las rutas, las líneas originales y el contexto.';
const localMismatch =
  'No se pudo cotejar con Git y la copia local. Revisa el diff, las exclusiones, el índice y si hay una fusión o un rebase en curso.';
const digest = (v: unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex');
type Ticket = { id: string; expires: number; request: string; fingerprint: string };

export class PatchBase {
  private last: Ticket | undefined;
  constructor(
    private readonly detector: Pick<SecretDetector, 'redact'>,
    private readonly now: () => number = Date.now,
  ) {}
  invalidate() {
    this.last = undefined;
  }
  async check(
    source: PatchSource,
    projects: readonly Project[],
    origin: ConfirmationOrigin,
    input: PatchInput,
    preview: PatchPreview,
    correlation: string,
    consent: (name: string, paths: string[], root: string) => Promise<boolean>,
    reference?: Reference,
    onVerified?: (snapshot: Snapshot) => void,
  ): Promise<Result<Reference>> {
    const conflictResult = () => fail<Reference>('E-CONFLICT', conflict, correlation);
    const local = input.verifyWorktree === true;
    const reject = () => fail<Reference>('E-CONFLICT', local ? localMismatch : mismatch, correlation);
    if (!input.verifyHead || (reference && Boolean(reference.worktree) !== local)) return conflictResult();
    const project = projects.find((p) => p.id === input.projectId);
    if (!project || !preview.files.length || preview.files.length > 8) return reject();
    const root = project.path;
    const request = digest([origin.webContentsId, origin.frameToken, project.id, root, input.text, local]);
    const prior = this.last;
    if (
      reference &&
      (!prior || prior.request !== request || prior.id !== reference.id || prior.expires <= this.now())
    )
      return conflictResult();
    // Un fallo al revalidar una referencia ya emitida obliga a solicitar permiso de nuevo.
    let verified = false;
    const paths = preview.files.map((file) => file.path);
    try {
      const safe = await source.guard.canonicalDirectory(root);
      if (!safe.ok || safe.value.key !== pathKey(root)) return reject();
      if (projects.some((p) => p.id !== project.id && (isWithin(p.path, root) || isWithin(root, p.path))))
        return reject();
      for (const path of paths) {
        const target = platformPaths().resolve(root, path);
        if (!isWithin(root, target) || source.guard.isProtected(target)) return reject();
      }
      if (!reference && !(await consent(project.name, paths, root)))
        return fail('E-POLICY', 'Se canceló la comparación con Git.', correlation);
      const snapshot = await source.snapshot(root, paths, local);
      if (!snapshot || !/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(snapshot.head)) return reject();
      const hashes: string[] = [];
      for (const file of preview.files) {
        const text = snapshot.files.get(file.path);
        const blob = snapshot.blobs.get(file.path);
        if (
          !text ||
          !blob ||
          !text.endsWith('\n') ||
          this.detector.redact(text).findings.length ||
          (file.oldBlob && !blob.startsWith(file.oldBlob))
        )
          return reject();
        const lines = text.replaceAll('\r\n', '\n').slice(0, -1).split('\n');
        for (const h of file.hunks) {
          // Una inserción sin contexto no demuestra que el fragmento pertenezca a esta base.
          if (h.oldCount < 1 || h.oldStart < 1 || h.oldStart + h.oldCount - 1 > lines.length) return reject();
          let index = h.oldStart - 1;
          for (const line of h.lines) {
            if (line[0] !== '+' && line.slice(1) !== lines[index++]) return reject();
          }
          if (index !== h.oldStart - 1 + h.oldCount) return reject();
        }
        const workingHash = snapshot.workingHashes?.get(file.path);
        if (local && (!workingHash || !/^[0-9a-f]{64}$/.test(workingHash))) return reject();
        hashes.push(digest([file.path, blob, text, workingHash]));
      }
      const fingerprint = digest([snapshot.head, hashes]);
      if (reference) {
        if (
          !prior ||
          this.last !== prior ||
          prior.expires <= this.now() ||
          reference.head !== snapshot.head ||
          fingerprint !== prior.fingerprint
        )
          return conflictResult();
        if (local) onVerified?.(snapshot);
        verified = true;
        return ok(reference);
      }
      const id = randomUUID();
      this.last = { id, expires: this.now() + 600000, request, fingerprint };
      return ok({ id, head: snapshot.head, ...(local ? { worktree: true as const } : {}) });
    } catch {
      return reject();
    } finally {
      if (reference && !verified && this.last === prior) this.invalidate();
    }
  }
}
