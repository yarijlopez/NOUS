# Aprovisionamiento de las bases de NOUS

Scripts **revisables y no ejecutados** para crear los entornos de datos de ARCHITECTURE §16 y DOMAIN_MODEL §11.2 y §14.

- Ejecutarlos exige la autorización expresa de la usuaria (DP-01). Ningún agente los ejecuta por su cuenta.
- Solo para la instancia oficial de PostgreSQL 17 en `localhost:5432`. Nunca para el PostgreSQL 18 portable.
- No contienen contraseñas: se asignan después con `\password` en una sesión interactiva.
- Se detienen sin cambios si la versión no es 17, si el puerto no es 5432 o si la base ya existe.

| Orden | Entorno | Entrega | Orden de psql |
|---|---|---|---|
| 1 | `dev` (`nous_dev`) | M0 | `psql -h localhost -p 5432 -U postgres -d postgres -v env=dev -v installation_id=<uuid> -f provision-environment.sql` |
| 2 | `test` (`nous_test`) | M0 | Igual con `env=test` |
| 3 | `app` (`nous_app`) | M1 | Igual con `env=app` |
| 4 | `verify` (`nous_app_verify`) | M1 | Igual con `env=verify`, después de `app` |

Comprobación previa de solo lectura: `pwsh tools/db/check-postgres.ps1`.
