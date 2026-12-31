# Evolution y las ejecuciones verificadas

Este documento describe el núcleo local de Evolution en `src/modules/evolution`. Sus dos operaciones, `report` y `propose`, se prueban con puertos simulados. La entrega posterior de [aprendizaje de consultas](Aprendizaje-de-consultas.md) las conecta con Studio para resultados de texto verificados manualmente. Las demostraciones de M0 quedan excluidas.

## Qué admite

Una ejecución debe estar completada, pertenecer al proyecto, ser real y tener fecha de verificación. Se comprueban la aprobación del resultado por la usuaria y los identificadores del proyecto y la ejecución. La marca de verificación debe ser posterior o simultánea a la terminación y la aprobación. Si hay verificaciones aplicables, todas tienen que haberse superado y cada una aporta una referencia a su artefacto. Se admite `no_aplica` con una lista vacía, según DOMAIN_MODEL §11.4.3.

El historial aporta una proyección acotada y estructurada. Por ejecución admite hasta 32 pasos completados con su orden y agente, 32 comprobaciones y 128 referencias de archivos con sus huellas. Cada paso puede incluir hasta 16 incidencias clasificadas. Las categorías y causas son un vocabulario inicial cerrado. Las descripciones, mensajes, órdenes y transcripciones quedan fuera de la proyección. Se omiten las filas que no cumplen el contrato.

## Informe y propuesta

El informe considera hasta 100 ejecuciones recientes del proyecto. Cada ejecución cuenta una sola vez por combinación de agente, tarea, categoría y causa. Dos o más ejecuciones distintas forman una recurrencia. El informe incluye una referencia a un paso de cada ejecución que la sustenta. Los reintentos no aumentan la frecuencia. Dos versiones verificadas incompatibles de la misma ejecución invalidan la muestra. Este cálculo de RF-EVO-002, previsto para después del MVP, permanece interno. No altera el enrutamiento ni implica una mejora de rendimiento.

La solicitud de propuesta solo admite proyecto y ejecución. Evolution consulta de nuevo el historial y redacta un procedimiento a partir del orden y los tipos de paso. Conserva las referencias de comprobación, archivos, commit disponible y aprobación original. Una decisión independiente de la usuaria debe autorizar esa propuesta. Se vuelve a consultar la evidencia tras la decisión. Si cambió, se interrumpe la operación. El único destino admitido es un procedimiento candidato del mismo proyecto, con confianza inicial baja. No se activa ni se comparte con agentes. Las notas manuales de Studio siguen su propio flujo.

## Integración pendiente para ejecuciones de código

El modelo M0 todavía no aporta el vínculo `result_approval_id`, la aprobación del resultado ni los pasos y comprobaciones completos. Faltan los adaptadores de lectura de Memory, la revisión de Studio y la persistencia de propuestas y candidatos. La composición en `main` deberá validar el proyecto activo, filtrar los datos, garantizar la aprobación vinculada al contenido, auditar cada decisión y conservar el motivo del rechazo. La escritura debe comprobar de forma atómica la decisión y la versión de origen y evitar duplicados por proyecto, tipo y ejecución. No se acredita persistencia real ni consumo de agentes en este incremento.

Las pruebas sintéticas de `src/modules/evolution/application/evolution-service.test.ts` cubren RF-EVO-001, RF-EVO-002, RF-EVO-003, RN-011, RN-012, RN-013 y RN-027. Se ejecutan con `npm test -- src/modules/evolution` sin conectar una base de datos ni proveedores.
