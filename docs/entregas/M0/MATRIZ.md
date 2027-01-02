# M0 · Matriz de cobertura

Generada a partir de `npm run trace -- --json` (2026-12-10) y del resultado real de las ejecuciones del cierre:

- `npm run verify`: 229 unitarias.
- `npm run test:integration`: 16.
- E2E: 18.
- `npm run bench`: 2.

Todas pasan, sin ninguna omitida, contra `nous_test` en PostgreSQL 17.11.

### Aislamiento entre proyectos · 2026-12-31

La tabla incorpora la validación de RF-PROJ-001, RF-PROJ-002, RF-PROJ-003 y RF-MEMORY-002 en Windows. Pasaron las 29 pruebas de integración seleccionadas (`memory`, `git-service`, `project-isolation` y `project-paths`) y la E2E `project-picker.spec.ts` en Electron. Las cifras del 10 de diciembre corresponden al cierre histórico.

El registro compara la ruta canónica con la identidad guardada antes y después de consultar Git. Si ya apunta a otra carpeta, evita la consulta. Si cambia durante la detección y sigue cambiada al final, descarta la respuesta. Las pruebas usan *junctions* reales y un doble del detector para controlar esos instantes. Una sustitución temporal que se revierte entre ambas comprobaciones puede pasar inadvertida. Esta verificación local deja pendientes las pruebas de aislamiento de los agentes reales.

Estados:

- **Verificado:** pruebas ejecutadas que pasan y cubren los criterios del alcance de M0.
- **Parcialmente verificado.**
- **No ejecutado.**
- **No aplicable todavía.**

Los criterios que REQUIREMENTS asigna a una entrega posterior («Desde M1», «Desde M2»…) no cuentan para M0.

| Estado | Requisitos |
|---|---|
| Verificado | 44 |
| Parcialmente verificado | 24 |
| No ejecutado | 3 |
| Bloqueado | 0 |
| No aplicable todavía | 1 |

Total: 72 requisitos de M0, 56 de ellos con prueba. P1 verificables por prueba sin ninguna prueba: 0.

