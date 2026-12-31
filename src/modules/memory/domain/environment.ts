// Salvaguarda verificable de entorno (ARCHITECTURE §16.4; DOMAIN_MODEL §14; RF-MEMORY-001, RNF-TEST-003).
// Función pura: compara el entorno configurado con la marca de la base, la marca en disco y la identidad del rol.

export const ENVIRONMENTS = ['app', 'dev', 'test', 'verify'] as const;
export type EnvironmentName = (typeof ENVIRONMENTS)[number];

/** Momento en que se exige la comprobación (ARCHITECTURE §16.4, punto 3). */
export type GuardPurpose = 'arranque' | 'migracion' | 'suite_pruebas' | 'destructiva';

/** Clase de rol con que se conecta la operación: ejecución (datos) o migración (propietario del esquema). */
export type RoleClass = 'ejecucion' | 'migracion';

export const DATABASE_BY_ENVIRONMENT: Readonly<Record<EnvironmentName, string>> = {
  app: 'nous_app',
  dev: 'nous_dev',
  test: 'nous_test',
  verify: 'nous_app_verify',
};

/** Nombre del rol por entorno y clase (ARCHITECTURE §16.1). `verify` usa los roles de `app`. */
export function roleName(environment: EnvironmentName, role: RoleClass): string {
  const prefix = environment === 'verify' ? 'app' : environment;
  return `nous_${prefix}_${role === 'migracion' ? 'migrator' : 'runtime'}`;
}

export const POSTGRES_MAJOR = 17;
export const POSTGRES_PORT = 5432;

/** Marca en disco `nous-environment.json` de la raíz de datos del entorno. */
export interface DiskMark {
  readonly environment: EnvironmentName;
  readonly installationId: string;
}

/** Hechos leídos de la base por el rol conectado. */
export interface DatabaseFacts {
  readonly serverVersionNum: number;
  readonly serverPort: number;
  readonly currentDatabase: string;
  readonly currentUser: string;
  readonly mark: {
    readonly environment: string;
    readonly installationId: string;
    readonly databaseName: string;
  } | null;
  readonly role: {
    readonly superuser: boolean;
    readonly createDb: boolean;
    readonly createRole: boolean;
    readonly replication: boolean;
    readonly bypassRls: boolean;
  };
}

export interface GuardRequest {
  readonly purpose: GuardPurpose;
  readonly configured: EnvironmentName;
  readonly roleClass: RoleClass;
  readonly disk: DiskMark | null;
  readonly database: DatabaseFacts;
}

export type GuardDiscrepancy =
  | 'version_no_17'
  | 'puerto_no_5432'
  | 'base_no_esperada'
  | 'sin_marca_en_base'
  | 'marca_base_distinta'
  | 'marca_base_nombre_distinto'
  | 'sin_marca_en_disco'
  | 'marca_disco_distinta'
  | 'instalacion_distinta'
  | 'rol_no_esperado'
  | 'rol_con_privilegios_excesivos'
  | 'proposito_no_permitido_en_entorno';

/**
 * Devuelve la lista de discrepancias; vacía significa que la operación puede continuar.
 * Cualquier discrepancia bloquea la operación antes de modificar nada.
 */
export function evaluateEnvironment(req: GuardRequest): GuardDiscrepancy[] {
  const out: GuardDiscrepancy[] = [];
  const db = req.database;
  if (Math.floor(db.serverVersionNum / 10000) !== POSTGRES_MAJOR) out.push('version_no_17');
  if (db.serverPort !== POSTGRES_PORT) out.push('puerto_no_5432');
  if (db.currentDatabase !== DATABASE_BY_ENVIRONMENT[req.configured]) out.push('base_no_esperada');

  if (!db.mark) out.push('sin_marca_en_base');
  else {
    if (db.mark.environment !== req.configured) out.push('marca_base_distinta');
    if (db.mark.databaseName !== db.currentDatabase) out.push('marca_base_nombre_distinto');
  }

  if (!req.disk) out.push('sin_marca_en_disco');
  else {
    if (req.disk.environment !== req.configured) out.push('marca_disco_distinta');
    if (db.mark && req.disk.installationId !== db.mark.installationId) out.push('instalacion_distinta');
  }

  if (db.currentUser !== roleName(req.configured, req.roleClass)) out.push('rol_no_esperado');
  const r = db.role;
  if (r.superuser || r.createDb || r.createRole || r.replication || r.bypassRls)
    out.push('rol_con_privilegios_excesivos');

  // Pruebas y operaciones destructivas solo sobre entornos de prueba (o de verificación de copias).
  if (req.purpose === 'suite_pruebas' && req.configured !== 'test')
    out.push('proposito_no_permitido_en_entorno');
  if (req.purpose === 'destructiva' && req.configured !== 'test' && req.configured !== 'verify')
    out.push('proposito_no_permitido_en_entorno');
  // En `app`, migrar exige confirmación y una copia verificada (M1): en M0 no se permite.
  if (req.purpose === 'migracion' && (req.configured === 'app' || req.configured === 'verify'))
    out.push('proposito_no_permitido_en_entorno');

  return out;
}

/** Valida la forma de una marca en disco leída como JSON no confiable. */
export function parseDiskMark(value: unknown): DiskMark | null {
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Record<string, unknown>;
  const env = v['environment'];
  const id = v['installationId'];
  if (typeof env !== 'string' || !(ENVIRONMENTS as readonly string[]).includes(env)) return null;
  if (typeof id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id))
    return null;
  return { environment: env as EnvironmentName, installationId: id };
}
