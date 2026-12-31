// ProjectRegistry (RF-PROJ-001, 002, 003, 006 y 016; ARCHITECTURE §9.4).
// Registrar un proyecto solo lee metadatos de su carpeta: nunca escribe en ella ni concede permisos a los agentes.
// Desregistrar lo retira de la lista sin tocar sus archivos y conserva sus datos de NOUS (M0).
import { fail, ok, type Result } from '../../../shared/kernel/result';
import type { Clock, IdGenerator } from '../../../shared/kernel/ids';
import type { ProjectRecord, ProjectRepository } from '../../memory/public';
import type { AuditRecordInput, CanonicalResult } from '../../sentinel/public';
import type { GitInfo } from '../domain/git';

export interface ProjectView {
  readonly id: string;
  readonly name: string;
  readonly path: string;
  readonly registeredAt: string;
  readonly gitRoot: string | null;
  readonly gitCheckedAt: string | null;
}

export type RegisterOutcome = 'nuevo' | 'existente' | 'reactivado';

export interface ProjectRegistryDeps {
  readonly repo: ProjectRepository;
  readonly canonicalDirectory: (input: string) => Promise<CanonicalResult>;
  readonly detectGit: (dir: string) => Promise<GitInfo>;
  readonly audit: (entry: AuditRecordInput) => Promise<unknown>;
  readonly ids: IdGenerator;
  readonly clock: Clock;
}

export const PROJECT_NAME_MAX = 120;

export const toProjectView = (p: ProjectRecord): ProjectView => ({
  id: p.id,
  name: p.name,
  path: p.canonicalPath,
  registeredAt: p.registeredAt.toISOString(),
  gitRoot: p.gitRoot,
  gitCheckedAt: p.gitCheckedAt?.toISOString() ?? null,
});

const PATH_MESSAGES: Record<string, string> = {
  no_absoluta: 'La ruta no es absoluta.',
  caracteres_no_validos: 'La ruta contiene caracteres no válidos.',
  demasiado_larga: 'La ruta es demasiado larga.',
  ruta_de_red: 'Las carpetas de red no se admiten en esta versión.',
  no_existe: 'La carpeta no existe.',
  no_es_carpeta: 'La ruta no es una carpeta.',
  sin_acceso: 'No hay permiso para leer la carpeta.',
  ruta_protegida: 'Esa ubicación está protegida y no puede registrarse como proyecto.',
};

export function normalizeProjectName(raw: string): string | null {
  const name = raw.normalize('NFC').replace(/\s+/g, ' ').trim();
  if (name.length === 0 || name.length > PROJECT_NAME_MAX) return null;
  if ([...name].some((c) => c.charCodeAt(0) < 0x20 || c.charCodeAt(0) === 0x7f)) return null;
  return name;
}

export class ProjectRegistry {
  readonly #d: ProjectRegistryDeps;

  constructor(deps: ProjectRegistryDeps) {
    this.#d = deps;
  }

