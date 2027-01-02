// Conexión a PostgreSQL 17 (ARCHITECTURE §16.1 y §16.2; RNF-SEC-005).
// Todos los parámetros se fijan de forma explícita: `pg` no puede tomar de las variables PG* del entorno ni del
// archivo pgpass ningún destino, usuario, contraseña ni opción. Solo loopback, sin superusuario y con un rol por clase.
import pg from 'pg';
import {
  DATABASE_BY_ENVIRONMENT,
  POSTGRES_PORT,
  roleName,
  type EnvironmentName,
  type RoleClass,
} from '../../domain/environment';

/** Esquema de la aplicación (`nous`) o de una ejecución de pruebas (`t_<ejecución>`, solo en nous_test). */
export const SCHEMA_PATTERN = /^(?:nous|t_[a-z0-9]{6,32})$/;

export interface ConnectionSettings {
  readonly environment: EnvironmentName;
  readonly role: RoleClass;
  readonly schema: string;
  /** Devuelve la contraseña descifrada en memoria; `pg` la pide al autenticar cada conexión. */
  readonly password: () => Promise<string>;
  readonly maxConnections?: number;
  readonly statementTimeoutMs?: number;
  readonly connectionTimeoutMs?: number;
  /** Solo para pruebas de indisponibilidad en el entorno `test` (puerto cerrado). */
  readonly portOverride?: number;
}

export function poolConfig(s: ConnectionSettings): pg.PoolConfig {
  if (!SCHEMA_PATTERN.test(s.schema)) throw new Error('Esquema de base de datos no válido');
  if (s.schema !== 'nous' && s.environment !== 'test')
    throw new Error('Los esquemas t_* solo existen en nous_test');
  if (s.portOverride !== undefined && s.environment !== 'test')
    throw new Error('El puerto solo puede cambiarse en el entorno de pruebas');
  const statementTimeout = s.statementTimeoutMs ?? 15_000;
  return {
    host: '127.0.0.1',
    port: s.portOverride ?? POSTGRES_PORT,
    database: DATABASE_BY_ENVIRONMENT[s.environment],
    user: roleName(s.environment, s.role),
    password: s.password,
    ssl: false,
    application_name: `nous-${s.environment}${s.role === 'migracion' ? '-migracion' : ''}`,
    client_encoding: 'UTF8',
    options: `-c search_path=${s.schema},nous_ext -c idle_in_transaction_session_timeout=30000`,
    statement_timeout: statementTimeout,
    query_timeout: statementTimeout + 5_000,
    connectionTimeoutMillis: s.connectionTimeoutMs ?? 5_000,
    idleTimeoutMillis: 30_000,
    max: s.maxConnections ?? (s.role === 'migracion' ? 1 : 4),
    keepAlive: true,
  };
}

export function createPool(s: ConnectionSettings): pg.Pool {
  const pool = new pg.Pool(poolConfig(s));
  // Un error de una conexión inactiva no debe tumbar main; el latido lo detecta y degrada el estado.
  pool.on('error', () => undefined);
  // Tampoco el de una conexión en uso: la consulta en curso ya falla, pero `pg` lo emite además en el cliente y, sin
  // nadie que lo escuche, Electron muestra su cuadro de error en inglés.
  pool.on('connect', (client) => client.on('error', () => undefined));
  return pool;
}

const CONNECTION_CODE = /^(?:ECONNREFUSED|ECONNRESET|ETIMEDOUT|ENOTFOUND|EPIPE|57P0[1-3]|08\w{3})$/;
/** Mensajes de `pg` y `pg-pool` para los cortes que no llevan código. */
const CONNECTION_MESSAGE =
  /^(?:timeout (?:exceeded when trying to connect|expired)|query read timeout|connection terminated)|is not queryable$/i;

/** Código o mensaje de `pg` si el fallo se debe a que PostgreSQL no responde. Drizzle lo guarda en `cause`. */
export function connectionFailure(error: unknown): string | null {
  for (let e = error; e instanceof Error; e = e.cause) {
    if ('code' in e && CONNECTION_CODE.test(String(e.code))) return String(e.code);
    if (CONNECTION_MESSAGE.test(e.message)) return e.message;
  }
  return null;
}
