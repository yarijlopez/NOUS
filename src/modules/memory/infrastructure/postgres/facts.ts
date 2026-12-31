// Lectura de los hechos que comprueba EnvironmentGuard (ARCHITECTURE §16.4).
import type pg from 'pg';
import type { DatabaseFacts } from '../../domain/environment';

export async function readDatabaseFacts(client: pg.ClientBase): Promise<DatabaseFacts> {
  const base = await client.query<{
    version_num: number;
    port: number | null;
    db: string;
    usr: string;
    rolsuper: boolean;
    rolcreatedb: boolean;
    rolcreaterole: boolean;
    rolreplication: boolean;
    rolbypassrls: boolean;
  }>(
    `SELECT current_setting('server_version_num')::int AS version_num, inet_server_port() AS port,
            current_database() AS db, current_user AS usr,
            r.rolsuper, r.rolcreatedb, r.rolcreaterole, r.rolreplication, r.rolbypassrls
       FROM pg_catalog.pg_roles r WHERE r.rolname = current_user`,
  );
  const row = base.rows[0];
  if (!row) throw new Error('No se pudo leer la identidad del rol conectado');

  let mark: DatabaseFacts['mark'] = null;
  const exists = await client.query<{ present: boolean }>(
    `SELECT to_regclass('nous_meta.environment') IS NOT NULL AS present`,
  );
  if (exists.rows[0]?.present) {
    const m = await client.query<{ environment: string; installation_id: string; database_name: string }>(
      `SELECT environment, installation_id::text AS installation_id, database_name
         FROM nous_meta.environment WHERE id = 1`,
    );
    const r = m.rows[0];
    if (r)
      mark = { environment: r.environment, installationId: r.installation_id, databaseName: r.database_name };
  }

  return {
    serverVersionNum: row.version_num,
    serverPort: row.port ?? -1,
    currentDatabase: row.db,
    currentUser: row.usr,
    mark,
    role: {
      superuser: row.rolsuper,
      createDb: row.rolcreatedb,
      createRole: row.rolcreaterole,
      replication: row.rolreplication,
      bypassRls: row.rolbypassrls,
    },
  };
}
