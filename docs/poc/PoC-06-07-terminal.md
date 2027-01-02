# PoC-06 y PoC-07 · Terminal personal de Windows

**31 de diciembre de 2026.** El laboratorio aislado de Electron confirmó el funcionamiento de CMD, Windows PowerShell y Git Bash en desarrollo y en un ejecutable empaquetado. La prueba se limita al host de la terminal personal. Queda pendiente la validación completa de PoC-06 para agentes y del rendimiento de Studio.

## Entorno y método

- Windows 11 x64, compilación 26300. Electron 45.7.0, Node integrado 24.23.0, node-pty 1.1.0 y electron-builder 26.18.0.
- Aplicación desechable en `out/pty-poc/` del árbol de pruebas, con perfil y proyectos propios. Sin acceso a datos de NOUS, proveedores ni PostgreSQL. Se compilaron los puntos de entrada de `PtyHost` y del host real con un cliente de `MessagePortMain` en un proceso principal de laboratorio.
- Paquete Windows de directorio con ASAR y `asarUnpack: ['node_modules/node-pty/**']`. El instalador y la firma quedan fuera del experimento. `electron-fuses read` confirmó activadas la integridad de ASAR, la carga solo desde ASAR y el cifrado de cookies. Confirmó desactivados `RunAsNode`, `NODE_OPTIONS`, los argumentos de inspección y los privilegios extra de `file:`.
- El arnés parte de una carpeta vacía con espacios y una `ñ` en la ruta. Abre cada shell a 104 × 24, cambia a 136 × 29 al recibir la primera salida, envía una operación y comprueba el resultado, la ubicación y el tamaño. La shell de PowerShell verificó las columnas, CMD y Git Bash ambas dimensiones. PowerShell 7 se mostró como no disponible en las rutas admitidas.
- Tras cada cierre se comprobó la desaparición de los PID conocidos y se enumeró la carpeta del proyecto. Los informes locales de la prueba se generaron en `out/pty-poc/sandbox/{dev,packaged}/result.json`. Los artefactos desechables de `out/` quedan excluidos de Git.

## Resultados de PoC-07

Los tiempos miden el intervalo desde la solicitud hasta la respuesta del host con el PID. Cada celda recoge una ejecución, sin promedios. Se utilizó ConPTY con la DLL de node-pty. El Worker y el módulo nativo se cargaron desde una ruta física del paquete.

| Intérprete | Desarrollo | Empaquetado | Comprobación |
| --- | ---: | ---: | --- |
| CMD | 749 ms | 886 ms | 8.500 líneas, pausa y reanudación, cierre de la sesión con un proceso Node en curso |
| Windows PowerShell | 730 ms | 898 ms | Operación aritmética, ruta Unicode, columnas y salida voluntaria |
| Git Bash | 661 ms | 826 ms | Operación aritmética, ruta Unicode, tamaño comunicado por `stty` y salida voluntaria |

Las seis ejecuciones terminaron sin PID conocido superviviente y sin archivos nuevos en las carpetas de proyecto.

**Control de flujo.** La prueba de CMD produjo 764.338 unidades UTF-16 en 62 mensajes en desarrollo y 764.343 en 68 mensajes en el paquete. Al retener 150 ms los acuses de recibo se observaron ocho paquetes en vuelo en ambos casos. Tras liberarlos se recibió el marcador final del proceso. La salida se agrupa cada 12 ms, con un máximo de 16.384 unidades por paquete y 524.288 en espera. La recepción de un acuse no adelanta los lotes pequeños. Si el emisor desborda la cola pese a la pausa, el host avisa y cierra la sesión. BM-05 debe validar estos límites con el renderizado real de xterm.

**Aislamiento.** El puerto personal solo admite escritura, redimensionado, acuse y cierre. El host recibe el directorio validado de main y comprueba otra vez que siga siendo la misma carpeta canónica. El catálogo fija las ubicaciones y los argumentos. Las sesiones se abren sin cargar perfiles de inicio y CMD usa `/d`. El entorno se crea mediante `EnvBuilder`. El transporte en memoria elimina las cadenas de control OSC, DCS, SOS, PM y APC incluso entre fragmentos. De sus formas de 8 bits retira solo el carácter inicial, porque Windows PowerShell 5.1 las genera al mostrar texto UTF-8 y nunca las cierra. No hay captura persistente de salida ni entrega a agentes. El historial propio del intérprete depende de su configuración.

