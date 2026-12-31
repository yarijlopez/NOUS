-- Privilegios del rol de ejecución y protección de las tablas de solo anexado (DOMAIN_MODEL §11.5; AD-14).
-- Migración escrita a mano y revisada. Sin nombres calificados con el esquema (AD-27): se aplica con
-- search_path = <esquema>, nous_ext. El nombre del rol de ejecución se deriva de la marca de entorno, de modo
-- que la misma migración sirve en nous_dev, nous_test, nous_app y nous_app_verify (DOMAIN_MODEL §14, regla 1).

CREATE FUNCTION runtime_role() RETURNS name
  LANGUAGE sql STABLE
  SET search_path = pg_catalog
AS $$
  SELECT (CASE environment WHEN 'verify' THEN 'nous_app_runtime'
                           ELSE 'nous_' || environment || '_runtime' END)::name
  FROM nous_meta.environment WHERE id = 1
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION runtime_role() FROM PUBLIC;
--> statement-breakpoint
-- Defensa en profundidad frente a un error de privilegios: las tablas de solo anexado rechazan UPDATE,
-- DELETE y TRUNCATE incluso para un rol que tuviera esos privilegios. No protege frente al rol de migración,
-- que puede desactivar los disparadores (REQUIREMENTS §15.3; SECURITY.md, riesgo residual).
CREATE FUNCTION reject_mutation() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog
AS $$
BEGIN
  RAISE EXCEPTION 'La tabla % es de solo anexado: % no permitido', TG_TABLE_NAME, TG_OP
    USING ERRCODE = 'insufficient_privilege';
END
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION reject_mutation() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER tasks_append_only BEFORE UPDATE OR DELETE ON tasks
  FOR EACH ROW EXECUTE FUNCTION reject_mutation();
--> statement-breakpoint
CREATE TRIGGER tasks_no_truncate BEFORE TRUNCATE ON tasks
  FOR EACH STATEMENT EXECUTE FUNCTION reject_mutation();
--> statement-breakpoint
CREATE TRIGGER run_transitions_append_only BEFORE UPDATE OR DELETE ON run_transitions
  FOR EACH ROW EXECUTE FUNCTION reject_mutation();
--> statement-breakpoint
CREATE TRIGGER run_transitions_no_truncate BEFORE TRUNCATE ON run_transitions
  FOR EACH STATEMENT EXECUTE FUNCTION reject_mutation();
--> statement-breakpoint
CREATE TRIGGER audit_log_append_only BEFORE UPDATE OR DELETE ON audit_log
  FOR EACH ROW EXECUTE FUNCTION reject_mutation();
--> statement-breakpoint
CREATE TRIGGER audit_log_no_truncate BEFORE TRUNCATE ON audit_log
  FOR EACH STATEMENT EXECUTE FUNCTION reject_mutation();
--> statement-breakpoint
DO $$
DECLARE
  r name := runtime_role();
BEGIN
  IF r IS NULL THEN
    RAISE EXCEPTION 'Falta la marca de entorno en nous_meta.environment';
  END IF;
  -- Solo anexado: lectura e inserción.
  EXECUTE format('GRANT SELECT, INSERT ON TABLE tasks, run_transitions, audit_log TO %I', r);
  -- Mutables: lectura, inserción y actualización; nunca DELETE sobre tablas con historial.
  EXECUTE format('GRANT SELECT, INSERT, UPDATE ON TABLE projects, agents, runs TO %I', r);
  -- Mutable con eliminación: restablecer una clave elimina su fila.
  EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE settings TO %I', r);
END
$$;
