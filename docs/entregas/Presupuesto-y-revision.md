# Presupuesto de consultas, revisión de cambios y memoria local

Entrega incremental del 31 de diciembre de 2026 en la rama de Terminal. Complementa [Terminal Arctic](./Terminal-Arctic.md). Las entregas M0 a M3 siguen abiertas.

## Nueva tarea

Con un proyecto activo, «Nueva tarea» y «Preparar consulta» en el Centro de control abren el mismo asistente de texto sin iniciar una terminal. Empieza en modo Manual y permite cambiar el plan y el presupuesto. El borrador se descarta al cerrar y excluye archivos y salidas de consola. La usuaria puede [adjuntar una nota vigente](./Memoria-en-consultas.md). La vista previa conserva la estructura del código y muestra los destinatarios, el presupuesto y el estado de los perfiles. El envío requiere confirmación explícita y la autorización del proveedor. Las demostraciones siguen separadas.

La prueba de Electron con dos proyectos cubre ambos accesos, el foco al abrir y cerrar con el teclado, el bloqueo del envío en pruebas y los dos temas. El alcance de RF-MODE-004 sigue limitado a texto. La [validación de proveedores](../poc/PoC-04-05-advisor.md) continúa abierta.

## Comparar en la terminal y en Nueva tarea

La vista previa muestra los dos destinatarios y avisa del envío en paralelo. Ambos perfiles deben tener sesión y aislamiento verificados antes de enviar. Cada participante recibe el mismo contexto base sin la respuesta del otro. Las reservas y liquidaciones del proyecto se escriben por turno y en orden, aunque las respuestas lleguen a la vez o en orden inverso. Una reserva se libera únicamente si se confirma que su envío nunca se inició. Si se pierde el acuse del almacenamiento, el diario se detiene para evitar sobrescribir datos inciertos.

Una vez iniciada la comparación, se puede cancelar un participante o toda la consulta desde la ventana que la inició. El fallo ordinario de una llamada permite consultar la respuesta de la otra. Un exceso de presupuesto o un fallo de cierre del árbol detienen el resto del grupo. Los dos turnos podrían haber consumido cuota para entonces. El consumo confirmado se conserva también si se descarta una respuesta tardía.

Cada columna muestra duración local y tokens del participante. El tiempo incluye la reserva y el registro. La selección inicial es «Ninguna». Solo la respuesta seleccionada permite abrir la revisión de su parche. La elección desaparece al cerrar la vista. Revisar un parche no escribe en el proyecto.

La prueba de componente `tests/e2e/compare.spec.ts` usa respuestas simuladas en Electron, con ratón, teclado y vistas clara, oscura y compacta. La prueba de integración en PostgreSQL comprueba el historial de los seis modos con participantes simulados. [Ambos proveedores reales](../poc/Programacion-y-aislamiento.md) respondieron en el laboratorio. RF-MODE-005 sigue abierto hasta verificar las propuestas, registrar la elección y recorrer el flujo completo desde la interfaz con proveedores acreditados.

## Consumo por proyecto

En Configuración, con un proyecto seleccionado, se pueden indicar máximos de tokens para el proyecto por día UTC, para cada proveedor por día y para cada turno. Dejar un campo en blanco desactiva únicamente ese tope. El aviso se configura como porcentaje de cada límite. La consulta mantiene además su propio presupuesto. Guardar exige confirmación nativa y se verifica la versión. Una propuesta anterior al cambio pierde validez.

La vista previa incluye la estimación del plan con las instrucciones de cada turno y una reserva de 1 024 tokens de respuesta por llamada. Los aportes de rondas posteriores se calculan al estar disponibles. Se revisa el límite antes de cada envío y al finalizar. Un turno en curso puede superar lo estimado. No se calculan precios ni equivalencias con la cuota de una suscripción.

El registro diario separa mediciones, estimaciones y reservas. Si el proceso pierde una respuesta, mantiene la reserva hasta el fin del día. El turno pertenece al día UTC del envío. Los intercambios, revisiones y síntesis se desglosan sin sumarlos dos veces. El registro se conserva en la configuración del proyecto y es independiente de las últimas 50 consultas. El cambio de día no recupera llamadas anteriores al despliegue, ni proporciona una serie histórica diaria. El futuro libro de consumo de Memory deberá cubrir esa persistencia a largo plazo.

### Avisos sobre la cuota de la suscripción

En **Agentes**, pulsa **Comprobar conexión** para ver las ventanas que informa cada proveedor, la fecha de lectura y la próxima renovación en hora local, cuando se conoce. La vista previa de **Nueva tarea** y la terminal también muestran la cuota y vuelven a solicitarla después de cada envío. El contador del proveedor puede incluir actividad de otras aplicaciones. El presupuesto diario del proyecto solo cuenta la actividad de NOUS.

| Cuota restante en una ventana | Aviso |
| --- | --- |
| Hasta el 20 % | Cuota baja |
| Hasta el 10 % | Cuota crítica |
| 0 % | Cuota agotada |

