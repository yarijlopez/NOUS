// Preferencias de interfaz (RF-STUDIO-008, RF-STUDIO-012) y proyecto activo (RF-STUDIO-009), persistidas en
// `settings` como valores globales. El catálogo es cerrado: las políticas de Sentinel y la aprobación obligatoria no
// son preferencias; cualquier intento de cambiarlas por IPC se rechaza y se audita (RF-STUDIO-008, criterio 3).
import type { SettingsRepository } from '../../../modules/memory/public';
import type { AuditRecordInput } from '../../../modules/sentinel/public';
import type { Preferences, PreferenceKey } from '../../../shared/contracts/ipc/channels';
import { DEFAULT_PREFERENCES, PREFERENCE_SCHEMAS } from '../../../shared/contracts/ipc/schemas';
import { fail, ok, type Result } from '../../../shared/kernel/result';

const PREFIX = 'ui.';
const ACTIVE_PROJECT_KEY = 'studio.proyecto_activo';
const SCHEMA_VERSION = 1;
/** Claves que nunca se aceptan como preferencia: políticas, aprobaciones y seguridad. */
export const FORBIDDEN_PREFERENCE =
  /^(sentinel|policy|policies|politica|politicas|aprobacion|aprobaciones|approval|approvals|seguridad|security)(?:[._-]|$)/i;
const KEYS = Object.keys(PREFERENCE_SCHEMAS) as PreferenceKey[];
/** La vista cambia con cada navegación: se persiste pero no se audita para no inundar la auditoría. */
const NOT_AUDITED: ReadonlySet<PreferenceKey> = new Set(['vista']);

export interface PreferencesDeps {
  readonly settings: SettingsRepository;
  readonly audit: (entry: AuditRecordInput) => Promise<unknown>;
  readonly now: () => number;
}

const isKey = (k: string): k is PreferenceKey => (KEYS as string[]).includes(k);

export class PreferencesService {
  readonly #d: PreferencesDeps;

  constructor(deps: PreferencesDeps) {
    this.#d = deps;
  }

  async get(): Promise<Preferences> {
    const rows = await this.#d.settings.getGlobal(KEYS.map((k) => PREFIX + k));
    const out: Record<string, unknown> = { ...DEFAULT_PREFERENCES };
    for (const r of rows) {
      const key = r.key.slice(PREFIX.length);
      // Un valor almacenado que ya no cumple el catálogo vuelve al valor por defecto.
      if (isKey(key) && PREFERENCE_SCHEMAS[key].safeParse(r.value).success) out[key] = r.value;
    }
    return out as unknown as Preferences;
  }

  async set(key: string, value: unknown, correlationId: string): Promise<Result<Preferences>> {
    if (FORBIDDEN_PREFERENCE.test(key) || !isKey(key)) {
      const motivo = FORBIDDEN_PREFERENCE.test(key) ? 'politica_no_configurable' : 'clave_desconocida';
      await this.#d.audit({
        actor: 'usuaria',
        action: 'preferencia.rechazada',
        objectKind: 'preferencia',
        details: { clave: key, motivo },
      });
      return motivo === 'politica_no_configurable'
        ? fail(
            'E-POLICY',
            'Las políticas y la aprobación obligatoria no se pueden cambiar desde las preferencias.',
            correlationId,
          )
        : fail('E-VALIDATION', 'Preferencia desconocida.', correlationId);
    }
    const parsed = PREFERENCE_SCHEMAS[key].safeParse(value);
    if (!parsed.success) return fail('E-VALIDATION', 'Valor no válido para la preferencia.', correlationId);
    const before = await this.get();
    await this.#d.settings.setGlobal(
      PREFIX + key,
      parsed.data,
      SCHEMA_VERSION,
      'usuaria_ipc',
      new Date(this.#d.now()),
    );
    if (!NOT_AUDITED.has(key) && before[key] !== parsed.data) {
      await this.#d.audit({
        actor: 'usuaria',
        action: 'preferencia.cambiada',
        objectKind: 'preferencia',
        objectRef: key,
        details: { anterior: before[key], nuevo: parsed.data },
      });
    }
    return ok({ ...before, [key]: parsed.data });
  }

  async activeProject(): Promise<string | null> {
    const [row] = await this.#d.settings.getGlobal([ACTIVE_PROJECT_KEY]);
    return typeof row?.value === 'string' ? row.value : null;
  }

  async setActiveProject(projectId: string | null): Promise<void> {
    if (projectId === null) await this.#d.settings.resetGlobal(ACTIVE_PROJECT_KEY);
    else
      await this.#d.settings.setGlobal(
        ACTIVE_PROJECT_KEY,
        projectId,
        SCHEMA_VERSION,
        'usuaria_ipc',
        new Date(this.#d.now()),
      );
  }
}
