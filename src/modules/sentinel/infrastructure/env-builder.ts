// EnvBuilder (SECURITY CT-A-05, CT-E-11; RF-SENTINEL-023, RNF-SEC-005; COD-34).
// Construye el entorno de un proceso hijo a partir de una lista blanca explícita. Nunca hereda credenciales,
// variables de PostgreSQL, claves de API ni variables del propio proceso de NOUS. Las variables adicionales
// (por ejemplo, PGPASSWORD solo para pg_dump) se añaden de forma explícita y para un único proceso.

/** Variables del sistema necesarias para que un ejecutable de Windows funcione. Versionada y explícita. */
export const BASE_ENV_ALLOWLIST: readonly string[] = [
  'SystemRoot',
  'windir',
  'ComSpec',
  'PATHEXT',
  'PATH',
  'NUMBER_OF_PROCESSORS',
  'PROCESSOR_ARCHITECTURE',
  'OS',
];

/** Nombres que nunca se heredan aunque alguien los añada a la lista blanca. */
const FORBIDDEN_INHERIT =
  /^(PG[A-Z_]*|NOUS_.*|ELECTRON_.*|NODE_OPTIONS|.*(TOKEN|SECRET|PASSWORD|PASSWD|API_?KEY|ACCESS_?KEY|CREDENTIAL).*)$/i;
const NAME = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/;

export interface ChildEnvOptions {
  /** Entorno del proceso actual (se lee, nunca se copia entero). */
  readonly base: Readonly<Record<string, string | undefined>>;
  /** Nombres adicionales heredables para este uso concreto (p. ej., `USERPROFILE` para git). */
  readonly inherit?: readonly string[];
  /** Variables explícitas, incluidas las sensibles destinadas solo a este proceso. */
  readonly set?: Readonly<Record<string, string>>;
  /** Directorio temporal propio del proceso (TEMP y TMP). */
  readonly tempDir?: string;
}

function lookup(base: Readonly<Record<string, string | undefined>>, name: string): string | undefined {
  const direct = base[name];
  if (direct !== undefined) return direct;
  const lower = name.toLowerCase();
  for (const [k, v] of Object.entries(base)) if (k.toLowerCase() === lower) return v;
  return undefined;
}

export function buildChildEnv(options: ChildEnvOptions): Record<string, string> {
  const env: Record<string, string> = {};
  for (const name of [...BASE_ENV_ALLOWLIST, ...(options.inherit ?? [])]) {
    if (!NAME.test(name) || FORBIDDEN_INHERIT.test(name)) throw new Error(`Variable no heredable: ${name}`);
    const value = lookup(options.base, name);
    if (value !== undefined) env[name] = value;
  }
  if (options.tempDir) {
    env['TEMP'] = options.tempDir;
    env['TMP'] = options.tempDir;
  }
  for (const [name, value] of Object.entries(options.set ?? {})) {
    if (!NAME.test(name)) throw new Error(`Nombre de variable no válido: ${name}`);
    env[name] = value;
  }
  return env;
}

/** Nombres (nunca valores) del entorno construido, para el diagnóstico (RF-SENTINEL-023, criterio 2). */
export function describeEnv(env: Readonly<Record<string, string>>): string[] {
  return Object.keys(env).sort();
}