Cada intervalo se evalúa por separado. El crédito adicional se indica aparte. En Claude, si se informa el consumo del límite mensual adicional, se aplican los mismos umbrales a ese límite. Una señal de disponibilidad de créditos no informa de su cantidad. Los avisos se muestran dentro de NOUS al actualizar los datos. Tras 15 minutos o al vencer la ventana hay que renovar la lectura. **Sin datos** significa que se desconoce el consumo.

Después de verificar las sesiones puedes activar la actualización cada diez minutos en **Agentes**. Solo consulta los perfiles conectados. Se omite cuando la ventana está oculta o hay un diálogo abierto. Se desactiva al salir de la vista, cambiar de proyecto o cerrar NOUS.

Al enviar, el auxiliar vuelve a consultar la cuota del perfil. RN-033 mantiene en pausa los casos de cuota agotada, datos insuficientes, pago por uso o posible uso extra. Esta verificación no modifica la facturación del proveedor y no puede impedir que otra aplicación utilice la misma cuenta. Los requisitos de aislamiento de RF-NEXUS-020 siguen vigentes. Más detalles en la [bitácora del canal de texto](../poc/PoC-04-05-advisor.md).

### Desglose de consultas

En Historial, al desplegar una consulta se muestran los tokens de entrada, salida, caché leída, caché escrita y razonamiento por turno, agente y fase. Se suman entrada y salida una sola vez. El trabajo auxiliar ya está incluido. Cada guion indica una categoría sin dato, también en consultas guardadas antes de esta versión. El cero indica una medición explícita. Una consulta con algún turno sin confirmar o sin ambos contadores principales carece de total medido. La estimación local se presenta por separado.

El desglose opcional forma parte del mismo registro atómico y no requiere migración. La prueba de Electron en `tests/e2e/usage-history.spec.ts` usa dos proyectos y dos arranques en `nous_test`. Consulta tras reiniciar una Fusión sintética de cinco turnos con 134 tokens, incluidos 82 auxiliares. Comprueba el acceso desde el proyecto activo, el rechazo de una consulta IPC del proyecto inactivo y la recuperación de la vista al volver al original.

### Historial y consumo ante una interrupción

NOUS escribe el historial y el presupuesto de un mismo proyecto juntos en PostgreSQL. La reserva y el intento pendiente se confirman antes de entregar un turno al proceso auxiliar. Al recibir una respuesta, el consumo y el estado del turno se actualizan juntos. Las preguntas, el texto de la terminal y las respuestas siguen fuera de estas dos claves de configuración.

Si el proceso principal constata que no intentó entregar la petición, libera la reserva y retira el intento en una sola operación. Esto cubre la cancelación durante la búsqueda del ejecutable y el cambio de día mientras se registraba la reserva. Una entrega dudosa conserva el saldo reservado. El auxiliar carece de permiso para declarar por sí mismo que no hubo envío. Si se pierde la confirmación de PostgreSQL, el cierre no vuelve a escribir el estado de memoria ni repite la consulta. En un cierre normal, tras detener el auxiliar, NOUS espera hasta tres segundos adicionales para terminar el registro.

Las pruebas de integración en `tests/integration/memory.test.ts` verifican la reversión del lote, el aislamiento entre dos proyectos, la lectura del registro desde otro repositorio y el consumo de los seis modos con respuestas sintéticas. Se comprueban las mediciones por fase, incluido el trabajo auxiliar. Estas pruebas no certifican un reinicio forzado de Windows, el aislamiento de proveedores reales ni sus mediciones de cuota.

## Propuestas de cambios

El botón Revisar parche abre un revisor de texto con un proyecto activo. Admite un diff unificado de modificaciones a archivos de texto existentes, también código en carpetas como `auth/`, `[id]` o `(grupo)`. Quedan excluidos las claves y credenciales, `secrets/`, `node_modules` y los nombres que empiezan por punto. Tampoco admite los archivos de datos, ajustes o instrucciones que se llaman `auth`, `profile`, `agents`, `claude` o `codex`, o que están en una carpeta con ese nombre (`auth.json`, `AGENTS.md`, `agents/revisor.md`). También se puede abrir desde una respuesta de IA que contenga un diff. La usuaria selecciona por archivo o por bloque. Preparar selección reconstruye los bloques aceptados y ajusta su numeración. Al cerrar se descarta el texto. Solo se audita el número de bloques preparados y el proyecto.

La preparación carece de permisos para escribir o ejecutar el parche. El proyecto de la prueba en Electron conserva el mismo contenido tras aceptar un bloque y rechazar otro.

### Cotejo opcional con Git

Al marcar únicamente «Comparar con el último commit de Git», un diálogo nativo pide permiso para leer los objetos correspondientes a las rutas indicadas. Muestra la raíz registrada. La comparación usa los blobs originales del commit local sin consultar el índice ni el contenido de los archivos de trabajo. Se cotejan las líneas de contexto y eliminación en su posición exacta, y el prefijo de objeto antiguo si lo indica el diff. No se puede determinar a partir de un diff pegado en qué commit se escribió. Las líneas locales sin confirmar quedan fuera de la comparación.

