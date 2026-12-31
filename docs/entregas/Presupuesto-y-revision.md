# Presupuesto de consultas, revisión de cambios y memoria local

Entrega incremental del 31 de diciembre de 2026 en la rama de Terminal. Complementa [Terminal Arctic](./Terminal-Arctic.md). Las entregas M0 a M3 siguen abiertas.

## Nueva tarea

Con un proyecto activo, «Nueva tarea» y «Preparar consulta» en el Centro de control abren el mismo asistente de texto sin iniciar una terminal. Empieza en modo Manual y permite cambiar el plan y el presupuesto. El borrador se descarta al cerrar y no incluye archivos, notas ni la salida de una consola. La vista previa conserva la estructura del código y muestra los destinatarios, el presupuesto y el estado de los perfiles. El envío requiere confirmación explícita y la autorización del proveedor. Las demostraciones siguen separadas.

La prueba de Electron con dos proyectos cubre ambos accesos, el foco al abrir y cerrar con el teclado, el bloqueo del envío en pruebas y los dos temas. El alcance de RF-MODE-004 sigue limitado a texto. La [validación de proveedores](../poc/PoC-04-05-advisor.md) continúa abierta.

## Consumo por proyecto

En Configuración, con un proyecto seleccionado, se pueden indicar máximos de tokens para el proyecto por día UTC, para cada proveedor por día y para cada turno. Dejar un campo en blanco desactiva únicamente ese tope. El aviso se configura como porcentaje de cada límite. La consulta mantiene además su propio presupuesto. Guardar exige confirmación nativa y se verifica la versión. Una propuesta anterior al cambio pierde validez.

La vista previa incluye la estimación del plan con las instrucciones de cada turno y una reserva de 1 024 tokens de respuesta por llamada. Los aportes de rondas posteriores se calculan al estar disponibles. Se revisa el límite antes de cada envío y al finalizar. Un turno en curso puede superar lo estimado. No se calculan precios ni equivalencias con la cuota de una suscripción.

El registro diario separa mediciones, estimaciones y reservas. Si el proceso pierde una respuesta, mantiene la reserva hasta el fin del día. El turno pertenece al día UTC del envío. Los intercambios, revisiones y síntesis se desglosan sin sumarlos dos veces. El registro se conserva en la configuración del proyecto y es independiente de las últimas 50 consultas. El cambio de día no recupera llamadas anteriores al despliegue, ni proporciona una serie histórica diaria. El futuro libro de consumo de Memory deberá cubrir esa persistencia y todas las categorías de caché y razonamiento que informe cada proveedor.

## Propuestas de cambios

El botón Revisar parche abre un revisor de texto con un proyecto activo. Admite un diff unificado de modificaciones a archivos de texto existentes. También se puede abrir desde una respuesta de IA que contenga un diff. La usuaria selecciona por archivo o por bloque. Preparar selección reconstruye los bloques aceptados y ajusta su numeración. Al cerrar se descarta el texto. Solo se audita el número de bloques preparados y el proyecto.

La preparación carece de permisos para escribir o ejecutar el parche. Quedan pendientes el contraste con el commit y los archivos reales, la vinculación de la autorización a esos hashes, los artefactos previos, el diario de aplicación, la verificación y la recuperación de cambios parciales de RF-PROJ-010 y RF-PROJ-014. El proyecto de la prueba en Electron conserva el mismo contenido tras aceptar un bloque y rechazar otro.

## Memoria

En Historial, abrir una nota, desplegar Versiones anteriores y elegir Restaurar. La operación pide un motivo y genera una revisión nueva pendiente de aprobación. Las versiones anteriores se conservan. El sistema valida las huellas de contenido y rechaza duplicados activos normalizados. Se puede atender una sugerencia local de fecha de revisión después de aprobar contenido distinto varias veces. La decisión sigue en manos de la usuaria. No se extraen conocimientos de consultas sin verificar ni se comparten notas con proveedores.

## Evidencia reproducible

- RF-CORTEX-009, RF-CORTEX-011 y RF-CORTEX-014 en `src/app/main/services/project-budget.test.ts`.
- RF-PROJ-010 y RF-SENTINEL-022 en `src/app/main/services/patch-review.test.ts`.
- RF-MEMORY-007, RF-MEMORY-008 y RF-MEMORY-010 en `src/app/main/services/project-notes.test.ts`.
- `tests/e2e/budget.spec.ts` y `tests/e2e/terminal.spec.ts` comprueban la interacción sobre esquemas desechables de `nous_test`. Los proveedores permanecen deshabilitados durante las pruebas.