### Ensayo de carga en Studio

Con la aplicación compilada y el entorno de pruebas disponible, `npm run bench -- tests/bench/bm05.spec.ts` abre CMD en una carpeta temporal de `nous_test`. Node genera 100 MiB de texto con control de flujo. Durante la salida se abre y se cierra el buscador. El ensayo comprueba un marcador final, una operación posterior y el cierre de la consola. Solo guarda métricas en `out/benchmarks/bm-05.json`.

La memoria corresponde a la suma de conjuntos de trabajo que informa Electron. Se muestrea con pausas de 350 ms, por lo que puede omitir picos y no incluye todos los descendientes. El corte preventivo de 1300 MiB adicionales protege el ensayo y no fija el límite de aceptación. La latencia de búsqueda incluye el tiempo de Playwright. El marcador confirma que apareció el final, sin acreditar la entrega íntegra, la saturación de cada búfer ni el cumplimiento completo de BM-05.

## Recuperación en Studio

La prueba de Electron `tests/e2e/terminal-recovery.spec.ts` inicia CMD en un proyecto temporal de `nous_test`, comprueba que su proceso hijo de PowerShell está vivo y detiene únicamente el auxiliar de esa sesión mediante su referencia de Electron. Comprueba la desaparición del proceso observado, el aviso de desconexión en la terminal, la apertura voluntaria de otra pestaña sin repetición de comandos y el código de una salida normal. Una tercera sesión bloquea el cambio de proyecto hasta recargar la ventana. Las pruebas de IPC y preload simulan un arranque agotado, una revocación antes del primer mensaje, una entrega tardía y la separación entre puertos.

El alcance es el de las sesiones personales observadas en Windows. Sigue pendiente probar agentes reales, cierre abrupto de todo Studio y recuperación de procesos ajenos al Job Object.

## Resultados de PoC-06

Se ensayó el candidato A de ARCHITECTURE §19.5. Cada pestaña tiene su propio `utilityProcess`. Antes de crear ConPTY, Windows PowerShell del sistema ejecuta un script fijo sin perfiles que enlaza las API de Windows con `Add-Type`. El script no recibe contenido del proyecto ni del renderer. Crea un [Job Object de Windows](https://learn.microsoft.com/en-us/windows/win32/procthread/job-objects) anónimo con [terminación al cerrar el último identificador](https://learn.microsoft.com/en-us/windows/win32/api/winnt/ns-winnt-jobobject_basic_limit_information). Asigna el host al grupo y deja en él un único identificador no heredable. El auxiliar termina antes de lanzar el intérprete. Si Windows impide la asignación, la apertura falla de forma segura.

- En un proceso Node de prueba se creó un hijo desacoplado con temporizador. El hijo terminó al salir su padre protegido.
- Al cerrar las dos sesiones de CMD del laboratorio se verificó la desaparición de CMD y del proceso Node que mantenía activo. En ambas mediciones el host confirmó el cierre en 2 ms.
- Al salir el proceso principal con `app.exit` sin llamar a `dispose`, tampoco persistieron los dos PID observados.
- Al terminar forzosamente el proceso principal de prueba en desarrollo, la primera comprobación sin supervivientes de CMD y Node ocurrió a los 26 ms de observar la salida del principal.

## Límites y siguientes comprobaciones

1. La cobertura del árbol corresponde a los procesos observados. Falta completar los casos de PoC-06 con agentes, arranque mediante `start`, evasión, reutilización de PID, barrido al reiniciar y verificación continua. Los procesos que inicie un servicio externo por encargo de la shell pueden quedar fuera del Job. El mecanismo no constituye un sandbox.
2. El auxiliar requiere Windows PowerShell y permiso para `Add-Type`. Falta medir el impacto de varias sesiones concurrentes y equipos con políticas más restrictivas. El límite provisional es de ocho sesiones.
3. El laboratorio cubrió el enlace entre el host y el cliente del puerto. La entrega del puerto al renderer, el teclado, el portapapeles y la fluidez bajo carga requieren verificaciones en Studio. El historial y la captura con volcado comprimido, redacción, caducidad y retención de RF-TERMINAL-016 permanecen fuera de este experimento.
4. Las pruebas unitarias reproducibles se ejecutan con `npx vitest run src/modules/terminal src/shared/contracts/terminal`. Se superaron 12 pruebas de validación de mensajes, catálogo, rutas, exclusión de variables, filtrado y límites de flujo.
