# Copia local cifrada de PostgreSQL

**Estado a 31 de diciembre de 2026.** Implementación parcial de RF-MEMORY-013 y DP-12. La prueba en Electron recupera una fila de proyecto en un segundo esquema aislado. Queda pendiente la restauración integral de RF-MEMORY-014. La copia local aún no cumple los requisitos para depender de ella como único respaldo.

## Qué contiene

Se guarda el esquema de datos del entorno activo, incluidos proyectos registrados, configuración en PostgreSQL, historial y auditoría. La copia lleva un manifiesto con fecha, entorno, esquema, versiones de NOUS, PostgreSQL, pg_dump y migraciones, tamaño y SHA-256 del volcado. La aplicación devuelve además el tamaño y el SHA-256 del archivo cifrado. El manifiesto y el comprobante llevan `verified: false`.

Los archivos de proyectos y worktrees, perfiles de agentes, cachés, secretos y carpetas locales quedan fuera. El esquema de marcas de instalación `nous_meta` se excluye para no trasplantar la identidad de un entorno a otro. No se capturan todavía archivos de artefactos ni Skills administradas.

**Recuperación local.** El cifrado asíncrono de Electron usa la cuenta de Windows y la clave del perfil de NOUS en `Local State`. Perder esa cuenta o ese perfil puede hacer ilegible el archivo, incluso en una unidad externa. Falta una vía de recuperación portable autorizada.

## Cómo se protege la copia

1. El proceso principal debe obtener una carpeta y confirmación nativas. El servicio rechaza directorios protegidos, no canónicos o del propio entorno, y exige al menos 32 MiB libres. Antes de guardar vuelve a validar el destino.
2. Memory compara las marcas de disco y base mediante `EnvironmentGuard`, exige PostgreSQL 17 y abre una transacción de solo lectura con aislamiento repetible. La utilidad de [volcado de PostgreSQL](https://www.postgresql.org/docs/17/app-pgdump.html) recibe la instantánea exportada y el esquema del entorno. En pruebas solo se permite el esquema aislado de la ejecución.
3. Ambas utilidades se resuelven en `%ProgramFiles%\PostgreSQL\17\bin` y deben pertenecer a la misma versión principal. Solo `pg_dump` recibe la contraseña del rol de ejecución en su entorno limitado, nunca como argumento. Se mantiene el riesgo residual RR-03 frente a procesos de la misma cuenta.
4. El rol de ejecución de M0 carece de permiso de lectura sobre la secuencia de identidad de auditoría. Se conserva su definición y se excluye su valor mediante `--exclude-table-data`. El manifiesto guarda el máximo de `audit_log.seq` de la instantánea. Una futura restauración deberá ajustar la secuencia a los registros restaurados antes de activarse.
5. [pg_restore](https://www.postgresql.org/docs/17/app-pgrestore.html) lee el archivo personalizado por su entrada estándar y genera SQL en memoria. No se le indica una base de destino. El servicio exige que aparezcan las tablas esenciales y rechaza el contenido si detecta secretos conocidos o patrones de `SecretDetector`. Cada valor guardado se comprueba por separado, para que el final de un texto y el principio del siguiente no se confundan con una clave. Esta barrera reduce el riesgo de incluir material sensible, con los límites habituales de la detección por patrones.
6. El volcado de hasta 16 MiB y su expansión SQL de hasta 32 MiB solo se manejan en memoria. Sobrepasar estos límites cancela la operación. El archivo `.nousbackup` contiene el manifiesto y el volcado cifrados conjuntamente. El servicio comprueba el descifrado, crea el archivo en modo exclusivo, lo sincroniza y relee sus bytes. Nunca sobrescribe ni borra archivos. Si se interrumpe la escritura puede quedar un archivo cifrado incompleto.

## Evidencia y pendientes

Las trece pruebas unitarias de `manual-backup.test.ts` y `postgres-snapshot.test.ts` pasaron con dobles. Cubren el aislamiento del esquema, la instantánea, las herramientas, las credenciales ficticias, el filtro, el cifrado, la exclusión mutua y la respuesta pública. El E2E de `tests/e2e/backup.spec.ts` pasó en Electron con PostgreSQL 17 sobre dos esquemas efímeros de `nous_test`. Comprobó el rechazo de una copia sin autorización, la copia de una nota corregida que terminaba en «token:», la creación de otra confirmada, su descifrado, manifiesto e integridad. Después extrajo un proyecto de prueba con `pg_restore`, recuperó la fila mediante parámetros en el segundo esquema, comparó el recuento y la huella y revirtió la transacción. El SQL del volcado nunca se ejecuta.

Para cerrar M1 quedan el catálogo de copias, los artefactos y evidencias referenciados, la comprobación de trabajo pendiente, la restauración aislada con comparación de hashes y conteos y la activación con confirmación. Por diseño, la verificación de bytes y la lectura del formato todavía dejan pendiente la recuperación real. La retención solo debe contar copias verificadas.
