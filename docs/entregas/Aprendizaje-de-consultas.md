# Aprendizaje local de procedimientos en consultas de texto

Este incremento conecta [Evolution](Evolution.md) con **Historial → Memoria del proyecto → Procedimientos de Evolution**. La aplicación identifica secuencias repetidas de pasos revisados. No deduce que dos preguntas tengan el mismo objetivo concreto ni que un agente trabaje mejor que otro.

## Cómo usarlo

1. Tras leer la respuesta de una consulta real, comprueba personalmente que resolvió el objetivo. En Historial, abre Procedimientos de Evolution. Identifica el cierre por la hora, el modo, la referencia y los participantes. Si no reconoces el resultado o se necesitan pruebas de código, omite la consulta.
2. Selecciona **Análisis**, **Revisión** o **Documentación**, pulsa **Verificar resultado** y revisa el diálogo nativo. La declaración se limita al cumplimiento del objetivo de texto que comprobaste. Los dos selectores empiezan vacíos.
3. Cuando hayas verificado dos consultas distintas del mismo proyecto con el mismo objetivo, modo y secuencia ordenada de agentes y fases, aparecerá una propuesta. Abre **Revisar propuesta** para ver el procedimiento. Cancelar conserva la propuesta sin crear una lección.
4. Confirmar guarda una lección **pendiente**, con confianza inicial baja y referencias a las aprobaciones originales. Revisa el texto, edítalo si hace falta y decide si lo apruebas, rechazas o archivas. La activación exige un motivo y una confirmación nativa independiente, incluso si restauraste una versión anterior.
5. La lección vigente se puede seleccionar de forma explícita en [Nueva tarea](Memoria-en-consultas.md). El envío tiene su propia vista previa y autorización. Al editar la lección vuelve a quedar pendiente. Si la archivas, deja de estar disponible.

## Evidencia y privacidad

- El cierre de una consulta nueva del adaptador de texto vincula proyecto, fecha de finalización y referencias locales a participantes y pasos confirmados. El diario exige que coincidan los pasos finalizados y los turnos. Las demostraciones, consultas anteriores sin referencia de cierre, resultados incompletos, fallidos, cancelados o inciertos quedan fuera. No se altera el catálogo de agentes simulados.
- La revisión utiliza las últimas 50 consultas del proyecto. El proceso principal coteja sus referencias con el plan de Core. Solo las que cuentan con aprobación explícita del resultado alimentan el informe de Evolution. Las comprobaciones son manuales y limitadas a texto. NOUS no certifica pruebas de software a partir de ellas.
- Se guardan referencias y una huella de los metadatos estructurales. Las preguntas, respuestas, archivos, títulos de notas usadas y transcripciones no se copian al registro de aprendizaje. La huella permite detectar cambios en los datos revisados. No identifica el contenido de la respuesta ni acredita autoría.
- Las decisiones se almacenan en `studio.evolution.v1` dentro de la configuración PostgreSQL del proyecto. La siguiente verificación conserva las que aún tienen fuente en el diario. Una lección conserva sus referencias originales, fechas, huellas y decisiones aunque el diario rote. El registro de versiones sigue en `studio.notas.v1`. No se necesitan migraciones.
- El canal tipado `notes.learning` acepta referencias, la operación y, en la verificación, el objetivo. El proceso principal genera los textos de confirmación, consume permisos de un solo uso ligados a la ventana, al proyecto y a la consulta y vuelve a consultar las fuentes. Una secuencia que ya generó una lección en el proyecto, incluso si fue rechazada o archivada, no se propone repetidamente.

## Alcance y pruebas

El historial conserva hasta 50 consultas y da prioridad a las [interrupciones sin revisar](Recuperacion-de-consultas.md). Los resultados de otro proyecto no se ofrecen como fuentes de una nota ni se aceptan como ejemplos para un procedimiento. Las referencias antiguas siguen sujetas a las comprobaciones de proyecto disponibles en su versión.

La prueba de integración `tests/integration/learning-recovery.test.ts` recorre los seis planes de Core en un esquema desechable de PostgreSQL. En cada modo persiste dos resultados de texto, recupera una tercera consulta interrumpida, verifica los resultados, propone una lección, comprueba la negativa y la aceptación, contrasta el aislamiento con otro proyecto y archiva la lección. Los proveedores y las decisiones son simulados. La prueba también comprueba que la pregunta y la respuesta de prueba no aparecen en los registros.

Aporta una vía de aprendizaje básico para RF-EVO-001, RF-EVO-003, RF-MEMORY-006, RN-012 y RN-027. No procesa ejecuciones de código, activa Skills, cambia permisos, modifica el enrutamiento ni promueve lecciones entre proyectos. Quedan pendientes la integración con las tablas completas de ejecuciones, la validación de artefactos externos y la evaluación de mejora de resultados. No se entrena ningún modelo.

Las pruebas de `project-learning` en servicios e IPC usan almacenes, respuestas y diálogos sintéticos. Abarcan el diario, las referencias ajenas o alteradas, la separación de decisiones, el cambio de marco y proyecto, la repetición, la revisión y el archivo. Las pruebas de `project-notes`, `consultation-journal` y `evolution-service` cubren los contratos relacionados.
