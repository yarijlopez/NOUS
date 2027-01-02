# M2 · Aplicar una selección al proyecto

Este incremento añade una operación manual a **Revisar cambios**. La ruta anterior de [copias externas](./Copias-de-cambios.md) sigue disponible por separado. Se mantiene el modo de solo lectura de los agentes. Ninguna respuesta de IA concede permiso de escritura.

## Uso

1. Guarda tus cambios y cierra las terminales, consultas y ejecuciones activas del proyecto. Evita ediciones externas mientras se aplica el parche.
2. Pega el diff unificado y activa **Comparar con el último commit de Git** y **Verificar también la copia local**. Autoriza la lectura en el diálogo nativo. Se conservan las restricciones del [cotejo local](./Presupuesto-y-revision.md), incluidos el límite de ocho archivos de texto ya versionados y la vigencia de diez minutos.
3. Acepta los bloques deseados. Pulsa **Preparar selección** y revisa el resultado. Los bloques pendientes o rechazados se omiten.
4. **Aplicar a una copia** termina después de guardar la copia. **Aplicar al proyecto** solicita primero una carpeta externa de confianza y permiso para guardar allí el respaldo en texto sin cifrar. Evita destinos sincronizados o compartidos.
5. Una vez verificado el respaldo, un segundo diálogo nativo muestra el proyecto, el commit base, la ruta del respaldo, los archivos, los bloques y la huella del parche seleccionado. Revisa `seleccion.diff.txt` en el respaldo y comprueba que coincide con lo que quieres aplicar. El diálogo también muestra el contenido si cabe en la vista breve. **Cancelar** conserva el respaldo y deja el proyecto intacto. **Confirmar** permite reemplazar solo las versiones cotejadas, archivo por archivo. Pueden perderse permisos específicos y metadatos.
6. Comprueba el resultado en el panel y revisa los cambios con `git diff`. El índice y el historial permanecen intactos. NOUS no ejecuta el contenido del diff ni realiza commits.

## Si la aplicación se interrumpe

Abre **Revisar cambios** en el mismo proyecto para ver el último estado registrado. Pulsa **Comprobar copia** y selecciona la carpeta `NOUS-<identificador>` de la operación, o su carpeta contenedora para la más reciente. Autoriza la lectura de las rutas del proyecto para comparar sus huellas actuales. Esta comprobación se puede repetir y no reescribe código.

| Resultado en el proyecto | Qué hacer |
| --- | --- |
| Pendiente de comprobar | Comprueba el respaldo y los archivos antes de continuar. |
| Sin aplicar | Todos los archivos conservan sus bytes iniciales. Comprueba que no sean de solo lectura ni estén abiertos en otro programa y revisa permisos, rama, índice y operaciones Git antes de iniciar otra selección. |
| Cambios aplicados | Los bytes de cada archivo corresponden a la selección. Revisa el diff local. |
| Aplicación parcial | Consulta el estado por archivo. Compara con las imágenes anterior y posterior. Evita repetir el parche completo. |
| Conflicto o archivo inaccesible | Conserva las modificaciones externas y resuelve manualmente cualquier diferencia. |

El estado del respaldo se muestra por separado. Si está incompleto o alterado, no lo uses para restaurar. El índice `indice.json` relaciona los archivos de la selección con `antes-N.txt` y `despues-N.txt` en orden desde uno. Compara cada versión con el archivo actual antes de resolverlo. Un cierre forzado puede dejar un temporal `.nous-<identificador>-N.tmp` junto al archivo afectado. NOUS no reanuda, restaura ni borra esos restos al arrancar.

## Controles y límites

- RN-002, RN-027 y RF-CORE-012. Sentinel vincula cada confirmación a su acción, parámetros, proyecto, referencia, ventana y marco. Los permisos son de un solo uso. El segundo permiso se consume en el proceso principal. El proyecto activo, su versión, la referencia de Git y el destino se comprueban de nuevo tras los diálogos.
- RF-PROJ-008 y RN-003. La revisión verifica HEAD, índice, reglas de exclusión, operaciones Git en curso, archivos completos y rutas canónicas. Antes de cada reemplazo se vuelven a comprobar los archivos pendientes, las versiones aplicadas, el respaldo y la identidad de los archivos y directorios. Las rutas ajenas a la selección no son destinos de escritura. El alcance no es un inventario completo de cambios sin seguimiento.
- RF-PROJ-010 y RF-PROJ-014. El diario de Memory conserva el identificador, el commit, la selección, las huellas del estado previo y esperado, la intención de escritura y el avance. El contenido se reconstruye en memoria a partir de la base cotejada y se escribe en un temporal exclusivo en la misma carpeta. Se sincroniza, compara y renombra. Después se clasifica cada archivo a partir de sus bytes. Una operación registrada no se repite automáticamente.
- Windows no permite sustituir un archivo de solo lectura o abierto en otro programa. Antes de escribir el primero y antes de cada reemplazo, NOUS comprueba todos los pendientes abriéndolos un instante en exclusiva, sin modificarlos. Si alguno ya está bloqueado al empezar, no se aplica ninguno. Si otro programa abre uno de los pendientes después, NOUS se detiene y la aplicación queda parcial.
- La comprobación y el renombrado son operaciones distintas. Un proceso con acceso a la misma cuenta podría alterar los archivos en ese intervalo. No se garantiza atomicidad entre archivos, Git y PostgreSQL. El respaldo de texto no preserva ACL, flujos alternativos ni otros metadatos de Windows.
- Quedan pendientes los worktrees por participante de RF-PROJ-009, la reconciliación guiada para completar o restaurar aplicaciones parciales y su detección automática al arrancar. Esta entrega permite comprobar la operación a petición de la persona y resolverla manualmente.

## Verificación

`tests/integration/patch-apply.test.ts` usa repositorios Git desechables, el gateway IPC y el servicio real de confirmaciones, con dobles de los diálogos y de Memory. Comprueba la selección parcial, los dos permisos, la conservación del índice, el rechazo de cambios en la selección, la rama, los archivos o el respaldo, las rutas enlazadas, la pérdida de contexto, un segundo archivo de solo lectura o abierto en otro programa, una ruta dinámica que Git podría tomar por comodín y una interrupción entre archivos. En Electron y PostgreSQL, `tests/e2e/patch-base.spec.ts` contrasta el contenido del respaldo, la denegación y aceptación del segundo permiso, la conservación del índice y de HEAD y la detección de un conflicto al reabrir la revisión. Se sustituyen los diálogos nativos en ambos ensayos.