  async register(
    input: string,
    correlationId: string,
  ): Promise<Result<{ project: ProjectView; outcome: RegisterOutcome }>> {
    const canon = await this.#d.canonicalDirectory(input);
    if (!canon.ok)
      return fail('E-VALIDATION', PATH_MESSAGES[canon.problem] ?? 'Ruta no válida.', correlationId, [
        canon.problem,
      ]);
    const { canonical, key, baseName } = canon.value;
    const now = new Date(this.#d.clock.now());
    const existing = await this.#d.repo.findByPathKey(key);
    let record: ProjectRecord;
    let outcome: RegisterOutcome;
    if (existing?.status === 'registrado') {
      record = existing;
      outcome = 'existente';
    } else if (existing) {
      const re = await this.#d.repo.reactivate(existing.id, existing.rowVersion, now);
      if (!re)
        return fail(
          'E-CONFLICT',
          'El proyecto cambió mientras se registraba. Inténtalo de nuevo.',
          correlationId,
        );
      record = re;
      outcome = 'reactivado';
    } else {
      const name = normalizeProjectName(baseName) ?? 'Proyecto';
      record = await this.#d.repo.insert({
        id: this.#d.ids.newId(),
        name,
        canonicalPath: canonical,
        pathKey: key,
        at: now,
      });
      outcome = 'nuevo';
    }
    if (outcome !== 'existente')
      await this.#d.audit({
        actor: 'usuaria',
        action: outcome === 'nuevo' ? 'proyecto.registrado' : 'proyecto.reactivado',
        projectRef: record.id,
        objectKind: 'proyecto',
        objectRef: record.id,
      });
    // El alta ya está confirmada. Si la carpeta dejó de estar disponible, conserva el último dato válido.
    const refresh = await this.#refreshGit(record, correlationId);
    if (refresh.ok) record = refresh.value.project;
    return ok({ project: toProjectView(record), outcome });
  }

  async list(): Promise<ProjectView[]> {
    return (await this.#d.repo.listRegistered()).map(toProjectView);
  }

  async get(id: string): Promise<ProjectView | null> {
    const p = await this.#d.repo.get(id);
    return p && p.status === 'registrado' ? toProjectView(p) : null;
  }

  /**
   * Nombre y versión de fila de un proyecto registrado, de una misma lectura: el texto del diálogo de confirmación y
   * la versión que se vincula al token corresponden al mismo estado (ARCHITECTURE §12.3).
   */
  async forConfirmation(id: string): Promise<{ name: string; version: number } | null> {
    const p = await this.#d.repo.get(id);
    return p && p.status === 'registrado' ? { name: p.name, version: p.rowVersion } : null;
  }

  async rename(id: string, rawName: string, correlationId: string): Promise<Result<ProjectView>> {
    const name = normalizeProjectName(rawName);
    if (!name)
      return fail(
        'E-VALIDATION',
        `El nombre debe tener entre 1 y ${PROJECT_NAME_MAX} caracteres.`,
        correlationId,
      );
    const p = await this.#d.repo.get(id);
    if (!p || p.status !== 'registrado')
      return fail('E-VALIDATION', 'El proyecto no está registrado.', correlationId);
    if (p.name === name) return ok(toProjectView(p));
    const r = await this.#d.repo.rename(id, p.rowVersion, name, new Date(this.#d.clock.now()));
    if (!r) return fail('E-CONFLICT', 'El proyecto cambió mientras se renombraba.', correlationId);
    await this.#d.audit({
      actor: 'usuaria',
      action: 'proyecto.renombrado',
      projectRef: id,
      objectKind: 'proyecto',
      objectRef: id,
    });
    return ok(toProjectView(r));
  }

  /**
   * Retira el proyecto de la lista. No toca sus archivos ni elimina datos de NOUS (RF-PROJ-016, M0).
   * Con `confirmedVersion`, exige que el proyecto siga en la versión que la usuaria confirmó; `null` indica una
   * orden confirmada sin versión vinculada. Cualquier discrepancia se rechaza y se audita (RN-027, ARCHITECTURE §12.3).
   */
  async unregister(
    id: string,
    correlationId: string,
    confirmedVersion?: number | null,
  ): Promise<Result<{ id: string; conservedRuns: number }>> {
    const p = await this.#d.repo.get(id);
    if (!p || p.status !== 'registrado')
      return fail('E-VALIDATION', 'El proyecto no está registrado.', correlationId);
    if (confirmedVersion !== undefined && p.rowVersion !== confirmedVersion) {
      const unbound = confirmedVersion === null;
      await this.#auditRejectedUnregister(id, {
        motivo: unbound ? 'sin_version_confirmada' : 'version_cambiada',
        version_confirmada: confirmedVersion,
        version_actual: p.rowVersion,
      });
      return fail(
        'E-CONFLICT',
        unbound
          ? 'Falta la confirmación de este desregistro.'
          : 'El proyecto cambió después de la confirmación. Vuelve a desregistrarlo.',
        correlationId,
      );
    }
    const r = await this.#d.repo.unregister(id, p.rowVersion, new Date(this.#d.clock.now()));
    if (!r) {
      // La actualización condicionada por versión no encontró la fila: otro cambio se adelantó tras la lectura. Se
      // registran la versión leída y la vigente, que se vuelve a consultar.
      const current = await this.#d.repo.get(id);
      await this.#auditRejectedUnregister(id, {
        motivo: 'cambio_concurrente',
        version_confirmada: confirmedVersion ?? null,
        version_leida: p.rowVersion,
        version_actual: current?.rowVersion ?? null,
      });
      return fail('E-CONFLICT', 'El proyecto cambió mientras se desregistraba.', correlationId);
    }
    const conservedRuns = await this.#d.repo.countRuns(id);
    await this.#d.audit({
      actor: 'usuaria',
      action: 'proyecto.desregistrado',
      projectRef: id,
      objectKind: 'proyecto',
      objectRef: id,
      details: { datos_conservados: true, ejecuciones_conservadas: conservedRuns },
    });
    return ok({ id, conservedRuns });
  }

  #auditRejectedUnregister(
    id: string,
    details: {
      readonly motivo: 'sin_version_confirmada' | 'version_cambiada' | 'cambio_concurrente';
      readonly version_confirmada: number | null;
      readonly version_leida?: number;
      readonly version_actual: number | null;
    },
  ): Promise<unknown> {
    return this.#d.audit({
      actor: 'usuaria',
      action: 'proyecto.desregistro_rechazado',
      projectRef: id,
      objectKind: 'proyecto',
      objectRef: id,
      details,
    });
  }

  /** Detección Git de solo lectura; registra la raíz encontrada (RF-PROJ-003). */
  async git(id: string, correlationId: string): Promise<Result<GitInfo>> {
    const p = await this.#d.repo.get(id);
    if (!p || p.status !== 'registrado')
      return fail('E-VALIDATION', 'El proyecto no está registrado.', correlationId);
    const refresh = await this.#refreshGit(p, correlationId);
    return refresh.ok ? ok(refresh.value.info) : refresh;
  }

  async #registeredDirectory(p: ProjectRecord, correlationId: string): Promise<Result<string>> {
    const canon = await this.#d.canonicalDirectory(p.canonicalPath);
    if (!canon.ok)
      return fail('E-DISK', 'La carpeta del proyecto ya no está disponible.', correlationId, [canon.problem]);
    if (canon.value.key !== p.pathKey)
      return fail('E-DISK', 'La ruta apunta a otra carpeta. Revisa el proyecto registrado.', correlationId);
    return ok(canon.value.canonical);
  }

  async #refreshGit(
    p: ProjectRecord,
    correlationId: string,
  ): Promise<Result<{ project: ProjectRecord; info: GitInfo }>> {
    // Una junction puede cambiar tras el registro o mientras Git obtiene el estado.
    const before = await this.#registeredDirectory(p, correlationId);
    if (!before.ok) return before;
    const info = await this.#d.detectGit(before.value);
    const after = await this.#registeredDirectory(p, correlationId);
    if (!after.ok) return after;
    const at = new Date(this.#d.clock.now());
    const gitRoot = info.kind === 'repositorio' ? info.root : null;
    await this.#d.repo.recordGitDetection(p.id, gitRoot, at);
    return ok({ info, project: { ...p, gitRoot, gitCheckedAt: at } });
  }
}
