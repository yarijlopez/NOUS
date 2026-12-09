-- Aprovisionamiento revisable de un entorno de datos de NOUS (ARCHITECTURE §16.1 y §16.4; DOMAIN_MODEL §11.2 y §14).
--
-- NO SE HA EJECUTADO. Solo se ejecuta con autorización expresa de la usuaria (DP-01), en una sesión interactiva
-- de psql con un superusuario de la instancia oficial de PostgreSQL 17 (localhost:5432):
--
--   psql -h localhost -p 5432 -U postgres -d postgres -v env=dev -v installation_id=<uuid> -f provision-environment.sql
--
-- env: dev | test | app | verify. M0 solo necesita dev y test; app y verify corresponden a M1.
-- installation_id: el mismo UUID que la marca en disco nous-environment.json de la raíz de datos.
-- El script no contiene contraseñas: los roles se crean sin ella y la usuaria la asigna después con \password.
-- Se detiene sin cambios si la versión no es 17 o si la base o los roles ya existen.

\set ON_ERROR_STOP on

\if :{?env}
\else
  \echo 'Falta -v env=dev|test|app|verify'
  \quit
\endif
\if :{?installation_id}
\else
  \echo 'Falta -v installation_id=<uuid de la marca en disco>'
  \quit
\endif

SELECT (current_setting('server_version_num')::int / 10000) = 17 AS is_pg17,
       current_setting('port') = '5432' AS is_default_port \gset
\if :is_pg17
\else
  \echo 'Abortado: se esperaba PostgreSQL 17.'
  \quit
\endif
\if :is_default_port
\else
  \echo 'Abortado: se esperaba la instancia oficial en el puerto 5432.'
  \quit
\endif

SELECT CASE :'env'
         WHEN 'dev' THEN 'nous_dev' WHEN 'test' THEN 'nous_test'
         WHEN 'app' THEN 'nous_app' WHEN 'verify' THEN 'nous_app_verify' END AS dbname,
       CASE WHEN :'env' IN ('app', 'verify') THEN 'nous_app_migrator' ELSE 'nous_' || :'env' || '_migrator' END AS migrator,
       CASE WHEN :'env' IN ('app', 'verify') THEN 'nous_app_runtime' ELSE 'nous_' || :'env' || '_runtime' END AS runtime,
       :'env' = 'verify' AS is_verify,
       :'installation_id' ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' AS valid_uuid \gset
\if :{?dbname}
\else
  \echo 'Abortado: env no válido.'
  \quit
\endif
\if :valid_uuid
\else
  \echo 'Abortado: installation_id no es un UUID en minúsculas.'
  \quit
\endif

SELECT EXISTS (SELECT 1 FROM pg_database WHERE datname = :'dbname') AS db_exists,
       EXISTS (SELECT 1 FROM pg_roles WHERE rolname = :'migrator') AS migrator_exists \gset
\if :db_exists
  \echo 'Abortado: la base ya existe; este script no modifica bases existentes.'
  \quit
\endif

-- Roles con mínimo privilegio (RNF-SEC-005): sin superusuario, CREATEDB, CREATEROLE, replicación ni BYPASSRLS.
\if :migrator_exists
  \echo 'Los roles del entorno ya existen (caso verify tras app): no se recrean.'
\else
  CREATE ROLE :"migrator" LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS NOINHERIT CONNECTION LIMIT 3;
  CREATE ROLE :"runtime" LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS NOINHERIT CONNECTION LIMIT 20;
\endif

CREATE DATABASE :"dbname" OWNER :"migrator" TEMPLATE template0 ENCODING 'UTF8';
REVOKE ALL ON DATABASE :"dbname" FROM PUBLIC;
GRANT CONNECT, TEMPORARY ON DATABASE :"dbname" TO :"migrator";
\if :is_verify
\else
  GRANT CONNECT ON DATABASE :"dbname" TO :"runtime";
\endif

\connect :"dbname"

-- Esquemas de DOMAIN_MODEL §11.2.
REVOKE ALL ON SCHEMA public FROM PUBLIC;
CREATE SCHEMA nous_ext;
CREATE EXTENSION IF NOT EXISTS unaccent WITH SCHEMA nous_ext;
CREATE SCHEMA nous_meta AUTHORIZATION :"migrator";
CREATE SCHEMA nous AUTHORIZATION :"migrator";
GRANT USAGE ON SCHEMA nous_ext TO :"migrator";

-- Marca de entorno (ARCHITECTURE §16.4): la crea el rol de migración.
SET ROLE :"migrator";
CREATE TABLE nous_meta.environment (
  id smallint PRIMARY KEY CHECK (id = 1),
  environment text NOT NULL CHECK (environment IN ('app', 'dev', 'test', 'verify')),
  installation_id uuid NOT NULL,
  database_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO nous_meta.environment (id, environment, installation_id, database_name)
VALUES (1, :'env', :'installation_id'::uuid, current_database());
RESET ROLE;

\if :is_verify
\else
  GRANT USAGE ON SCHEMA nous_ext, nous_meta, nous TO :"runtime";
  GRANT SELECT ON nous_meta.environment TO :"runtime";
\endif

\echo 'Entorno aprovisionado. Asigna ahora las contraseñas de forma interactiva, sin escribirlas en archivos:'
\echo '  \password <rol de migración>   y   \password <rol de ejecución>'
\echo 'Después, NOUS las guarda cifradas con safeStorage (SECURITY.md, CT-C).'