El cotejo admite un máximo de ocho archivos normales de texto UTF-8 con salto final, hasta 256 KiB por archivo y 1 MiB en conjunto. Exige una raíz Git propia y excluye proyectos registrados superpuestos, repositorios enlazados, objetos compartidos mediante alternates, archivos marcados como ejecutables e inserciones sin contexto. Las comprobaciones de rutas y metadatos no son una garantía de aislamiento físico de toda la información interna de un repositorio manipulado. Usa esta opción en repositorios locales de confianza.

El proceso principal vincula durante diez minutos la última comparación a la ventana y su marco, al proyecto, al diff, al commit y a las huellas de los archivos. Al preparar vuelve a comprobar la base. Si detecta un conflicto, borra la selección y permite revisar de nuevo el texto original. El documento preparado para copiar es una instantánea. La comparación ni bloquea Git ni concede permiso de escritura. La prueba en `tests/e2e/patch-base.spec.ts` confirma el rechazo tras cambiar de commit incluso si el árbol de Git es idéntico.

### Comparación con la copia de trabajo

«Verificar también la copia local» añade una lectura opcional de los archivos indicados en la propuesta. El diálogo identifica la carpeta, las rutas y el alcance. Si cancelas, NOUS no abre los archivos. El permiso de Git por sí solo no permite esta lectura. Se conserva el límite de diez minutos. La comparación abarca todo el contenido de cada archivo y admite una conversión uniforme entre LF y CRLF. Si un archivo tiene otros cambios, el revisor se detiene y conserva el diff original.

La opción comprueba los patrones locales de `.gitignore` y `.git/info/exclude`, también para archivos versionados. Se exige que Git descarte la exclusión tanto distinguiendo mayúsculas como ignorándolas. Las reglas globales de la cuenta quedan fuera de este cotejo. Se rechazan los diagnósticos de la comprobación, los archivos de reglas de más de 64 KiB, las rutas con más de 16 componentes, los repositorios anidados, los enlaces detectados y los archivos con varios enlaces físicos. Los límites de tamaño se aplican también a la copia local.

Al preparar la selección, el proceso principal vuelve a comprobar la copia y compara la huella de los bytes locales. Incluso un cambio de finales de línea posterior al cotejo invalida la referencia. El proceso de interfaz recibe únicamente el identificador, el commit y el alcance del permiso. El texto local no se envía a agentes. La revisión de metadatos antes y después de la lectura no bloquea ediciones simultáneas ni garantiza una instantánea atómica en un repositorio manipulado. Al aceptar la lectura local, NOUS comprueba antes y después que el índice de las rutas seleccionadas coincide con HEAD, sin entradas en conflicto, omitidas ni marcadas para ignorar cambios. La revisión se interrumpe si se detectan bloqueos, una fusión, un rebase u otras operaciones Git en curso. La comparación exclusiva con HEAD no solicita leer el índice.

Las pruebas de `working-copy.test.ts`, `patch-base.test.ts` y `tests/e2e/patch-base.spec.ts` cubren cancelación, exclusiones, enlaces, cambios fuera del bloque, revocación de la referencia y conservación de los archivos locales en un proyecto sintético. El alcance de RF-PROJ-010 y RF-PROJ-014 sigue siendo parcial. El flujo de [copias externas](./Copias-de-cambios.md) dispone de autorización vinculada, registro y comprobación propia. La [escritura en el proyecto](./Aplicacion-de-cambios.md) requiere una segunda autorización y permite revisar el estado de cada archivo. La resolución de conflictos es manual.

## Memoria

En Historial, abrir una nota, desplegar Versiones anteriores y elegir Restaurar. La operación pide un motivo y genera una revisión nueva pendiente de aprobación. Las versiones anteriores se conservan. El sistema valida las huellas de contenido y rechaza duplicados activos normalizados. Se puede atender una sugerencia local de fecha de revisión después de aprobar contenido distinto varias veces. La decisión sigue en manos de la usuaria. Aprobar una nota no autoriza su envío. No se extraen conocimientos de consultas sin verificar.

## Evidencia reproducible

- RF-CORTEX-009, RF-CORTEX-011 y RF-CORTEX-014 en `src/app/main/services/project-budget.test.ts`.
- RF-PROJ-010 y RF-SENTINEL-022 en `src/app/main/services/patch-review.test.ts`.
- RF-MEMORY-007, RF-MEMORY-008 y RF-MEMORY-010 en `src/app/main/services/project-notes.test.ts`.
- `tests/e2e/budget.spec.ts` y `tests/e2e/terminal.spec.ts` comprueban la interacción sobre esquemas desechables de `nous_test`. Los proveedores permanecen deshabilitados durante las pruebas.
