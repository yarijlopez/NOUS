# Terminal Arctic en NOUS Studio

Incremento del 31 de diciembre de 2026 sobre M0. La petición de la usuaria añade Terminal a la navegación como octava vista y mantiene el panel inferior. Los documentos congelados conservan la especificación de siete vistas. Esta diferencia de alcance queda pendiente de conciliación formal.

## Probar la aplicación

Con el entorno de desarrollo aprovisionado, ejecutar `npm run dev`. En Proyectos, registrar una carpeta de confianza y seleccionarla. Abrir Terminal desde el lateral o pulsar Ctrl + J. Al abrir el módulo, Acoplar abajo devuelve a la última vista y conserva los procesos.

- En la bienvenida, `/ayuda` y `/skills` son acciones locales. Los atajos de herramientas rellenan el comando. Intro inicia una consola real en la carpeta del proyecto y ejecuta la línea indicada. A partir de entonces el intérprete recibe directamente las entradas.
- Las pestañas personales se ejecutan con los permisos de la cuenta de Windows. Se puede salir de la carpeta. El límite entre proyectos protege el estado de NOUS y las solicitudes de los agentes. Antes de cambiar de proyecto hay que cerrar las sesiones activas.
- Ctrl + Tab cambia de pestaña, Ctrl + F busca en la salida y Ctrl + I abre o cierra el asistente. Seleccionar texto y pulsar Analizar selección adjunta una copia solamente a esa pestaña. La vista de agentes muestra eventos de la ejecución en curso y permite cancelarla cuando proceda.
- Con una consola activa en el módulo, Dividir en columnas o Dividir en filas abre otra sesión del mismo intérprete en la raíz del proyecto. Puedes cambiar de orientación y volver a una sola vista conservando las dos pestañas. El panel inferior muestra solo la sesión elegida.
- El texto de la consola mantiene un contraste mínimo de 4,5:1 en los dos temas, también con los colores que elige cada programa (A11Y-03). Puede quedar por debajo el que un programa atenúa a propósito, como las sugerencias de PSReadLine: xterm.js solo le exige la mitad. Lo mide `tests/e2e/terminal-contrast.spec.ts` sobre los píxeles de la ventana.
- La vista previa reduce repeticiones y barras de progreso tras filtrar la selección. Indica las líneas omitidas y conserva la salida original en la consola mientras siga dentro de su historial.
- Agentes ofrece el diagnóstico de Codex y Claude Code con perfiles de NOUS. Una consulta solo sale del equipo cuando los perfiles y controles están disponibles y se confirma la vista previa. Los perfiles de desarrollo quedan excluidos. No se inicia facturación por API.
- Historial distingue ejecuciones, consultas y memoria manual. Conserva los estados y el consumo de las 50 consultas más recientes por proyecto. Las respuestas, preguntas y selecciones quedan fuera de ese registro. Una nota admite revisión, aprobación motivada, rechazo, archivo y vigencia en UTC. Los límites provisionales son 50 notas por proyecto y 12 versiones por nota. Solo «Nueva tarea» permite [adjuntar una nota vigente](./Memoria-en-consultas.md) con confirmación. Las notas siguen fuera del aprendizaje automático.
- Skills enumera los nombres de directorios con `SKILL.md` en `.agents/skills` del proyecto. El inventario carece de permisos de activación e instalación.

## Cierre e interrupción de sesiones

Si el proceso auxiliar deja de responder y se cierra su canal, la consola se marca como finalizada. La salida sigue disponible en la pestaña mientras permanezca abierta. El botón para abrir el mismo intérprete en otra pestaña prepara una entrada vacía. Las órdenes anteriores no se vuelven a ejecutar y la selección del asistente se queda en la pestaña original. Un cierre normal muestra el código de salida del intérprete.

El bloqueo de proyecto se mantiene hasta recibir la salida del proceso auxiliar, incluso si falló al abrir. Una recarga, la destrucción de la ventana o la caída del proceso de interfaz cancelan la apertura pendiente o cierran la sesión vinculada. Al recargar se conserva el proyecto seleccionado. El búfer de la consola se pierde.

Al cerrar NOUS con consolas abiertas, una consulta o una demostración en curso, un diálogo nativo indica qué se detendrá. La opción predeterminada es Cancelar. Si el proceso de la interfaz se cae, la ventana se vuelve a cargar sola. Si se cae de nuevo en menos de un minuto, NOUS pregunta antes de reintentarlo. Si falla al dibujar una vista, un mensaje permite volver a cargar NOUS en el Centro de control. Abrir NOUS cuando ya está en marcha trae su ventana al frente, también si estaba minimizada.

Windows saca los programas de Microsoft Store del Job de la sesión. Con el PowerShell 7 de la tienda, al cerrar la pestaña o NOUS terminan la consola y los programas que corren en ella. Los que tienen su propia ventana, visible u oculta (`Start-Process -WindowStyle Hidden`), siguen en marcha, como en Windows Terminal. Es una desviación de RF-TERMINAL-003 y RF-TERMINAL-011, aceptada por la usuaria (2027-01-01). Con los demás intérpretes y con PowerShell 7 instalado por MSI o Scoop, que NOUS prefiere si están, también se cierran esos programas.

## Límites por entrega

| Bloque | Evidencia y alcance |
|---|---|
| M0 | Revisión independiente y pruebas automatizadas de aislamiento, IPC, Git y demos. Sigue pendiente la comprobación entre cuentas de Windows de PoC-03 y la aceptación personal de la interfaz. |
| M1 | [Adaptadores de texto](../poc/PoC-04-05-advisor.md) y [copia local cifrada](../poc/Respaldo.md). Los seis planes de consulta se prueban con dobles. El presupuesto se estima antes de cada turno y se actualiza con el consumo reportado al terminar. Un turno en curso puede excederlo. |
| M2 | [ConPTY, sesiones y empaquetado de prueba](../poc/PoC-06-07-terminal.md). Historial interactivo de 10 000 líneas por sesión. Faltan el volcado del excedente, las políticas de retención y la recuperación de procesos tras un fallo. Los agentes de consulta carecen de herramientas de escritura. La confirmación nativa autoriza un envío concreto, sin facultad para aprobar cambios de código. |
| M3 | Comparación, intercambio de respuestas y síntesis limitados a texto. Automático escoge por disponibilidad. La memoria manual local queda separada de Evolution. [Graphify y METIS](../poc/PoC-08-09.md) siguen en evaluación. |
| Posterior | La prueba de Windows usa un directorio de aplicación. Quedan pendientes distribución firmada, actualizaciones, macOS, otros proveedores y administración del ciclo de vida de Skills. |

La conexión real requiere autenticación propia y pruebas de aislamiento por binario, versión, configuración y proyecto. El entorno de pruebas siempre bloquea proveedores reales. Para probar el flujo local ejecutar `npm run verify`, `npm run build`, `npm run test:integration` y `npm run test:e2e`. Las pruebas con PostgreSQL usan exclusivamente esquemas de `nous_test`. Las capturas en `out/capturas` usan un repositorio de prueba temporal y quedan fuera del control de versiones.
