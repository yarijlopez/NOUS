# Aprovisionamiento de las bases de NOUS

`provision.mjs` crea los entornos de datos de M0 (`nous_dev` y `nous_test`) de ARCHITECTURE §16 y DOMAIN_MODEL §11.2 y §14, y ejecuta la parte automática de PoC-03 contra un rol y una base desechables.

## Ejecución

La ejecuta la usuaria en una terminal interactiva propia (nunca un agente), con autorización expresa (DP-01):

```powershell
cd C:\dev\NOUS
npm run build
node tools/db/provision/provision.mjs --comprobar   # solo lectura: muestra el plan y las discrepancias
node tools/db/provision/provision.mjs              # PoC-03 y, si la supera, nous_dev y nous_test
```

Opciones: `--entornos dev|test|dev,test` (sin PoC-03), `--solo-poc03`, `--restablecer-credenciales` (solo para entornos existentes cuya identidad coincide y a los que les faltan las credenciales cifradas).

## Garantías

- Solo la instancia oficial de PostgreSQL 17 en `127.0.0.1:5432`; nunca el PostgreSQL 18 portable ni otras bases.
- La contraseña de administración se pide con entrada oculta, no se guarda y solo se usa durante la ejecución.
- Las contraseñas de los roles se generan al azar, no se muestran y se guardan cifradas con `safeStorage` en `secrets\` de la raíz del entorno (herramienta `out/main/credential-tool.js`, por stdin). Al servidor solo llega el verificador SCRAM calculado en el cliente.
- Antes de cambiar nada se comprueba todo: versión, puerto, superusuario, cada base y cada rol por separado, identidad (`COMMENT` con `NOUS:<entorno>:<installation_id>`), atributos y pertenencias, marca en la base y marca en disco. Un estado parcial o ajeno detiene la operación sin cambios; ningún rol se reutiliza en silencio.
- PoC-03 se ejecuta primero; si algún caso automático falla, no se persiste ninguna credencial de entorno.
- Si algo falla a mitad, se deshace solo lo creado en esa ejecución, tras verificar su identidad.
- No crea `nous_app` ni `nous_app_verify` (M1).

## Revisión del script anterior (`provision-environment.sql`, retirado)

| Defecto | Corrección en `provision.mjs` |
|---|---|
| Solo comprobaba el rol de migración: un rol de ejecución preexistente provocaba un aprovisionamiento parcial | Cada base y cada rol se comprueban por separado; el estado parcial detiene sin cambios |
| `\quit` tras «Abortado» terminaba con código 0 | Toda discrepancia termina con código 1 |
| `CREATE DATABASE` no admite transacción: un fallo posterior dejaba objetos a medias | Deshacer explícito de lo creado, con verificación de identidad |
| Reutilizaba en silencio roles existentes y no verificaba sus atributos | Identidad, atributos y pertenencias verificados; nada se reutiliza sin coincidencia |
| Contraseñas asignadas después con `\password`, fuera de la bóveda | Generadas, cifradas con `safeStorage` y verificadas con una conexión real |
| `GRANT CONNECT, TEMPORARY` redundante al propietario | Eliminado |

Observación sin cambios (decisión de la usuaria): las bases ajenas que conceden `CONNECT` a `PUBLIC` admiten conexiones de los roles de NOUS. Revocarlo exige modificar esas bases o `pg_hba.conf`; la herramienta solo lo informa.

Comprobación previa de solo lectura sin credenciales: `pwsh tools/db/check-postgres.ps1`.
