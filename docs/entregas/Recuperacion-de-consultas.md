# Recuperación de consultas interrumpidas

Incremento de M1 para el canal de texto. Aporta cobertura a RF-CORE-009, RF-CORTEX-009/011, RF-MEMORY-002, RNF-REC-001 e INV-47. El [presupuesto diario](./Presupuesto-y-revision.md) y el historial conservan sus claves por proyecto.

## Qué ve la usuaria

Al abrir el proyecto, el centro de control avisa si hay consultas interrumpidas sin revisar. **Revisar en Historial** muestra el modo, los agentes, la hora de detección y los turnos en orden. Cada turno indica su fase, estado y mediciones disponibles. Un turno incierto pudo consumir cuota aunque falte su respuesta.

- **Preparar otra consulta** abre Nueva tarea con el modo, el primer proveedor y el límite anterior. En registros antiguos sin límite guardado se propone el valor habitual de 16 000 tokens. La pregunta queda en blanco y la nota y la selección quedan fuera. Hace falta volver a elegir el contenido, revisar la vista previa y confirmar un envío nuevo. Automático vuelve a comprobar la disponibilidad.
- **Cerrar aviso** registra la revisión de la interrupción y conserva el detalle en el historial. Solo el proyecto activo puede cerrarlo cuando no hay otra operación en curso. Esta acción no cambia el presupuesto.

## Qué se guarda

El historial admite 50 consultas por proyecto. Cuando está lleno, la siguiente consulta desplaza la entrada más antigua que no tenga un aviso pendiente de revisión. Si las 50 tienen avisos pendientes, NOUS pide revisar al menos uno antes de preparar otro envío. Cerrar un aviso no libera reservas ni repite turnos.

Las consultas nuevas se vinculan al identificador del proyecto desde el primer registro. Se comprueban las versiones del diario y del presupuesto, los identificadores duplicados y la procedencia del cierre de aprendizaje. Los diarios anteriores sin identificador siguen vinculados a la clave de proyecto del almacén. Si se detecta un conflicto, la recuperación se detiene para ese proyecto sin sobrescribir los datos.

El proceso principal registra una consulta activa tras la confirmación y las comprobaciones de perfiles, antes de preparar el primer turno. Cada reserva se confirma junto con el diario antes de invocar al proveedor. La liquidación y la respuesta confirmada actualizan sus contadores en un solo lote. El registro solo guarda metadatos, referencias de nota y contadores. No persiste preguntas, extractos, respuestas, aprobaciones ni credenciales.

Al abrir la base, antes de publicar los servicios, se consulta cada proyecto registrado. La recuperación también se intenta al leer el historial o el presupuesto y antes de preparar un envío cuando no hay un diario en uso. Si hay una consulta activa sin terminar o una fila antigua sin confirmar, la recuperación conserva los turnos confirmados, reclasifica cada turno pendiente como incierto e invalida las vistas previas anteriores mediante la revisión del presupuesto. Guarda ambos registros en una sola operación de Memory.

El libro diario conserva las cantidades ya contabilizadas, incluidas las de consultas que salieron de las últimas 50 filas. Las reservas inciertas cuentan hasta el cambio de día UTC. Si faltan importes en una fila antigua, no se calculan a partir de caracteres. Un libro incoherente impide repetir la consulta desde ese proyecto. Un fallo de escritura exige una lectura nueva y no provoca un reenvío. Otros proyectos pueden seguir usándose.

## Comprobación y límites

Las pruebas de `consultation-recovery.test.ts` en servicios e IPC usan datos sintéticos, incluidas interrupciones antes del primer turno, pérdida del acuse de una operación confirmada, reservas sin liquidación, cambio de día, aislamiento y dos cierres simultáneos. La prueba de Electron `tests/e2e/usage-history.spec.ts` prepara dos proyectos y un diario sin finalizar, reinicia la aplicación en el entorno de pruebas y comprueba el formulario vacío y el cierre del aviso.

El canal usa hilos efímeros. No se reanuda la sesión del proveedor, no se recupera su texto y nunca se repite un turno por iniciativa de NOUS. La interrupción solo puede detectarse a partir del primer registro confirmado. Las aprobaciones pendientes, los efectos de herramientas, la reconciliación de archivos y los procesos supervivientes requieren verificaciones independientes. La recuperación de consultas no habilita proveedores ni acredita por sí sola M1.