| Requisito | Prioridad | Verificación | Estado | Evidencia |
|---|---|---|---|---|
| RF-STUDIO-001 · Navegación principal de siete vistas | P1 | E2E | Verificado | E2E de navegación por las siete vistas. Corregida la carrera de OBS-M0-20 |
| RF-STUDIO-002 · Centro de control | P1 | E2E | Parcialmente verificado | C2 lo comprueba la demostración B en E2E: estados en vivo sin recargar. La tarea real (C1) es de M1 y aparece deshabilitada. Las pestañas de C3 se muestran con resultados simulados |
| RF-STUDIO-003 · Vista Proyectos | P1 | E2E | Verificado | Demostración A en E2E: proyectos desde PostgreSQL y Git bajo demanda sin bloquear |
| RF-STUDIO-005 · Vista Flujos de trabajo | P2 | E2E | Parcialmente verificado | La E2E de RN-021 recorre la vista y comprueba los seis modos marcados como simulación |
| RF-STUDIO-008 · Vista Configuración | P1 | E2E | Verificado | Las unitarias auditan el valor anterior y el nuevo, y rechazan y auditan con `E-POLICY` las claves de política. La demostración A comprueba la persistencia tras reiniciar |
| RF-STUDIO-009 · Proyecto activo y contexto visible | P1 | E2E | Parcialmente verificado | La demostración A comprueba que el proyecto activo persiste. Las unitarias descartan las respuestas tardías del proyecto anterior (revisión, hallazgo 2). Falta la E2E con dos proyectos de C1. El bloqueo por una ejecución activa (C2) no tiene E2E |
| RF-STUDIO-011 · Indicadores de estado del sistema | P2 | E2E | Parcialmente verificado | Unitaria del disco. Los componentes ausentes se ven como «no disponible» en la E2E de RN-021. `database-outage.spec.ts` simula el arranque tardío y la caída de PostgreSQL: cambia el indicador y NOUS se recupera sin reiniciarse. No se ha probado a detener el servicio real (C1) |
| RF-STUDIO-012 · Persistencia de preferencias de interfaz | P3 | E2E | Verificado | Lo comprueban la demostración A (tema y última vista tras reiniciar) y la integración. La terminal de C2 es de M2 |
| RF-PROJ-001 · Registro de un proyecto existente | P1 | E2E | Verificado | La integración y la demostración A cubren archivos y persistencia. Al simular la cancelación del selector nativo, la E2E comprueba que se conservan la lista persistida y el proyecto activo en pantalla |
| RF-PROJ-002 · Identidad y normalización de rutas en Windows | P1 | Integración | Verificado | PathGuard, registro de rutas de más de 260 caracteres en PostgreSQL, reapertura mediante una *junction* y detección de cambios de destino al consultar Git |
| RF-PROJ-003 · Detección del repositorio Git | P1 | Integración | Verificado | Integración con un repositorio Git real, de solo lectura y sin credenciales en los remotos. Los filtros del repositorio no se ejecutan, y la rama se redacta (OBS-M0-24) |
| RF-PROJ-006 · Sesiones e historiales independientes por proyecto | P1 | Integración | Verificado | Integración con dos proyectos en PostgreSQL |
| RF-PROJ-016 · Desregistro de proyectos | P2 | Integración | Verificado | Lo comprueban la integración y la E2E: confirmación nativa vinculada a la versión del proyecto, mismos archivos tras desregistrar y reactivación |
| RF-CORE-006 · Máquina de estados de ejecución | P1 | Unitaria | Verificado | Tabla de transiciones de §13.1 y §14.3 |
| RF-NEXUS-002 · Contrato común de adaptador | P1 | Integración | Parcialmente verificado | Contrato v1 y reglas de importación. El `utilityProcess` real se ejercita en la demostración B. La suite común con adaptadores reales es de M1 |
| RF-NEXUS-018 · Agente simulado | P1 | Integración | Verificado | Semilla reproducible (unitarias) y marca de simulación (E2E) |
| RF-MODE-001 · Selección de modo y participantes | P1 | Unitaria | Verificado | Plantillas de modos y participantes |
| RF-MEMORY-001 · Persistencia en PostgreSQL 17 con migraciones versionadas | P1 | Integración | Verificado | Integración: base vacía, reaplicación sin deriva, actualización y `EnvironmentGuard`. `nous_dev` migró de 0 a 3 en su primer arranque |
| RF-MEMORY-002 · Memoria por proyecto y aislamiento | P1 | Integración | Verificado | Dos proyectos simultáneos en `nous_test`. Se comprueban tareas, ejecuciones, listados, transiciones, recuentos y claves compartidas con el ámbito global. Las operaciones por proyecto rechazan la ausencia del identificador. El listado interno de recuperación conserva su alcance global |
| RF-SKILLS-001 · Skills de desarrollo frente a Skills administradas | P1 | Inspección | Verificado | Inspección: `npm run skills:check` |
| RF-SKILLS-015 · Skills de desarrollo de NOUS (tipo A) | P1 | Inspección | Verificado | Inspección: `npm run skills:check` (réplica generada y hashes) |
| RF-SENTINEL-001 · Protección de credenciales | P1 | Integración | Parcialmente verificado | PoC-03 automática, 19/19 sin fugas en argumentos, entornos ni registros. W1, W1b y W2 manuales siguen abiertos. No se ha escaneado la base tras una sesión |
| RF-SENTINEL-002 · Comunicación IPC segura | P1 | Integración | Verificado | Opciones de seguridad de todas las ventanas (E2E); rechazo y registro de IPC inválido |
| RF-SENTINEL-003 · Validación de entradas | P1 | Unitaria | Verificado | Gateway, remitente, esquemas, host de agentes |
| RF-SENTINEL-011 · Auditoría de operaciones | P1 | Integración | Verificado | La integración detecta una alteración hecha con privilegios de propietario. Sin secretos (unitarias). No se presenta como inalterable |
| RF-SENTINEL-015 · Gestión de registros | P1 | Integración | Verificado | JSONL con correlación, redacción y rotación |
| RF-SENTINEL-020 · Política de seguridad de contenido y ausencia de contenido remoto | P1 | Integración | Verificado | CSP de producción (unitaria y E2E) |
| RF-SENTINEL-022 · Detección y redacción de secretos | P1 | Unitaria | Verificado | Detección y redacción de formatos conocidos. Tasas del conjunto de `secret-detector.test.ts` (2027-01-01): 0 de 272 credenciales sin detectar y 0 falsas alarmas en 120 textos corrientes. No reconoce contraseñas sueltas en argumentos (`-pclave`, `--password clave`), entre etiquetas XML o en SQL (`PASSWORD 'clave'`), ni con nombres en español (`contraseña:`). Tampoco tokens de menos de 8 caracteres o de menos de 16 sin cifras, algunas frases de paso de tres palabras o más, ni valores como `$palabra` o que empiezan por `~` o `=` tras un igual. Sin cifras, tampoco `a.b`, el argumento de una llamada ni una palabra con más texto detrás |
| RF-STORAGE-001 · Rotación de registros | P1 | Integración | Verificado | Rotación por tamaño y día, con compresión |
| RF-STORAGE-006 · Control de temporales | P1 | Integración | Verificado | Temporales con clave, barrido y protección de los activos |
| RF-UX-001 · Sistema visual Arctic Glass | P1 | Inspección | Parcialmente verificado | Tokens portados y contraste calculado. Capturas de las 7 vistas en los dos temas en `out/capturas/`; falta la comparación de la usuaria con el prototipo |
| RF-UX-002 · Modo claro y oscuro | P2 | E2E | Verificado | E2E de cambio de tema |
| RF-UX-003 · Identidad visual por agente | P2 | Inspección | Parcialmente verificado | Colores por agente con contraste ≥ 4,5:1. Inspección visual de la usuaria pendiente |
| RF-UX-004 · Mapa neuronal: principios de representación | P2 | Inspección | Parcialmente verificado | Motor del mapa (unitarias). Inspección visual de la usuaria pendiente |
| RF-UX-005 · Mapa neuronal: fusión, mezcla y separación | P2 | E2E | Verificado | Demostración B en E2E: fusión, mezcla y separación con la identidad de cada red. Capturas `demo-b-*`; aprobación visual de la usuaria pendiente |
| RF-UX-006 · Mapa neuronal: interacción | P2 | E2E | Parcialmente verificado | Selección e inspección en el motor (unitarias); sin E2E de interacción |
| RF-UX-007 · Mapa neuronal para N agentes | P1 | E2E | Parcialmente verificado | Disposición para N agentes (unitarias), BM-04 con 2, 3, 5 y 8, y demostración B con 3 (E2E). Inspección visual de etiquetas con 2 y 5 pendiente |
| RF-UX-009 · Movimiento reducido | P1 | E2E | Verificado | E2E: sin bucle de cuadros (`data-running=false`) y estado legible |
| RF-UX-010 · Información progresiva y reducción de texto | P2 | Inspección | No ejecutado | Inspección de la usuaria pendiente |
| RF-UX-012 · Idioma español | P1 | Inspección | Verificado | Catálogo completo; la búsqueda de literales no encuentra textos de interfaz fuera de él (OBS-M0-09) |
| RF-UX-013 · Diseño adaptable y proporcional | P2 | E2E | No ejecutado | Sin prueba de tamaños de ventana ni de zoom |
| RF-UX-014 · Componente del mapa sin estado global | P2 | Unitaria | No ejecutado | El componente solo recibe props, pero no tiene prueba unitaria específica |
| RNF-PERF-001 · Tiempo de arranque | P2 | Benchmark | Parcialmente verificado | BM-01 con protocolo reproducible: usable en 0,69–1,04 s ([BENCHMARKS.md](BENCHMARKS.md)). Objetivo propuesto, pendiente de aprobación |
| RNF-PERF-002 · Respuesta de la interfaz | P1 | Benchmark | Parcialmente verificado | BM-02: tareas largas de 135 ms como máximo, ninguna al arrancar ni en reposo. Umbral propuesto, pendiente de aprobación |
| RNF-PERF-004 · Rendimiento del mapa neuronal | P2 | Benchmark | Verificado | BM-04: con el mapa oculto, 0 % en el arnés y lo mismo que en reposo en la aplicación (1,4–1,7 %). Pintado ≤ 6,4 ms. Tope de 31 ms por cuadro |
| RNF-RES-001 · RAM propia de NOUS | P2 | Benchmark | Parcialmente verificado | Conjunto de trabajo de 510–518 MB en reposo y 590–600 MB en la demostración. BM-07 formal al inicio de M1 |
| RNF-RES-003 · CPU en reposo | P2 | Benchmark | Parcialmente verificado | 1,4–1,7 % con el mapa en pausa u oculto y 0,2–0,3 % minimizada. Umbral propuesto, pendiente de aprobación |
| RNF-STOR-002 · Ubicaciones de escritura definidas | P1 | Inspección | Parcialmente verificado | Raíces por entorno, `logs\` y `tmp\` bajo la raíz; falta una inspección formal |
| RNF-SEC-001 · Configuración segura de Electron | P1 | Integración | Verificado | Protocolo, CSP, navegación, ventanas y API congelada |
| RNF-SEC-002 · Sin secretos en repositorio, base ni registros | P1 | Integración | Verificado | `secrets:check` en `npm run verify` y Gitleaks en CI y en local, ambos en verde |
| RNF-SEC-005 · PostgreSQL local con privilegios mínimos | P1 | Integración | Parcialmente verificado | Integración y auditoría: el rol de ejecución no crea bases, roles ni tablas (42501) y no cruza entornos. **Se conecta** a `postgres` y a dos bases ajenas por la concesión a `PUBLIC` de la instancia, aunque no lee datos (OBS-M0-05) |
| RNF-SEC-006 · Integridad de la auditoría | P1 | Integración | Parcialmente verificado | La integración detecta la manipulación y el arranque verifica la cadena (`composition-root.ts:262`). Falta una prueba que la inyecte y reinicie |
| RNF-PRIV-001 · Sin telemetría propia | P1 | Inspección | Verificado | Inspección y E2E sin red sin peticiones externas |
| RNF-PRIV-003 · Protección de los datos locales | P1 | Inspección | Parcialmente verificado | Secretos cifrados con DPAPI (PoC-03 automática). Casos de Windows abiertos; sin paquete de diagnóstico exportable en M0 |
| RNF-AVAIL-001 · Funciones locales sin conexión | P1 | E2E | Verificado | E2E sin red con `nous_test` disponible |
| RNF-MOD-001 · Modularidad y dirección de dependencias | P1 | Integración | Verificado | `tools/arch` sin ciclos ni importaciones prohibidas |
| RNF-PORT-001 · Windows 11 como plataforma inicial | P1 | E2E | Verificado | Las 18 E2E pasan en Windows 11 (build 26300), sin omitidas |
| RNF-PORT-002 · Preparación para macOS y Linux | P3 | Inspección | No aplicable todavía | Posterior al MVP |
| RNF-PORT-003 · Rutas largas, Unicode y espacios | P1 | Integración | Verificado | Rutas largas, Unicode y espacios en PathGuard y al registrar, desregistrar y reactivar un proyecto en PostgreSQL |
| RNF-ACC-001 · Conformidad de accesibilidad | P2 | E2E | Parcialmente verificado | Contraste ≥ 4,5:1 en ambos temas, ya también `warning` (OBS-M0-11) y el texto de la consola, salvo el que un programa atenúa. Foco, objetivos y tamaños en E2E. Sin analizador automático de accesibilidad (C1) |
| RNF-ACC-002 · Operación completa por teclado | P1 | E2E | Verificado | Vistas, preferencias y demostración completa solo con teclado (E2E) |
| RNF-ACC-003 · Equivalencia con movimiento reducido | P1 | E2E | Verificado | Las cuatro fases se anuncian en texto con movimiento reducido (E2E) |
| RNF-OBS-001 · Registros estructurados con correlación | P1 | Integración | Verificado | Registros JSONL con correlación |
| RNF-I18N-001 · Textos externalizados | P3 | Inspección | Verificado | Revisión de cierre: sin cadenas de interfaz en los componentes (OBS-M0-09) |
| RNF-MAINT-001 · Calidad estática del código | P1 | Integración | Verificado | TypeScript estricto, ESLint y Prettier en `npm run verify` |
| RNF-MAINT-002 · Decisiones documentadas y trazables | P2 | Inspección | Parcialmente verificado | DEC-M0-01 a DEC-M0-24 en `DECISIONES.md`. Las SC derivadas (OBS-M0-11) siguen pendientes |
| RNF-QUAL-001 · Requisitos P1 con prueba automatizada | P1 | Inspección | Verificado | `npm run trace -- --estricto`: 0 P1 sin prueba, y ninguna prueba omitida |
| RNF-QUAL-002 · Revisión antes de integrar | P1 | Inspección | Parcialmente verificado | Revisión independiente de Codex (GIT-07) ejecutada en siete rondas, sin aprobación. El bloqueante de la séptima está corregido, pero sin revisar: la octava ronda no se pudo ejecutar (OBS-M0-33). Ver ESTADO.md |
| RNF-TEST-001 · Estrategia de pruebas | P1 | Integración | Parcialmente verificado | Unitarias, integración, E2E y benchmark en el equipo de referencia. CI pendiente del primer *push* de la rama |
| RNF-TEST-002 · Proveedores simulados en CI | P1 | Inspección | Verificado | Solo el agente simulado; sin proveedores ni credenciales en las pruebas |
| RNF-TEST-003 · Pruebas de migraciones | P1 | Integración | Parcialmente verificado | Pasan en local contra PostgreSQL 17.11, y el guard detiene un destino ajeno antes de migrar (C2). La CI no tiene PostgreSQL y las omite (C1) |
| RNF-SEC-004 · Gestión de dependencias | P1 | Integración | Verificado | Versiones exactas y lockfile (unitaria); `npm audit` sin avisos en producción |

Las rutas de las pruebas de cada requisito se obtienen con `npm run trace -- --json`.
