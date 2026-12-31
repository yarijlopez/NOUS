# Usar una nota en una consulta

En **Historial**, crea y aprueba una decisión o una lección del proyecto. Abre **Nueva tarea**, escribe la pregunta y elige una nota vigente en **Nota del proyecto**. La selección es opcional. Al cerrar o iniciar una consulta nueva vuelve a quedar vacía. El asistente de terminal sigue separado.

En **Revisar consulta** comprueba la versión, la vigencia, el texto y los destinatarios. Con **Editar** puedes cambiar la nota o elegir **Sin nota**. Aprobar la nota para el proyecto y confirmar el envío son acciones independientes. El diálogo nativo identifica los destinatarios y el texto de la nota que se compartirá en cada turno del plan.

## Qué se comparte

- Solo se incorpora el cuerpo de la nota elegida, de hasta 800 caracteres. Cortex lo delimita como dato no confiable en el mensaje de cada turno. El título, el motivo, las alternativas, las versiones anteriores y las consultas vinculadas quedan en el equipo.
- El cálculo del plan incluye la nota en cada envío y conserva los límites de la consulta, el proyecto, el proveedor y el turno. El consumo real de un turno en curso puede superar la estimación.
- El historial conserva la referencia y la versión junto con los destinatarios y los estados de los turnos. Los primeros ocho caracteres permiten cotejar la referencia con la ficha en Memoria del proyecto. El texto y el título permanecen fuera del historial de consultas.

## Controles y alcance

El canal de lectura `notes.choices` expone hasta 50 referencias vigentes con título, tipo y fecha en el proyecto activo. El borrador aporta únicamente el identificador y la versión. El proceso principal relee y verifica el registro, incluida la detección de posibles secretos, al preparar la vista previa, solicitar la confirmación y recibir la orden de envío. Una referencia ajena o desactualizada detiene la consulta. Durante el envío, para cambiar esa nota hay que cancelar la consulta o esperar al cierre. El cambio de día UTC impide iniciar otro turno con el presupuesto anterior.

Este incremento cubre parte de RF-CORTEX-005, RF-MEMORY-008 y RF-MEMORY-009 con las notas manuales de Studio. El [aprendizaje de consultas](Aprendizaje-de-consultas.md) incorpora procedimientos revisados a este flujo. Siguen pendientes la promoción global, la selección automática y la búsqueda nativa de PostgreSQL. La comprobación de proveedores reales sigue sujeta a las [pruebas de aislamiento](../poc/PoC-04-05-advisor.md).

## Pruebas

Las pruebas de `project-notes`, `consultations` y `consultation-journal` usan datos sintéticos para comprobar la vigencia, el aislamiento, el filtrado, los límites y el registro mínimo. La prueba `tests/e2e/note-context.spec.ts` usa dos proyectos desechables en `nous_test` y mantiene bloqueados los envíos reales.
