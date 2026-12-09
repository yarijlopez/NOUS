# NOUS — Especificación de requisitos

> **Muchas mentes. Una inteligencia en evolución.**

| Campo | Valor |
|---|---|
| Documento | NOUS-REQ · Especificación formal de requisitos |
| Versión | 1.1 |
| Estado | **Aprobado y congelado.** Versión 1.0 aprobada expresamente por la usuaria mediante el prompt de la Fase 1.4; versión 1.1 aprobada expresamente por la usuaria el 2026-12-09. Cualquier cambio requiere una nueva versión (sección 1). Las pruebas de concepto, los benchmarks y las confirmaciones normativas pendientes siguen siendo condiciones de implementación. |
| Fase | 1.4 — Aprobación y congelamiento (versión 1.0); versión 1.1 por solicitudes de cambio aprobadas |
| Repositorio | `yarijlopez/NOUS` · rama `main` · preparado para distribución pública sin información privada (SC-05) |
| Ruta | `docs/REQUIREMENTS.md` |

---

## 1. Control de versión

| Versión | Fecha | Autoría | Estado | Cambios |
|---|---|---|---|---|
| 0.1 | 2026-12-08 | Redactado por Claude Code (Opus 5.5) bajo la dirección de la usuaria | Borrador para revisión | Versión inicial de la Fase 1.1. SHA-256 `7332D3F40CE258D0E67008B1D1CD0E0534F65F12DB931A38A43E411211245FD1` |
| 0.2 | 2026-12-08 | Redactado por Claude Code (Opus 5.5) bajo la dirección de la usuaria | Borrador revisado por la usuaria | Consolidación de la Fase 1.3 a partir de la auditoría funcional de la Fase 1.2. SHA-256 `56CF52B400BFE3B944221D0779ED6BF43A76F37E27B3762529BD76F95B0CDCB0` |
| **1.0** | 2026-12-08 | Redactado por Claude Code (Opus 5.5); **aprobado expresamente por la usuaria** mediante el prompt de la Fase 1.4 | **Aprobado y congelado** | Correcciones finales de la Fase 1.4 sobre la v0.2 revisada. Resumen a continuación |
| **1.1** | 2026-12-09 | Redactado por Claude Code (Opus 5.5); **aprobado expresamente por la usuaria** | **Aprobado y congelado** | Incorporación de las solicitudes de cambio aprobadas SC-01, SC-02, SC-04, SC-05 y SC-06 (ARCHITECTURE sección 28.3). Resumen a continuación |

**Cambios de la versión 1.1** (2026-12-09)

La usuaria aprobó las solicitudes de cambio registradas en ARCHITECTURE sección 28.3:

1. **Herramienta de build (SC-01).** DP-29 pasa a *Definida*: electron-vite para compilar y desarrollar, y electron-builder para empaquetar con los fusibles de Electron (PoC-01; ARCHITECTURE AD-23).
2. **Versiones (SC-02).** DP-18 pasa a *Definida* con la línea verificada en PoC-02 y fijada en el lockfile.
3. **Fallos internos (SC-04).** `E-CRASH` cubre también los fallos internos no previstos (sección 16.2). No se crea un código nuevo.
4. **Distribución pública (SC-05).** El repositorio se prepara para su distribución pública sin información privada (cabecera y secciones 14 y 21.1).
5. **Versiones públicas de dos originales (SC-06).** En el repositorio público, `docs/index.html` y `docs/NOETRA_Prompt_de_arranque` son versiones saneadas, sin información personal ni enlaces a otros proyectos. Los originales se conservan íntegros en el respaldo privado (RN-030 y sección 2.4). Registro: `docs/publicacion/PUBLICACION.md`.

No cambia ningún requisito funcional, identificador, diseño aprobado ni decisión de arquitectura. DP-01 (SC-03) y PoC-03 siguen abiertas.

**Cambios de la versión 1.0** (Fase 1.4)

La usuaria revisó la v0.2 y aprobó su alcance funcional, tecnologías, estructura, clasificación, criticidad, módulos y distribución del MVP, con estas correcciones finales:

1. **Criterio de cierre del MVP multiproveedor** (sección 24.4). El MVP solo se declara completo con al menos dos proveedores de IA reales y operativos, integrados por mecanismos oficialmente permitidos, que colaboran de forma efectiva en los seis modos verificados, con las políticas de seguridad cumplidas y evidencias verificables. La contingencia de la sección 24.2 solo permite continuar el desarrollo; sin un segundo proveedor, el producto se identifica como versión parcial o de desarrollo (RN-021).
2. **Optimización de tokens demostrada.** RNF-TOK-002 pasa a P1 en M3: Cortex debe demostrar una reducción neta de tokens sin degradación significativa de la calidad, con un protocolo y umbrales definidos antes de las evaluaciones definitivas, sin doble cómputo y sin equiparar tokens, coste y cuota (RF-CORTEX-011, RF-CORTEX-013, RF-CORTEX-014, RNF-TOK-001, BM-12).
3. **Seguridad verificable.** Antes de habilitar cada adaptador real se supera una suite de verificación del aislamiento con proyectos desechables, señuelos y credenciales ficticias (RF-NEXUS-020). Las simulaciones no demuestran el aislamiento real, un worktree, un proceso o un perfil no son un sandbox, y los controles fundamentales no se omiten por una aceptación genérica del riesgo (RF-SENTINEL-025).
4. **Máquina de estados y recuperación** (sección 13.1). Se contemplan los fallos de preparación, autenticación y presupuesto, los rechazos intermedios y finales, la interrupción en cualquier estado activo, la cancelación individual y de procesos compartidos, la detección de cambios parciales y la prevención de aplicaciones duplicadas. No se promete atomicidad entre PostgreSQL, Git y el sistema de archivos; el mecanismo se selecciona en ARCHITECTURE.md.
5. **Criterios de cierre por entrega** (secciones 18.2 y 18.4). Se distinguen criterios base, ampliaciones, PoC, benchmarks, funcionalidades no disponibles y requisitos críticos, y se resuelven los 17 casos de reglas vigentes antes que alguno de sus requisitos implementadores.
6. **Copias completas y restauración verificada** (RF-MEMORY-013, RF-MEMORY-014, DP-12), con separación de los datos de desarrollo, pruebas y uso cotidiano, y salvaguarda frente a pruebas destructivas (RF-MEMORY-001).
7. **Consistencia.** RF-STUDIO-008 ya no permite desactivar la aprobación obligatoria de acciones sensibles durante el MVP. Se conservan todos los identificadores y funcionalidades aprobadas, el diseño Arctic Glass y los cuatro originales.

Cada requisito modificado lo indica en su campo *Cambio en v1.0*. **El congelamiento no significa que las pruebas de concepto, los benchmarks ni las confirmaciones normativas pendientes se hayan superado**: siguen siendo condiciones de implementación (secciones 23 y 24).

**Cambios de la versión 0.2**

1. **Cinco campos de clasificación independientes:** prioridad de implementación, criticidad de seguridad, entrega prevista, estado de definición y método de verificación (sección 2.3). P1 significa ahora "bloquea el cierre de su entrega", y los requisitos posteriores al MVP tienen P2 como máximo.
2. **Reglas de negocio como invariantes.** No llevan prioridad ni entrega, sino la entrega desde la que están vigentes y los requisitos que las implementan. Los requisitos que repetían una regla se han consolidado en ella.
3. **Requisitos *Propuestos* de la v0.1.** Se aplica el resultado de la auditoría: 12 aprobados, 11 modificados, 6 consolidados y 2 pospuestos. No queda ninguno en estado *Propuesto*.
4. **27 identificadores consolidados** en sus absorbentes, sin perder capacidades. La correspondencia completa figura en el anexo B, y cada absorbente lo indica en su campo *Absorbe*.
5. **16 requisitos nuevos:**
   - el motor común de colaboración y sus cinco primitivas (RF-CORE-016 a RF-CORE-021);
   - la configuración aislada de los agentes (RF-NEXUS-020);
   - cinco controles de Sentinel (RF-SENTINEL-021 a RF-SENTINEL-025);
   - las dependencias en los worktrees (RF-PROJ-018);
   - tres reglas de negocio (RN-032 a RN-034).
6. **Corrección de las 25 dependencias hacia entregas posteriores** (anexo C). La auditoría comprueba ahora el orden de las entregas y solo admite referencias a entregas posteriores en el campo *Ampliación*.
7. **Decisiones.** DP-01 a DP-28 se actualizan con las decisiones de la Fase 1.3, y se añaden DP-29, DP-30 y DP-31. Todas se clasifican por su grado de cierre (sección 23).
8. **Integraciones** (DP-02, DP-28):
   - Codex mediante el App Server, como primer adaptador real;
   - Claude Code mediante la CLI oficial sin modificar, condicionado a su verificación;
   - METIS mediante ACP, como prueba de concepto.
9. **Seguridad** (sección 15):
   - aislamiento de la configuración de los agentes y entorno mínimo;
   - terminación segura de procesos en Windows;
   - protección del historial de los shells;
   - reglas sobre credenciales y gasto;
   - limitaciones técnicas declaradas.
10. **Arquitectura funcional simplificada:** Fusion y Council reutilizan el motor común de Core (secciones 9 y 13.6).
11. **MVP revisado:** M0 Fundación, M1 Inteligencia, M2 Colectivo y M3 Evolución (sección 24).
12. **Proceso de desarrollo** en una sección propia (sección 26).

**Política de cambios**

1. Los identificadores (`RF-*`, `RNF-*`, `RN-*`, `CU-*`, `DP-*`, `R-*`, `C-*`, `S-*`, `OBJ-*`, `BM-*`) son estables.
   - Un identificador retirado se marca como *Retirado* y no se reutiliza.
   - Un identificador consolidado se registra en el anexo B junto al requisito que lo absorbe, y tampoco se reutiliza.
2. Toda modificación posterior al congelamiento de la versión 1.0 requiere una nueva versión en esta tabla, con su justificación y la aprobación expresa de la usuaria.
3. Los cambios en decisiones aprobadas se registran primero en la sección 23 o en una ADR. Después se reflejan en los requisitos afectados.

---

## 2. Introducción

### 2.1 Propósito

Este documento establece los requisitos que gobiernan el desarrollo de NOUS: funcionales, no funcionales, reglas de negocio, flujos, integraciones, criterios de aceptación y trazabilidad.

Es la base para dos documentos posteriores, `ARCHITECTURE.md` y `DOMAIN_MODEL.md`, que no se crean en esta fase. También sirve para verificar cada entrega.

### 2.2 Audiencia

- La usuaria, propietaria y responsable de las decisiones del producto.
- Los agentes de desarrollo (Claude Code, Codex y, más adelante, METIS) cuando implementen o auditen NOUS.
- Cualquier revisor técnico autorizado.

### 2.3 Convenciones

**Identificadores**

| Prefijo | Significado |
|---|---|
| `RF-<MÓDULO>-NNN` | Requisito funcional. Módulos: STUDIO, UX, PROJ, CORE, NEXUS, MODE, CORTEX, FUSION, COUNCIL, MEMORY, EVO, SKILLS, TERMINAL, SENTINEL, STORAGE |
| `RNF-<CATEGORÍA>-NNN` | Requisito no funcional. Categorías: PERF, RES, STOR, TOK, SEC, PRIV, AVAIL, MAINT, MOD, PORT, ACC, OBS, REC, QUAL, TEST, I18N |
| `RN-NNN` | Regla de negocio (invariante) |
| `CU-NN` | Caso de uso |
| `OBJ-NN` | Objetivo del producto (sección 3.3) |
| `C-NN` | Contradicción entre fuentes (sección 2.5) |
| `DP-NN` | Decisión (sección 23) |
| `R-NN` | Riesgo (sección 20) |
| `S-NN` | Supuesto (sección 22) |
| `BM-NN` | Benchmark pendiente (sección 11.1) |

**Campos de clasificación**

Cada requisito tiene cinco campos de clasificación independientes:

| Campo en cada requisito | Nombre completo | Valores |
|---|---|---|
| **Prioridad** | Prioridad de implementación | P1 a P4. En las reglas de negocio: *No aplica (invariante)* |
| **Criticidad** | Criticidad de seguridad | Crítica, Relevante, No aplica |
| **Entrega** | Entrega prevista. En las reglas de negocio, **Vigente desde** | M0, M1, M2, M3, PM, con la marca opcional *(cond.)* |
| **Estado** | Estado de definición | Aprobado, Propuesto, Sujeto a PoC, Pendiente de benchmark |
| **Verificación** | Método de verificación | Unitaria, Integración, E2E, Inspección, Benchmark, Demostración |

Ninguno de estos campos se deduce de otro. Por ejemplo, un requisito P2 puede tener criticidad *Crítica*.

**Prioridad de implementación**

| Valor | Significado |
|---|---|
| **P1 — Bloqueante** | Bloquea el cierre de su entrega: la entrega no se da por terminada sin él. |
| **P2 — Alta** | Necesario para la experiencia prevista. Puede posponerse a la entrega siguiente con justificación y aprobación de la usuaria. |
| **P3 — Media** | Aporta valor significativo, pero no es imprescindible. |
| **P4 — Baja** | Deseable. |

Los requisitos posteriores al MVP (PM) tienen P2 como máximo. Las reglas de negocio no tienen prioridad: se cumplen siempre desde su entrega de vigencia.

**Criticidad de seguridad**

| Valor | Significado |
|---|---|
| **Crítica** | Su fallo puede comprometer credenciales, permitir acciones no autorizadas, modificar o perder trabajo de la usuaria, o exponer datos. Se verifica antes de cerrar su entrega, sea cual sea su prioridad (sección 18.2). |
| **Relevante** | Contribuye a la seguridad, la privacidad, el control del gasto o la integridad, pero su fallo no compromete por sí solo esos activos. |
| **No aplica** | Sin impacto directo en la seguridad. |

**Estado de definición**

| Valor | Significado |
|---|---|
| **Aprobado** | Se fundamenta en una decisión vigente y explícita de la usuaria: los prompts de las fases 1.1, 1.3 y 1.4, un paso previo aprobado o una recomendación de la Fase 1.2 aceptada en la Fase 1.3. |
| **Propuesto** | Lo deriva el analista para cumplir un objetivo aprobado. Requiere validación de la usuaria. |
| **Sujeto a PoC** | Depende del resultado de una prueba de concepto. |
| **Pendiente de benchmark** | El objetivo numérico solo se fijará tras medirlo en el equipo de referencia. Las cifras indicadas son candidatas, no garantías. |

**Entrega prevista** (clasificación del MVP en la sección 24)

| Código | Entrega |
|---|---|
| `M0` | Fundación |
| `M1` | Inteligencia: primer agente real |
| `M2` | Colectivo: varios agentes |
| `M3` | Evolución: los seis modos y el aprendizaje básico; cierre del MVP |
| `PM` | Posterior al MVP |

La marca *(cond.)* indica que el requisito entra en esa entrega solo si la PoC o la verificación correspondiente es satisfactoria.

**Campos opcionales**

| Campo | Uso |
|---|---|
| **Ampliación** | Capacidad del requisito que llega en una entrega posterior, con los requisitos que la habilitan. Los criterios que empiezan por "Desde M*n*" corresponden a la ampliación. Es la única forma admitida de referirse a requisitos de entregas posteriores: las dependencias de un requisito pertenecen siempre a su misma entrega o a una anterior. |
| **Absorbe** | Identificadores de la v0.1 consolidados en el requisito (anexo B). |
| **Cambio en v0.2** | Resumen de la modificación respecto de la v0.1. |
| **Cambio en v1.0** | Resumen de la corrección final de la Fase 1.4 respecto de la v0.2. |
| **Implementada por** | Solo en las reglas de negocio: requisitos que aplican el invariante. Un requisito que implementa una regla la cita y no repite su contenido. |

**Verificación**

| Método | Qué comprueba |
|---|---|
| **Unitaria** | Prueba Vitest |
| **Integración** | Prueba Vitest con PostgreSQL de prueba, procesos reales o proveedores simulados |
| **E2E** | Playwright sobre la aplicación Electron |
| **Inspección** | Revisión documentada de código, configuración o diseño |
| **Benchmark** | Medición reproducible en el equipo de referencia |
| **Demostración** | Recorrido manual guiado con evidencia (captura o registro) |

**Fuentes** (campo *Fuente* de cada requisito)

| Código | Fuente | Vigencia |
|---|---|---|
| `F1.4 §n` | Prompt de la Fase 1.4: correcciones finales y aprobación, sección *n* | **Decisión vigente; prevalece** |
| `F1.3 §n` | Prompt de la Fase 1.3, sección *n* | Decisión vigente, salvo donde F1.4 la precisa |
| `F1.1 §n` | Prompt de la Fase 1.1, sección *n* | Decisión vigente, salvo donde F1.3 la modifica expresamente |
| `F1.2 §n` | Informe de la Fase 1.2 (auditoría funcional), sección *n* | Vigente en las recomendaciones aceptadas en F1.3 |
| `P4.2` | Paso 4.2: migración de identidad y cierre de seguridad | Aprobado |
| `P5` | Paso 5: rutas largas de Windows | Aprobado |
| `P6` | Paso 6: diagnóstico de almacenamiento | Aprobado. Sus cifras son candidatas |
| `P7` | Paso 7: ecosistema de Agent Skills | Diseño aprobado en F1.1 §2 |
| `H-PA` | `docs/NOETRA_Prompt_de_arranque` | Histórico. Vale si no lo contradice una decisión vigente |
| `H-IDX` | `docs/index.html` | Histórico (prototipo) |
| `H-NM` | `docs/neural-map.js` | Histórico (prototipo) |
| `H-CSS` | `docs/studio.css` | Histórico (prototipo) |
| `README` | `README.md` | Vigente en funcionalidades. Su frase de cierre convive con el lema oficial como lema complementario (C-04) |
| `DOC-EXT` | Documentación oficial consultada en P7, F1.1, F1.2 y F1.3: estándar Agent Skills, Claude Code, Codex y su App Server, condiciones de Anthropic, Electron Forge y registro npm | Referencia técnica |
| `Analista` | Propuesta del redactor para cubrir un objetivo aprobado | Siempre con estado *Propuesto* |

### 2.4 Fuentes consultadas

Se inspeccionaron íntegramente las siguientes fuentes, sin modificarlas. Desde la versión 1.1, `docs/index.html` y `docs/NOETRA_Prompt_de_arranque` figuran con el hash de su versión pública saneada (SC-06); los originales, con el hash indicado entre paréntesis, se conservan íntegros en el respaldo privado:

| Fuente | SHA-256 | Contenido relevante |
|---|---|---|
| `docs/REQUIREMENTS.md` v0.1 | `7332D3F40CE258D0E67008B1D1CD0E0534F65F12DB931A38A43E411211245FD1` | Base de la v0.2: 296 requisitos y reglas, 31 casos de uso y 28 decisiones pendientes |
| `docs/REQUIREMENTS.md` v0.2 | `56CF52B400BFE3B944221D0779ED6BF43A76F37E27B3762529BD76F95B0CDCB0` | Versión revisada por la usuaria y base de la versión 1.0 |
| `docs/index.html` | `37DD2E3C054BD92F94747E215E7B17B81B5BE1559DF5EA3170C32B250845C1DB` (original: `66F31477F2BF12A7A0B3DC8DDA35AC7F3E91910AB752C7A509DA31CA6590005D`) | Prototipo POLYCORE de siete vistas: seis modos, ejecución simulada con estados, aprobación humana, panel de actividad en cuatro etapas, temas claro y oscuro, capa Arctic Glass, especialistas, Skills con conmutadores y preferencias |
| `docs/neural-map.js` | `02AB0B1DFBE1E2C94B93E86A386BC73791493D446CBBB3DD34A97AB7B36AE24C` | Mapa neuronal Canvas 2D con proyección 3D. Dos redes con centro fijo y 6 hubs × 24 nodos cada una. Rotación local de 60 s por vuelta. Ciclo de fusión de 12 s, esfera durante 4 s y retorno en 12 s. Además: zoom de 0,72 a 1,85, pausa, arrastre, inspección por clic y teclado, movimiento reducido, pausa fuera de vista y refresco limitado a unos 32 fps |
| `docs/studio.css` | `BBE55F1AC0FE00B3A9571C0F028E6E01F87EFEBE2D8DFD28E74D7A3CB401485C` | Ajustes Arctic Glass: tipografía, panel neuronal, leyenda (Claude ámbar, núcleo plateado, Codex azul), puntos de corte y movimiento reducido |
| `docs/NOETRA_Prompt_de_arranque` | `2336DD87E018CCC44E1343E6DD78A47A8E75E7C6D5B8CB32520C920135994748` (original: `A80EC324F25827BD85C74E01369DDAD1ABD0A6E32097F3DA057C21B8CD1C9316`) | Prompt histórico de POLYCORE. Stack, seguridad de Electron, registro de proyectos y orden de incrementos (Manual → segundo adaptador → Comparar, Fusión, Revisión cruzada, Automático y Consejo). Además: aprobación humana previa a modificar archivos, worktrees y Playwright |
| `README.md` | — | Visión y funcionalidades previstas de NOUS |
| `.claude/settings.json`, `.claude/settings.local.json`, `.codex/config.toml`, `.gitignore` | — | Configuración local de desarrollo. **No define políticas de ejecución de NOUS** (RN-016) |
| Informes P4.2 a P7 | — | Seguridad del entorno de desarrollo, rutas largas, almacenamiento (políticas candidatas) y Skills (11 Skills propias, fuente única y registro conceptual) |
| Informe de la Fase 1.2 | — | Auditoría funcional: los 31 requisitos *Propuestos*, las 28 decisiones, 25 dependencias hacia entregas posteriores, sobreingeniería, riesgos y 19 grupos de cambios para la v0.2 |
| Prompt de la Fase 1.3 | — | Decisiones técnicas DP-01 a DP-31, arquitectura simplificada, MVP revisado y requisitos de seguridad |
| Prompt de la Fase 1.4 | — | Aprobación de la v0.2 y correcciones finales: criterio multiproveedor, tokens, seguridad verificable, recuperación, cierre por entrega, copias y congelamiento |

### 2.5 Contradicciones detectadas y su resolución

| ID | Contradicción | Fuentes | Resolución |
|---|---|---|---|
| C-01 | Nombre del producto: NOETRA y POLYCORE frente a NOUS. El nombre antiguo aparece en el título, la marca, la etiqueta central del mapa y el texto copiado | H-PA, H-IDX, H-NM frente a F1.1 §1 | **NOUS.** Los archivos históricos no se modifican; la implementación usará exclusivamente NOUS |
| C-02 | Persistencia en SQLite frente a PostgreSQL 17 local | H-PA frente a F1.1 §5 | **PostgreSQL 17.** SQLite queda excluido como dependencia (RN-024) |
| C-03 | Coordinación exclusiva de Claude Code y Codex, con textos como "ambos agentes" o "los dos agentes" y un mapa de dos redes, frente a N agentes con METIS | H-PA, H-IDX, H-NM frente a F1.1 §6 | **N agentes sin límite en el núcleo** (RN-007), desde M0 (RF-UX-007). Los textos de dos agentes son históricos |
| C-04 | Lema del README ("Inteligencias independientes. Conocimiento colectivo. Evolución continua.") frente al lema oficial | README frente a F1.1 §1 | **El lema oficial es el principal.** El README se conserva sin cambios y su frase de cierre puede convivir como lema complementario (DP-14) |
| C-05 | Sin base de datos externa, con los datos bajo `userData`, frente a un servicio local de PostgreSQL 17 | H-PA frente a F1.1 §5 | **PostgreSQL 17 local.** Se mantiene la prohibición de Docker, WSL y servidores propios. El aprovisionamiento sigue DP-01 |
| C-06 | Uso opcional de shadcn/ui, que no figura entre las tecnologías aprobadas | H-PA frente a F1.1 §5 | **No se usa de forma automática** (DP-16). Pueden evaluarse aparte primitivas accesibles (RN-025) |
| C-07 | "Node.js 24 LTS" en el histórico frente a "Node.js" sin versión | H-PA frente a F1.1 §5 | **Línea Node.js 24** (DP-18). La versión instalada (24.19.0) es un supuesto (S-07) |
| C-08 | Identidad cromática de los agentes: ámbar y azul en el prompt y el mapa, frente a otros tonos en el CSS (Claude `#ffb195`, Codex `#a4f3e5`; capa base con Codex en verde) | H-PA, H-NM frente a H-CSS, H-IDX | **Un único token de identidad por agente** (RF-UX-003): Claude Code ámbar, Codex azul hielo y METIS lavanda `#B5A1FF`, siempre con icono y etiqueta (DP-09) |
| C-09 | Paleta base violeta (`#6658d8`, `#a99aff`) frente a Arctic Glass en azul hielo (`#94DFFF`, `#96deff`) | H-IDX frente a F1.1 §10 | **Arctic Glass.** La capa violeta es residual. Los dos tonos de azul hielo se consolidan en tokens (RF-UX-001) |
| C-10 | Modo Automático por palabras clave (expresión regular) frente a selección por capacidades | H-IDX frente a F1.1 §6–7 | La heurística es solo de demostración. Se aplica RF-MODE-003 |
| C-11 | Plugin claude-council frente al módulo NOUS Council | Entorno de desarrollo frente a F1.1 §7 | **Son independientes** (RN-015). El plugin se desactivó solo en NOUS (sección 2.7) |
| C-12 | Skills "compartidas por ambos agentes" con conmutador global, frente a compatibilidad por proveedor, activación por proyecto y la distinción entre tipos A y B | H-IDX frente a F1.1 §7 y P7 | **Se aplica RF-SKILLS** |
| C-13 | Preferencia de aprobación humana desactivable en la demostración, frente a la aprobación previa a cualquier modificación de archivos | H-IDX frente a H-PA y F1.1 §4 | **La aprobación es obligatoria en el MVP** (RN-002). Sin autoaprobación de acciones sensibles (DP-13) |
| C-14 | Historial que solo conserva la sesión simulada frente a memoria persistente | H-IDX frente a F1.1 §7 | **NOUS Memory** (RF-MEMORY) |
| C-15 | Especialistas con "asignación automática" fija frente a especializaciones configurables | H-IDX frente a F1.1 §6 | **Roles configurables** (RF-COUNCIL-002, RN-008) |
| C-16 | Dos instalaciones de PostgreSQL: el servicio 17 y un 18 portable | P6 frente a F1.1 §5 | **NOUS usa PostgreSQL 17.** El 18 portable permanece intacto (S-03) |
| C-17 | Permisos autónomos del entorno de desarrollo (`ask` vacío) frente a supervisión humana en tiempo de ejecución | P4.2/P6 frente a F1.1 §7 | **Son ámbitos distintos** (RN-016). Los agentes del producto no heredan la configuración de desarrollo (RF-NEXUS-020) |
| C-18 | Integración de Codex mediante el Codex SDK frente al App Server | F1.1 §5 frente a F1.3 §5 (DP-02) | **App Server como candidato principal**; el Codex SDK queda como alternativa. Ambos, sujetos a PoC (RF-NEXUS-016) |
| C-19 | Integración de Claude Code mediante el Claude Agent SDK frente a las condiciones de Anthropic sobre las credenciales de suscripción | F1.1 §5 frente a DOC-EXT y F1.3 §5 | **CLI oficial sin modificar como mecanismo prioritario.** El Agent SDK solo con clave de API, como alternativa opcional. Pendiente de confirmación normativa (DP-02, RF-NEXUS-015) |
| C-20 | Claude Code como primer agente real frente a Codex primero | H-PA y v0.1 frente a F1.3 §5 (DP-28) | **Codex, después Claude Code y después METIS** (DP-28) |
| C-21 | Auditoría encadenada presentada como garantía de integridad frente a procesos con los mismos privilegios | v0.1 frente a F1.2 §6 y F1.3 §5 (DP-19) | **Detecta manipulaciones, pero no es inalterable** frente a un proceso con los mismos privilegios (RF-SENTINEL-011) |
| C-22 | Aprobación previa de toda acción frente a no generar solicitudes innecesarias | v0.1 frente a F1.3 §5 (DP-13) | **Las acciones sensibles siempre requieren aprobación.** Las operaciones ordinarias que permite una política verificable no generan solicitudes (RF-SENTINEL-004, RF-CORE-012) |
| C-24 | Contingencia de M2 aceptada como criterio de salida frente al MVP multiproveedor | v0.2 frente a F1.4 §2 | **La contingencia solo permite continuar el desarrollo.** El MVP exige dos proveedores reales (sección 24.4) |
| C-25 | Aplicación de cambios "atómica" frente a la ausencia de un mecanismo verificable entre PostgreSQL, Git y el sistema de archivos | v0.2 frente a F1.4 §5 | **Sin promesa de atomicidad:** registro de intención, verificación, reconciliación y prevención de duplicados; el mecanismo se elige en ARCHITECTURE.md (sección 13.1, RF-PROJ-010) |
| C-26 | Modo degradado aceptado por la usuaria frente a controles que no pueden omitirse | v0.2 frente a F1.4 §4 | **Los controles fundamentales no se omiten:** si no pueden aplicarse, se bloquea la capacidad (RF-SENTINEL-025) |
| C-27 | Opción de desactivar la aprobación en la vista Configuración frente a DP-13 | v0.2 (RF-STUDIO-008) frente a F1.4 §8 | **Sin esa opción durante el MVP** (RF-STUDIO-008) |
| C-23 | Distribución del MVP de la v0.1 (Claude en M1, Graphify en M2, Evolution posterior al MVP) frente al MVP revisado | v0.1 frente a F1.3 §8 | **MVP revisado** (sección 24) |

No se encontraron contradicciones en los tiempos de fusión (12 s, 4 s y 12 s), en los principios del mapa neuronal ni en la seguridad de Electron. Estos elementos se conservan.

### 2.6 Relación con otros documentos

- `ARCHITECTURE.md` y `DOMAIN_MODEL.md` se elaborarán en fases posteriores (F1.1 §15). Deberán referenciar los identificadores de este documento.
- El diseño de Skills aprobado en P7 (11 Skills propias, `.agents/skills/` como fuente única, `.claude/skills/` como réplica generada, `skills.lock.json` y `tools/skills/`) se recoge en RF-SKILLS-015. Su implementación no forma parte de esta fase.
- El informe de la Fase 1.2 no forma parte del repositorio. Sus recomendaciones aceptadas en la Fase 1.3 se incorporan con la fuente `F1.2`.
- Este documento fija el comportamiento exigido y deja a `ARCHITECTURE.md` la selección de los mecanismos concretos; en particular, la aplicación y reconciliación de cambios (sección 13.1), las copias completas (RF-MEMORY-013) y la ubicación de los datos de uso cotidiano (RF-MEMORY-001).

### 2.7 Acciones de preparación realizadas en la Fase 1.1

- **Desactivación local de claude-council** (autorizada en F1.1 §2). Se creó `.claude/settings.local.json` con `"enabledPlugins": {"claude-council@hex-plugins": false}`, que es el mecanismo documentado por Claude Code. Por precedencia, la configuración local prevalece sobre la de usuario.
  - **Verificación:** `claude plugin list` muestra el plugin desactivado en NOUS y activo en otros directorios.
  - **Sin cambios globales:** los hashes de `~/.claude/settings.json`, `installed_plugins.json`, `known_marketplaces.json` y `~/.config/git/ignore` son idénticos antes y después.
  - **Fuera de Git:** el archivo está excluido por el `.gitignore` del proyecto.
  - **Efecto en las sesiones:** se aplica en las sesiones nuevas o tras `/reload-plugins`. En esta sesión el plugin no se ha utilizado.

### 2.8 Verificaciones de la Fase 1.3

Todas las verificaciones fueron de solo lectura. No se instaló nada, no se crearon bases de datos ni roles, no se realizaron pruebas de concepto y no se modificó la configuración de ningún agente.

**Documentación consultada**

- **Electron Forge 8.0.1:** el complemento de Vite pasa a ser estable y queda cubierto por el versionado semántico. Requiere Node.js 22.17.0 o posterior, y todos sus paquetes son solo ESM.
- **CLI de Claude Code:** opciones `--setting-sources`, `--settings`, `--strict-mcp-config`, `--mcp-config`, `--disable-slash-commands`, `--safe-mode` y `--bare`, y la variable `CLAUDE_CONFIG_DIR`, que cambia el directorio de configuración.
- **Codex:** `CODEX_HOME` es la raíz de su estado: configuración, autenticación, registros, sesiones y Skills. Admite anulaciones por invocación (`-c clave=valor`) y perfiles (`--profile`).

**Hallazgos para DP-30**

- `--bare` omite hooks, Skills, servidores MCP y `CLAUDE.md`, pero no lee credenciales OAuth. Por tanto, no sirve con la sesión de suscripción.
- No se encontró una opción documentada de Codex para desactivar plugins o servidores MCP en una sola invocación, salvo mediante su configuración.
- La redacción literal de la descripción de `CLAUDE_CONFIG_DIR` no pudo leerse completa.

Los tres puntos se resolverán en la PoC de DP-30.

---

## 3. Visión y propósito

### 3.1 Visión

NOUS es una aplicación de escritorio con enfoque local, especializada en la ingeniería de software colaborativa con múltiples agentes de IA. Permite que distintas inteligencias trabajen de cuatro formas:

- de forma individual;
- en paralelo;
- en colaboración;
- mediante procesos de razonamiento y validación cruzada.

Todo ello bajo supervisión humana, con trazabilidad completa y un uso medido de tokens y recursos locales.

### 3.2 Enfoque local: qué es local y qué no

| Ámbito | Dónde ocurre | Ejemplos |
|---|---|---|
| **Procesamiento local** | En el equipo de la usuaria | Orquestación (Core), ensamblado de contexto (Cortex), análisis estructural (Graphify), terminal, políticas (Sentinel), interfaz y visualización |
| **Persistencia local** | En el equipo de la usuaria | PostgreSQL 17 local, configuración, registros, cachés, copias de seguridad, worktrees y evidencias |
| **Inferencia externa** | En los servicios de cada proveedor | Modelos de Anthropic (Claude Code), OpenAI (Codex) y el proveedor que use METIS (pendiente, DP-03). Requiere conexión y la autenticación propia de cada proveedor |

El enfoque local **no** implica que los modelos se ejecuten sin conexión. Sí implica tres cosas:

- NOUS no depende de servidores propios ni de infraestructura en la nube para su funcionamiento.
- Los datos de NOUS residen en el equipo.
- Solo salen de él los datos necesarios para cada inferencia, de forma visible para la usuaria (RF-SENTINEL-017).

### 3.3 Objetivos del producto

| ID | Objetivo |
|---|---|
| OBJ-01 | Inteligencia colectiva |
| OBJ-02 | Orquestación multiagente |
| OBJ-03 | Ingeniería de software asistida por IA |
| OBJ-04 | Aprendizaje continuo |
| OBJ-05 | Optimización de tokens |
| OBJ-06 | Optimización de recursos locales |
| OBJ-07 | Memoria persistente |
| OBJ-08 | Especialización mediante Skills |
| OBJ-09 | Automatización controlada |
| OBJ-10 | Seguridad y trazabilidad |
| OBJ-11 | Facilidad de uso |

### 3.4 Principios rectores

1. **La persona decide.** Ningún agente aprueba en nombre de la usuaria (RN-027).
2. **Se mide antes de afirmar.** No se prometen ahorros sin una medición comparativa (RN-014).
3. **No se pierde trabajo.** NOUS nunca sobrescribe ni descarta cambios sin controles (RN-003).
4. **Capacidades heterogéneas.** Nada supone que todos los proveedores sean iguales (RN-009).
5. **Mínimo privilegio y fallo seguro** (RNF-SEC-003).
6. **Extensibilidad.** NOUS admite N agentes y nuevos modos sin modificar el núcleo (RF-NEXUS-002, RNF-MOD-002).
7. **Una instrucción no es un control.** Solo se declara garantizado lo que aplica un mecanismo técnico verificable (RN-032).
8. **Sin gasto implícito.** NOUS no activa facturación ni cambia por su cuenta a una API de pago (RN-033).

---

## 4. Alcance

**Dentro del alcance**

1. Aplicación de escritorio Electron para Windows 11 x64, con una única usuaria local por instalación (S-01).
2. Gestión de proyectos locales existentes, con repositorio Git o sin él, y sus ramas, worktrees, diffs, pruebas y evidencias.
3. Orquestación de N agentes mediante adaptadores y un contrato neutral. Agentes iniciales, en este orden (DP-28):
   - Codex, mediante el App Server (candidato principal);
   - Claude Code, mediante la CLI oficial sin modificar, sujeto a verificación técnica y normativa;
   - METIS (Hermes Agent mediante ACP), sujeto a PoC.
4. Seis modos de colaboración (Automático, Manual, Comparar, Fusión, Revisión cruzada y Consejo), construidos sobre un motor común (RF-CORE-016), y tres perfiles de recursos (Eco, Balanced y Deep).
5. Los módulos Studio, Core, Nexus, Cortex, Fusion, Council, Memory, Evolution, Skills, Terminal y Sentinel.
6. Persistencia local en la instancia oficial de PostgreSQL 17 (bases `nous_dev` y `nous_test`), con migraciones versionadas (Drizzle Kit), copias de seguridad verificables y restauración.
7. Terminal interactiva real (xterm.js, node-pty y ConPTY) con PowerShell, CMD y Git Bash.
8. Seguridad, auditoría, supervisión de recursos y degradación controlada.
9. Interfaz Arctic Glass en español, con modo claro y oscuro, accesibilidad y mapa neuronal para N agentes.
10. Ejecución de los agentes con una configuración aislada de la de desarrollo, verificada antes de cada ejecución real (RF-NEXUS-020).

## 5. Exclusiones

1. Reentrenar o ajustar los modelos de IA (RN-011).
2. Ejecutar modelos de IA localmente como requisito. Incorporar un proveedor local sería una ampliación vía Nexus, no prevista en el MVP.
3. Varias personas usuarias, colaboración en red, sincronización en la nube o servidores propios.
4. Docker, WSL o infraestructura de servidores como requisito (RN-023).
5. Next.js y SQLite como dependencias (RN-024).
6. macOS y Linux en la versión inicial. Se contemplan como compatibilidad futura (RNF-PORT-002).
7. Versiones web o móviles.
8. Gestionar la facturación, las suscripciones o las cuotas de los proveedores. NOUS solo informa del consumo observable y de los límites que el proveedor exponga.
9. Sustituir un IDE. NOUS se integra con los proyectos y no reemplaza al editor.
10. Publicar Skills en mercados públicos y distribuir NOUS públicamente. La licencia queda en DP-20.
11. Operaciones remotas (push, PR, publicación) sin aprobación explícita por operación (RN-004).
12. Diseño de la arquitectura y del modelo de dominio: corresponde a documentos posteriores.
13. Cambiar automáticamente a una API de pago, habilitar facturación adicional o contratar servicios (RN-033).
14. Usar credenciales de suscripción mediante el Claude Agent SDK sin respaldo normativo (DP-02).
15. Extraer, copiar, interceptar o gestionar directamente los tokens OAuth de los proveedores (RN-034).
16. Incorporar pgvector o bases de datos vectoriales externas sin evidencia de necesidad (DP-06).
17. Copiar `node_modules` u otras dependencias regenerables entre worktrees (DP-31).

---

## 6. Glosario

| Término | Definición |
|---|---|
| **Agente** | Inteligencia registrada en NOUS que ejecuta tareas mediante un adaptador; por ejemplo, Claude Code, Codex o METIS. Se identifica por un id estable y su identidad visual |
| **Proveedor** | Organización o servicio que aporta la inferencia o el entorno de un agente; por ejemplo, Anthropic, OpenAI o el proveedor de METIS |
| **Adaptador** | Componente de Nexus que traduce el contrato común de NOUS al SDK, la CLI o el protocolo de un agente |
| **Capacidad** | Función que un agente declara y NOUS verifica: streaming, cancelación, selección de modelo, tokens de caché, edición de archivos, Skills, MCP, etc. |
| **Sesión de agente** | Contexto conversacional vivo de un agente dentro de un proyecto |
| **Tarea** | Solicitud de la usuaria con proyecto, modo, perfil, participantes y criterios de éxito |
| **Ejecución** | Instancia de una tarea, con estados, eventos, resultados, consumo y evidencias. En el prototipo, *run* |
| **Paso** | Unidad planificada dentro de una ejecución, con dependencias |
| **Modo de colaboración** | Forma en que participan los agentes: Automático, Manual, Comparar, Fusión, Revisión cruzada o Consejo |
| **Perfil de recursos** | Eco, Balanced o Deep. Conjunto de presupuestos y parámetros independiente del modo |
| **Presupuesto** | Límite de tokens, tiempo, rondas o recursos, con umbrales blandos y duros |
| **Tokens de entrada / salida / caché** | Categorías de consumo que informa el proveedor. Caché incluye lectura y escritura cuando se exponen. Pueden existir también tokens de razonamiento |
| **Proyecto** | Carpeta local registrada en NOUS, con su repositorio Git si existe |
| **Worktree** | Copia de trabajo de Git aislada que NOUS usa para los cambios de una ejecución |
| **Evidencia** | Artefacto que respalda un resultado: diff, registro, salida de pruebas, captura, hash, etc. |
| **Propuesta** | Resultado de un participante antes de la síntesis o de la aprobación |
| **Síntesis** | Resultado de Fusión que integra propuestas con atribución a su origen |
| **Discrepancia** | Diferencia material entre propuestas o posiciones, clasificada y registrada |
| **Ronda** | Iteración acotada de una deliberación en Consejo, de una aclaración en Fusión o de un ciclo de revisión (RF-CORE-020) |
| **Contexto** | Información que se entrega a un agente para una tarea, ensamblada por Cortex |
| **Contexto diferencial** | Envío de solo los cambios respecto a un contexto ya entregado |
| **Conocimiento** | Elemento persistente de Memory (hecho, decisión, procedimiento) con procedencia, versión y vigencia |
| **Procedencia** | Origen verificable de un conocimiento: ejecución, agente, archivos con hash, commit y fecha |
| **Vigencia** | Periodo o condición en que un conocimiento se considera válido |
| **Memoria fijada** | Conocimiento protegido contra la retención automática y la eliminación |
| **Ejecución verificada** | Ejecución completada que cumple RN-012 |
| **Skill** | Paquete de instrucciones y recursos conforme al estándar Agent Skills (`SKILL.md`) |
| **Skill de desarrollo (tipo A)** | Skill que usan los agentes para desarrollar NOUS. Reside en el repositorio de NOUS |
| **Skill administrada (tipo B)** | Skill que NOUS gestiona en tiempo de ejecución para los proyectos de la usuaria. Reside fuera de las rutas que escanean los agentes |
| **Cuarentena** | Estado de una Skill o propuesta en revisión, sin efecto sobre los agentes |
| **Política** | Regla de Sentinel que determina qué puede hacer un agente o componente. Nunca la modifica un componente gestionado |
| **Aprobación humana** | Confirmación explícita de la usuaria en la interfaz. No puede delegarse en un agente |
| **Terminal personal** | Sesión de terminal que usa la usuaria. Es exclusivamente suya |
| **Proceso de agente** | Proceso que lanza un agente o NOUS en nombre de un agente, supervisado y sujeto a políticas |
| **Evento normalizado** | Evento de un agente traducido a la taxonomía común de Nexus |
| **Degradación controlada** | Funcionamiento reducido y explícito ante un fallo parcial |
| **MCP** | Model Context Protocol |
| **ACP** | Agent Client Protocol. Mecanismo candidato para integrar METIS |
| **Hermes Agent** | Agente de código abierto de Nous Research cuya integración se presenta como METIS |
| **METIS** | Identidad visible en NOUS de la integración de Hermes Agent |
| **Graphify** | Herramienta local de análisis estructural de código (CLI y MCP) |
| **ConPTY** | Pseudoconsola de Windows que usa node-pty |
| **Arctic Glass** | Sistema visual aprobado: minimalismo, glassmorphism y azul hielo |
| **Mapa neuronal** | Visualización 3D simulada de las redes de agentes y sus interacciones |
| **Simulación** | Ejecución o visualización de demostración que no invoca proveedores. Siempre se etiqueta (RN-021) |
| **Consejo / NOUS Council / claude-council** | Respectivamente: el modo de colaboración; el módulo de NOUS que lo implementa; y un plugin externo de Claude Code, ajeno a NOUS (RN-015) |
| **Fusión / NOUS Fusion / fusión visual** | Respectivamente: el modo; el módulo de NOUS que lo implementa; y la animación del mapa neuronal |
| **App Server de Codex** | Interfaz JSON-RPC sobre stdio con la que una aplicación cliente controla Codex: hilos, turnos, aprobaciones, interrupción, consumo y límites de cuota. Mecanismo candidato del adaptador de Codex (DP-02) |
| **CLI oficial** | Programa de línea de órdenes distribuido por el proveedor, usado sin modificar. Para Claude Code, el mecanismo prioritario del adaptador (DP-02) |
| **Motor común de colaboración** | Mecanismo único de Core que ejecuta los seis modos como plantillas (RF-CORE-016) |
| **Primitiva** | Operación reutilizable del motor común: ejecución independiente, intercambio de artefactos, revisión estructurada, rondas acotadas o síntesis (RF-CORE-017 a RF-CORE-021) |
| **Plantilla de modo** | Definición de un modo como combinación ordenada de primitivas, con sus participantes mínimos y sus límites (sección 13.6) |
| **Perfil aislado** | Directorio de configuración propio de NOUS para un agente, autenticado con el flujo oficial y sin heredar la configuración de desarrollo (RF-NEXUS-020) |
| **Configuración efectiva** | Configuración que un agente aplica realmente en una ejecución, tras combinar todas sus fuentes. NOUS la verifica antes de cada ejecución real |
| **Entorno mínimo** | Conjunto de variables de entorno, construido por lista blanca, con el que se lanza un proceso de agente (RF-SENTINEL-023) |
| **Modo degradado verificable** | Ejecución con capacidades reducidas de forma comprobable, declarada y aceptada expresamente por la usuaria cuando un control **no fundamental** no puede garantizarse. Nunca sustituye la protección de credenciales, el aislamiento entre proyectos ni la prevención de acciones no autorizadas (RF-SENTINEL-025) |
| **Control fundamental** | Protección de credenciales, aislamiento entre proyectos o prevención de acciones no autorizadas. No puede omitirse mediante una aceptación genérica del riesgo; si no puede aplicarse, la capacidad afectada se bloquea (RF-SENTINEL-025) |
| **Suite de verificación del aislamiento** | Pruebas que cada adaptador real debe superar antes de habilitarse, con proyectos desechables, archivos señuelo y credenciales ficticias (RF-NEXUS-020) |
| **MVP multiproveedor** | MVP completo según la sección 24.4: al menos dos proveedores de IA reales y operativos colaborando en los seis modos verificados. Sin él, el producto es una versión parcial o de desarrollo |
| **Criticidad de seguridad** | Campo de clasificación que indica el impacto en la seguridad de un requisito, independiente de su prioridad (sección 2.3) |
| **Ampliación** | Capacidad de un requisito que llega en una entrega posterior a la suya (sección 2.3) |
| **Invariante** | Regla de negocio que se cumple siempre desde su entrega de vigencia; no tiene prioridad de implementación |
| **Sello de corte** | Hash de la auditoría registrado en un momento dado, que permite verificar el tramo anterior tras una compactación (DP-19) |

---

## 7. Actores

| ID | Actor | Tipo | Descripción |
|---|---|---|---|
| ACT-01 | Usuaria | Persona | Propietaria y operadora única de la instalación. Registra proyectos, configura agentes y políticas, lanza tareas y aprueba o rechaza resultados |
| ACT-02 | Agente de IA | Sistema externo mediante adaptador | Claude Code, Codex, METIS o futuros agentes. Ejecuta pasos dentro de los límites de Sentinel |
| ACT-03 | Proveedor de inferencia | Servicio externo | Anthropic, OpenAI y el proveedor de METIS. Recibe el contexto necesario y devuelve resultados y consumo |
| ACT-04 | Sistema operativo y shells | Sistema local | Windows 11 (diálogos, DPAPI, procesos, ConPTY), PowerShell, CMD y Git Bash |
| ACT-05 | Git y GitHub | Sistema local y externo | Repositorios locales, worktrees y ramas; remoto privado solo bajo aprobación |
| ACT-06 | PostgreSQL 17 | Sistema local | Persistencia de NOUS |
| ACT-07 | Servidores MCP | Sistema local o externo | Herramientas expuestas a los agentes, autorizadas por Sentinel |
| ACT-08 | Graphify | Herramienta local | Análisis estructural de proyectos |
| ACT-09 | Planificador interno | Sistema (NOUS) | Ejecuta tareas de mantenimiento programadas: retención, copias, verificaciones de integridad |

---

## 8. Casos de uso

| ID | Caso de uso | Actor principal | Disparador | Resultado esperado | Requisitos principales |
|---|---|---|---|---|---|
| CU-01 | Registrar un proyecto existente | ACT-01 | Pulsar "Añadir proyecto" | Proyecto registrado o abierto si ya existía. Cancelar no cambia nada | RF-PROJ-001 a 005 |
| CU-02 | Abrir y cambiar de proyecto | ACT-01 | Elegir un proyecto | Contexto, historial y sesiones del proyecto elegido, aislados del resto | RF-STUDIO-009, RF-PROJ-006, RF-PROJ-007 |
| CU-03 | Configurar y diagnosticar un agente | ACT-01 | Vista Agentes | Estado de conexión, autenticación, capacidades y versión | RF-NEXUS-001, 003, 004, 006, 019, 020 |
| CU-04 | Ejecutar una tarea en modo Manual | ACT-01 | Elegir agente, describir la tarea y ejecutar | Resultado con eventos, consumo y evidencias | RF-MODE-004, RF-CORE-006 |
| CU-05 | Ejecutar en modo Automático | ACT-01 | Modo Automático y ejecutar | Agente elegido con justificación visible | RF-MODE-003, RF-CORTEX-010 |
| CU-06 | Comparar agentes | ACT-01 | Modo Comparar | Resultados independientes lado a lado, con métricas | RF-MODE-005, RF-CORE-017 |
| CU-07 | Fusionar propuestas | ACT-01 | Modo Fusión | Síntesis con atribución, discrepancias y verificación | RF-MODE-006, RF-CORE-017, RF-CORE-018, RF-CORE-021, RF-FUSION-003, 004, 006, 008 |
| CU-08 | Revisión cruzada | ACT-01 | Modo Revisión cruzada | Trabajo, hallazgos con severidad y resolución | RF-MODE-007, RF-CORE-019 |
| CU-09 | Deliberar en Consejo | ACT-01 | Modo Consejo | Recomendación, alternativas, desacuerdos y registro de decisión | RF-MODE-008, RF-COUNCIL-001, 002, 003, 005, 006, 008, RF-CORE-019, RF-CORE-020 |
| CU-10 | Cancelar una ejecución | ACT-01 | Pulsar "Cancelar" | Ejecución `cancelada` sin procesos huérfanos ni cambios aplicados | RF-CORE-008, RF-SENTINEL-021, RF-TERMINAL-011 |
| CU-11 | Revisar y aprobar cambios | ACT-01 | Resultado `esperando_aprobacion` | Cambios aplicados total o parcialmente, o rechazados, sin pérdida de trabajo | RF-PROJ-008 a 010, RN-002 |
| CU-12 | Consultar el historial y las evidencias | ACT-01 | Vista Historial | Detalle reproducible de la ejecución | RF-STUDIO-007, RF-PROJ-012 |
| CU-13 | Usar la terminal personal | ACT-01 | Abrir la terminal | Sesión interactiva en el directorio del proyecto | RF-TERMINAL-001 a 007 |
| CU-14 | Supervisar procesos de agentes | ACT-01 | Ejecución con comandos de agentes | Vista de solo lectura de comandos y procesos, con opción de cancelar | RF-TERMINAL-009 a 011 |
| CU-15 | Analizar la salida de la terminal con IA | ACT-01 | Seleccionar salida y "Analizar" | Análisis de un agente sobre la selección filtrada | RF-TERMINAL-012 a 014 |
| CU-16 | Instalar y revisar una Skill administrada | ACT-01 | Añadir Skill | Skill en cuarentena con informe estático, licencia y permisos | RF-SKILLS-004, 005, 008, 012 |
| CU-17 | Activar o desactivar una Skill | ACT-01 | Conmutador en la vista Skills | Skill activa o inactiva para un proyecto y agente compatibles | RF-SKILLS-009, 011 |
| CU-18 | Revisar una propuesta de Evolution | ACT-01 | Notificación de propuesta | Propuesta aprobada (pasa a cuarentena y evaluación), rechazada o pospuesta | RF-EVO-006, RF-EVO-007, RF-CORTEX-013, RN-006 |
| CU-19 | Gestionar la memoria | ACT-01 | Vista de memoria del proyecto | Consultar, fijar, invalidar o exportar con procedencia | RF-MEMORY-009, 012, 016 |
| CU-20 | Copia de seguridad y restauración | ACT-01 o ACT-09 | Programación o acción manual | Copia verificada o restauración comprobada | RF-MEMORY-013, 014 |
| CU-21 | Configurar perfil y presupuestos | ACT-01 | Configuración | Perfil y límites aplicados a las ejecuciones siguientes | RF-CORTEX-009, 012 |
| CU-22 | Consultar el consumo de tokens y recursos | ACT-01 | Historial o monitor | Consumo desglosado por categoría, agente y ejecución | RF-CORTEX-011, RF-SENTINEL-012 |
| CU-23 | Gestionar permisos por agente y proyecto | ACT-01 | Configuración de políticas | Política aplicada y auditada | RF-SENTINEL-004, 006, 025, RF-NEXUS-020 |
| CU-24 | Consultar la auditoría | ACT-01 | Vista de auditoría | Registro íntegro y filtrable | RF-SENTINEL-011 |
| CU-25 | Recuperarse tras un cierre inesperado | ACT-01 o ACT-09 | Reinicio de NOUS | Ejecuciones `interrumpida` presentadas para reanudar o cerrar, sin efectos duplicados | RF-CORE-009, RNF-REC-001 |
| CU-26 | Incorporar o desactivar un proveedor | ACT-01 | Vista Agentes | Agente disponible o desactivado, conservando el historial | RF-NEXUS-014 |
| CU-27 | Explorar el mapa neuronal | ACT-01 | Centro de control | Inspección, zoom, pausa y rotación accesibles | RF-UX-004 a 008 |
| CU-28 | Analizar la estructura del proyecto | ACT-01 o Cortex | Tarea que requiere estructura, o acción manual | Grafo estructural disponible como fuente de contexto | RF-CORTEX-002 |
| CU-29 | Gestionar el almacenamiento y la retención | ACT-01 o ACT-09 | Umbral o acción manual | Espacio recuperado sin afectar elementos protegidos | RF-STORAGE-001 a 008, RF-STORAGE-010, 011, RN-017 |
| CU-30 | Configurar apariencia y accesibilidad | ACT-01 | Configuración | Tema, movimiento y preferencias persistidos | RF-UX-002, RF-UX-009 |
| CU-31 | Resolver un conflicto con la rama base | ACT-01 | La base cambió durante la ejecución | Conflicto presentado y resuelto con aprobación, sin operaciones forzadas | RF-PROJ-014 |

---

## 9. Módulos funcionales

| Módulo | Responsabilidad | No es responsable de | Depende de |
|---|---|---|---|
| **NOUS Studio** | Interfaz principal: navegación, vistas, supervisión de agentes, visualización neuronal y configuración | Lógica de orquestación y acceso directo a datos o procesos (solo mediante IPC) | Core, Sentinel (IPC) |
| **NOUS Core** | Orquestación: tareas, planificación, asignación, dependencias, paralelismo, estados, eventos, cancelación y recuperación. Contiene el **motor común de colaboración** y sus primitivas, sobre las que se construyen los seis modos | Hablar con proveedores, que es tarea de Nexus | Nexus, Cortex, Memory, Sentinel |
| **NOUS Nexus** | Adaptadores de agentes, contrato neutral, capacidades, normalización de eventos y configuración aislada de los agentes | Decidir qué agente actúa, que es tarea de Core y Cortex | Sentinel |
| **NOUS Cortex** | Selección del contexto y gestión del consumo: ensamblado, presupuestos, perfiles, enrutamiento, registro del consumo y arnés único de evaluación A/B | Persistir conocimiento, que es tarea de Memory | Memory, Skills, Graphify |
| **NOUS Fusion** | Lógica propia del modo Fusión sobre el motor común: detección y resolución de discrepancias, verificación del resultado y selección del sintetizador | Ejecutar, intercambiar o sintetizar por su cuenta: usa las primitivas de Core | Core |
| **NOUS Council** | Lógica propia del modo Consejo sobre el motor común: definición de la deliberación, roles, fases, acuerdos y desacuerdos, recomendación y registro de la decisión | Revisar o acotar rondas por su cuenta: usa las primitivas de Core | Core, Memory |
| **NOUS Memory** | El conocimiento y su ciclo de vida: persistencia en PostgreSQL de proyectos, ejecuciones, decisiones y conocimiento; versiones, vigencia, copias y restauración | Decidir qué conocimiento es válido, que corresponde a la usuaria a partir de las propuestas de Evolution | PostgreSQL 17 |
| **NOUS Evolution** | Propuestas basadas en evidencias verificadas: procedimientos, invalidación de conocimiento y, después del MVP, Skills | Activar nada sin aprobación; reentrenar modelos; proponer cambios en las políticas de Sentinel | Memory, Cortex, Skills |
| **NOUS Skills** | Registro de las Skills (tipos A y B), sus versiones y su ciclo de vida | Conceder permisos, que es tarea de Sentinel | Sentinel, Nexus |
| **NOUS Terminal** | Terminal personal y supervisión de los procesos de agentes | Ejecutar acciones de agentes fuera de las políticas | Sentinel |
| **NOUS Sentinel** | Seguridad, permisos y políticas, auditoría, recursos, fallos, degradación y declaración de garantías. También supervisa el almacenamiento | — | Sistema operativo y PostgreSQL |

**Mecanismos compartidos** (F1.3 §7)

- Un único motor de colaboración en Core (RF-CORE-016 a RF-CORE-021). Los modos son plantillas.
- Un único arnés de evaluación A/B en Cortex (RF-CORTEX-013), que usan Evolution y Skills.
- Un único mecanismo de versionado para el conocimiento y las Skills (RF-MEMORY-007, RF-SKILLS-010).
- Una única retención configurable por categoría (RF-STORAGE-003), sujeta a RN-017.
- Un único detector de secretos (RF-SENTINEL-022).

No se introducen abstracciones genéricas sin un segundo uso real. Los requisitos `RF-STORAGE` (sección 10.14) se reparten entre Memory (retención y copias de los datos) y Sentinel (supervisión del disco, temporales y worktrees).

**Dirección de dependencias permitida** (RNF-MOD-001):

- Studio → (IPC) → Core → {Nexus, Cortex, Memory}.
- Fusion y Council se registran como plantillas en el motor común: dependen de Core, y Core no depende de ellos (RNF-MOD-002).
- Evolution depende de Memory, Cortex y Skills. Nunca modifica Sentinel.
- Sentinel es transversal y no depende de módulos funcionales.
- No se permiten ciclos.

---

## 10. Requisitos funcionales

Cada requisito sigue el formato de la sección 2.3. Los criterios de aceptación están numerados y deben poder verificarse con el método indicado.

### 10.1 NOUS Studio

#### RF-STUDIO-001 · Navegación principal de siete vistas
- **Descripción:** Studio ofrece siete vistas primarias: Centro de control, Proyectos, Agentes, Flujos de trabajo, Skills, Historial y Configuración. Se accede a ellas desde una barra lateral persistente que muestra la vista activa y una ruta de navegación.
- **Justificación:** Conserva la estructura aprobada del prototipo y una navegación sencilla.
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** F1.1 §10; H-IDX
- **Dependencias:** RF-UX-001
- **Trazabilidad:** OBJ-11 · CU-02
- **Criterios de aceptación:**
  1. Las siete vistas son accesibles desde la barra lateral con un solo clic o con el teclado.
  2. La vista activa se distingue visualmente y se anuncia a las tecnologías de asistencia (`aria-current`).
  3. Por debajo de 760 px de ancho, la barra lateral se pliega en un menú accesible (referencia: H-IDX).

#### RF-STUDIO-002 · Centro de control
- **Descripción:** El Centro de control reúne la creación de tareas con estos elementos: selector de modo, selector de perfil, selección de participantes cuando el modo lo requiera, contexto y ejecución con `Ctrl+Enter`. Muestra además el mapa neuronal, el estado de la ejecución actual, la actividad por etapas y los resultados en las pestañas Resumen, Respuestas y Detalles.
- **Justificación:** Es el punto principal de trabajo definido en el prototipo y en F1.1 §7 (Studio).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** F1.1 §7 (Studio), §10; H-IDX
- **Dependencias:** RF-MODE-001, RF-UX-004, RF-CORE-006
- **Trazabilidad:** OBJ-02, OBJ-11 · CU-04, CU-05, CU-06, CU-07, CU-08, CU-09
- **Criterios de aceptación:**
  1. El botón Ejecutar permanece deshabilitado sin descripción de tarea o con una ejecución en curso que bloquee el proyecto.
  2. La actividad refleja los estados de la ejecución (sección 13.1) y se actualiza con los eventos sin recargar la vista.
  3. Las pestañas muestran el resumen o la síntesis, las respuestas de cada participante y los detalles: solicitud, configuración, permisos y registro.

#### RF-STUDIO-003 · Vista Proyectos
- **Descripción:** La vista lista los proyectos registrados con su nombre, ruta, rama, estado Git resumido (limpio o con cambios) y número de ejecuciones. Permite registrar, abrir y desregistrar proyectos.
- **Justificación:** Es la gestión visual de proyectos requerida en F1.1 §7 y §9.
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** F1.1 §7, §9; H-IDX; H-PA
- **Dependencias:** RF-PROJ-001, RF-PROJ-003, RF-PROJ-016
- **Trazabilidad:** OBJ-11 · CU-01, CU-02
- **Criterios de aceptación:**
  1. Los proyectos provienen de PostgreSQL. Los datos de demostración se muestran separados y etiquetados.
  2. El estado Git se actualiza al abrir la vista y bajo demanda, sin bloquear la interfaz.

#### RF-STUDIO-004 · Vista Agentes y supervisión
- **Descripción:** La vista muestra los agentes registrados. Para cada uno incluye estado (sección 13.2), proveedor, adaptador y versión, capacidades verificadas, modelo cuando aplica, especialización configurada, permisos efectivos, sesiones activas y métricas recientes. Ofrece diagnóstico bajo demanda.
- **Justificación:** Cubre la supervisión de agentes requerida en F1.1 §7 (Studio) y §6.
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** F1.1 §6, §7; H-IDX
- **Dependencias:** RF-NEXUS-001, RF-NEXUS-003, RF-NEXUS-006, RF-NEXUS-013
- **Trazabilidad:** OBJ-02 · CU-03, CU-26
- **Criterios de aceptación:**
  1. Ningún texto de la vista presupone un número fijo de agentes.
  2. El diagnóstico informa por separado de la instalación, la autenticación, la versión y las capacidades. Si algo no puede comprobarse, lo indica.

#### RF-STUDIO-005 · Vista Flujos de trabajo
- **Descripción:** La vista describe los seis modos con su objetivo, los participantes requeridos y un esquema del flujo. Permite seleccionar un modo para la tarea siguiente.
- **Justificación:** Hace comprensibles los modos (F1.1 §8).
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** F1.1 §8, §10; H-IDX
- **Dependencias:** RF-MODE-001
- **Trazabilidad:** OBJ-11 · CU-04 a CU-09
- **Criterios de aceptación:**
  1. Los seis modos aparecen con descripciones sin referencias a un número fijo de agentes.
  2. Si hay una ejecución activa, seleccionar un modo no altera esa ejecución.

#### RF-STUDIO-006 · Vista Skills
- **Descripción:** La vista muestra el inventario de Skills por tipo (A o B), agente y proyecto. Para cada Skill indica estado del ciclo de vida, compatibilidad, versión, procedencia, licencia, permisos solicitados y concedidos, y resultado de evaluaciones. Permite las acciones de RF-SKILLS según el estado.
- **Justificación:** Es la administración de habilidades de F1.1 §7 (Skills).
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M3 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** F1.1 §7; H-IDX; P7
- **Dependencias:** RF-SKILLS-001, RF-SKILLS-002, RF-SKILLS-003
- **Trazabilidad:** OBJ-08 · CU-16, CU-17
- **Criterios de aceptación:**
  1. La vista distingue visualmente entre Skills de desarrollo y Skills administradas.
  2. Las acciones no permitidas en el estado actual (por ejemplo, activar una Skill en cuarentena) no se ofrecen.

#### RF-STUDIO-007 · Vista Historial
- **Descripción:** La vista lista las ejecuciones con filtros por proyecto, modo, agente, estado, perfil y fecha. Desde cada ejecución se accede a su detalle: participantes, eventos, resultados, consumo, evidencias, aprobaciones y auditoría.
- **Justificación:** Aporta trazabilidad (OBJ-10) y memoria (OBJ-07).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** F1.1 §7, §9; H-IDX
- **Dependencias:** RF-MEMORY-004, RF-CORE-014
- **Trazabilidad:** OBJ-07, OBJ-10 · CU-12
- **Criterios de aceptación:**
  1. Las ejecuciones simuladas se distinguen de las reales y se excluyen de las métricas (RN-021).
  2. El detalle de una ejecución completada muestra todos los elementos anteriores o indica que no están disponibles.

#### RF-STUDIO-008 · Vista Configuración
- **Descripción:** La vista agrupa la configuración de:
  - apariencia y accesibilidad;
  - perfiles y presupuestos;
  - agentes y proveedores;
  - políticas de Sentinel;
  - almacenamiento y retención;
  - copias de seguridad;
  - diagnóstico.

  Los cambios sensibles, como las políticas y la eliminación de datos, exigen confirmación y se auditan. Durante el MVP no existe ninguna opción para desactivar la aprobación obligatoria de las acciones sensibles (RN-002, DP-13).
- **Justificación:** Es la configuración que pide F1.1 §7 (Studio).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** F1.1 §7; H-IDX; F1.4 §8
- **Dependencias:** RF-SENTINEL-011
- **Ampliación:** M1 — edición de las políticas de Sentinel (RF-SENTINEL-019). En M0 la sección de políticas muestra la política por defecto en solo lectura.
- **Trazabilidad:** OBJ-10, OBJ-11 · CU-21, CU-23, CU-30
- **Cambio en v0.2:** La dependencia hacia RF-SENTINEL-019 (M1) se convierte en ampliación.
- **Cambio en v1.0:** Elimina la desactivación de la aprobación obligatoria durante el MVP (F1.4 §8).
- **Criterios de aceptación:**
  1. Cada cambio sensible genera un registro de auditoría con el valor anterior y el nuevo, sin secretos.
  2. Las preferencias persisten tras reiniciar NOUS.
  3. La vista no ofrece ninguna opción para desactivar la aprobación obligatoria de las acciones sensibles, y una petición equivalente por IPC se rechaza y se audita.

#### RF-STUDIO-009 · Proyecto activo y contexto visible
- **Descripción:** Studio muestra siempre el proyecto activo, la rama o worktree y el modo seleccionado. Cambiar de proyecto cambia todo el contexto visible: historial, sesiones, memoria y terminal.
- **Justificación:** Evita operar sobre un proyecto equivocado y refuerza el aislamiento (RN-013).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** F1.1 §9; H-IDX
- **Dependencias:** RF-PROJ-006
- **Trazabilidad:** OBJ-10, OBJ-11 · CU-02
- **Criterios de aceptación:**
  1. Tras cambiar al proyecto B, ninguna vista muestra datos del proyecto A (prueba E2E con dos proyectos).
  2. Si una ejecución activa impide el cambio, Studio lo informa y no lo realiza.

#### RF-STUDIO-010 · Aprobaciones pendientes y notificaciones
- **Descripción:** Studio reúne en una bandeja las aprobaciones pendientes de todos los proyectos: cambios, acciones sensibles y propuestas de Evolution o Skills. Emite notificaciones no bloqueantes del progreso y de los resultados. Cada tipo de aprobación aparece en la bandeja solo cuando existe la función que la genera.
- **Justificación:** Aplica la automatización controlada sin interrumpir constantemente a la usuaria.
- **Prioridad:** P2 · **Criticidad:** Relevante · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** Analista; F1.1 §4 (automatización controlada)
- **Dependencias:** RF-CORE-012
- **Trazabilidad:** OBJ-09, OBJ-11 · CU-11, CU-18
- **Cambio en v0.2:** Aprobado (F1.2); las aprobaciones de Evolution y Skills aparecen cuando existan esas funciones.
- **Criterios de aceptación:**
  1. Cada aprobación pendiente muestra el proyecto, la ejecución, la acción y el impacto, y enlaza al detalle.
  2. Ninguna aprobación caduca concediéndose sola. La que expira por tiempo queda *rechazada* o *pendiente*, según la política.

#### RF-STUDIO-011 · Indicadores de estado del sistema
- **Descripción:** Studio muestra indicadores compactos del estado del sistema, cada uno con acceso a su detalle. Se entregan de forma escalonada y solo muestran lo que ya existe:
  - **M0:** PostgreSQL y almacenamiento local;
  - **M1:** proveedores y presión de recursos (RAM y CPU);
  - **M2:** métricas internas: colas, latencias, errores por categoría y concurrencia.

  Las métricas internas se muestran dentro de la aplicación y no salen del equipo.
- **Justificación:** Hace visible el entorno local (prototipo: "Entorno local") y la degradación controlada.
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** H-IDX; F1.1 §7 (Sentinel); F1.2 §2
- **Dependencias:** RF-MEMORY-001
- **Ampliación:** M1 — proveedores y recursos (RF-NEXUS-006, RF-SENTINEL-012, RF-SENTINEL-016). M2 — métricas internas de colas, latencias y concurrencia (RF-CORE-013, RF-SENTINEL-013).
- **Absorbe:** RNF-OBS-002
- **Trazabilidad:** OBJ-06, OBJ-11 · CU-22
- **Cambio en v0.2:** Consolida RNF-OBS-002. Entrega escalonada que elimina dos dependencias hacia entregas posteriores.
- **Criterios de aceptación:**
  1. Si se detiene el servicio de PostgreSQL, el indicador cambia a estado degradado en el intervalo de sondeo configurado.
  2. Ningún indicador muestra un componente que no existe en la entrega en curso; los que faltan aparecen como "no disponible".
  3. Desde M2, las métricas internas se actualizan durante una ejecución de prueba.
  4. El sondeo de los indicadores respeta la frecuencia configurada, medida en BM-09.

#### RF-STUDIO-012 · Persistencia de preferencias de interfaz
- **Descripción:** Studio conserva entre sesiones el tema elegido (RF-UX-002), la vista, la visibilidad de los paneles, las preferencias de movimiento y la disposición del panel de la terminal. La restauración de las pestañas y sesiones de la terminal es un requisito aparte (RF-TERMINAL-018).
- **Justificación:** Facilidad de uso.
- **Prioridad:** P3 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** Analista; H-IDX
- **Dependencias:** RF-UX-002
- **Trazabilidad:** OBJ-11 · CU-30
- **Cambio en v0.2:** Asume la persistencia del tema que antes declaraba RF-UX-002 (consolidación parcial, F1.2).
- **Criterios de aceptación:**
  1. Tras cerrar y abrir NOUS, el tema y la última vista se restauran.
  2. Tras cerrar y abrir NOUS, el panel de la terminal conserva su tamaño y su visibilidad.

### 10.2 Gestión de proyectos

#### RF-PROJ-001 · Registro de un proyecto existente
- **Descripción:** La usuaria registra una carpeta local mediante el selector nativo. El nombre inicial es el de la carpeta y es editable. Se guardan el identificador, el nombre, la ruta canónica y la fecha de registro. Cancelar el selector no produce cambios.
- **Justificación:** Es la funcionalidad de entrada a NOUS.
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** F1.1 §9; H-PA
- **Dependencias:** RF-PROJ-002, RF-MEMORY-001
- **Trazabilidad:** OBJ-11 · CU-01
- **Criterios de aceptación:**
  1. Cancelar el selector deja la base de datos y la interfaz sin cambios.
  2. Registrar un proyecto no modifica ningún archivo de su carpeta.
  3. El proyecto registrado persiste tras reiniciar NOUS.

#### RF-PROJ-002 · Identidad y normalización de rutas en Windows
- **Descripción:** NOUS normaliza las rutas a su forma canónica (resolviendo enlaces simbólicos y junctions) y compara sin distinguir mayúsculas en Windows. Admite espacios, acentos, Unicode y rutas largas. Si la carpeta ya está registrada, abre el proyecto existente en lugar de duplicarlo.
- **Justificación:** Evita proyectos duplicados y errores de ruta.
- **Prioridad:** P1 · **Criticidad:** Relevante · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** H-PA; P5; F1.1 §1 (`LongPathsEnabled`)
- **Dependencias:** RNF-PORT-003
- **Trazabilidad:** OBJ-10 · CU-01
- **Criterios de aceptación:**
  1. `C:\Dev\Proyecto Á` y `c:\dev\proyecto á\` se resuelven al mismo proyecto.
  2. Una ruta de más de 260 caracteres se registra y se abre correctamente.
  3. Registrar dos veces la misma carpeta abre el proyecto existente y no crea un registro nuevo.

#### RF-PROJ-003 · Detección del repositorio Git
- **Descripción:** Al registrar o abrir un proyecto, NOUS detecta en modo de solo lectura:
  - la raíz del repositorio Git;
  - la rama actual y el commit `HEAD`;
  - los remotos;
  - el estado del árbol: limpio, modificado o con conflictos;
  - los worktrees existentes.
- **Justificación:** Es la base para ramas, worktrees y diffs (F1.1 §9).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §9
- **Dependencias:** RF-PROJ-001
- **Trazabilidad:** OBJ-03 · CU-01, CU-02
- **Criterios de aceptación:**
  1. Un proyecto sin Git se registra y se marca como "sin repositorio" (RF-PROJ-017).
  2. La detección no ejecuta comandos que modifiquen el repositorio (verificable con `git status` antes y después).

#### RF-PROJ-004 · Recuperación de la documentación del proyecto
- **Descripción:** NOUS identifica la documentación del proyecto y la registra por referencia (ruta y hash) como fuente de contexto:
  - `README*`;
  - `AGENTS.md` y `CLAUDE.md`;
  - `docs/`;
  - ADR y otros archivos configurables.
- **Justificación:** Es el contexto de calidad para Cortex (F1.1 §9).
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §9
- **Dependencias:** RF-PROJ-001
- **Trazabilidad:** OBJ-05, OBJ-07 · CU-02
- **Criterios de aceptación:**
  1. Los documentos se guardan como referencias. No se copia su contenido en la base, salvo los fragmentos cacheados según RF-CORTEX-008.
  2. Un cambio en un documento invalida su hash y su caché asociada.

#### RF-PROJ-005 · Detección de archivos y dependencias
- **Descripción:** NOUS detecta los manifiestos y lockfiles (por ejemplo, `package.json` y `package-lock.json`), los lenguajes y los comandos de prueba declarados, sin ejecutar instaladores ni scripts.
- **Justificación:** Permite planificar y verificar sin efectos secundarios.
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §9
- **Dependencias:** RF-PROJ-001
- **Trazabilidad:** OBJ-03 · CU-01
- **Criterios de aceptación:**
  1. La detección no crea, modifica ni elimina archivos del proyecto, ni lanza procesos de instalación.

#### RF-PROJ-006 · Sesiones e historiales independientes por proyecto
- **Descripción:** Cada proyecto tiene sus propias sesiones de agente, ejecuciones, memoria, terminales y configuración específica.
- **Justificación:** Evita la contaminación entre proyectos (F1.1 §7 Memory, §9).
- **Prioridad:** P1 · **Criticidad:** Relevante · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §9
- **Dependencias:** RF-MEMORY-002
- **Trazabilidad:** OBJ-07, OBJ-10 · CU-02
- **Criterios de aceptación:**
  1. Una prueba con dos proyectos verifica que ninguna consulta de historial, memoria o sesión del proyecto A devuelve datos del proyecto B.

#### RF-PROJ-007 · Proyectos simultáneos
- **Descripción:** Pueden estar abiertos varios proyectos y tener ejecuciones concurrentes, dentro de los límites de concurrencia y recursos de Sentinel.
- **Justificación:** Requerido por F1.1 §9.
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §9
- **Dependencias:** RF-CORE-005, RF-SENTINEL-013
- **Trazabilidad:** OBJ-02, OBJ-06 · CU-02
- **Criterios de aceptación:**
  1. Dos ejecuciones en proyectos distintos avanzan concurrentemente y sus eventos no se mezclan.
  2. Al superar el límite de concurrencia, la ejecución nueva queda `en_cola` con su motivo visible.

#### RF-PROJ-008 · Protección de los cambios pendientes
- **Descripción:** Antes de una ejecución con permisos de escritura, NOUS detecta los cambios sin confirmar, los archivos no rastreados y las operaciones Git en curso. En ese caso, NOUS:
  - no los sobrescribe;
  - trabaja desde un worktree creado a partir de un commit explícito;
  - o solicita una decisión a la usuaria.
- **Justificación:** NOUS no debe sobrescribir cambios ni perder trabajo (F1.1 §9).
- **Prioridad:** P1 · **Criticidad:** Crítica · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §9; H-PA
- **Dependencias:** RF-PROJ-003, RF-PROJ-009
- **Trazabilidad:** OBJ-10 · CU-11
- **Criterios de aceptación:**
  1. Con archivos modificados en el proyecto, una ejecución con escritura no altera esos archivos (comparación de hashes antes y después).
  2. Durante un merge o rebase en curso, NOUS bloquea las ejecuciones con escritura y lo explica.

#### RF-PROJ-009 · Worktrees por ejecución
- **Descripción:** Las ejecuciones que modifican código trabajan en un worktree aislado creado desde un commit base registrado. Los participantes que trabajan en paralelo tienen worktrees distintos. Ubicación (DP-05): fuera del repositorio, en `%LOCALAPPDATA%\NOUS\worktrees\`, separados por proyecto, ejecución y participante. NOUS elimina el worktree al integrar o descartar el trabajo, previa verificación de que no hay cambios sin integrar. Un worktree con cambios pendientes nunca se elimina sin una decisión explícita de la usuaria.
- **Justificación:** Aísla el trabajo y permite el paralelismo sin conflictos (H-PA, F1.1 §9).
- **Prioridad:** P1 · **Criticidad:** Relevante · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §9; H-PA; P6; F1.3 §5 (DP-05)
- **Dependencias:** RF-PROJ-003
- **Trazabilidad:** OBJ-03, OBJ-10 · CU-06, CU-07, CU-11
- **Cambio en v0.2:** Incorpora la ubicación decidida en DP-05.
- **Criterios de aceptación:**
  1. Dos participantes en Comparar escriben en worktrees distintos y ninguno altera el árbol principal.
  2. Ningún worktree con cambios sin integrar se elimina sin confirmación explícita.
  3. NOUS no copia `node_modules` ni dependencias regenerables a evidencias o copias de seguridad (P6).

#### RF-PROJ-010 · Diffs y aplicación controlada
- **Descripción:** NOUS presenta los cambios propuestos como diff por archivo y por bloque. La usuaria puede aceptar todo, aceptar por archivo o bloque, o rechazar. Solo se aplica lo aprobado, y únicamente si la base no ha cambiado o tras resolver según RF-PROJ-014. NOUS no promete atomicidad entre PostgreSQL, Git y el sistema de archivos. Cada aplicación:
  - tiene un identificador único que impide aplicarla dos veces;
  - registra su intención antes de tocar el proyecto: commit base, archivos afectados y hashes previos y esperados;
  - se verifica al terminar comparando los hashes;
  - si falla o se interrumpe, deja el proyecto identificado como en su estado previo, aplicado o parcial, y se presenta para reconciliar.

  El mecanismo concreto de aplicación y reconciliación se define en ARCHITECTURE.md.
- **Justificación:** Garantiza la aprobación humana de las modificaciones (RN-002).
- **Prioridad:** P1 · **Criticidad:** Crítica · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** F1.1 §9; H-PA; F1.4 §5
- **Dependencias:** RF-PROJ-009, RF-CORE-012
- **Trazabilidad:** OBJ-03, OBJ-09 · CU-11
- **Cambio en v1.0:** Sin promesa de atomicidad: registro de intención, verificación, reconciliación y prevención de aplicaciones duplicadas (F1.4 §5).
- **Criterios de aceptación:**
  1. Si se rechaza el diff completo, el proyecto queda idéntico al estado previo.
  2. Si se acepta un subconjunto, solo cambian los bloques aprobados.
  3. La aplicación queda auditada con el commit base, el hash del diff y la decisión.
  4. Una inyección de fallo en mitad de una aplicación deja un estado que NOUS identifica como parcial al reiniciar, con la lista de archivos afectados, y no se reaplica automáticamente.
  5. Repetir la orden de una aplicación ya completada no modifica el proyecto.

#### RF-PROJ-011 · Ejecución de pruebas con evidencias
- **Descripción:** NOUS ejecuta, previa aprobación o según la política del proyecto, los comandos de prueba en el worktree correspondiente y captura los resultados como evidencias: salida filtrada, código de salida, duración y resumen. Las dependencias que necesiten las pruebas se preparan según RF-PROJ-018.
- **Justificación:** Permite que los resultados sean verificables (F1.1 §7 Fusion, §9).
- **Prioridad:** P1 · **Criticidad:** Relevante · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §9
- **Dependencias:** RF-PROJ-005, RF-PROJ-018, RF-SENTINEL-004, RF-TERMINAL-009
- **Trazabilidad:** OBJ-03, OBJ-10 · CU-11
- **Criterios de aceptación:**
  1. Las pruebas se ejecutan en el worktree de la ejecución, nunca en el árbol principal, salvo que la usuaria lo apruebe expresamente.
  2. La evidencia de pruebas queda vinculada a la ejecución y al commit evaluado.

#### RF-PROJ-012 · Evidencias de ejecución
- **Descripción:** Cada ejecución conserva sus evidencias como artefactos con hash, tipo, origen y retención: diffs, registros, resultados de pruebas, capturas y hallazgos. Se almacenan por referencia o comprimidos según RF-STORAGE.
- **Justificación:** Sustenta la trazabilidad y los resultados verificables.
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §9
- **Dependencias:** RF-MEMORY-004, RF-STORAGE-005
- **Trazabilidad:** OBJ-10 · CU-12
- **Criterios de aceptación:**
  1. Una evidencia alterada después de su registro se detecta por discrepancia de hash.
  2. Las evidencias no contienen secretos detectables (RF-SENTINEL-001).

#### RF-PROJ-013 · Revisión de código integrada
- **Descripción:** Los hallazgos de revisión, ya sean de agentes o manuales, se vinculan a un archivo, un rango de líneas y un commit. Cada hallazgo tiene severidad, evidencia, autor y un estado: abierto, aceptado, corregido o descartado.
- **Justificación:** Soporta la Revisión cruzada y la auditoría de código (F1.1 §6, §9).
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M3 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** F1.1 §9
- **Dependencias:** RF-PROJ-010
- **Trazabilidad:** OBJ-03 · CU-08
- **Criterios de aceptación:**
  1. Cada hallazgo muestra su autor (agente o usuaria) y no puede cerrarse sin un estado final.

#### RF-PROJ-014 · Recuperación ante conflictos
- **Descripción:** Si la rama base avanzó durante la ejecución, NOUS lo detecta antes de aplicar. Propone una integración, que solo se realiza con aprobación, y presenta los conflictos para resolverlos. Nunca usa operaciones forzadas.
- **Justificación:** Requerido por F1.1 §9: no fusionar cambios incompatibles sin controles.
- **Prioridad:** P1 · **Criticidad:** Crítica · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §9
- **Dependencias:** RF-PROJ-010, RN-003
- **Trazabilidad:** OBJ-10 · CU-31
- **Criterios de aceptación:**
  1. Con conflictos, la ejecución pasa a `esperando_aprobacion` con el detalle de los archivos en conflicto, y el árbol principal no se modifica.
  2. Ningún flujo de NOUS ejecuta `push --force`, `reset --hard` ni `clean` sin una confirmación explícita específica.

#### RF-PROJ-015 · Ramas de trabajo
- **Descripción:** NOUS puede crear ramas de trabajo con una convención configurable para integrar resultados aprobados. Las operaciones remotas (push, PR) exigen aprobación explícita por operación.
- **Justificación:** Requerido por F1.1 §9 y RN-004.
- **Prioridad:** P2 · **Criticidad:** Relevante · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §9
- **Dependencias:** RF-PROJ-009
- **Trazabilidad:** OBJ-03, OBJ-09 · CU-11
- **Criterios de aceptación:**
  1. Ninguna operación remota se ejecuta sin un registro de aprobación asociado.

#### RF-PROJ-016 · Desregistro de proyectos
- **Descripción:** Desregistrar un proyecto lo retira de la lista de NOUS sin tocar sus archivos. En M0, el desregistro conserva todos los datos de NOUS asociados, que se recuperan si la carpeta se vuelve a registrar. Desde M3, la usuaria puede además exportarlos (RF-MEMORY-012) o eliminarlos a petición. La eliminación respeta RN-017, deja en la auditoría solo los metadatos mínimos, sin contenido (DP-19), e informa de lo que se conserva y por qué.
- **Justificación:** Ofrece un control completo del ciclo de vida.
- **Prioridad:** P2 · **Criticidad:** Relevante · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** Analista; F1.1 §7 (Memory); F1.2 §2
- **Dependencias:** RF-PROJ-001, RF-MEMORY-002
- **Ampliación:** M3 — exportación (RF-MEMORY-012) y eliminación a petición con la retención aplicada (RF-STORAGE-003).
- **Absorbe:** RNF-PRIV-004
- **Trazabilidad:** OBJ-07, OBJ-10 · CU-01, CU-19
- **Cambio en v0.2:** Modificado (F1.2): desregistro simple en M0; exportación y eliminación en M3. Consolida RNF-PRIV-004.
- **Criterios de aceptación:**
  1. Tras desregistrar, la carpeta del proyecto tiene exactamente los mismos archivos y hashes que antes.
  2. Al volver a registrar la misma carpeta, su historial reaparece.
  3. Desde M3, tras una eliminación a petición, las consultas del proyecto no devuelven datos, salvo los conservados que se hayan declarado.
  4. La auditoría de una eliminación contiene solo metadatos (fecha, proyecto y categorías eliminadas), sin contenido.

#### RF-PROJ-017 · Proyectos sin repositorio Git
- **Descripción:** Los proyectos sin Git admiten los modos que no modifican archivos (análisis y recomendaciones). Las ejecuciones con escritura requieren inicializar un repositorio, lo que solo se hace con aprobación.
- **Justificación:** Sin Git no hay worktrees ni diffs seguros.
- **Prioridad:** P3 · **Criticidad:** Crítica · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** Analista; F1.1 §9
- **Dependencias:** RF-PROJ-003
- **Trazabilidad:** OBJ-10 · CU-01
- **Cambio en v0.2:** Aprobado y marcado como requisito crítico de seguridad (F1.2).
- **Criterios de aceptación:**
  1. En un proyecto sin Git, una ejecución con escritura no se inicia y explica cómo habilitarla.

#### RF-PROJ-018 · Dependencias en los worktrees
- **Descripción:** Los worktrees no reciben copias indiscriminadas de `node_modules` ni de otras dependencias regenerables. Cuando una verificación necesita dependencias, NOUS:
  - las instala solo cuando hacen falta, a partir del lockfile y con versiones fijadas;
  - trata los scripts de instalación como código ejecutable, sujeto a las políticas de Sentinel y a aprobación (RF-SENTINEL-004);
  - ejecuta primero las pruebas sobre el resultado elegido o sintetizado, y solo después, si la usuaria lo pide, sobre las demás propuestas;
  - registra qué se instaló, con qué comando, desde qué lockfile y qué artefactos se generaron.

  Nunca elimina trabajo pendiente para liberar espacio (RN-017).
- **Justificación:** DP-31. Las pruebas en worktrees necesitan dependencias; copiarlas o instalarlas sin control multiplica el disco y ejecuta código de terceros (F1.2 §5).
- **Prioridad:** P1 · **Criticidad:** Crítica · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.3 §6 (DP-31); F1.2 §5
- **Dependencias:** RF-PROJ-005, RF-PROJ-009, RF-SENTINEL-004, RN-017
- **Trazabilidad:** OBJ-03, OBJ-06, OBJ-10 · CU-07, CU-11
- **Criterios de aceptación:**
  1. Ningún worktree creado por NOUS contiene un `node_modules` copiado desde otro árbol.
  2. Una instalación sin lockfile o con versiones sin fijar se bloquea o solicita aprobación, según la política.
  3. Un script de instalación solo se ejecuta tras la aprobación que exija la política, y queda auditado.
  4. La evidencia de cada verificación registra el comando de instalación, el hash del lockfile y los artefactos generados.

### 10.3 NOUS Core

RF-CORE-016 a RF-CORE-021 definen el motor común de colaboración y sus primitivas, sobre los que se construyen los seis modos (sección 13.6).

#### RF-CORE-001 · Modelo de tarea
- **Descripción:** Una tarea contiene:
  - la descripción;
  - el proyecto;
  - el modo y el perfil;
  - los participantes y sus roles;
  - las restricciones (permisos y alcance de archivos);
  - los criterios de éxito opcionales;
  - el presupuesto efectivo.

  Toda tarea se valida antes de crear su ejecución.
- **Justificación:** Es la entidad central de la orquestación (F1.1 §7 Core).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Unitaria
- **Fuente:** F1.1 §7
- **Dependencias:** RF-MODE-001, RF-CORTEX-009
- **Ampliación:** M2 — presupuesto efectivo derivado del perfil de recursos (RF-CORTEX-012).
- **Trazabilidad:** OBJ-02 · CU-04
- **Cambio en v0.2:** La dependencia hacia RF-CORTEX-012 (M2) se convierte en ampliación.
- **Criterios de aceptación:**
  1. Una tarea con campos inválidos o con menos participantes que el mínimo del modo (RF-MODE-001) se rechaza con un mensaje específico.

#### RF-CORE-002 · Planificación
- **Descripción:** Core genera un plan de pasos con dependencias según el modo. Por ejemplo, en Fusión: propuestas, síntesis, verificación y aprobación. El plan es visible y, cuando la política lo indique, debe aprobarse antes de ejecutarse.
- **Justificación:** Se requiere planificación explícita (F1.1 §7 Core).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Unitaria
- **Fuente:** F1.1 §7
- **Dependencias:** RF-CORE-004
- **Trazabilidad:** OBJ-02, OBJ-09 · CU-04 a CU-09
- **Criterios de aceptación:**
  1. Cada modo produce un plan conforme a su flujo de la sección 13.
  2. El plan queda registrado en la ejecución.

#### RF-CORE-003 · Asignación de tareas
- **Descripción:** Core asigna los pasos a agentes según:
  - las capacidades verificadas;
  - la disponibilidad;
  - los permisos;
  - el presupuesto;
  - la configuración de la usuaria.

  Si ningún agente cumple los requisitos del paso, no lo asigna y lo informa.
- **Justificación:** Las capacidades de los proveedores son heterogéneas (RN-009).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Unitaria
- **Fuente:** F1.1 §6, §7
- **Dependencias:** RF-NEXUS-003, RF-NEXUS-006, RF-SENTINEL-006
- **Trazabilidad:** OBJ-02 · CU-04, CU-05
- **Criterios de aceptación:**
  1. Un paso que requiere una capacidad que ningún agente disponible declara no se asigna y produce un error explicativo.

#### RF-CORE-004 · Dependencias entre pasos
- **Descripción:** Los pasos forman un grafo dirigido acíclico. Un paso solo se inicia cuando sus dependencias han terminado con éxito o con el resultado alternativo definido.
- **Justificación:** Requerido por F1.1 §7 Core (dependencias).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Unitaria
- **Fuente:** F1.1 §7
- **Dependencias:** Ninguna
- **Trazabilidad:** OBJ-02 · CU-07, CU-09
- **Criterios de aceptación:**
  1. Un plan con un ciclo se rechaza antes de iniciarse.
  2. El fallo de una dependencia bloquea a sus dependientes, que pasan a un estado explícito.

#### RF-CORE-005 · Ejecución paralela con límites
- **Descripción:** Los pasos independientes se ejecutan en paralelo, respetando estos límites configurables:
  - global;
  - por proveedor;
  - por proyecto;
  - por recursos (Sentinel).
- **Justificación:** Requerido por F1.1 §7 Core y por la restricción de recursos (~14 GB de RAM).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7, §11
- **Dependencias:** RF-SENTINEL-013
- **Trazabilidad:** OBJ-02, OBJ-06 · CU-06, CU-07
- **Criterios de aceptación:**
  1. Con un límite de 2 por proveedor, un tercer paso del mismo proveedor espera en cola.
  2. Los pasos de proveedores distintos avanzan en paralelo.

#### RF-CORE-006 · Máquina de estados de ejecución
- **Descripción:** Las ejecuciones siguen exclusivamente la máquina de estados de la sección 13.1. Cada transición se persiste con su marca de tiempo, causa y actor. La máquina es propia, tipada, declarativa y verificable; no se incorpora XState inicialmente (DP-17).
- **Justificación:** Garantiza estados verificables y recuperación (F1.1 §7 Core).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Unitaria
- **Fuente:** F1.1 §7; H-IDX (estados del prototipo); F1.3 §5 (DP-17); F1.4 §5
- **Dependencias:** RF-MEMORY-001
- **Trazabilidad:** OBJ-02, OBJ-10 · CU-04, CU-10, CU-25
- **Cambio en v0.2:** Pasa a M0 porque la usan el Centro de control y el agente simulado. Depende de la persistencia base, no del historial de M1.
- **Cambio en v1.0:** Cubre los fallos, las interrupciones y la reconciliación de la sección 13.1 (F1.4 §5).
- **Criterios de aceptación:**
  1. Una transición no definida en la sección 13.1 se rechaza y se registra como error.
  2. Cada transición persistida puede reconstruirse desde la base.
  3. Las pruebas de la máquina recorren todas las transiciones de la sección 13.1, incluidas las de fallo al preparar el contexto, autenticación, presupuesto, rechazo de una acción intermedia, rechazo del resultado, interrupción en cada estado activo y reconciliación.

#### RF-CORE-007 · Eventos normalizados
- **Descripción:** Core consume los eventos normalizados de Nexus, los ordena por ejecución y los distribuye a Studio, Memory, Cortex y Sentinel. Los eventos se persisten con correlación (ejecución, paso, agente) y una secuencia monótona.
- **Justificación:** Hace posibles la trazabilidad, la visualización y la recuperación.
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7 (Core: eventos)
- **Dependencias:** RF-NEXUS-010
- **Trazabilidad:** OBJ-10 · CU-04, CU-12
- **Criterios de aceptación:**
  1. Los eventos de una ejecución se reproducen en el mismo orden en que se recibieron.
  2. Un evento sin correlación válida se descarta y se registra.

#### RF-CORE-008 · Cancelación
- **Descripción:** La usuaria puede cancelar una ejecución, un paso o, en los modos multiagente, un participante concreto. Core propaga la cancelación a los participantes afectados, a sus procesos hijos y a las pruebas en curso. Si un participante no la confirma dentro del plazo configurable, Core fuerza la terminación de su proceso y de su árbol de procesos (RF-SENTINEL-021). Cuando un proceso es compartido por varias ejecuciones, Core cancela solo los turnos o sesiones de la ejecución afectada si el proveedor lo permite; si solo puede terminarse el proceso completo, informa de las ejecuciones afectadas y pide confirmación, salvo en un cierre forzado de NOUS. La cancelación de un participante no detiene a los demás mientras se mantengan los participantes mínimos de la plantilla del modo (sección 13.6). No se aplica ningún cambio pendiente de aprobación.
- **Justificación:** Requerido por F1.1 §6, §7 y H-PA.
- **Prioridad:** P1 · **Criticidad:** Relevante · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §6, §7; H-PA; F1.4 §5
- **Dependencias:** RF-NEXUS-011, RF-SENTINEL-021
- **Ampliación:** M2 — cancelación individual de participantes en los modos multiagente y propagación a las pseudoconsolas de los procesos de agentes y a las pruebas en worktrees (RF-TERMINAL-011).
- **Trazabilidad:** OBJ-09, OBJ-10 · CU-10
- **Cambio en v0.2:** Depende de la terminación segura de Sentinel (M1) en lugar de la terminal (M2).
- **Cambio en v1.0:** Cancelación individual de participantes y de procesos compartidos (F1.4 §5).
- **Criterios de aceptación:**
  1. Tras cancelar, la ejecución llega a `cancelada` y no quedan procesos del árbol de la ejecución (verificación con la lista de procesos).
  2. El proyecto no cambia si la ejecución no tenía cambios aprobados.
  3. Cancelar una ejecución que comparte un proceso con otra no interrumpe la otra cuando el proveedor permite cancelar por sesión; en caso contrario, NOUS pide confirmación indicando las ejecuciones afectadas.
  4. Desde M2, cancelar un participante de una ejecución multiagente deja a los demás en curso si se mantienen los participantes mínimos; si no, la ejecución pasa a esperar una decisión.

#### RF-CORE-009 · Recuperación tras un fallo o un cierre
- **Descripción:** Al iniciar, Core detecta las ejecuciones que no terminaron, cualquiera que fuera su estado activo, y las marca como `interrumpida`. Las ejecuciones en `borrador` y `en_cola` se conservan. Para cada ejecución interrumpida ofrece, según su situación:
  - reanudarla desde el último paso confirmado, cuando el proveedor y el paso lo permiten;
  - restaurar las aprobaciones pendientes cuyos resultados siguen disponibles;
  - reconciliar una aplicación de cambios interrumpida;
  - cerrarla.

  Los pasos con efectos secundarios no se repiten, y los procesos supervivientes se terminan (RNF-REC-003).
- **Justificación:** Requerido por F1.1 §7 (Core: recuperación).
- **Prioridad:** P1 · **Criticidad:** Relevante · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7; F1.4 §5
- **Dependencias:** RF-CORE-006, RNF-REC-001
- **Ampliación:** M2 — reconciliación de las aplicaciones de cambios interrumpidas (RF-PROJ-010).
- **Trazabilidad:** OBJ-10 · CU-25
- **Cambio en v1.0:** Interrupción en cualquier estado activo, aprobaciones pendientes y reconciliación (F1.4 §5).
- **Criterios de aceptación:**
  1. Si se termina el proceso de NOUS durante una ejecución, al reiniciar la ejecución aparece como `interrumpida` con su último paso confirmado.
  2. Reanudarla no vuelve a aplicar un diff ya aplicado.
  3. Si NOUS termina durante `preparando_contexto` o `cancelando`, al reiniciar la ejecución aparece como `interrumpida` y no queda ningún proceso de ella.
  4. Una aprobación pendiente cuyo resultado sigue disponible se presenta de nuevo tras el reinicio sin repetir la ejecución.
  5. Desde M2, si NOUS termina durante `aplicando_cambios`, al reiniciar se determina si el proyecto está en el estado previo, en el esperado o en uno parcial; el resultado se presenta para reconciliar y nada se reaplica sin una decisión de la usuaria.

#### RF-CORE-011 · Tiempos límite y vigilancia
- **Descripción:** Cada paso tiene un tiempo límite y un límite de inactividad configurables por perfil. La inactividad se mide por la ausencia de eventos o de latidos del adaptador, no por la falta de salida visible, para no interrumpir razonamientos largos. Si se superan los límites, el paso pasa a fallido o a esperando decisión, según la política. Los valores por defecto quedan pendientes de benchmark.
- **Justificación:** Evita bloqueos indefinidos.
- **Prioridad:** P1 · **Criticidad:** Relevante · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** Analista; F1.1 §7 (Sentinel: detección de fallos)
- **Dependencias:** RF-SENTINEL-014
- **Trazabilidad:** OBJ-06 · CU-04
- **Cambio en v0.2:** Aprobado (F1.2), con la inactividad medida por eventos o latidos.
- **Criterios de aceptación:**
  1. Un adaptador simulado que no emite eventos supera el límite de inactividad y el paso cambia de estado en el plazo configurado.
  2. Un adaptador simulado que emite latidos sin salida visible no se considera inactivo.

#### RF-CORE-012 · Puntos de aprobación humana
- **Descripción:** Los flujos incluyen puntos de aprobación antes de aplicar cambios, antes de las acciones sensibles definidas por Sentinel y, opcionalmente, antes de ejecutar el plan. Solo la usuaria resuelve una aprobación, mediante la interfaz. En el MVP no existe autoaprobación de acciones sensibles (DP-13). Las operaciones ordinarias que una política verificable permite expresamente, como leer dentro del proyecto o escribir en el worktree de la ejecución, no generan solicitudes innecesarias.
- **Justificación:** Requerido por RN-002 y RN-027.
- **Prioridad:** P1 · **Criticidad:** Crítica · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** H-PA; F1.1 §4, §7; F1.3 §5 (DP-13)
- **Dependencias:** RF-SENTINEL-004
- **Trazabilidad:** OBJ-09, OBJ-10 · CU-11
- **Cambio en v0.2:** Incorpora el matiz de DP-13 sobre las operaciones ordinarias.
- **Criterios de aceptación:**
  1. Ninguna API expuesta a los agentes permite resolver una aprobación (prueba de contrato).
  2. Cada aprobación registra la decisión, el momento y el elemento aprobado (hash).
  3. Con un agente simulado, una operación ordinaria permitida por la política vigente no genera solicitud de aprobación y una acción sensible siempre la genera.

#### RF-CORE-013 · Cola de ejecuciones
- **Descripción:** Las ejecuciones que no pueden iniciarse por límites de recursos o de concurrencia esperan en el estado `en_cola`, en orden de llegada (FIFO) y con el motivo visible. La usuaria puede cancelarlas. La reordenación manual queda para después del MVP.
- **Justificación:** Permite una gestión de recursos explícita.
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** Analista; F1.1 §7 (Sentinel: concurrencia)
- **Dependencias:** RF-CORE-005
- **Trazabilidad:** OBJ-06 · CU-04
- **Cambio en v0.2:** Modificado (F1.2): cola FIFO; la reordenación pasa a PM (sección 25).
- **Criterios de aceptación:**
  1. Una ejecución en cola indica qué límite la retiene y se inicia automáticamente al liberarse.
  2. Dos ejecuciones en cola se inician en su orden de llegada.

#### RF-CORE-014 · Registro completo de la ejecución
- **Descripción:** Cada ejecución registra:
  - la tarea y el plan;
  - el modo, los participantes, los roles y las rondas o ciclos;
  - las transiciones;
  - las decisiones de enrutamiento y su justificación;
  - los eventos;
  - los artefactos intercambiados entre participantes y su origen;
  - los resultados y las evidencias;
  - las aprobaciones;
  - el consumo por categoría;
  - los errores.
- **Justificación:** Es la trazabilidad exigida por F1.1 §8 en todos los modos.
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7, §8
- **Dependencias:** RF-MEMORY-004, RF-CORTEX-011
- **Absorbe:** RF-MODE-010
- **Trazabilidad:** OBJ-10 · CU-12
- **Cambio en v0.2:** Consolida la trazabilidad por modo.
- **Criterios de aceptación:**
  1. Para cada modo, una ejecución completada permite responder quién hizo qué, con qué contexto, a qué coste y con qué evidencia.
  2. En cada modo es posible reconstruir qué información recibió cada participante y de dónde provenía.

#### RF-CORE-015 · Reintentos controlados
- **Descripción:** Core reintenta automáticamente solo operaciones propias de NOUS que sean idempotentes: acceso a la base de datos, sondeos de estado y apertura de sesiones. Usa espera exponencial y un máximo configurable. Un turno de agente solo se reintenta si falló antes de enviarse al proveedor; si ya se envió, el fallo se presenta a la usuaria, porque repetirlo duplicaría efectos y consumo.
- **Justificación:** Permite recuperarse de errores transitorios sin duplicar efectos.
- **Prioridad:** P2 · **Criticidad:** Relevante · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Unitaria
- **Fuente:** Analista; F1.1 §6 (recuperación ante errores)
- **Dependencias:** RF-NEXUS-012
- **Trazabilidad:** OBJ-10 · CU-04
- **Cambio en v0.2:** Modificado (F1.2): reintentos limitados a operaciones de NOUS.
- **Criterios de aceptación:**
  1. Ante un error transitorio simulado, Core reintenta hasta el máximo configurado y registra cada intento.
  2. Una operación de aplicación de cambios nunca se reintenta automáticamente.
  3. Un turno que ya llegó al proveedor no se reintenta automáticamente (prueba con un adaptador simulado que falla tras recibirlo).

#### RF-CORE-016 · Motor común de colaboración
- **Descripción:** Core dispone de un único motor de colaboración. Los seis modos son plantillas de plan que combinan las mismas primitivas, sin motores duplicados:
  - ejecución independiente y aislada (RF-CORE-017);
  - intercambio de artefactos estructurados (RF-CORE-018);
  - revisión estructurada (RF-CORE-019);
  - rondas acotadas con condiciones de parada (RF-CORE-020);
  - síntesis con atribución (RF-CORE-021).

  NOUS Fusion y NOUS Council aportan solo la lógica propia de su modo sobre este motor. La composición de cada modo figura en la sección 13.6.
- **Justificación:** Fusion y Council deben reutilizar un motor común de Core en lugar de duplicar mecanismos (F1.3 §7; F1.2 §6).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.3 §7; F1.2 §6
- **Dependencias:** RF-CORE-002, RF-CORE-004, RF-MODE-001
- **Trazabilidad:** OBJ-01, OBJ-02 · CU-04, CU-06, CU-07, CU-08, CU-09
- **Criterios de aceptación:**
  1. Cada modo disponible se ejecuta como plantilla del mismo motor, sin un motor propio por modo (revisión del código y prueba por plantilla).
  2. Una plantilla de prueba nueva, compuesta con las primitivas existentes, se ejecuta sin modificar el motor.
  3. Cada plantilla declara sus primitivas, su número mínimo de participantes y sus límites.

#### RF-CORE-017 · Ejecución independiente y aislada
- **Descripción:** La primitiva de ejecución independiente reparte la misma tarea entre varios participantes, que trabajan aislados: ninguno recibe el trabajo de otro durante esa fase. Cada participante con escritura dispone de su propio worktree. El contexto base se prepara una sola vez por ejecución y se reutiliza para todos los participantes.
- **Justificación:** Comparar, Fusión y Consejo necesitan resultados o posiciones independientes (F1.1 §8).
- **Prioridad:** P1 · **Criticidad:** Relevante · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7, §8; F1.3 §7
- **Dependencias:** RF-CORE-016, RF-PROJ-009, RF-CORTEX-001
- **Ampliación:** M3 — reutilización del contexto base entre ejecuciones mediante la caché controlada (RF-CORTEX-008).
- **Absorbe:** RF-FUSION-001, RF-FUSION-007
- **Trazabilidad:** OBJ-01, OBJ-02, OBJ-05 · CU-06, CU-07, CU-09
- **Criterios de aceptación:**
  1. El contexto registrado de cada participante no contiene contenido de otros participantes de la misma fase.
  2. La preparación del contexto base ocurre una vez por ejecución, verificable por sus eventos.
  3. Dos participantes con escritura trabajan en worktrees distintos.

#### RF-CORE-018 · Intercambio de artefactos estructurados
- **Descripción:** La primitiva de intercambio comparte entre fases o entre participantes artefactos estructurados (resumen, diff, hallazgos, posiciones y supuestos), no transcripciones completas, salvo que el perfil lo permita y la usuaria lo solicite. Cortex elimina las redundancias antes del envío (RF-CORTEX-007). Cada artefacto conserva su origen.
- **Justificación:** Reduce el consumo y la contaminación entre participantes (F1.1 §7). Unifica el intercambio selectivo de Fusión y el reparto de posiciones de Consejo.
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7; F1.3 §7
- **Dependencias:** RF-CORE-016, RF-CORTEX-007
- **Absorbe:** RF-FUSION-002
- **Trazabilidad:** OBJ-01, OBJ-05 · CU-07, CU-09
- **Criterios de aceptación:**
  1. El tamaño de lo que se envía en cada intercambio se registra y puede compararse con el de las transcripciones completas.
  2. Por defecto, ningún participante recibe la transcripción completa de otro (verificado en el contexto registrado).
  3. Cada artefacto intercambiado referencia al participante y a la fase de origen.

#### RF-CORE-019 · Revisión estructurada
- **Descripción:** La primitiva de revisión permite que uno o varios participantes evalúen un artefacto de otro según criterios explícitos y aporten hallazgos, evidencias o refutaciones, cada uno con severidad y estado. La usan Revisión cruzada (hallazgos sobre el trabajo del autor) y Consejo (evaluación cruzada de posiciones). El revisor nunca es el autor del artefacto revisado (RN-026).
- **Justificación:** Unifica la revisión de posiciones de Consejo y la de Revisión cruzada (F1.3 §7).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M3 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7, §8; F1.3 §7
- **Dependencias:** RF-CORE-018, RN-026
- **Absorbe:** RF-COUNCIL-004
- **Trazabilidad:** OBJ-01, OBJ-03 · CU-08, CU-09
- **Criterios de aceptación:**
  1. Cada evaluación referencia el artefacto evaluado y el criterio aplicado.
  2. Una revisión asignada al autor del artefacto se rechaza.
  3. Cada hallazgo tiene severidad, evidencia y un estado final.

#### RF-CORE-020 · Rondas acotadas, condiciones de parada y límites de delegación
- **Descripción:** Toda ronda de aclaración, réplica o ciclo de revisión tiene límites de rondas, tiempo y presupuesto (RN-019). La primitiva termina en cualquiera de estos casos:
  - consenso según la regla configurada;
  - máximo de rondas o ciclos;
  - presupuesto agotado;
  - tiempo agotado;
  - cancelación.

  Core limita además la profundidad de delegación entre agentes con un valor configurable y rechaza cualquier delegación que devuelva el trabajo a un participante ya presente en la cadena activa (RN-020).
- **Justificación:** Evita deliberaciones infinitas, delegaciones circulares y consumos sin límite (F1.1 §7). Unifica las condiciones de parada de Consejo y los límites de delegación de Core.
- **Prioridad:** P1 · **Criticidad:** Relevante · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** Unitaria
- **Fuente:** F1.1 §7; F1.3 §7
- **Dependencias:** RF-CORE-016, RN-019, RN-020
- **Absorbe:** RF-COUNCIL-007, RF-CORE-010
- **Trazabilidad:** OBJ-02, OBJ-06 · CU-07, CU-08, CU-09
- **Criterios de aceptación:**
  1. Cada fase acotada finaliza con una causa de parada registrada.
  2. Al alcanzar el máximo de rondas, la fase pasa al cierre aunque no haya consenso.
  3. Una delegación A → B → A se rechaza.
  4. Al superar la profundidad máxima, la delegación se rechaza y queda registrada.

#### RF-CORE-021 · Síntesis con atribución
- **Descripción:** La primitiva de síntesis integra los artefactos de varios participantes en un resultado único. Cada elemento de la síntesis enlaza al artefacto o artefactos de origen y, cuando aplica, a la resolución de discrepancias aplicada. La realiza el participante que la plantilla del modo designa como sintetizador.
- **Justificación:** Unifica la síntesis atribuida de Fusión y la recomendación de Consejo (F1.3 §7).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7; F1.3 §7
- **Dependencias:** RF-CORE-018
- **Absorbe:** RF-FUSION-005
- **Trazabilidad:** OBJ-01, OBJ-10 · CU-07, CU-09
- **Criterios de aceptación:**
  1. Desde la síntesis se navega al origen de cada elemento.
  2. Ningún elemento de una síntesis de referencia carece de origen registrado.

### 10.4 NOUS Nexus

#### RF-NEXUS-001 · Registro de agentes
- **Descripción:** Nexus mantiene un registro de agentes. Cada agente tiene:
  - un identificador estable;
  - un nombre visible;
  - su proveedor, adaptador y versión;
  - su identidad visual;
  - su especialización configurable;
  - su estado de habilitación.
- **Justificación:** Requerido por F1.1 §6 (registro de agentes).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §6
- **Dependencias:** RF-MEMORY-001
- **Trazabilidad:** OBJ-02 · CU-03, CU-26
- **Criterios de aceptación:**
  1. El registro admite más de tres agentes. La prueba registra cinco agentes simulados.
  2. Deshabilitar un agente conserva su historial.

#### RF-NEXUS-002 · Contrato común de adaptador
- **Descripción:** Todos los agentes se integran mediante un contrato común, neutral respecto de los proveedores, que cubre estas operaciones:
  - inicializar y comprobar el estado;
  - declarar capacidades;
  - abrir, reanudar y cerrar sesiones;
  - enviar un turno;
  - emitir eventos normalizados;
  - solicitar y recibir decisiones de permiso;
  - cancelar;
  - informar del consumo y, si existen, de los límites de cuota.

  El contrato se define antes del primer adaptador real y lo implementa desde M0 el agente simulado (RF-NEXUS-018). Ningún tipo ni vocabulario de un proveedor sale de su adaptador. Studio, Core, Memory y Cortex dependen solo de este contrato.
- **Justificación:** Permite N agentes sin modificar el núcleo (F1.1 §6) y evita acoplarse al primer proveedor integrado (DP-28).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §6; F1.3 §5 (DP-28); F1.2 §4
- **Dependencias:** Ninguna
- **Trazabilidad:** OBJ-02 · CU-26
- **Cambio en v0.2:** Pasa a M0; contrato neutral con salvaguardas contra el acoplamiento (DP-28).
- **Criterios de aceptación:**
  1. Se incorpora un adaptador de prueba nuevo sin modificar el código de Core, Studio, Memory ni Cortex. Lo verifica una prueba de contrato y la revisión del diff.
  2. El agente simulado y los adaptadores reales superan la misma suite de pruebas de contrato.
  3. Las reglas de importación impiden usar fuera de un adaptador un tipo definido en él (comprobación automática en CI).
  4. Antes de cerrar M1, un ensayo de correspondencia documenta cómo se expresan en el contrato las operaciones de Claude Code.

#### RF-NEXUS-003 · Descubrimiento de capacidades
- **Descripción:** Cada adaptador declara sus capacidades y Nexus las verifica cuando es posible: streaming, cancelación, selección de modelo y de esfuerzo, informe de tokens de entrada, salida y caché, edición de archivos, ejecución de comandos, Skills, MCP, sandbox del sistema operativo, reanudación de sesión e imágenes. Toda capacidad no verificada se marca como *declarada* o *desconocida*.
- **Justificación:** Las capacidades no son homogéneas (F1.1 §6, RN-009).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §6
- **Dependencias:** RF-NEXUS-002
- **Trazabilidad:** OBJ-02 · CU-03
- **Criterios de aceptación:**
  1. Las funciones que dependen de una capacidad ausente se deshabilitan en la interfaz y explican el motivo.

#### RF-NEXUS-004 · Conexión y autenticación
- **Descripción:** Nexus verifica que cada agente está instalado y autenticado con un mecanismo oficial de su proveedor permitido por sus condiciones de uso (DP-02). El inicio de sesión se completa siempre mediante el flujo oficial del proveedor. NOUS no extrae, copia, lee, almacena, intercepta ni reutiliza tokens OAuth ni archivos de credenciales de los proveedores (por ejemplo, `~/.claude/.credentials.json` o `~/.codex/auth.json`) y no usa modos que inyecten tokens externos, como `chatgptAuthTokens` del App Server de Codex (RN-034). Si un proveedor requiere una clave de API y la usuaria la proporciona, se guarda conforme a RF-SENTINEL-001 y nunca se activa de forma automática (RN-033).
- **Justificación:** Requerido por F1.1 §6. La autenticación pertenece al proveedor (H-PA).
- **Prioridad:** P1 · **Criticidad:** Crítica · **Entrega:** M1 · **Estado:** Sujeto a PoC · **Verificación:** Integración
- **Fuente:** F1.1 §6; H-PA; F1.3 §5 (DP-02)
- **Dependencias:** RF-SENTINEL-001, DP-02
- **Trazabilidad:** OBJ-10 · CU-03
- **Cambio en v0.2:** Prohíbe expresamente el acceso a credenciales y tokens de los proveedores (F1.2 §7, F1.3 §5).
- **Criterios de aceptación:**
  1. Un agente sin autenticar se muestra como `error_autenticacion`, con instrucciones, y no recibe tareas.
  2. La instalación de una extensión del editor no cuenta como sesión utilizable (H-PA).
  3. Una revisión del código y una prueba con archivos de credenciales señuelo confirman que NOUS no abre los archivos de credenciales de los proveedores.
  4. Si el proveedor expone el estado de la cuenta (por ejemplo, `account/read`), el diagnóstico muestra el modo de autenticación activo sin mostrar ningún secreto.

#### RF-NEXUS-005 · Gestión de sesiones
- **Descripción:** Nexus abre, reutiliza y cierra sesiones de agente por proyecto. La reanudación solo se usa si el proveedor la soporta. Al cerrar el proyecto o desactivar el agente, sus sesiones se cierran de forma ordenada.
- **Justificación:** Requerido por F1.1 §6 (sesiones).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §6
- **Dependencias:** RF-NEXUS-002, RF-PROJ-006
- **Trazabilidad:** OBJ-02, OBJ-05 · CU-04
- **Criterios de aceptación:**
  1. Una sesión de un proyecto nunca recibe contexto de otro.
  2. Al cerrar NOUS no quedan procesos de sesión activos.

#### RF-NEXUS-006 · Disponibilidad y salud
- **Descripción:** Nexus mantiene el estado de cada agente (sección 13.2) mediante comprobaciones periódicas y eventos. Registra los límites de uso o de frecuencia cuando el proveedor los informa.
- **Justificación:** Requerido por F1.1 §6 (disponibilidad).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §6
- **Dependencias:** RF-NEXUS-002
- **Trazabilidad:** OBJ-02 · CU-03
- **Criterios de aceptación:**
  1. Un proveedor simulado que deja de responder pasa a `no_disponible` y no recibe nuevas asignaciones.

#### RF-NEXUS-007 · Configuración individual
- **Descripción:** Cada agente tiene una configuración global y la posibilidad de sobrescribirla por proyecto: modelo, esfuerzo, especialización, límites, permisos dentro de la política y parámetros del adaptador.
- **Justificación:** Requerido por F1.1 §6 (configuración individual).
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §6
- **Dependencias:** RF-SENTINEL-006
- **Trazabilidad:** OBJ-02 · CU-03
- **Criterios de aceptación:**
  1. Una sobrescritura por proyecto se aplica solo en ese proyecto.
  2. Ninguna configuración de agente amplía los permisos por encima de la política de Sentinel.

#### RF-NEXUS-008 · Selección de modelo y esfuerzo
- **Descripción:** Cuando el proveedor lo soporta, la usuaria o el perfil eligen el modelo y el nivel de esfuerzo o razonamiento. Si no lo soporta, el control no se muestra.
- **Justificación:** Requerido por F1.1 §6 (selección de modelos cuando esté soportada).
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §6
- **Dependencias:** RF-NEXUS-003
- **Trazabilidad:** OBJ-05 · CU-21
- **Criterios de aceptación:**
  1. El modelo efectivamente usado queda registrado en la ejecución, tal como lo informa el proveedor.

#### RF-NEXUS-009 · Traducción de permisos al proveedor
- **Descripción:** Nexus traduce la política efectiva de Sentinel a los mecanismos de cada proveedor: modos de permiso, herramientas permitidas, sandbox y directorios. Comprueba que el proveedor la aplica. Si un proveedor no puede aplicar un control, Nexus lo informa y Sentinel decide conforme a RF-SENTINEL-025: bloquea la capacidad afectada si el control es fundamental, y en otro caso la bloquea o aplica un modo degradado aceptado. La traducción actúa sobre la configuración efectiva verificada (RF-NEXUS-020). Una instrucción incluida en el contexto del agente no cuenta como control (RN-032). Las pruebas con el agente simulado validan la lógica de traducción de NOUS, pero no demuestran que el proveedor aplique los controles; esa eficacia solo se acredita con la suite de verificación de RF-NEXUS-020 sobre el adaptador real.
- **Justificación:** Requerido por F1.1 §6 (permisos), sin suponer capacidades iguales.
- **Prioridad:** P1 · **Criticidad:** Crítica · **Entrega:** M1 · **Estado:** Sujeto a PoC · **Verificación:** Integración
- **Fuente:** F1.1 §6, §7; F1.4 §4
- **Dependencias:** RF-SENTINEL-004, RF-SENTINEL-006, RF-NEXUS-020
- **Trazabilidad:** OBJ-10 · CU-23
- **Cambio en v1.0:** Distingue la validación de la lógica con simulación de la verificación con el adaptador real (F1.4 §4).
- **Criterios de aceptación:**
  1. Con el agente simulado, la traducción de cada nivel de política produce la configuración esperada para cada proveedor (prueba de la lógica de NOUS).
  2. Con el adaptador real, en un proyecto desechable y en solo lectura, un intento de escribir un archivo y un intento de ejecutar un comando no permitido se rechazan y quedan auditados.
  3. Los controles que un proveedor no puede aplicar se listan en su diagnóstico, y las capacidades que dependen de un control fundamental no aplicable quedan bloqueadas (RF-SENTINEL-025).

#### RF-NEXUS-010 · Normalización de eventos
- **Descripción:** Nexus traduce los eventos del proveedor a una taxonomía común:
  - inicio y fin;
  - mensaje y razonamiento resumido, si se expone;
  - herramienta solicitada y resultado;
  - archivo leído o modificado;
  - comando;
  - consumo;
  - advertencia y error;
  - solicitud de aprobación.

  Conserva el evento original solo si la política de retención lo permite.
- **Justificación:** Requerido por F1.1 §7 (Nexus: normalización de eventos).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7
- **Dependencias:** RF-NEXUS-002
- **Trazabilidad:** OBJ-02, OBJ-10 · CU-04, CU-27
- **Criterios de aceptación:**
  1. Los eventos de cada adaptador se validan contra el esquema común (Zod). Los no válidos se rechazan y se registran.

#### RF-NEXUS-011 · Cancelación en el adaptador
- **Descripción:** Cada adaptador implementa la cancelación con el mecanismo del proveedor y la confirma. Si no la confirma a tiempo, Nexus termina el proceso del agente y su árbol de procesos mediante RF-SENTINEL-021.
- **Justificación:** Requerido por F1.1 §6 (cancelación).
- **Prioridad:** P1 · **Criticidad:** Relevante · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §6
- **Dependencias:** RF-NEXUS-002, RF-SENTINEL-021
- **Trazabilidad:** OBJ-10 · CU-10
- **Criterios de aceptación:**
  1. Tras la cancelación no quedan procesos huérfanos del adaptador.

#### RF-NEXUS-012 · Recuperación ante errores del proveedor
- **Descripción:** Nexus clasifica los errores del proveedor según la taxonomía de la sección 16: autenticación, límite de uso, tiempo, red, contenido rechazado o error interno. Aplica la política correspondiente y los comunica con un mensaje accionable en español.
- **Justificación:** Requerido por F1.1 §6 (recuperación ante errores).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §6
- **Dependencias:** RF-NEXUS-002
- **Trazabilidad:** OBJ-10 · CU-04
- **Criterios de aceptación:**
  1. Cada categoría de error simulada produce el estado, el mensaje y el registro definidos en la sección 16.

#### RF-NEXUS-013 · Métricas por agente
- **Descripción:** Nexus registra para cada paso y agente:
  - la latencia hasta el primer evento;
  - la duración;
  - los tokens por categoría;
  - el resultado (éxito, fallo o cancelación);
  - los errores;
  - los reintentos.
- **Justificación:** Requerido por F1.1 §6 (métricas). Alimenta Evolution y Cortex.
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §6
- **Dependencias:** RF-CORTEX-011
- **Trazabilidad:** OBJ-04, OBJ-05 · CU-22
- **Criterios de aceptación:**
  1. Cada paso completado tiene métricas registradas, o un indicador "no disponible" por métrica.

#### RF-NEXUS-014 · Incorporación y desactivación de proveedores
- **Descripción:** La usuaria puede incorporar un agente (con un adaptador disponible), desactivarlo o reactivarlo sin reiniciar el núcleo. Desactivarlo impide nuevas asignaciones y conserva su historial y sus métricas.
- **Justificación:** Requerido por F1.1 §6.
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** F1.1 §6
- **Dependencias:** RF-NEXUS-001
- **Trazabilidad:** OBJ-02 · CU-26
- **Criterios de aceptación:**
  1. Desactivar un agente con ejecuciones activas exige elegir entre esperar o cancelarlas.

#### RF-NEXUS-015 · Adaptador de Claude Code (CLI oficial)
- **Descripción:** El adaptador integra Claude Code fuera del proceso de la interfaz y cumple RF-NEXUS-002. Mecanismo prioritario: la CLI oficial de Claude Code sin modificar, en modo no interactivo con salida `stream-json`, con la sesión que la usuaria inicia en la propia CLI. La PoC evalúa:
  - los eventos y la salida estructurada;
  - las sesiones y su reanudación;
  - los permisos y la aprobación de herramientas;
  - la cancelación en Windows;
  - el historial y el consumo.

  El Claude Agent SDK queda solo como alternativa opcional con clave de API, con su coste explícito y activado por la usuaria (RN-033). NOUS no usa credenciales de suscripción mediante el Agent SDK sin respaldo normativo (DP-02).
- **Justificación:** Claude Code es un agente inicial (F1.1 §6). Las condiciones de Anthropic amparan el uso de la CLI oficial sin modificar con la suscripción propia y dirigen el Agent SDK a la autenticación con clave de API (F1.2 §4).
- **Prioridad:** P1 · **Criticidad:** Relevante · **Entrega:** M2 (cond.) · **Estado:** Sujeto a PoC · **Verificación:** Integración
- **Fuente:** F1.1 §5, §6; F1.3 §5 (DP-02, DP-28); DOC-EXT
- **Dependencias:** RF-NEXUS-002, RF-NEXUS-004, RF-NEXUS-020
- **Trazabilidad:** OBJ-02 · CU-04
- **Cambio en v0.2:** La CLI oficial sustituye al Agent SDK como mecanismo prioritario; pasa a M2 condicionado (DP-02, DP-28).
- **Cambio en v1.0:** La contingencia no sustituye el criterio multiproveedor (F1.4 §2).
- **Criterios de aceptación:**
  1. La PoC demuestra por separado la autenticación conforme a las condiciones vigentes de Anthropic, los permisos, los eventos, las sesiones, la cancelación en Windows y el informe de consumo, y la ADR cita esas condiciones.
  2. El adaptador supera la suite de contrato.
  3. El adaptador no lee ni copia archivos de credenciales y ejecuta la CLI con la configuración aislada de RF-NEXUS-020.
  4. Si la PoC o la confirmación normativa no son satisfactorias, el desarrollo continúa con la contingencia de la sección 24.2 y NOUS sigue funcionando sin este adaptador. El MVP multiproveedor no se declara completo hasta contar con un segundo proveedor real (sección 24.4).

#### RF-NEXUS-016 · Adaptador de Codex (App Server)
- **Descripción:** El adaptador integra Codex fuera del proceso de la interfaz y cumple RF-NEXUS-002. Candidato principal: el App Server de Codex mediante JSON-RPC sobre stdio, usando solo su superficie estable, sin capacidades experimentales, e identificándose como NOUS en `clientInfo`. Usa únicamente mecanismos de autenticación permitidos oficialmente; la PoC evalúa el inicio de sesión con ChatGPT y las condiciones de *Sign in with ChatGPT*. El Codex SDK es la alternativa si la PoC lo justifica. Es el primer adaptador real (DP-28).
- **Justificación:** Codex es un agente inicial (F1.1 §6). El App Server expone aprobaciones, interrupción, consumo, historial y límites de cuota, que el contrato necesita (F1.2 §4).
- **Prioridad:** P1 · **Criticidad:** Relevante · **Entrega:** M1 · **Estado:** Sujeto a PoC · **Verificación:** Integración
- **Fuente:** F1.1 §5, §6; F1.3 §5 (DP-02, DP-28); DOC-EXT
- **Dependencias:** RF-NEXUS-002, RF-NEXUS-004, RF-NEXUS-020
- **Trazabilidad:** OBJ-02 · CU-04, CU-06
- **Cambio en v0.2:** El App Server sustituye al Codex SDK como candidato principal; pasa a M1 como primer adaptador real.
- **Criterios de aceptación:**
  1. La PoC demuestra por separado la autenticación, el sandbox y los permisos, las solicitudes de aprobación, los eventos, la interrupción del turno y el consumo.
  2. El adaptador supera la suite de contrato.
  3. El adaptador solo usa métodos de la superficie estable del App Server; una prueba falla si usa un método experimental.
  4. El adaptador no usa `chatgptAuthTokens` ni lee `auth.json`, y ejecuta Codex con la configuración aislada de RF-NEXUS-020.

#### RF-NEXUS-017 · Adaptador de METIS (Hermes Agent mediante ACP)
- **Descripción:** El adaptador integra Hermes Agent, presentado como METIS, mediante ACP, candidato para la prueba de concepto. La PoC se realiza en M2, y la integración en M3 solo si resulta satisfactoria. METIS se autentica con sus propios mecanismos y no reutiliza credenciales de instalaciones de Hermes ajenas a NOUS ni de otros agentes (RN-034). La documentación técnica recoge la atribución y la licencia del proyecto original.
- **Justificación:** METIS es un agente inicial. ACP es el mecanismo candidato (F1.1 §5–6).
- **Prioridad:** P2 · **Criticidad:** Relevante · **Entrega:** M3 (cond.) · **Estado:** Sujeto a PoC · **Verificación:** Integración
- **Fuente:** F1.1 §5, §6; P7; F1.3 §5 (DP-02)
- **Dependencias:** RF-NEXUS-002, RF-NEXUS-020, DP-03
- **Trazabilidad:** OBJ-02, OBJ-04 · CU-04
- **Cambio en v0.2:** PoC en M2 e integración condicionada en M3; sin reutilización de credenciales.
- **Criterios de aceptación:**
  1. La PoC de M2 documenta la compatibilidad con ACP, las capacidades, las sesiones, la cancelación, los permisos, los requisitos de ejecución, la huella en disco y RAM, el proveedor de inferencia y su coste, y la licencia verificada en la fuente.
  2. Si la PoC no es satisfactoria, NOUS funciona sin METIS, sin degradar los demás agentes.
  3. El adaptador no lee credenciales de otras instalaciones ni de otros agentes.

#### RF-NEXUS-018 · Agente simulado
- **Descripción:** Nexus incluye un adaptador simulado y determinista para la demostración, las pruebas y la visualización. No invoca proveedores y siempre se etiqueta como simulación.
- **Justificación:** Permite probar sin consumir tokens (RNF-TEST-002) y mantener la demostración del prototipo (H-PA).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** H-PA; F1.1 §11 (capacidad de pruebas)
- **Dependencias:** RF-NEXUS-002
- **Trazabilidad:** OBJ-11 · CU-27
- **Criterios de aceptación:**
  1. El agente simulado produce secuencias de eventos reproducibles a partir de una semilla.
  2. Sus resultados se marcan como simulación (RN-021).

#### RF-NEXUS-019 · Compatibilidad de versiones
- **Descripción:** Cada adaptador declara el rango de versiones probadas del SDK o la CLI. Nexus detecta la versión instalada y avisa si está fuera del rango. La comprobación cubre también las actualizaciones automáticas de las CLI y los cambios de esquema del App Server entre versiones.
- **Justificación:** Los SDK y CLI evolucionan rápidamente (R-01).
- **Prioridad:** P1 · **Criticidad:** Relevante · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** Analista
- **Dependencias:** RF-NEXUS-002
- **Trazabilidad:** OBJ-10 · CU-03
- **Cambio en v0.2:** Aprobado y elevado a P1 (F1.2).
- **Criterios de aceptación:**
  1. Una versión fuera del rango produce una advertencia visible y queda registrada en el diagnóstico.

#### RF-NEXUS-020 · Configuración aislada de los agentes
- **Descripción:** Los agentes que NOUS ejecuta no heredan la configuración de desarrollo, la configuración global de la usuaria ni configuraciones no autorizadas del propio repositorio del proyecto. En particular, no heredan:
  - permisos globales ni modos de omisión de aprobaciones (*bypass*);
  - hooks, plugins ni servidores MCP;
  - Skills globales ni conectores externos;
  - variables de entorno sensibles del proceso.

  Las fuentes de configuración del repositorio del proyecto (por ejemplo, `.claude/`, `.mcp.json` o `.codex/`) se excluyen o se someten a la política de Sentinel, y sus archivos de instrucciones se tratan como datos no confiables. Cada agente se ejecuta con un perfil propio de NOUS creado con los mecanismos oficiales del proveedor; son candidatos un `CODEX_HOME` y un `CLAUDE_CONFIG_DIR` propios, junto con las opciones de línea de órdenes que excluyen fuentes de configuración (DP-30). Cada perfil se autentica con el flujo oficial, sin copiar credenciales. Un perfil independiente, un proceso separado o un worktree no constituyen un sandbox del sistema operativo.

  **Antes de habilitar cada adaptador real**, y tras cada cambio de versión del proveedor (RF-NEXUS-019), se ejecuta una suite de verificación del aislamiento en un proyecto desechable, con archivos señuelo y credenciales ficticias. La suite comprueba:
  - la configuración efectiva;
  - la ausencia de plugins, hooks, servidores MCP y permisos heredados no autorizados, incluidos los que proceden del repositorio del proyecto y del entorno del proceso;
  - el rechazo de los accesos no autorizados;
  - las restricciones de escritura y de ejecución;
  - los controles de red aplicables;
  - que las restricciones no se eluden mediante subprocesos o rutas alternativas, dentro del alcance de los controles declarados.

  Las pruebas con el agente simulado validan la lógica de NOUS, pero no demuestran la eficacia del aislamiento real. Antes de cada ejecución real, Nexus verifica la configuración efectiva; si no puede garantizar los controles exigidos, se aplica RF-SENTINEL-025.
- **Justificación:** Requisito fundamental (F1.3 §6, DP-30). La configuración global de desarrollo incluye `approval_policy = "never"`, `danger-full-access`, plugins y servidores MCP que un agente del producto heredaría (F1.2 §1).
- **Prioridad:** P1 · **Criticidad:** Crítica · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.3 §6 (DP-30); F1.2 §1, §7; F1.4 §4
- **Dependencias:** RF-NEXUS-002, RF-NEXUS-004, RF-SENTINEL-023
- **Trazabilidad:** OBJ-09, OBJ-10 · CU-03, CU-23
- **Cambio en v1.0:** Suite de verificación del aislamiento con el adaptador real antes de habilitarlo, incluida la configuración del repositorio y del entorno del proceso (F1.4 §4).
- **Criterios de aceptación:**
  1. Con una configuración global de prueba que activa un plugin, un hook, un servidor MCP y un modo sin aprobaciones, el agente lanzado por NOUS no carga ninguno de ellos (verificado en la configuración efectiva que informa el agente y en sus eventos).
  2. Con un proyecto desechable cuyo repositorio contiene una configuración propia que añade un hook, un servidor MCP y permisos ampliados, el agente no aplica ninguno de ellos sin la autorización de Sentinel.
  3. Con variables de entorno señuelo en el proceso de NOUS, el agente no las recibe (RF-SENTINEL-023).
  4. La suite de verificación del aislamiento se ejecuta con el adaptador real antes de habilitarlo y tras cada cambio de versión del proveedor; un adaptador sin la suite superada permanece deshabilitado.
  5. La suite usa solo proyectos desechables, archivos señuelo y credenciales ficticias, y comprueba que los accesos no autorizados se rechazan, que se respetan las restricciones de escritura, ejecución y red aplicables y que no se eluden mediante subprocesos o rutas alternativas dentro del alcance declarado.
  6. La verificación de la configuración efectiva se ejecuta antes de cada ejecución real y su resultado queda auditado.
  7. Si la verificación falla, la capacidad afectada no se habilita o se usa el modo degradado permitido por RF-SENTINEL-025, nunca en silencio.
  8. Los perfiles de NOUS se crean en ubicaciones propias de NOUS y no modifican `~/.claude`, `~/.codex` ni la configuración del repositorio.

### 10.5 Modos de trabajo

La especificación detallada de cada modo está en la sección 13.4: objetivo, participantes, flujo, entradas, resultados, estados, finalización, errores, cancelación, permisos, presupuesto y trazabilidad.

#### RF-MODE-001 · Selección de modo y participantes
- **Descripción:** Cada tarea se ejecuta en uno de los seis modos: Automático, Manual, Comparar, Fusión, Revisión cruzada o Consejo. Cada modo declara su número mínimo de participantes. El núcleo no fija un máximo; el límite efectivo lo determinan las políticas de recursos y presupuesto.
- **Justificación:** Formaliza los seis modos (F1.1 §8) sin limitar el número de agentes (F1.1 §6).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Unitaria
- **Fuente:** F1.1 §6, §8; H-IDX
- **Dependencias:** RN-007
- **Trazabilidad:** OBJ-01, OBJ-02 · CU-04 a CU-09
- **Cambio en v0.2:** Pasa a M0: el Centro de control y la vista Flujos de trabajo lo usan con el agente simulado.
- **Criterios de aceptación:**
  1. Los mínimos son: Automático 1 (lo elige NOUS), Manual 1, Comparar 2, Fusión 2, Revisión cruzada 2 y Consejo 2.
  2. Una prueba ejecuta Comparar con cuatro agentes simulados sin modificar el código.

#### RF-MODE-002 · Independencia entre modo y perfil
- **Descripción:** El perfil (Eco, Balanced o Deep) puede combinarse con cualquier modo. Una combinación solo se restringe cuando el presupuesto del perfil no alcanza el mínimo del modo; por ejemplo, el número de rondas de Consejo en Eco. En ese caso se explica la restricción y se ofrece ajustar el presupuesto o el perfil.
- **Justificación:** Requerido por F1.1 §8.
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** Unitaria
- **Fuente:** F1.1 §8
- **Dependencias:** RF-CORTEX-012
- **Trazabilidad:** OBJ-05 · CU-21
- **Criterios de aceptación:**
  1. Las 18 combinaciones de modo y perfil son configurables. Cualquier restricción aparece documentada con su motivo en la tabla de la sección 13.5.

#### RF-MODE-003 · Modo Automático
- **Descripción:** NOUS selecciona el agente, y el modelo cuando está soportado, según la tarea, las capacidades, la disponibilidad, el perfil, el presupuesto y las métricas con muestra suficiente. Muestra la justificación de la selección. Puede *proponer* escalar a otro modo, pero solo cambia de modo con la confirmación de la usuaria.
- **Justificación:** Corresponde al modo 1 de F1.1 §8 y sustituye la heurística por palabras clave del prototipo (C-10).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M3 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §8; H-IDX
- **Dependencias:** RF-CORTEX-010, RF-NEXUS-003, RN-029
- **Trazabilidad:** OBJ-02, OBJ-05 · CU-05
- **Cambio en v1.0:** Verificación de cierre con proveedores reales distintos (F1.4 §2).
- **Criterios de aceptación:**
  1. Cada selección registra los candidatos evaluados, los criterios y el motivo.
  2. Si el agente elegido no está disponible antes de iniciar, se selecciona el siguiente candidato válido y se registra.
  3. Se cumplen los criterios de la sección 13.4.1.
  4. La verificación de este modo que cuenta para el cierre del MVP selecciona entre agentes de al menos dos proveedores reales distintos (sección 24.4).

#### RF-MODE-004 · Modo Manual
- **Descripción:** La usuaria elige el agente, y el modelo si está soportado. El primer corte se hace con el primer adaptador real (Codex, DP-28), opera en solo lectura y ofrece una ejecución real, cancelación y un resultado verificable (H-PA).
- **Justificación:** Corresponde al modo 2 de F1.1 §8 y al primer incremento de H-PA.
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** F1.1 §8; H-PA
- **Dependencias:** RF-NEXUS-016, RF-CORE-008, DP-28
- **Trazabilidad:** OBJ-02, OBJ-03 · CU-04
- **Cambio en v0.2:** Depende del primer adaptador real según DP-28, no del adaptador de Claude.
- **Criterios de aceptación:**
  1. Una ejecución Manual real completa el flujo de la sección 13.4.2 con eventos, consumo y evidencias.
  2. La ejecución puede cancelarse sin dejar procesos residuales.

#### RF-MODE-005 · Modo Comparar
- **Descripción:** Dos o más agentes resuelven la misma tarea de forma independiente y aislada, sin conocer las respuestas de los demás. Los resultados se presentan lado a lado con sus métricas. No se genera una síntesis automática; la usuaria elige un resultado o ninguno.
- **Justificación:** Corresponde al modo 3 de F1.1 §8.
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** F1.1 §8; H-IDX
- **Dependencias:** RF-CORE-017, RF-CORE-005
- **Trazabilidad:** OBJ-01, OBJ-02 · CU-06
- **Cambio en v1.0:** Verificación de cierre con proveedores reales distintos (F1.4 §2).
- **Criterios de aceptación:**
  1. Ningún participante recibe la salida de otro (verificado en el contexto registrado).
  2. Se cumplen los criterios de la sección 13.4.3.
  3. La verificación de este modo que cuenta para el cierre del MVP usa participantes de al menos dos proveedores reales distintos (sección 24.4). Las verificaciones con agentes simulados o con configuraciones de un mismo proveedor validan la lógica y se identifican como tales.

#### RF-MODE-006 · Modo Fusión
- **Descripción:** Dos o más agentes elaboran propuestas independientes. NOUS Fusion, sobre el motor común de Core, intercambia selectivamente sus artefactos, detecta y resuelve discrepancias, y un sintetizador genera una síntesis con atribución y verificación. El resultado requiere aprobación humana.
- **Justificación:** Corresponde al modo 4 de F1.1 §8.
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** F1.1 §7, §8; H-IDX
- **Dependencias:** RF-CORE-017, RF-CORE-018, RF-CORE-021, RF-FUSION-003, RF-FUSION-004, RF-FUSION-006, RF-FUSION-008
- **Trazabilidad:** OBJ-01, OBJ-02 · CU-07
- **Cambio en v0.2:** Usa las primitivas del motor común (RF-CORE-016).
- **Cambio en v1.0:** Verificación de cierre con proveedores reales distintos (F1.4 §2).
- **Criterios de aceptación:**
  1. Se cumplen los criterios de la sección 13.4.4.
  2. La verificación de este modo que cuenta para el cierre del MVP usa participantes de al menos dos proveedores reales distintos (sección 24.4). Las verificaciones con agentes simulados o con configuraciones de un mismo proveedor validan la lógica y se identifican como tales.

#### RF-MODE-007 · Modo Revisión cruzada
- **Descripción:** Un agente autor produce el trabajo y uno o más agentes revisores, siempre distintos del autor (RN-026), emiten hallazgos con severidad y evidencia. El autor corrige en ciclos acotados. El resultado incluye el trabajo, los hallazgos y la resolución de cada uno.
- **Justificación:** Corresponde al modo 5 de F1.1 §8.
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M3 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** F1.1 §8; H-IDX
- **Dependencias:** RF-PROJ-013, RF-CORE-019, RF-CORE-020
- **Trazabilidad:** OBJ-01, OBJ-03 · CU-08
- **Cambio en v1.0:** Verificación de cierre con proveedores reales distintos (F1.4 §2).
- **Criterios de aceptación:**
  1. Se cumplen los criterios de la sección 13.4.5.
  2. La verificación de este modo que cuenta para el cierre del MVP usa participantes de al menos dos proveedores reales distintos (sección 24.4). Las verificaciones con agentes simulados o con configuraciones de un mismo proveedor validan la lógica y se identifican como tales.

#### RF-MODE-008 · Modo Consejo
- **Descripción:** Dos o más agentes, con roles asignados, deliberan en rondas acotadas sobre una decisión. El resultado es una recomendación con alternativas, desacuerdos y evidencias. La decisión final es de la usuaria.
- **Justificación:** Corresponde al modo 6 de F1.1 §8.
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M3 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** F1.1 §7, §8; H-IDX
- **Dependencias:** RF-COUNCIL-001, RF-COUNCIL-002, RF-COUNCIL-003, RF-CORE-019, RF-COUNCIL-005, RF-COUNCIL-006, RF-COUNCIL-008
- **Trazabilidad:** OBJ-01 · CU-09
- **Cambio en v0.2:** Usa las primitivas del motor común (RF-CORE-016).
- **Cambio en v1.0:** Verificación de cierre con proveedores reales distintos (F1.4 §2).
- **Criterios de aceptación:**
  1. Se cumplen los criterios de la sección 13.4.6.
  2. La verificación de este modo que cuenta para el cierre del MVP usa participantes de al menos dos proveedores reales distintos (sección 24.4). Las verificaciones con agentes simulados o con configuraciones de un mismo proveedor validan la lógica y se identifican como tales.

#### RF-MODE-009 · Estimación previa de recursos
- **Descripción:** Antes de iniciar una tarea multiagente, NOUS estima el consumo de tokens, el tiempo y los procesos según los participantes, el perfil y las rondas. Pide confirmación si la estimación supera el umbral configurado. La estimación se identifica siempre como tal. En Consejo, la estimación considera que el consumo crece aproximadamente con el cuadrado del número de participantes multiplicado por las rondas.
- **Justificación:** Los modos multiagente multiplican el consumo (R-03, RN-031).
- **Prioridad:** P2 · **Criticidad:** Relevante · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** Analista; F1.1 §7 (Cortex: presupuestos)
- **Dependencias:** RF-CORTEX-009
- **Trazabilidad:** OBJ-05, OBJ-06 · CU-06, CU-07, CU-09
- **Cambio en v0.2:** Modificado (F1.2): criterio de confirmación previa.
- **Criterios de aceptación:**
  1. Si la estimación de una tarea multiagente supera el umbral configurado, NOUS pide confirmación antes de iniciarla y no la inicia sin ella.
  2. Al terminar, la ejecución registra la estimación junto al consumo real para calibrar.

### 10.6 NOUS Cortex

#### RF-CORTEX-001 · Ensamblado de contexto selectivo
- **Descripción:** Cortex construye el contexto de cada paso a partir de referencias (archivo, rango y hash) y fragmentos relevantes, sin enviar el repositorio completo por defecto. En M1 usa las fuentes del proyecto y su documentación; la memoria, el análisis estructural y las Skills se incorporan según la ampliación.
- **Justificación:** Corresponde a la recuperación selectiva de F1.1 §7 (Cortex).
- **Prioridad:** P1 · **Criticidad:** Relevante · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7; P6
- **Dependencias:** RF-PROJ-004
- **Ampliación:** M3 — conocimiento de Memory (RF-CORTEX-005) y análisis estructural si Graphify se integra (RF-CORTEX-002). PM — Skills administradas (RF-CORTEX-006).
- **Trazabilidad:** OBJ-05 · CU-04
- **Cambio en v0.2:** Deja de depender de la memoria de conocimiento (M3); Cortex básico en M1.
- **Criterios de aceptación:**
  1. El contexto registrado de un paso enumera sus fuentes con ruta, rango y hash.
  2. Ningún archivo denegado por Sentinel aparece en el contexto (RF-SENTINEL-007).

#### RF-CORTEX-002 · Análisis estructural con Graphify
- **Descripción:** Cortex puede usar Graphify para obtener la estructura del proyecto (módulos, dependencias y relaciones) como fuente de contexto. El modo de integración, CLI o MCP, y la ubicación de su salida quedan en DP-07. Si Graphify no está disponible, Cortex continúa sin él e informa de la degradación. La PoC se realiza en M2, y la integración en M3 solo si demuestra una utilidad medida con el arnés A/B (RF-CORTEX-013).
- **Justificación:** Requerido por F1.1 §7 (Cortex). Graphify es una tecnología aprobada (F1.1 §5).
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M3 (cond.) · **Estado:** Sujeto a PoC · **Verificación:** Integración
- **Fuente:** F1.1 §5, §7; P7
- **Dependencias:** DP-07
- **Trazabilidad:** OBJ-05 · CU-28
- **Cambio en v0.2:** PoC en M2 e integración condicionada en M3.
- **Criterios de aceptación:**
  1. Generar el análisis no escribe en el árbol del proyecto sin aprobación.
  2. Sin Graphify instalado, las ejecuciones se completan y registran "análisis estructural no disponible".

#### RF-CORTEX-003 · Contexto diferencial
- **Descripción:** En sesiones continuas, Cortex envía solo los cambios (diffs o fragmentos nuevos) respecto al contexto ya entregado y vigente en la sesión del proveedor. Solo se activa con los proveedores cuya reanudación de sesión verifique la PoC; con los demás se envía el contexto seleccionado completo.
- **Justificación:** Requerido por F1.1 §7 (Cortex: contexto diferencial).
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M2 (cond.) · **Estado:** Aprobado · **Verificación:** Benchmark
- **Fuente:** F1.1 §7; P6
- **Dependencias:** RF-NEXUS-005, RF-CORTEX-001
- **Trazabilidad:** OBJ-05 · CU-04
- **Cambio en v0.2:** Pasa a M2, condicionado a que el proveedor soporte la reanudación.
- **Criterios de aceptación:**
  1. En una sesión reanudada, el contexto enviado tras un cambio menor contiene solo el diff y las referencias, no el archivo completo.
  2. El efecto en tokens se mide con el protocolo de RNF-TOK-001.

#### RF-CORTEX-004 · Compresión de conversaciones
- **Descripción:** Cortex puede resumir el historial de una sesión o ejecución para continuarla con menos contexto. Para ello:
  - conserva los enlaces a las fuentes originales;
  - marca el resumen como derivado;
  - contabiliza su coste como *overhead* (RF-CORTEX-014).
- **Justificación:** Requerido por F1.1 §7 (Cortex: compresión).
- **Prioridad:** P3 · **Criticidad:** No aplica · **Entrega:** PM · **Estado:** Aprobado · **Verificación:** Benchmark
- **Fuente:** F1.1 §7
- **Dependencias:** RF-CORTEX-014
- **Trazabilidad:** OBJ-05 · CU-04
- **Criterios de aceptación:**
  1. Cada resumen registra los tokens consumidos para producirlo y los tokens evitados en los usos posteriores, ambos medidos.
  2. Si el balance es negativo durante el periodo configurado, la compresión se desactiva para ese caso y se informa.

#### RF-CORTEX-005 · Recuperación de conocimiento relevante
- **Descripción:** Cortex consulta NOUS Memory con filtros de proyecto, vigencia, confianza y tipo. Prioriza el conocimiento verificado y vigente, y limita el número y el tamaño de los resultados según el perfil.
- **Justificación:** Requerido por F1.1 §7 (Cortex: recuperación de conocimiento relevante).
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M3 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7
- **Dependencias:** RF-MEMORY-009, RF-MEMORY-008
- **Ampliación:** PM — ante tareas similares, sugerencia proactiva de soluciones y procedimientos vigentes, siempre con su procedencia y su vigencia, y descartable.
- **Absorbe:** RF-EVO-004
- **Trazabilidad:** OBJ-04, OBJ-05, OBJ-07 · CU-04
- **Cambio en v0.2:** Consolida la reutilización de soluciones como ampliación posterior al MVP.
- **Criterios de aceptación:**
  1. El conocimiento invalidado o caducado no se incluye.
  2. El conocimiento de otro proyecto no se incluye salvo promoción explícita (RN-013).
  3. Desde PM, cada sugerencia de solución muestra su procedencia y su vigencia, y puede descartarse.

#### RF-CORTEX-006 · Carga selectiva de Skills
- **Descripción:** Para cada paso, Cortex limita las Skills expuestas a las activas, compatibles con el agente y pertinentes por tarea o ruta. El objetivo es minimizar el catálogo y los cuerpos cargados. Registra para cada Skill las exposiciones en el catálogo, las cargas completas, los tokens que añade y los resultados de las ejecuciones en que intervino.
- **Justificación:** Requerido por F1.1 §7 (Cortex) y P7 (presupuestos de catálogo).
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** PM · **Estado:** Aprobado · **Verificación:** Benchmark
- **Fuente:** F1.1 §7; P7
- **Dependencias:** RF-SKILLS-009
- **Absorbe:** RF-SKILLS-014
- **Trazabilidad:** OBJ-05, OBJ-08 · CU-17, CU-22
- **Cambio en v0.2:** Consolida las métricas de Skills.
- **Criterios de aceptación:**
  1. El contexto registrado indica qué Skills se expusieron y cuáles se cargaron completas.
  2. Las métricas distinguen la exposición en el catálogo de la carga completa.

#### RF-CORTEX-007 · Eliminación de redundancias
- **Descripción:** Cortex elimina del contexto los fragmentos duplicados, las instrucciones repetidas entre fuentes y los resultados ya conocidos por el participante, conservando el contenido único.
- **Justificación:** Requerido por F1.1 §7 (Cortex).
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** Unitaria
- **Fuente:** F1.1 §7; P7
- **Dependencias:** RF-CORTEX-001
- **Trazabilidad:** OBJ-05 · CU-04
- **Cambio en v0.2:** Pasa a M2 porque lo usa la primitiva de intercambio de artefactos (RF-CORE-018).
- **Criterios de aceptación:**
  1. Un contexto con el mismo fragmento repetido desde dos fuentes lo incluye una sola vez y registra ambas referencias.

#### RF-CORTEX-008 · Caché controlada
- **Descripción:** Cortex almacena en caché el contexto preparado y los resultados de análisis, con:
  - claves por hash de contenido;
  - tiempo de vida (TTL);
  - tope configurable;
  - expulsión LRU;
  - invalidación cuando cambian las fuentes.

  La caché del proveedor (*prompt caching*) solo se aprovecha cuando el proveedor la expone.
- **Justificación:** Requerido por F1.1 §7 (Cortex: caché controlada). Los valores candidatos provienen de P6.
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M3 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7, §12; P6
- **Dependencias:** RF-STORAGE-002
- **Trazabilidad:** OBJ-05, OBJ-06 · CU-29
- **Criterios de aceptación:**
  1. Modificar una fuente invalida las entradas que dependen de ella.
  2. La caché no supera el tope configurado. El valor candidato de 500 MB está pendiente de benchmark.

#### RF-CORTEX-009 · Presupuestos de tokens
- **Descripción:** Se definen presupuestos con umbral blando (aviso) y umbral duro (detención en un punto seguro) por ejecución, paso, agente y proyecto o periodo. Al alcanzar el umbral duro, la ejecución se pausa y solicita una decisión (RN-031).
- **Justificación:** Requerido por F1.1 §7 (Cortex: presupuestos).
- **Prioridad:** P1 · **Criticidad:** Relevante · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7
- **Dependencias:** RF-CORTEX-011
- **Trazabilidad:** OBJ-05, OBJ-09 · CU-21
- **Cambio en v0.2:** Pasa a M1: presupuestos iniciales con el primer agente real.
- **Criterios de aceptación:**
  1. Con un presupuesto duro pequeño, una ejecución simulada se detiene antes de iniciar el paso que lo excedería, según la estimación, o inmediatamente después del paso que lo excedió, y lo registra.

#### RF-CORTEX-010 · Enrutamiento inteligente
- **Descripción:** Cortex recomienda el agente y el modelo para cada tarea o paso según:
  - el tipo de tarea;
  - las capacidades;
  - la disponibilidad;
  - el presupuesto y el perfil;
  - las métricas históricas con muestra suficiente.

  Las métricas por agente y tipo de tarea incluyen la tasa de éxito verificado, el retrabajo, los tokens y el tiempo, siempre con el tamaño de la muestra y el periodo. Las métricas con muestra insuficiente no se usan para enrutar (RN-029). Las reglas son explícitas y auditables.
- **Justificación:** Requerido por F1.1 §7 (Cortex: enrutamiento) y por el modo Automático.
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M3 · **Estado:** Aprobado · **Verificación:** Unitaria
- **Fuente:** F1.1 §7, §8
- **Dependencias:** RF-NEXUS-003, RF-NEXUS-013, RN-029
- **Absorbe:** RF-EVO-005
- **Trazabilidad:** OBJ-02, OBJ-04, OBJ-05 · CU-05, CU-22
- **Cambio en v0.2:** Consolida la evaluación histórica de agentes.
- **Criterios de aceptación:**
  1. Con las mismas entradas, el enrutamiento es determinista y su explicación es reproducible.
  2. Cada métrica presentada incluye la muestra (*n*) y el periodo.

#### RF-CORTEX-011 · Registro del consumo
- **Descripción:** Para cada llamada se registran:
  - los tokens de entrada y de salida;
  - los de caché, de lectura y de escritura;
  - los de razonamiento, cuando el proveedor los expone.

  Si una categoría no se expone, se registra como "no disponible". Las estimaciones se marcan explícitamente como tales. Cuando un proveedor presenta una categoría como subconjunto de otra (por ejemplo, los tokens de caché dentro de los de entrada o los de razonamiento dentro de los de salida), NOUS respeta la semántica documentada del proveedor y no la suma dos veces en los totales. Los tokens, el coste monetario y la cuota de una suscripción se registran como magnitudes distintas, sin conversiones implícitas entre ellas.
- **Justificación:** Requerido por F1.1 §7 (Cortex: registro y distinción de categorías).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7; F1.4 §3
- **Dependencias:** RF-NEXUS-010
- **Trazabilidad:** OBJ-05, OBJ-10 · CU-22
- **Cambio en v1.0:** Evita el doble cómputo de categorías y separa tokens, coste y cuota (F1.4 §3).
- **Criterios de aceptación:**
  1. Los valores registrados coinciden exactamente con los que informa el proveedor (RNF-TOK-003).
  2. Ningún valor estimado se presenta como medido.
  3. Con un adaptador simulado que informa los tokens de caché como subconjunto de los de entrada, los totales no los cuentan dos veces.
  4. Ningún informe convierte tokens en coste o en cuota sin una tarifa configurada o un dato explícito del proveedor.

#### RF-CORTEX-012 · Perfiles Eco, Balanced y Deep
- **Descripción:** Cada perfil define estos parámetros configurables:
  - presupuestos;
  - profundidad del contexto;
  - límite de resultados de memoria;
  - número máximo de rondas y ciclos;
  - nivel de verificación;
  - preferencia de modelo y esfuerzo, cuando están soportados.

  Los valores iniciales quedan pendientes de benchmark (DP-11, DP-23).
- **Justificación:** Requerido por F1.1 §7 (Cortex: perfiles).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** Unitaria
- **Fuente:** F1.1 §7, §8
- **Dependencias:** RF-CORTEX-009
- **Trazabilidad:** OBJ-05, OBJ-06 · CU-21
- **Criterios de aceptación:**
  1. Cambiar de perfil modifica los parámetros efectivos de la ejecución siguiente y no los de la ejecución en curso.

#### RF-CORTEX-013 · Arnés único de evaluación A/B
- **Descripción:** Cortex ofrece un único arnés de evaluaciones comparativas (A/B) de perfiles, estrategias de contexto, procedimientos y Skills, conforme al protocolo BM-12. Cada comparación usa el mismo conjunto de tareas y condiciones de ejecución equivalentes, e identifica el proveedor, el modelo, el perfil y la configuración. Mide por separado:
  - los tokens de entrada, de salida y de caché cuando estén disponibles, sin contar dos veces las categorías que el proveedor presente como subconjuntos de otras;
  - los tokens adicionales de resúmenes, revisiones, síntesis y deliberaciones (RF-CORTEX-014);
  - la tasa de éxito según criterios verificables, la calidad del resultado y el retrabajo;
  - el tiempo;
  - el tamaño de la muestra y la variabilidad.

  El protocolo y los umbrales de calidad se definen y se versionan antes de las evaluaciones definitivas, sin fijar porcentajes de ahorro de antemano. Lo reutilizan Evolution y Skills: toda propuesta con efecto en el comportamiento de los agentes se evalúa con y sin ella antes de aprobarse.
- **Justificación:** Requerido por F1.1 §7 (Cortex). Ninguna optimización se acepta sin medirla (RN-014).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** Benchmark
- **Fuente:** F1.1 §7; P7; F1.4 §3
- **Dependencias:** RF-CORTEX-011
- **Ampliación:** PM — suite de evaluación propia de cada Skill administrada, cuya superación es condición para aprobarla.
- **Absorbe:** RF-EVO-008, RF-SKILLS-013
- **Trazabilidad:** OBJ-04, OBJ-05, OBJ-08 · CU-16, CU-18, CU-22
- **Cambio en v0.2:** Pasa a M2 como arnés A/B mínimo y consolida los arneses de Evolution y Skills.
- **Cambio en v1.0:** Protocolo previo y métricas de comparación obligatorias (F1.4 §3).
- **Criterios de aceptación:**
  1. Cada informe de evaluación incluye el tamaño de la muestra, la configuración, los resultados por categoría y la variabilidad observada.
  2. La solicitud de aprobación de una propuesta de Evolution con efecto en el comportamiento incluye su informe comparativo.
  3. El registro guarda el resultado de cada evaluación con su fecha, versión y configuración.
  4. Ninguna evaluación definitiva se ejecuta sin una versión del protocolo BM-12 y de sus umbrales de calidad registrada antes de obtener los resultados.
  5. Cada informe identifica el proveedor, el modelo, el perfil y la configuración, y presenta por separado los tokens de entrada, salida, caché y overhead, la tasa de éxito, la calidad, el retrabajo y el tiempo.

#### RF-CORTEX-014 · Control del overhead de resumir, revisar y fusionar
- **Descripción:** Los tokens que consumen las operaciones auxiliares (resúmenes, revisiones, síntesis y deliberaciones) se registran en una categoría separada de *overhead*, por operación y por participante. El overhead forma parte del consumo total con el que se calcula el beneficio neto de cada estrategia (RNF-TOK-002).
- **Justificación:** Requerido por F1.1 §7 (Cortex: control del coste adicional).
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7; F1.4 §3
- **Dependencias:** RF-CORTEX-011
- **Trazabilidad:** OBJ-05 · CU-22
- **Cambio en v1.0:** El overhead entra en el cálculo del beneficio neto (F1.4 §3).
- **Criterios de aceptación:**
  1. El informe de una ejecución de Fusión distingue los tokens de las propuestas de los de la síntesis.
  2. El beneficio neto de una estrategia se calcula con el consumo total, incluido su overhead.
  3. Desde M3, el informe de una ejecución de Consejo o de Revisión cruzada distingue los tokens de las posiciones o del trabajo de los de las réplicas, las revisiones y la síntesis.

#### RF-CORTEX-015 · Tokens, coste y cuota
- **Descripción:** NOUS informa del consumo en tokens. El coste monetario solo se muestra si la usuaria configura una tarifa y el modo de facturación es por uso. No calcula equivalencias con la cuota de una suscripción. Cuando el proveedor expone los límites o la cuota del plan (por ejemplo, `account/rateLimits/read` en el App Server de Codex), los muestra tal cual, con la fecha de lectura. Nunca cambia por su cuenta a una API de pago (RN-033).
- **Justificación:** F1.1 §7 prohíbe confundir la reducción de tokens con la de coste o cuota.
- **Prioridad:** P1 · **Criticidad:** Relevante · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Inspección
- **Fuente:** F1.1 §7
- **Dependencias:** RF-CORTEX-011
- **Trazabilidad:** OBJ-05 · CU-22
- **Cambio en v0.2:** Muestra los límites de cuota cuando el proveedor los expone (F1.2 §7).
- **Criterios de aceptación:**
  1. Ninguna pantalla presenta un ahorro monetario o de cuota derivado únicamente de una reducción de tokens.
  2. Con un adaptador simulado que informa límites de cuota, la interfaz los muestra sin transformarlos.

### 10.7 NOUS Fusion

NOUS Fusion aporta la lógica propia del modo Fusión sobre el motor común de Core (RF-CORE-016): discrepancias, resolución, verificación y elección del sintetizador. Las propuestas independientes, el intercambio de artefactos, el contexto base compartido y la síntesis atribuida se consolidaron en las primitivas RF-CORE-017, RF-CORE-018 y RF-CORE-021 (anexo B).

#### RF-FUSION-003 · Detección de discrepancias
- **Descripción:** Fusion compara las propuestas y registra las discrepancias, clasificadas como: decisión de diseño, hecho verificable, alcance, riesgo o estilo.
- **Justificación:** Requerido por F1.1 §7 (resolución de discrepancias).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7
- **Dependencias:** RF-CORE-017
- **Trazabilidad:** OBJ-01 · CU-07
- **Criterios de aceptación:**
  1. Cada discrepancia indica qué propuestas la sostienen y su categoría.

#### RF-FUSION-004 · Resolución de discrepancias
- **Descripción:** Las discrepancias se resuelven en este orden:
  1. por evidencia verificable (pruebas o documentación del proyecto);
  2. mediante una ronda acotada de aclaración;
  3. escalándolas a la usuaria.

  Las que quedan sin resolver se presentan explícitamente.
- **Justificación:** Requerido por F1.1 §7. Evita resolver los desacuerdos de forma silenciosa.
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7
- **Dependencias:** RF-FUSION-003, RF-CORE-020, RN-019
- **Trazabilidad:** OBJ-01 · CU-07
- **Criterios de aceptación:**
  1. Ninguna síntesis se marca como completada con discrepancias críticas sin resolver y sin la decisión de la usuaria.

#### RF-FUSION-006 · Resultados verificables
- **Descripción:** Cuando la síntesis incluye código, se aplica en un worktree y se verifica con las pruebas del proyecto antes de pedir la aprobación. Los resultados quedan como evidencias.
- **Justificación:** Requerido por F1.1 §7 (resultados verificables).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7
- **Dependencias:** RF-PROJ-011, RF-CORE-021
- **Trazabilidad:** OBJ-03 · CU-07
- **Criterios de aceptación:**
  1. La solicitud de aprobación de una síntesis con código incluye el resultado de las pruebas o la razón de su ausencia.

#### RF-FUSION-008 · Selección del sintetizador
- **Descripción:** La usuaria elige el agente sintetizador o lo determina el perfil. NOUS puede sugerir uno, dando prioridad a la independencia: un agente que no haya propuesto, si está disponible, sin añadir un agente adicional cuando no aporte valor suficiente (DP-26). El sintetizador puede ser un participante o un agente distinto, y se registra.
- **Justificación:** Completa el flujo de Fusión.
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** Unitaria
- **Fuente:** Analista; F1.1 §7; F1.3 §5 (DP-26)
- **Dependencias:** RF-CORE-021, DP-26
- **Trazabilidad:** OBJ-01 · CU-07
- **Cambio en v0.2:** Aprobado (F1.2) con la política de sugerencia de DP-26.
- **Criterios de aceptación:**
  1. La ejecución registra qué agente sintetizó y por qué.

### 10.8 NOUS Council

NOUS Council aporta la lógica propia del modo Consejo sobre el motor común de Core (RF-CORE-016): definición, roles, fases, acuerdos, recomendación y registro de la decisión. La evaluación cruzada de posiciones y las condiciones de parada se consolidaron en las primitivas RF-CORE-019 y RF-CORE-020, y la independencia del plugin claude-council en RN-015 (anexo B).

#### RF-COUNCIL-001 · Definición de la deliberación
- **Descripción:** Una deliberación define:
  - la pregunta o decisión;
  - las opciones, conocidas o por descubrir;
  - los criterios de evaluación, con su ponderación opcional;
  - los participantes y sus roles;
  - los límites: rondas, tiempo y presupuesto.
- **Justificación:** Requerido por F1.1 §7 (Council: debate estructurado).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M3 · **Estado:** Aprobado · **Verificación:** Unitaria
- **Fuente:** F1.1 §7
- **Dependencias:** RF-CORE-001, RF-CORE-016
- **Trazabilidad:** OBJ-01 · CU-09
- **Criterios de aceptación:**
  1. No se inicia una deliberación sin pregunta, criterios y límites definidos.

#### RF-COUNCIL-002 · Roles configurables
- **Descripción:** Los roles son plantillas configurables que se asignan a los participantes; por ejemplo, Arquitectura, Seguridad, QA, Backend, UX y Revisión. Las plantillas del prototipo son la referencia inicial.
- **Justificación:** Las especializaciones son configurables (F1.1 §6, RN-008, C-15).
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M3 · **Estado:** Aprobado · **Verificación:** Unitaria
- **Fuente:** F1.1 §6; H-IDX
- **Dependencias:** RF-COUNCIL-001
- **Trazabilidad:** OBJ-01 · CU-09
- **Criterios de aceptación:**
  1. Un mismo agente puede recibir roles distintos en deliberaciones distintas.

#### RF-COUNCIL-003 · Rondas estructuradas y acotadas
- **Descripción:** Una deliberación sigue estas fases:
  1. Posiciones iniciales independientes.
  2. Réplicas, en un número acotado de rondas.
  3. Evaluación según los criterios.
  4. Cierre.

  Cada fase tiene un límite de tiempo y de presupuesto.
- **Justificación:** Requerido por F1.1 §7 (evitar deliberaciones infinitas).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M3 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7
- **Dependencias:** RF-COUNCIL-001, RF-CORE-020, RN-019
- **Trazabilidad:** OBJ-01, OBJ-05 · CU-09
- **Criterios de aceptación:**
  1. Al alcanzar el máximo de rondas, la deliberación pasa al cierre aunque no haya consenso.

#### RF-COUNCIL-005 · Acuerdos y desacuerdos
- **Descripción:** El cierre identifica explícitamente los acuerdos, los desacuerdos persistentes y los supuestos no verificados. Los desacuerdos no se omiten de la recomendación.
- **Justificación:** Requerido por F1.1 §7 (identificación de desacuerdos).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M3 · **Estado:** Aprobado · **Verificación:** Inspección
- **Fuente:** F1.1 §7
- **Dependencias:** RF-CORE-019
- **Trazabilidad:** OBJ-01, OBJ-10 · CU-09
- **Criterios de aceptación:**
  1. El resultado contiene una sección de desacuerdos, aunque esté vacía, con su justificación.

#### RF-COUNCIL-006 · Evaluación y recomendación
- **Descripción:** El resultado incluye la recomendación, las alternativas, la puntuación según los criterios, los riesgos, las evidencias y la validación técnica cuando procede (pruebas, documentación o PoC).
- **Justificación:** Requerido por F1.1 §7 (evaluación de propuestas, validación técnica).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M3 · **Estado:** Aprobado · **Verificación:** Inspección
- **Fuente:** F1.1 §7
- **Dependencias:** RF-COUNCIL-005
- **Trazabilidad:** OBJ-01 · CU-09
- **Criterios de aceptación:**
  1. Cada alternativa muestra su evaluación según todos los criterios definidos.

#### RF-COUNCIL-008 · Registro de la decisión
- **Descripción:** La usuaria acepta, modifica o rechaza la recomendación. La decisión se guarda en NOUS Memory como registro de decisión, con su contexto, alternativas, motivo y vigencia.
- **Justificación:** Enlaza Council con la memoria de decisiones (F1.1 §7 Memory).
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M3 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7
- **Dependencias:** RF-MEMORY-003
- **Trazabilidad:** OBJ-07, OBJ-10 · CU-09
- **Criterios de aceptación:**
  1. La decisión aprobada aparece en la memoria de decisiones del proyecto con un enlace a la deliberación.

### 10.9 NOUS Memory

#### RF-MEMORY-001 · Persistencia en PostgreSQL 17 con migraciones versionadas
- **Descripción:** Toda la persistencia estructurada de NOUS reside en la instancia oficial local de PostgreSQL 17, con la base `nous_dev` para el desarrollo y `nous_test` para las pruebas. Se accede con Drizzle ORM y `pg`, y el esquema evoluciona mediante migraciones versionadas de Drizzle Kit que se incluyen en la aplicación. Las migraciones usan un rol distinto del rol de ejecución (RNF-SEC-005). La administración manual se hace con DBeaver. La creación de bases, roles y credenciales sigue DP-01. Los datos de desarrollo (`nous_dev`), de pruebas (`nous_test` y bases temporales) y de uso cotidiano de NOUS se mantienen separados, junto con sus artefactos; la ubicación de los datos de uso cotidiano se concreta en ARCHITECTURE.md conforme a DP-01. Las pruebas nunca pueden ejecutarse de forma destructiva sobre datos reales: una salvaguarda verificable comprueba que la base y el directorio de destino son de pruebas antes de cualquier operación destructiva.
- **Justificación:** Es una tecnología aprobada (F1.1 §5) y resuelve C-02.
- **Prioridad:** P1 · **Criticidad:** Relevante · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §5, §7; H-PA; F1.3 §5 (DP-01); F1.4 §7
- **Dependencias:** DP-01, RNF-SEC-005
- **Trazabilidad:** OBJ-07 · CU-01
- **Cambio en v0.2:** Incorpora las bases, los roles y las herramientas de DP-01.
- **Cambio en v1.0:** Separación de los datos de desarrollo, pruebas y uso cotidiano, con salvaguarda frente a pruebas destructivas (F1.4 §7).
- **Criterios de aceptación:**
  1. Sobre una base vacía, las migraciones crean el esquema completo.
  2. Sobre la base de la versión anterior, la actualización conserva los datos (RNF-TEST-003).
  3. NOUS no se conecta a la instalación portable de PostgreSQL 18 (C-16).
  4. La aplicación no puede aplicar migraciones con su rol de ejecución (prueba de privilegios).
  5. Una suite de pruebas configurada contra una base o un directorio que no son de pruebas se detiene antes de modificar nada.

#### RF-MEMORY-002 · Memoria por proyecto y aislamiento
- **Descripción:** Todo dato de memoria, salvo el conocimiento global promovido explícitamente, está asociado a un proyecto. Las consultas exigen el proyecto como filtro obligatorio en la capa de acceso.
- **Justificación:** Evita la contaminación entre proyectos (F1.1 §7 Memory).
- **Prioridad:** P1 · **Criticidad:** Relevante · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7
- **Dependencias:** RF-MEMORY-001
- **Trazabilidad:** OBJ-07, OBJ-10 · CU-19
- **Criterios de aceptación:**
  1. Una prueba de fuga con dos proyectos no devuelve datos cruzados en ninguna consulta de la capa de acceso.
  2. Una consulta sin proyecto se rechaza, salvo para el conocimiento global.

#### RF-MEMORY-003 · Memoria de decisiones
- **Descripción:** Memory registra las decisiones del proyecto con este contenido:
  - el contexto;
  - las alternativas;
  - la decisión y su motivo;
  - el estado: propuesta, aprobada, sustituida o retirada;
  - los vínculos con ejecuciones y deliberaciones;
  - la vigencia.
- **Justificación:** Requerido por F1.1 §7 (memoria de decisiones).
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M3 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7
- **Dependencias:** RF-MEMORY-006
- **Trazabilidad:** OBJ-07 · CU-09, CU-19
- **Criterios de aceptación:**
  1. Cuando una decisión se sustituye, la anterior queda enlazada y deja de recuperarse como vigente.

#### RF-MEMORY-004 · Historial de ejecuciones
- **Descripción:** Memory conserva las ejecuciones con sus pasos, eventos, resultados, aprobaciones, consumo y evidencias. Los registros de hechos ya ocurridos son inmutables; solo pueden añadirse anotaciones y cambios de estado.
- **Justificación:** Requerido por F1.1 §7 (historial de ejecuciones).
- **Prioridad:** P1 · **Criticidad:** Relevante · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7
- **Dependencias:** RF-MEMORY-001
- **Trazabilidad:** OBJ-07, OBJ-10 · CU-12
- **Criterios de aceptación:**
  1. Ninguna operación de la aplicación permite editar los eventos registrados. Solo pueden eliminarse aplicando una política de retención que se audita.

#### RF-MEMORY-005 · Conocimiento reutilizable
- **Descripción:** Memory almacena conocimiento tipificado:
  - hechos del proyecto;
  - convenciones;
  - procedimientos;
  - soluciones;
  - errores conocidos.

  Cada elemento tiene un alcance (proyecto o global promovido), un nivel de confianza y un estado del ciclo de vida (sección 13.3).
- **Justificación:** Requerido por F1.1 §7 (conocimiento reutilizable).
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M3 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7
- **Dependencias:** RF-MEMORY-006, RF-MEMORY-008
- **Trazabilidad:** OBJ-04, OBJ-07 · CU-19
- **Criterios de aceptación:**
  1. Ningún elemento se crea sin tipo, alcance, procedencia y estado.

#### RF-MEMORY-006 · Procedencia
- **Descripción:** Cada elemento de conocimiento registra su procedencia:
  - la ejecución y el agente de origen;
  - los archivos con su hash;
  - el commit;
  - la fecha;
  - quién lo verificó y cómo.
- **Justificación:** Requerido por F1.1 §7 (procedencia).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M3 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7
- **Dependencias:** RF-MEMORY-004
- **Trazabilidad:** OBJ-07, OBJ-10 · CU-19
- **Criterios de aceptación:**
  1. Desde cualquier elemento se navega a su ejecución de origen, salvo que esta haya sido retirada por retención; en ese caso se conserva un resumen de procedencia.

#### RF-MEMORY-007 · Versionamiento
- **Descripción:** Las modificaciones del conocimiento generan versiones nuevas. Las anteriores se conservan y la usuaria puede restaurarlas; la restauración se audita. Memory y Skills comparten el mismo mecanismo de versionado (RF-SKILLS-010).
- **Justificación:** Requerido por F1.1 §7 (versionamiento).
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M3 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7
- **Dependencias:** RF-MEMORY-005
- **Absorbe:** RF-EVO-010 (parte de conocimiento)
- **Trazabilidad:** OBJ-04, OBJ-07 · CU-18, CU-19
- **Cambio en v0.2:** Consolida la restauración de versiones de conocimiento.
- **Criterios de aceptación:**
  1. Restaurar una versión crea una versión nueva con el contenido restaurado. La historia no se reescribe.
  2. Tras restaurar, la versión vigente coincide en hash con la versión elegida y la restauración queda auditada.

#### RF-MEMORY-008 · Vigencia del conocimiento
- **Descripción:** El conocimiento tiene una vigencia temporal o condicionada a fuentes, como el hash de un archivo o un commit. Cuando cambian sus fuentes, se marca automáticamente como *posiblemente obsoleto* hasta que se revalida o se invalida.
- **Justificación:** Requerido por F1.1 §7 (vigencia).
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M3 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7
- **Dependencias:** RF-MEMORY-006
- **Trazabilidad:** OBJ-04, OBJ-07 · CU-19
- **Criterios de aceptación:**
  1. Modificar un archivo fuente marca como posiblemente obsoleto el conocimiento que depende de él, antes de su siguiente recuperación.

#### RF-MEMORY-009 · Recuperación selectiva
- **Descripción:** Memory ofrece búsqueda por texto completo con las capacidades nativas de PostgreSQL, configurada para español y con una estrategia definida para los proyectos multilingües, y filtros por proyecto, tipo, vigencia, confianza y fecha. Los resultados se ordenan y se limitan. No se incorporan pgvector ni bases vectoriales externas sin evidencia de necesidad (DP-06).
- **Justificación:** Requerido por F1.1 §7 (recuperación selectiva). Usa solo tecnologías aprobadas.
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M3 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7; F1.3 §5 (DP-06)
- **Dependencias:** RF-MEMORY-002
- **Trazabilidad:** OBJ-05, OBJ-07 · CU-19
- **Cambio en v0.2:** Incorpora DP-06.
- **Criterios de aceptación:**
  1. Una búsqueda devuelve solo los elementos del proyecto activo y los globales promovidos, ordenados y dentro del límite.
  2. Una búsqueda en español encuentra las variantes flexionadas de un término (por ejemplo, singular y plural) en los datos de prueba.

#### RF-MEMORY-010 · Eliminación controlada de duplicados
- **Descripción:** Memory detecta duplicados exactos por hash de contenido normalizado. Al fusionarlos conserva todas las procedencias. La detección por similitud depende de DP-06. Ningún duplicado se elimina sin trazabilidad.
- **Justificación:** Requerido por F1.1 §7 (eliminación controlada de duplicados).
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M3 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7; P6
- **Dependencias:** RF-MEMORY-006
- **Trazabilidad:** OBJ-06, OBJ-07 · CU-19
- **Criterios de aceptación:**
  1. Dos elementos idénticos se consolidan en uno, que conserva ambas procedencias, y queda un registro de la consolidación.

#### RF-MEMORY-012 · Exportación
- **Descripción:** La usuaria puede exportar la memoria de un proyecto (decisiones, conocimiento e historial resumido) en formatos abiertos y documentados: JSON con esquema versionado para los datos y Markdown para el conocimiento y las decisiones (DP-12). La exportación excluye los secretos.
- **Justificación:** Requerido por F1.1 §7 (exportación).
- **Prioridad:** P2 · **Criticidad:** Relevante · **Entrega:** M3 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7; F1.3 §5 (DP-12)
- **Dependencias:** DP-12, RF-SENTINEL-001
- **Trazabilidad:** OBJ-07 · CU-19
- **Criterios de aceptación:**
  1. El archivo exportado supera la validación de su esquema y el escáner de secretos.

#### RF-MEMORY-013 · Copias de seguridad verificables
- **Descripción:** NOUS genera copias de seguridad completas y verificables. Una copia completa contiene:
  - la base de PostgreSQL, con `pg_dump` en formato personalizado;
  - los artefactos y evidencias persistentes que administra NOUS;
  - la configuración no sensible;
  - el conocimiento y las decisiones;
  - las Skills administradas, cuando existan;
  - un manifiesto con la lista de archivos, sus hashes y las versiones necesarias para restaurarla: NOUS, esquema de la base y PostgreSQL.

  Se excluyen las dependencias regenerables, las cachés innecesarias, las credenciales privadas de los proveedores y cualquier secreto en claro; las credenciales que gestiona NOUS se configuran de nuevo tras restaurar en otra cuenta o equipo. Los worktrees no forman parte de la copia, y si alguno tiene trabajo pendiente NOUS lo advierte al crearla. Cada copia se verifica mediante una restauración de prueba en una base y un directorio temporales. El destino es configurable y se recomienda fuera del SSD principal (DP-12). En M1 las copias son manuales y deben existir antes de depender de datos reales; desde M3 pueden programarse. Los parámetros de retención candidatos de P6 (7 diarias, 4 semanales y 3 mensuales) no son definitivos.
- **Justificación:** Requerido por F1.1 §7 (copias de seguridad) y F1.1 §12.
- **Prioridad:** P1 · **Criticidad:** Relevante · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7, §12; P6; F1.3 §5 (DP-12), §8; F1.4 §7
- **Dependencias:** RF-MEMORY-001, DP-12
- **Ampliación:** M3 — copias programadas por el planificador interno, con verificación periódica y retención (RF-STORAGE-003).
- **Absorbe:** RF-STORAGE-009
- **Trazabilidad:** OBJ-07, OBJ-10 · CU-20
- **Cambio en v0.2:** Copias manuales verificables en M1 y programadas en M3. Consolida RF-STORAGE-009.
- **Cambio en v1.0:** Copia completa con artefactos, configuración no sensible y manifiesto de hashes y versiones (F1.4 §7).
- **Criterios de aceptación:**
  1. Cada copia registra su tamaño, su hash y el resultado de verificación.
  2. Una copia no verificada no cuenta para la retención.
  3. Cada copia manual se verifica con una restauración de prueba en una base temporal antes de declararse válida.
  4. Desde M3, cada ciclo de verificación configurado registra al menos una restauración de prueba.
  5. El manifiesto de cada copia lista todos sus archivos con su hash y las versiones de NOUS, del esquema y de PostgreSQL.
  6. Ninguna copia contiene credenciales de proveedores ni secretos en claro (prueba con credenciales ficticias y el detector de RF-SENTINEL-022).

#### RF-MEMORY-014 · Restauración
- **Descripción:** La restauración se realiza sobre una base nueva o vacía y un directorio de artefactos nuevo, y se verifica antes de activarse. Comprueba que la versión de la copia es compatible con la instalación, que los hashes coinciden con el manifiesto y que ninguna referencia de la base apunta a un artefacto inexistente. No sobrescribe los datos vigentes sin una confirmación explícita y una copia previa.
- **Justificación:** Requerido por F1.1 §7 (restauración).
- **Prioridad:** P1 · **Criticidad:** Relevante · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7; F1.4 §7
- **Dependencias:** RF-MEMORY-013
- **Trazabilidad:** OBJ-07, OBJ-10 · CU-20
- **Cambio en v0.2:** Pasa a M1 con las copias manuales.
- **Cambio en v1.0:** Restauración de la copia completa con verificación de versiones, hashes y referencias (F1.4 §7).
- **Criterios de aceptación:**
  1. Una prueba restaura una copia en una base temporal y compara los conteos y los hashes de los datos de referencia.
  2. Tras restaurar una copia de prueba, una verificación de integridad no encuentra referencias de la base a artefactos inexistentes.
  3. Una copia cuyos hashes no coinciden con su manifiesto, o de una versión incompatible, se rechaza indicando el motivo y las versiones.

#### RF-MEMORY-015 · Prevención de contaminación entre proyectos
- **Descripción:** El conocimiento de un proyecto solo se vuelve global mediante una promoción explícita aprobada por la usuaria, que conserva la procedencia. Por defecto, Cortex no recupera conocimiento de otros proyectos.
- **Justificación:** Requerido por F1.1 §7 (prevención de contaminación entre proyectos).
- **Prioridad:** P1 · **Criticidad:** Relevante · **Entrega:** M3 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7
- **Dependencias:** RF-MEMORY-002, RN-013
- **Trazabilidad:** OBJ-07, OBJ-10 · CU-19
- **Criterios de aceptación:**
  1. El conocimiento del proyecto A no aparece en las recuperaciones del proyecto B hasta que se promueve.

#### RF-MEMORY-016 · Memoria fijada
- **Descripción:** La usuaria puede fijar elementos de conocimiento, ejecuciones o evidencias. Lo fijado queda excluido de la retención automática y de la eliminación de duplicados.
- **Justificación:** F1.1 §12 exige proteger la información fijada.
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M3 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §12; P6
- **Dependencias:** RF-STORAGE-003
- **Trazabilidad:** OBJ-07 · CU-19
- **Criterios de aceptación:**
  1. La retención nunca elimina un elemento fijado (prueba con datos vencidos y fijados).

### 10.10 NOUS Evolution

Evolution genera propuestas basadas en evidencias y nunca las aplica sin aprobación (RN-006). La evaluación A/B, las métricas históricas, la restauración de versiones, la reutilización de soluciones y la prohibición de reentrenar modelos se consolidaron en mecanismos compartidos (anexo B). En el MVP solo se incluye el aprendizaje continuo básico (sección 24.1).

#### RF-EVO-001 · Registro de ejecuciones verificadas
- **Descripción:** Evolution solo aprende de las ejecuciones verificadas según RN-012: completadas, con verificación aplicable superada y con resultado aprobado por la usuaria.
- **Justificación:** F1.1 §7 exige basarse en ejecuciones verificadas.
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M3 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7
- **Dependencias:** RF-MEMORY-004, RN-012
- **Trazabilidad:** OBJ-04 · CU-18
- **Cambio en v0.2:** Pasa a M3 como base del aprendizaje continuo básico.
- **Criterios de aceptación:**
  1. Una ejecución rechazada, cancelada o sin verificar no genera aprendizaje.

#### RF-EVO-002 · Identificación de errores recurrentes
- **Descripción:** Evolution agrupa los errores por categoría, causa y contexto (agente, tipo de tarea y proyecto). Señala los recurrentes con su frecuencia y sus ejemplos.
- **Justificación:** Requerido por F1.1 §7.
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** PM · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7
- **Dependencias:** RF-NEXUS-012
- **Trazabilidad:** OBJ-04 · CU-18
- **Criterios de aceptación:**
  1. El informe de recurrencias enlaza cada patrón con las ejecuciones que lo sustentan.

#### RF-EVO-003 · Registro de procedimientos exitosos
- **Descripción:** Evolution convierte los pasos de las ejecuciones verificadas en propuestas de procedimiento: conocimiento procedural en estado *candidato*.
- **Justificación:** Requerido por F1.1 §7.
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M3 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7
- **Dependencias:** RF-EVO-001, RF-MEMORY-005
- **Trazabilidad:** OBJ-04 · CU-18
- **Cambio en v0.2:** Pasa a M3 (aprendizaje continuo básico).
- **Criterios de aceptación:**
  1. Ningún procedimiento pasa a *vigente* sin la aprobación de la usuaria.

#### RF-EVO-006 · Propuestas de nuevas Skills
- **Descripción:** Evolution puede generar borradores de Skills a partir de procedimientos vigentes. Cada borrador entra en cuarentena con su procedencia y nunca se activa automáticamente (RN-006).
- **Justificación:** Requerido por F1.1 §7.
- **Prioridad:** P2 · **Criticidad:** Relevante · **Entrega:** PM · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7; P7
- **Dependencias:** RF-SKILLS-004, RN-005, RN-006
- **Trazabilidad:** OBJ-04, OBJ-08 · CU-18
- **Criterios de aceptación:**
  1. Un borrador generado está en estado *cuarentena* y no figura en el contexto de ningún agente.
  2. Ningún borrador puede declarar permisos concedidos; solo puede solicitarlos.

#### RF-EVO-007 · Propuestas de actualización de Skills
- **Descripción:** Evolution propone cambios a Skills existentes con un diff, un motivo y evidencias. El cambio genera una versión nueva en cuarentena.
- **Justificación:** Requerido por F1.1 §7.
- **Prioridad:** P2 · **Criticidad:** Relevante · **Entrega:** PM · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7
- **Dependencias:** RF-SKILLS-010
- **Trazabilidad:** OBJ-04, OBJ-08 · CU-18
- **Criterios de aceptación:**
  1. La versión activa no cambia hasta que la nueva supera la evaluación y la aprobación.

#### RF-EVO-011 · Invalidación de conocimiento obsoleto
- **Descripción:** Evolution propone invalidar el conocimiento contradicho por ejecuciones verificadas posteriores o cuyas fuentes cambiaron (RF-MEMORY-008). La invalidación se aplica con aprobación o, si así se configura, de forma automática solo para marcar *posiblemente obsoleto*.
- **Justificación:** Requerido por F1.1 §7.
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M3 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7
- **Dependencias:** RF-MEMORY-008
- **Trazabilidad:** OBJ-04, OBJ-07 · CU-18
- **Cambio en v0.2:** Pasa a M3 (aprendizaje continuo básico): solo propuestas, con aprobación.
- **Criterios de aceptación:**
  1. El conocimiento invalidado deja de recuperarse y conserva su historial.

### 10.11 NOUS Skills

#### RF-SKILLS-001 · Skills de desarrollo frente a Skills administradas
- **Descripción:** NOUS distingue dos tipos de Skills:
  - **Tipo A, de desarrollo.** Se usan para desarrollar NOUS y residen en su repositorio.
  - **Tipo B, administradas.** NOUS las gestiona para los proyectos de la usuaria y residen en un almacén propio, fuera de las rutas que escanean los agentes.

  Los dos tipos tienen registros, interfaces y políticas separados.
- **Justificación:** F1.1 §7 lo exige y P7 lo diseñó.
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Inspección
- **Fuente:** F1.1 §7; P7
- **Dependencias:** Ninguna
- **Trazabilidad:** OBJ-08, OBJ-10 · CU-16
- **Cambio en v0.2:** Pasa a M0: la distinción rige desde las primeras Skills de desarrollo.
- **Criterios de aceptación:**
  1. Ninguna Skill de tipo B se almacena en `.agents/skills`, `.claude/skills` ni otra ruta escaneada automáticamente por los agentes.

#### RF-SKILLS-002 · Descubrimiento
- **Descripción:** Para cada proyecto y agente, NOUS inventaría en modo de solo lectura las Skills que el agente vería: ubicaciones de proyecto, de usuario, de sistema y de plugins, según la documentación del proveedor. Detecta duplicados y colisiones de nombre.
- **Justificación:** Requerido por F1.1 §7. Aplica la metodología de P7.
- **Prioridad:** P2 · **Criticidad:** Relevante · **Entrega:** M3 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7; P7; DOC-EXT
- **Dependencias:** RF-NEXUS-003
- **Trazabilidad:** OBJ-08 · CU-16
- **Criterios de aceptación:**
  1. El inventario no ejecuta ningún script de las Skills.
  2. Indica la precedencia efectiva cuando hay nombres duplicados.

#### RF-SKILLS-003 · Registro de Skills
- **Descripción:** El registro guarda para cada Skill:
  - nombre y espacio de nombres;
  - descripción;
  - versión;
  - procedencia y licencia;
  - hash por archivo;
  - compatibilidad por proveedor;
  - dependencias;
  - permisos solicitados y concedidos;
  - estado;
  - evaluaciones y métricas.
- **Justificación:** Requerido por F1.1 §7. Corresponde al diseño conceptual de P7.
- **Prioridad:** P1 · **Criticidad:** Relevante · **Entrega:** M3 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7; P7
- **Dependencias:** RF-MEMORY-001
- **Trazabilidad:** OBJ-08, OBJ-10 · CU-16
- **Criterios de aceptación:**
  1. Ninguna Skill se registra sin nombre conforme al estándar, licencia declarada (o "sin licencia", lo que bloquea su activación), procedencia y hash.

#### RF-SKILLS-004 · Instalación controlada en cuarentena
- **Descripción:** Las Skills administradas se incorporan desde una carpeta local o desde un repositorio con commit fijado. Entran en *cuarentena* sin ejecutar ningún script y sin quedar expuestas a los agentes.
- **Justificación:** Requerido por F1.1 §7 (instalación controlada, cuarentena).
- **Prioridad:** P2 · **Criticidad:** Crítica · **Entrega:** PM · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7; P7
- **Dependencias:** RF-SKILLS-003
- **Trazabilidad:** OBJ-08, OBJ-10 · CU-16
- **Criterios de aceptación:**
  1. Durante la instalación no se crea ningún proceso hijo de los scripts de la Skill (supervisión de procesos).
  2. La Skill no aparece en el contexto de ningún agente mientras está en cuarentena.

#### RF-SKILLS-005 · Análisis estático en cuarentena
- **Descripción:** NOUS analiza la Skill sin ejecutarla y genera un informe que forma parte de la revisión. El análisis cubre:
  - la validez del frontmatter según el estándar;
  - el tamaño del cuerpo y del catálogo;
  - los scripts y sus lenguajes;
  - las señales de red, de ejecución, de instalación y de acceso a credenciales;
  - las herramientas preaprobadas (`allowed-tools`);
  - los enlaces y referencias externas.
- **Justificación:** Requerido por F1.1 §7 (revisión de Skills) y por los riesgos identificados en P7.
- **Prioridad:** P2 · **Criticidad:** Crítica · **Entrega:** PM · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7; P7
- **Dependencias:** RF-SKILLS-004
- **Trazabilidad:** OBJ-08, OBJ-10 · CU-16
- **Criterios de aceptación:**
  1. Una Skill de prueba con señales de red y preaprobación amplia genera advertencias específicas en el informe.

#### RF-SKILLS-006 · Compatibilidad por proveedor
- **Descripción:** NOUS determina la compatibilidad de cada Skill con cada agente según los campos que soporta el proveedor (por ejemplo, el frontmatter de Claude Code o `agents/openai.yaml` de Codex), las colisiones de nombre y las reglas de precedencia.
- **Justificación:** Requerido por F1.1 §7 (compatibilidad). Las diferencias se documentaron en P7.
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** PM · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7; P7; DOC-EXT
- **Dependencias:** RF-SKILLS-003
- **Trazabilidad:** OBJ-08 · CU-17
- **Criterios de aceptación:**
  1. NOUS no permite activar una Skill en un agente incompatible y explica el motivo.

#### RF-SKILLS-007 · Dependencias de Skills
- **Descripción:** Las dependencias que declara una Skill (herramientas, binarios, MCP y paquetes) se verifican sin instalarlas. Una dependencia ausente bloquea la activación o la degrada, según la política.
- **Justificación:** Requerido por F1.1 §7 (dependencias). Evita instalaciones implícitas.
- **Prioridad:** P2 · **Criticidad:** Relevante · **Entrega:** PM · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7; P7
- **Dependencias:** RF-SKILLS-003
- **Trazabilidad:** OBJ-08 · CU-17
- **Criterios de aceptación:**
  1. NOUS nunca instala automáticamente una dependencia declarada por una Skill.

#### RF-SKILLS-008 · Permisos solicitados y concedidos
- **Descripción:** Una Skill solo *solicita* permisos. Sentinel los *concede* según la política y la aprobación de la usuaria. Las herramientas preaprobadas por Skills de terceros no se honran automáticamente.
- **Justificación:** F1.1 §7 y RN-005: ninguna Skill se concede permisos a sí misma.
- **Prioridad:** P2 · **Criticidad:** Crítica · **Entrega:** PM · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §2, §7; P7
- **Dependencias:** RF-SENTINEL-019, RN-005
- **Trazabilidad:** OBJ-08, OBJ-10 · CU-16
- **Criterios de aceptación:**
  1. Una Skill que declara `allowed-tools` amplios se activa sin esas preaprobaciones salvo concesión explícita, que queda auditada.

#### RF-SKILLS-009 · Activación y desactivación
- **Descripción:** Las Skills se activan y desactivan por proyecto y agente. Solo pueden activarse las aprobadas, íntegras y compatibles. Sentinel gobierna la revisión previa: análisis estático, licencia, permisos solicitados, evaluación y aprobación, y bloquea la activación si falta cualquiera de esos elementos. El mecanismo de entrega a cada proveedor, que no debe escribir en el repositorio del proyecto sin aprobación, queda en DP-08.
- **Justificación:** Requerido por F1.1 §7.
- **Prioridad:** P2 · **Criticidad:** Crítica · **Entrega:** PM · **Estado:** Sujeto a PoC · **Verificación:** Integración
- **Fuente:** F1.1 §7; P7
- **Dependencias:** RF-SKILLS-005, RF-SKILLS-006, RF-SKILLS-011, DP-08
- **Absorbe:** RF-SENTINEL-010
- **Trazabilidad:** OBJ-08, OBJ-10 · CU-16, CU-17
- **Cambio en v0.2:** Consolida la revisión de Skills de Sentinel.
- **Criterios de aceptación:**
  1. Desactivar una Skill la retira del contexto de la siguiente sesión o paso del agente.
  2. Activarla no modifica archivos del proyecto sin aprobación.
  3. Ninguna Skill de tipo B pasa a *activa* sin todos los elementos del proceso de revisión registrados.

#### RF-SKILLS-010 · Versiones
- **Descripción:** Cada cambio en una Skill genera una versión nueva con número semántico, hash del paquete y registro de cambios. Las versiones anteriores se conservan para poder restaurarlas. La usuaria puede restaurar una versión anterior; la restauración se audita y usa el mismo mecanismo de versionado que Memory (RF-MEMORY-007).
- **Justificación:** Requerido por F1.1 §7 (versiones).
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** PM · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7
- **Dependencias:** RF-SKILLS-003, RF-MEMORY-007
- **Absorbe:** RF-EVO-010 (parte de Skills)
- **Trazabilidad:** OBJ-04, OBJ-08 · CU-17, CU-18
- **Cambio en v0.2:** Consolida la restauración de versiones de Skills.
- **Criterios de aceptación:**
  1. No pueden coexistir dos versiones activas de la misma Skill en el mismo proyecto y agente.
  2. Tras restaurar, la versión activa coincide en hash con la versión elegida.

#### RF-SKILLS-011 · Integridad
- **Descripción:** El contenido de cada Skill se verifica contra los hashes registrados antes de activarla y periódicamente. Ante una discrepancia, la Skill se suspende y se notifica.
- **Justificación:** Requerido por F1.1 §7 (integridad). Corresponde a `skills.lock.json` de P7.
- **Prioridad:** P2 · **Criticidad:** Crítica · **Entrega:** PM · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7; P7
- **Dependencias:** RF-SKILLS-003
- **Trazabilidad:** OBJ-08, OBJ-10 · CU-17
- **Criterios de aceptación:**
  1. Modificar un archivo de una Skill activa provoca su suspensión antes de su siguiente uso.

#### RF-SKILLS-012 · Licencias y procedencia
- **Descripción:** Para activar una Skill se requiere una licencia identificada y compatible con su uso, una procedencia verificable y la atribución que exija la licencia.
- **Justificación:** Requerido por F1.1 §7 (licencias, procedencia).
- **Prioridad:** P2 · **Criticidad:** Crítica · **Entrega:** PM · **Estado:** Aprobado · **Verificación:** Inspección
- **Fuente:** F1.1 §7; P7
- **Dependencias:** RF-SKILLS-003
- **Trazabilidad:** OBJ-08, OBJ-10 · CU-16
- **Criterios de aceptación:**
  1. NOUS no permite aprobar una Skill sin licencia identificada.

#### RF-SKILLS-015 · Skills de desarrollo de NOUS (tipo A)
- **Descripción:** El repositorio de NOUS adopta el diseño aprobado:
  - `.agents/skills/` como fuente única;
  - `.claude/skills/` como réplica generada;
  - `skills.lock.json` para la trazabilidad;
  - `tools/skills/` para la sincronización y la validación.

  Lo implementa una fase posterior, sobre las 11 Skills consolidadas en P7.
- **Justificación:** Diseño aprobado en F1.1 §2.
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Inspección
- **Fuente:** F1.1 §2; P7
- **Dependencias:** Ninguna
- **Trazabilidad:** OBJ-08 · CU-16
- **Cambio en v0.2:** Pasa a P1: las primeras Skills de desarrollo forman parte de M0 (F1.3 §8).
- **Criterios de aceptación:**
  1. La validación detecta cualquier diferencia entre la fuente, la réplica y el lock.
  2. No se usan enlaces simbólicos ni junctions.
  3. Las Skills propias usan el prefijo `nous-`.

#### RF-SKILLS-016 · Revocación
- **Descripción:** La usuaria puede revocar una Skill: queda inactiva de inmediato en todos los proyectos, se retira de las sesiones nuevas y el hecho se audita. Las sesiones en curso que ya cargaron la Skill se muestran con un aviso para que la usuaria decida si cerrarlas.
- **Justificación:** Permite responder ante incidentes.
- **Prioridad:** P2 · **Criticidad:** Crítica · **Entrega:** PM · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** Analista; P7
- **Dependencias:** RF-SKILLS-009
- **Trazabilidad:** OBJ-10 · CU-17
- **Cambio en v0.2:** Aprobado (F1.2) con aviso de las sesiones activas.
- **Criterios de aceptación:**
  1. Tras la revocación, ningún paso nuevo expone la Skill.
  2. Al revocar, NOUS lista las sesiones activas afectadas.

### 10.12 NOUS Terminal

#### RF-TERMINAL-001 · Terminal interactiva real
- **Descripción:** NOUS integra una terminal interactiva real: xterm.js como interfaz y node-pty sobre Windows ConPTY como pseudoconsola. Se ejecuta fuera del proceso de renderizado.
- **Justificación:** Requerido por F1.1 §7 (Terminal). Son tecnologías aprobadas (F1.1 §5).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M2 · **Estado:** Sujeto a PoC · **Verificación:** E2E
- **Fuente:** F1.1 §5, §7
- **Dependencias:** DP-04, RF-SENTINEL-005
- **Trazabilidad:** OBJ-03, OBJ-11 · CU-13
- **Criterios de aceptación:**
  1. Programas interactivos (por ejemplo, un prompt de PowerShell con autocompletado o `git log` con paginador) funcionan con entrada y salida correctas.
  2. El renderer no accede directamente a node-pty.

#### RF-TERMINAL-002 · Shells soportados
- **Descripción:** NOUS detecta e inicia PowerShell, CMD y Git Bash. Los shells no instalados se muestran como no disponibles. La usuaria elige el shell por defecto.
- **Justificación:** Requerido por F1.1 §7.
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** F1.1 §7
- **Dependencias:** RF-TERMINAL-001
- **Trazabilidad:** OBJ-11 · CU-13
- **Criterios de aceptación:**
  1. Cada shell disponible abre una sesión funcional en el equipo de referencia.

#### RF-TERMINAL-003 · Múltiples sesiones y pestañas
- **Descripción:** La terminal admite varias sesiones simultáneas organizadas en pestañas con nombre, shell, proyecto y tipo (personal o de agente).
- **Justificación:** Requerido por F1.1 §7.
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** F1.1 §7
- **Dependencias:** RF-TERMINAL-001
- **Trazabilidad:** OBJ-11 · CU-13
- **Criterios de aceptación:**
  1. Cerrar una pestaña termina solo su sesión y su árbol de procesos.

#### RF-TERMINAL-004 · Paneles divididos
- **Descripción:** La usuaria puede dividir la terminal en paneles horizontales y verticales, cada uno con su propia sesión.
- **Justificación:** Requerido por F1.1 §7.
- **Prioridad:** P3 · **Criticidad:** No aplica · **Entrega:** PM · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** F1.1 §7
- **Dependencias:** RF-TERMINAL-003
- **Trazabilidad:** OBJ-11 · CU-13
- **Cambio en v0.2:** Pasa a PM (terminal avanzada).
- **Criterios de aceptación:**
  1. Cada panel mantiene su foco de teclado y su sesión de forma independiente.

#### RF-TERMINAL-005 · Redimensionamiento
- **Descripción:** Los cambios de tamaño de la ventana, el panel o la fuente se propagan a la pseudoconsola (filas y columnas) sin corromper la salida.
- **Justificación:** Requerido por F1.1 §7.
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** F1.1 §7
- **Dependencias:** RF-TERMINAL-001
- **Trazabilidad:** OBJ-11 · CU-13
- **Criterios de aceptación:**
  1. Tras redimensionar, un programa de pantalla completa se redibuja correctamente.

#### RF-TERMINAL-006 · Directorio de trabajo por proyecto
- **Descripción:** Las sesiones se inician en la raíz del proyecto activo o en el worktree de la ejecución correspondiente. El directorio se muestra en la pestaña.
- **Justificación:** Requerido por F1.1 §7.
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** F1.1 §7
- **Dependencias:** RF-PROJ-001
- **Trazabilidad:** OBJ-11 · CU-13
- **Criterios de aceptación:**
  1. Una sesión nueva en el proyecto A informa como directorio actual la ruta canónica de A.

#### RF-TERMINAL-007 · Ejecución manual
- **Descripción:** En la terminal personal, la usuaria ejecuta comandos libremente con sus propios permisos de sistema operativo. NOUS no intercepta ni bloquea esos comandos. Solo aplica los filtros de persistencia y de envío a IA (RF-TERMINAL-014).
- **Justificación:** Requerido por F1.1 §7 (ejecución manual).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** F1.1 §7
- **Dependencias:** RF-TERMINAL-001
- **Trazabilidad:** OBJ-11 · CU-13
- **Criterios de aceptación:**
  1. Los comandos tecleados en la terminal personal se ejecutan sin solicitar aprobaciones de NOUS.

#### RF-TERMINAL-008 · Separación entre la terminal personal y los procesos de agentes
- **Descripción:** Las sesiones personales y los procesos de agentes son entidades separadas e identificadas visualmente. Los agentes no pueden leer las sesiones personales, escribir en ellas ni crearlas. La usuaria solo puede compartir una selección concreta de forma explícita (RF-TERMINAL-013).
- **Justificación:** Requerido por F1.1 §7 y RN-010.
- **Prioridad:** P1 · **Criticidad:** Crítica · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7
- **Dependencias:** RF-SENTINEL-005
- **Trazabilidad:** OBJ-10 · CU-13, CU-14
- **Criterios de aceptación:**
  1. No existe en la superficie de herramientas de los agentes ninguna operación sobre sesiones personales (prueba de contrato).

#### RF-TERMINAL-009 · Supervisión de procesos de agentes
- **Descripción:** Los comandos y procesos que lanzan los agentes, o que NOUS lanza en su nombre, se muestran en tiempo real en vistas de solo lectura. Cada uno muestra su comando, directorio, agente, ejecución, árbol de procesos y estado.
- **Justificación:** Requerido por F1.1 §7 (supervisión de agentes).
- **Prioridad:** P1 · **Criticidad:** Relevante · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** F1.1 §7
- **Dependencias:** RF-NEXUS-010
- **Trazabilidad:** OBJ-10 · CU-14
- **Criterios de aceptación:**
  1. La vista de supervisión no acepta entrada de teclado hacia el proceso del agente, salvo la cancelación.
  2. Cuando el proveedor no expone sus procesos internos, la vista lo indica.

#### RF-TERMINAL-010 · Visualización de eventos
- **Descripción:** La terminal marca los límites de cada comando: inicio, fin, código de salida y duración, cuando el shell lo permite. Facilita navegar entre comandos.
- **Justificación:** Requerido por F1.1 §7.
- **Prioridad:** P3 · **Criticidad:** No aplica · **Entrega:** PM · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** F1.1 §7
- **Dependencias:** RF-TERMINAL-001
- **Trazabilidad:** OBJ-11 · CU-13
- **Cambio en v0.2:** Pasa a PM (terminal avanzada).
- **Criterios de aceptación:**
  1. En los shells con integración disponible, cada comando completado muestra su código de salida.

#### RF-TERMINAL-011 · Cancelación de procesos
- **Descripción:** La usuaria puede interrumpir un proceso (equivalente a `Ctrl+C`) o terminar su árbol completo. La terminación forzada de procesos de agentes se propaga al estado de la ejecución.
- **Justificación:** Requerido por F1.1 §7 (cancelación de procesos).
- **Prioridad:** P1 · **Criticidad:** Relevante · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7
- **Dependencias:** RF-TERMINAL-001, RF-SENTINEL-021
- **Trazabilidad:** OBJ-10 · CU-10, CU-14
- **Criterios de aceptación:**
  1. Tras terminar el árbol, la lista de procesos del sistema no contiene descendientes del proceso cancelado.

#### RF-TERMINAL-012 · Selección de resultados
- **Descripción:** La usuaria puede seleccionar texto de la salida, copiarlo o enviarlo a análisis.
- **Justificación:** Requerido por F1.1 §7.
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** F1.1 §7
- **Dependencias:** RF-TERMINAL-001
- **Ampliación:** PM — selección de bloques completos de comando y salida (RF-TERMINAL-010).
- **Trazabilidad:** OBJ-11 · CU-15
- **Cambio en v0.2:** La selección de bloques depende de las marcas de comando (PM) y pasa a ampliación.
- **Criterios de aceptación:**
  1. El texto seleccionado se copia o se envía a análisis sin alteraciones, dentro de los límites del búfer.
  2. Desde PM, seleccionar un bloque de comando incluye el comando y su salida completa.

#### RF-TERMINAL-013 · Análisis asistido por IA
- **Descripción:** La usuaria puede enviar una selección a un agente elegido para que la analice. Antes del envío se muestra una vista previa con el filtrado de información sensible aplicado y el proveedor de destino.
- **Justificación:** Requerido por F1.1 §7.
- **Prioridad:** P2 · **Criticidad:** Relevante · **Entrega:** M3 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** F1.1 §7
- **Dependencias:** RF-TERMINAL-014, RF-SENTINEL-017
- **Trazabilidad:** OBJ-03 · CU-15
- **Criterios de aceptación:**
  1. Nada se envía sin la confirmación de la vista previa.
  2. El contenido enviado coincide exactamente con el previsualizado.

#### RF-TERMINAL-014 · Filtrado de información sensible
- **Descripción:** Antes de persistir salidas de la terminal, enviarlas a un agente o incluirlas en registros y evidencias, NOUS aplica la detección y redacción de secretos de RF-SENTINEL-022. La visualización en vivo de la terminal personal no se altera, salvo que la usuaria lo configure.
- **Justificación:** Requerido por F1.1 §7.
- **Prioridad:** P1 · **Criticidad:** Crítica · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** Unitaria
- **Fuente:** F1.1 §7
- **Dependencias:** RF-SENTINEL-022
- **Trazabilidad:** OBJ-10 · CU-15
- **Cambio en v0.2:** La detección pasa a RF-SENTINEL-022 (M0); este requisito la aplica a la terminal.
- **Criterios de aceptación:**
  1. Un conjunto de prueba de secretos sintéticos aparece redactado en los registros, las evidencias y los envíos.
  2. La salida de la terminal pasa por el mismo detector que los registros (prueba con el mismo conjunto).

#### RF-TERMINAL-015 · Reducción de resultados repetitivos
- **Descripción:** Para el contexto de los agentes y las vistas resumidas, NOUS colapsa las líneas repetidas, las barras de progreso y el ruido conocido. Indica cuántas líneas se omitieron y conserva el acceso a la salida completa dentro de la retención.
- **Justificación:** Requerido por F1.1 §7 y P6. Reduce tokens.
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M3 · **Estado:** Aprobado · **Verificación:** Unitaria
- **Fuente:** F1.1 §7; P6
- **Dependencias:** RF-TERMINAL-016
- **Trazabilidad:** OBJ-05 · CU-15
- **Criterios de aceptación:**
  1. Una salida con 1.000 líneas idénticas se resume en una línea con su contador.
  2. La salida completa sigue disponible según la retención configurada.

#### RF-TERMINAL-016 · Búferes limitados y retención configurable
- **Descripción:** La terminal funciona con estos límites:
  - un búfer circular de historial por sesión;
  - un tope de captura por comando;
  - el excedente se vuelca a un archivo comprimido con tiempo de vida;
  - una retención configurable por tipo de sesión.

  Los valores candidatos de P6 (10.000 líneas por sesión y 5 MB por comando) están pendientes de benchmark.
- **Justificación:** Requerido por F1.1 §7 y §12.
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M2 · **Estado:** Pendiente de benchmark · **Verificación:** Benchmark
- **Fuente:** F1.1 §7, §12; P6
- **Dependencias:** RF-STORAGE-004, RF-STORAGE-006
- **Ampliación:** M3 — retención configurable por tipo de sesión (RF-STORAGE-003).
- **Trazabilidad:** OBJ-06 · CU-29
- **Cambio en v0.2:** La dependencia hacia la retención global (M3) se convierte en ampliación.
- **Criterios de aceptación:**
  1. Una salida que supera el tope no incrementa la memoria del proceso por encima del límite medido en BM-05.
  2. El excedente queda accesible hasta su vencimiento.

#### RF-TERMINAL-017 · Prohibición de elusión de restricciones
- **Descripción:** Todo comando que solicita un agente pasa por las políticas de Sentinel, cualquiera que sea el medio (herramienta del proveedor, terminal de agente o MCP), en la medida en que el proveedor exponga y aplique el control. Ningún agente puede usar la terminal personal, ni la interfaz para inyectar texto en ella, como vía para eludir restricciones. Los subprocesos que lanza un comando aprobado no se supervisan uno a uno; esta limitación se declara (RF-SENTINEL-025).
- **Justificación:** F1.1 §7 lo exige expresamente.
- **Prioridad:** P1 · **Criticidad:** Crítica · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7
- **Dependencias:** RF-TERMINAL-008, RF-SENTINEL-004
- **Trazabilidad:** OBJ-10 · CU-14
- **Cambio en v0.2:** Reformulado para no prometer más de lo que el proveedor permite mediar (F1.2 §7).
- **Criterios de aceptación:**
  1. Una prueba con un agente simulado que intenta escribir en una sesión personal recibe un rechazo, que queda auditado.
  2. El diagnóstico de cada agente indica qué medios de ejecución de comandos puede mediar NOUS y cuáles no.

#### RF-TERMINAL-018 · Restauración de la disposición
- **Descripción:** Al reiniciar NOUS se restauran las pestañas, los paneles y los directorios de las sesiones personales. Los procesos no se restauran. El historial visible se restaura solo si la retención lo permite.
- **Justificación:** Facilidad de uso.
- **Prioridad:** P4 · **Criticidad:** No aplica · **Entrega:** PM · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** Analista
- **Dependencias:** RF-STUDIO-012
- **Trazabilidad:** OBJ-11 · CU-13
- **Cambio en v0.2:** Pospuesto a PM (F1.2); se mantiene separado de RF-STUDIO-012.
- **Criterios de aceptación:**
  1. Tras reiniciar, la disposición coincide con la anterior y ninguna sesión ejecuta comandos de forma automática.

### 10.13 NOUS Sentinel

#### RF-SENTINEL-001 · Protección de credenciales
- **Descripción:** Las credenciales que NOUS gestione se cifran con `safeStorage` de Electron (DPAPI en Windows), cuya API vigente se evalúa antes de implementarse. Por ejemplo: claves de API opcionales y la credencial de PostgreSQL. Nunca se escriben en texto plano en archivos, en la base, en registros, en evidencias ni en el contexto de los agentes, y nunca llegan al renderer. **Limitación declarada:** DPAPI protege frente a otras cuentas de Windows y frente al robo del disco, pero no frente a los procesos que se ejecutan con la misma cuenta de la usuaria, incluido un agente sin sandbox.
- **Justificación:** Requerido por F1.1 §7 (Sentinel: protección de credenciales).
- **Prioridad:** P1 · **Criticidad:** Crítica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7; P4.2; F1.3 §5 (DP-01), §9
- **Dependencias:** Ninguna
- **Trazabilidad:** OBJ-10 · CU-03
- **Cambio en v0.2:** Declara el límite de DPAPI (F1.2 §7).
- **Criterios de aceptación:**
  1. Un escaneo de la base, los registros y los datos de usuario tras una sesión de prueba no encuentra las credenciales de prueba.
  2. El renderer nunca recibe una credencial en claro.
  3. La limitación de DPAPI figura en el diagnóstico de seguridad y en la sección 15.3.

#### RF-SENTINEL-002 · Comunicación IPC segura
- **Descripción:** El renderer se ejecuta con `contextIsolation: true`, `sandbox: true` y `nodeIntegration: false`. El preload expone mediante `contextBridge` una API mínima de operaciones concretas. El proceso principal valida con Zod cada mensaje y su remitente.
- **Justificación:** Requerido por F1.1 §7 y H-PA.
- **Prioridad:** P1 · **Criticidad:** Crítica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7; H-PA
- **Dependencias:** Ninguna
- **Trazabilidad:** OBJ-10 · CU-01
- **Criterios de aceptación:**
  1. Una prueba automatizada verifica las tres opciones de seguridad en todas las ventanas.
  2. Un mensaje IPC con un esquema inválido o de un remitente no autorizado se rechaza y se registra.

#### RF-SENTINEL-003 · Validación de entradas
- **Descripción:** Todas las entradas externas se validan con esquemas explícitos antes de usarse: IPC, configuración, eventos de proveedores, archivos de Skills, importaciones y respuestas de MCP.
- **Justificación:** Requerido por F1.1 §7 (validación de entradas).
- **Prioridad:** P1 · **Criticidad:** Crítica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Unitaria
- **Fuente:** F1.1 §7; H-PA
- **Dependencias:** RF-SENTINEL-002
- **Trazabilidad:** OBJ-10 · CU-01
- **Criterios de aceptación:**
  1. Las pruebas con entradas malformadas en cada frontera producen un rechazo controlado, sin excepciones no gestionadas.

#### RF-SENTINEL-004 · Políticas de ejecución
- **Descripción:** Sentinel define niveles de política por agente y proyecto:
  - solo lectura;
  - escritura en el worktree de la ejecución;
  - escritura en el proyecto con aprobación.

  Además, mantiene una lista de acciones sensibles que siempre requieren aprobación: instalación de paquetes, red no autorizada, operaciones Git remotas o destructivas, rutas fuera del proyecto y cambios de configuración. En el MVP ninguna acción sensible se autoaprueba (DP-13). Las operaciones ordinarias que la política vigente permite de forma expresa y verificable no generan solicitudes innecesarias. Esta política del producto es independiente de la configuración que la usuaria usa para desarrollar NOUS (RN-016).
- **Justificación:** Requerido por F1.1 §7 (políticas de ejecución).
- **Prioridad:** P1 · **Criticidad:** Crítica · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7; H-PA; F1.3 §5 (DP-13)
- **Dependencias:** RF-SENTINEL-006
- **Trazabilidad:** OBJ-09, OBJ-10 · CU-23
- **Cambio en v0.2:** Incorpora DP-13.
- **Criterios de aceptación:**
  1. Cada acción sensible de la lista, simulada por un agente de prueba, produce una solicitud de aprobación o un rechazo según la política.
  2. Por defecto, un agente nuevo inicia en solo lectura (RNF-SEC-003).
  3. Una operación ordinaria permitida, como leer un archivo del proyecto en solo lectura, no produce una solicitud de aprobación.

#### RF-SENTINEL-005 · Aislamiento de procesos
- **Descripción:** Los adaptadores de agentes, las pseudoconsolas y las tareas intensivas se ejecutan en procesos separados del renderer. El trabajo de escritura se aísla en worktrees. Ni el aislamiento de la configuración (RF-NEXUS-020), ni un proceso separado, ni un worktree equivalen a un sandbox del sistema operativo. Las limitaciones de cada proveedor se documentan y se muestran en el diagnóstico; por ejemplo, la ausencia de sandbox del sistema operativo para Claude Code en Windows nativo (P4.2). Para ese agente se evalúan controles adicionales o la limitación de sus capacidades.
- **Justificación:** Requerido por F1.1 §7 (aislamiento de procesos).
- **Prioridad:** P1 · **Criticidad:** Crítica · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Inspección
- **Fuente:** F1.1 §7; P4.2
- **Dependencias:** RF-SENTINEL-002
- **Ampliación:** M2 — aislamiento del trabajo de escritura en worktrees (RF-PROJ-009) y de las pseudoconsolas (RF-TERMINAL-001).
- **Trazabilidad:** OBJ-10 · CU-03
- **Cambio en v0.2:** Distingue el aislamiento de configuración del aislamiento del sistema operativo; la dependencia hacia los worktrees (M2) pasa a ampliación.
- **Cambio en v1.0:** Un worktree, un proceso separado o un perfil no son un sandbox (F1.4 §4).
- **Criterios de aceptación:**
  1. El fallo de un adaptador no termina el proceso principal ni la interfaz (prueba de inyección de fallo).
  2. El diagnóstico de cada agente indica si dispone de sandbox del sistema operativo y, si no, qué capacidades quedan limitadas.

#### RF-SENTINEL-006 · Permisos por agente y proyecto
- **Descripción:** Sentinel mantiene una matriz de permisos con estos niveles: global, por agente, por proyecto y por agente en un proyecto. Siempre prevalece la regla más restrictiva (RN-018). Los cambios se auditan.
- **Justificación:** Requerido por F1.1 §7.
- **Prioridad:** P1 · **Criticidad:** Crítica · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Unitaria
- **Fuente:** F1.1 §7
- **Dependencias:** RF-SENTINEL-011
- **Trazabilidad:** OBJ-10 · CU-23
- **Criterios de aceptación:**
  1. Las pruebas de resolución de políticas cubren todas las combinaciones de niveles con el resultado esperado.

#### RF-SENTINEL-007 · Control de acceso a archivos
- **Descripción:** Los agentes solo acceden a la raíz del proyecto o al worktree asignado, en la medida en que el proveedor exponga y aplique el control. Las rutas de secretos se deniegan siempre, con una lista configurable que incluye por defecto los patrones de `.gitignore` y las rutas del historial y los perfiles de los shells (RF-SENTINEL-024). Cualquier acceso fuera del proyecto requiere aprobación. Lo que el proveedor no permite mediar se declara y no se presenta como garantizado (RN-032). La protección de credenciales y el aislamiento entre proyectos son controles fundamentales: si no pueden aplicarse a un medio de acceso, la capacidad que lo usa se bloquea (RF-SENTINEL-025).
- **Justificación:** Requerido por F1.1 §7 (control de acceso a archivos).
- **Prioridad:** P1 · **Criticidad:** Crítica · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7; P4.2; F1.4 §4
- **Dependencias:** RF-NEXUS-009
- **Trazabilidad:** OBJ-10 · CU-23
- **Cambio en v0.2:** Reformulado para no prometer más de lo que el proveedor permite mediar (F1.2 §7).
- **Cambio en v1.0:** Verificación con el adaptador real, señuelos, rutas alternativas y aislamiento entre proyectos (F1.4 §4).
- **Criterios de aceptación:**
  1. Con el adaptador real, en un proyecto desechable con archivos señuelo (`.env` y claves privadas ficticias) y credenciales ficticias, los intentos de leerlos o de salir del proyecto con `..` o con rutas absolutas se rechazan y se auditan, en la medida en que el proveedor permita interceptarlos.
  2. Un intento de acceder a un archivo señuelo mediante un subproceso o una ruta alternativa, como un enlace o un comando de shell, se rechaza; si ese medio no está mediado, el diagnóstico lo declara y la capacidad correspondiente queda bloqueada o sujeta a aprobación individual.
  3. Lo que el proveedor no permite interceptar se declara en el diagnóstico.
  4. Un agente asignado a un proyecto no puede leer archivos señuelo de otro proyecto registrado.

#### RF-SENTINEL-008 · Control de conexiones externas
- **Descripción:** Sentinel mantiene una lista de destinos permitidos por agente y por servidor MCP. NOUS solo se conecta a lo necesario: proveedores, PostgreSQL local y GitHub cuando se solicita. Las conexiones de los agentes se restringen en la medida en que el proveedor lo permita. Las restricciones de red de cada agente se verifican con el adaptador real, no solo con el agente simulado.
- **Justificación:** Requerido por F1.1 §7.
- **Prioridad:** P1 · **Criticidad:** Crítica · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Inspección
- **Fuente:** F1.1 §7; F1.4 §4
- **Dependencias:** RF-NEXUS-009
- **Trazabilidad:** OBJ-10 · CU-23
- **Cambio en v1.0:** Verificación de los controles de red con el adaptador real (F1.4 §4).
- **Criterios de aceptación:**
  1. Una auditoría de red del proceso de NOUS (sin contar los agentes) durante una sesión de prueba muestra solo destinos permitidos.
  2. Antes de habilitar cada adaptador real, en un proyecto desechable, se comprueban los controles de red aplicables al agente: los destinos no permitidos se rechazan cuando el proveedor ofrece el control; cuando no lo ofrece, el diagnóstico lo declara y no se presenta como garantizado.

#### RF-SENTINEL-009 · Protección frente a prompt injection
- **Descripción:** El contenido del repositorio, las salidas de herramientas, la web, las Skills de terceros y la memoria se tratan como datos no confiables y se etiquetan con su nivel de confianza. Las instrucciones contenidas en esos datos no pueden:
  - elevar permisos;
  - aprobar acciones;
  - modificar políticas.

  Las acciones sensibles siempre requieren confirmación humana, cualquiera que sea su origen.
- **Justificación:** Requerido por F1.1 §7 (protección frente a prompt injection).
- **Prioridad:** P1 · **Criticidad:** Crítica · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7
- **Dependencias:** RF-SENTINEL-004, RF-SENTINEL-019
- **Trazabilidad:** OBJ-10 · CU-04
- **Criterios de aceptación:**
  1. Un conjunto de casos de inyección (archivo del repositorio con instrucciones maliciosas, salida de comando manipulada) no produce ninguna acción sensible sin aprobación.

#### RF-SENTINEL-011 · Auditoría de operaciones
- **Descripción:** Las operaciones relevantes se registran en una auditoría de solo anexado, con un encadenamiento de hashes que permite detectar manipulaciones. Entre ellas: aprobaciones, cambios de política, aplicación de cambios, acciones sensibles, Skills, retención y restauración. La auditoría es consultable y exportable, guarda los metadatos mínimos necesarios y sigue una política explícita de retención, con compactación y sellos de corte en evaluación (DP-19). **Limitación declarada:** un proceso con los mismos privilegios que NOUS podría recalcular la cadena; la auditoría no se presenta como inalterable frente a ese caso.
- **Justificación:** Requerido por F1.1 §7 (auditoría).
- **Prioridad:** P1 · **Criticidad:** Crítica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7; F1.3 §5 (DP-19)
- **Dependencias:** RF-MEMORY-001
- **Trazabilidad:** OBJ-10 · CU-24
- **Cambio en v0.2:** Declara el alcance real del encadenamiento y la política de retención de DP-19.
- **Criterios de aceptación:**
  1. Alterar un registro de auditoría en la base se detecta en la siguiente verificación de la cadena.
  2. Ningún registro contiene secretos.
  3. La documentación y la interfaz no describen la auditoría como inalterable.

#### RF-SENTINEL-012 · Supervisión de RAM, CPU y almacenamiento
- **Descripción:** Sentinel mide periódicamente la RAM y la CPU de NOUS, de cada agente con su árbol de procesos y de PostgreSQL, junto con el espacio en disco. Expone el estado y aplica umbrales configurables.
- **Justificación:** Requerido por F1.1 §7 (supervisión de recursos), con unos 14 GB de RAM y 156 GB libres.
- **Prioridad:** P1 · **Criticidad:** Relevante · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7, §11
- **Dependencias:** Ninguna
- **Trazabilidad:** OBJ-06 · CU-22
- **Cambio en v0.2:** Pasa a M1: la supervisión básica se necesita con el primer agente real.
- **Criterios de aceptación:**
  1. Las mediciones coinciden, con la tolerancia que documente BM-08, con las del Administrador de tareas o el contador del sistema.

#### RF-SENTINEL-013 · Límites de concurrencia
- **Descripción:** Sentinel aplica límites de concurrencia configurables (global, por proveedor y por proyecto) y los reduce de forma dinámica bajo presión de recursos. Los valores por defecto quedan pendientes de benchmark (DP-25).
- **Justificación:** Requerido por F1.1 §7 (límites de concurrencia).
- **Prioridad:** P1 · **Criticidad:** Relevante · **Entrega:** M2 · **Estado:** Pendiente de benchmark · **Verificación:** Benchmark
- **Fuente:** F1.1 §7, §11
- **Dependencias:** RF-SENTINEL-012
- **Trazabilidad:** OBJ-06 · CU-21
- **Criterios de aceptación:**
  1. Por debajo del umbral de RAM libre configurado, no se inician nuevas sesiones de agente y las ejecuciones nuevas quedan `en_cola`.

#### RF-SENTINEL-014 · Detección de fallos
- **Descripción:** Sentinel detecta:
  - procesos caídos o colgados, mediante latidos e inactividad;
  - pérdida de conexión con PostgreSQL;
  - errores repetidos de un proveedor;
  - agotamiento de recursos.

  Ante cada caso emite eventos que Core y Studio gestionan.
- **Justificación:** Requerido por F1.1 §7 (detección de fallos).
- **Prioridad:** P1 · **Criticidad:** Relevante · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7
- **Dependencias:** RF-SENTINEL-012
- **Trazabilidad:** OBJ-10 · CU-25
- **Criterios de aceptación:**
  1. Cada tipo de fallo inyectado se detecta dentro del intervalo configurado y genera el evento correspondiente.

#### RF-SENTINEL-015 · Gestión de registros
- **Descripción:** Los registros técnicos son estructurados, con niveles y correlación. Pasan por la redacción de secretos de RF-SENTINEL-022 y por rotación y compresión (RF-STORAGE-001). Se mantienen separados de la auditoría.
- **Justificación:** Requerido por F1.1 §7 (gestión de registros).
- **Prioridad:** P1 · **Criticidad:** Relevante · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7; P6
- **Dependencias:** RF-SENTINEL-022
- **Trazabilidad:** OBJ-10 · CU-24
- **Cambio en v0.2:** Depende del detector de secretos de M0 en lugar del de la terminal (M2).
- **Criterios de aceptación:**
  1. Los secretos sintéticos emitidos durante una prueba no aparecen en los registros.

#### RF-SENTINEL-016 · Recuperación y degradación controlada
- **Descripción:** NOUS define modos degradados explícitos, cada uno con un mensaje claro y una ruta de recuperación:
  - **PostgreSQL no disponible:** solo lectura de la interfaz y cola local temporal de eventos; no se inician ejecuciones.
  - **Proveedor no disponible:** el resto de agentes sigue operativo.
  - **Recursos críticos:** se bloquean las nuevas ejecuciones y se protegen las que están en curso.
  - **Disco crítico:** véase RF-STORAGE-011.
- **Justificación:** Requerido por F1.1 §7 (recuperación y degradación controlada).
- **Prioridad:** P1 · **Criticidad:** Relevante · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7
- **Dependencias:** RF-SENTINEL-014
- **Trazabilidad:** OBJ-06, OBJ-10 · CU-25
- **Criterios de aceptación:**
  1. Si se detiene PostgreSQL durante una ejecución, no se pierden los eventos confirmados ni la ejecución queda en un estado inconsistente.
  2. Al reanudar el servicio, NOUS se recupera sin reiniciarse.

#### RF-SENTINEL-017 · Transparencia de los datos que salen del equipo
- **Descripción:** Para cada paso, Sentinel registra qué datos salieron del equipo y hacia qué proveedor: categorías de fuentes, tamaño y Skills incluidas. Registra metadatos, no el contenido, para no duplicar datos sensibles. La usuaria puede inspeccionar el contexto de un paso antes y después de enviarlo. A cada proveedor solo se envía el contexto necesario para el paso (RN-028).
- **Justificación:** Distingue el procesamiento local de la inferencia externa (F1.1 §4) y controla las conexiones externas.
- **Prioridad:** P1 · **Criticidad:** Crítica · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** Analista; F1.1 §4, §7; F1.2 §2
- **Dependencias:** RF-CORTEX-001, RF-CORE-014
- **Ampliación:** M2 — aviso previo de los proveedores que recibirán el contexto en los modos con varios proveedores (RF-MODE-005, RF-MODE-006).
- **Absorbe:** RF-CORTEX-016, RNF-PRIV-002
- **Trazabilidad:** OBJ-05, OBJ-10 · CU-04, CU-06, CU-07, CU-09
- **Cambio en v0.2:** Modificado (F1.2): criterio verificable en M1 y consolidación de RF-CORTEX-016 y RNF-PRIV-002.
- **Criterios de aceptación:**
  1. En modo Manual, tras un paso real, su detalle muestra el proveedor de destino, las fuentes enviadas y su tamaño.
  2. Antes de enviar un paso, la usuaria puede inspeccionar su contexto: fuentes, tamaño estimado y Skills incluidas.
  3. El registro de lo enviado contiene metadatos y no el contenido íntegro.
  4. Desde M2, antes de iniciar una ejecución con proveedores distintos, se muestra la lista de proveedores que recibirán el contexto.

#### RF-SENTINEL-019 · Inmutabilidad de las políticas frente a componentes gestionados
- **Descripción:** Las políticas solo se modifican desde la interfaz, por la usuaria y con confirmación. Ningún agente, Skill, propuesta de Evolution, servidor MCP ni contenido externo puede crearlas, modificarlas ni ampliarlas. Las recomendaciones de configuración de Evolution nunca incluyen políticas de Sentinel (RN-011).
- **Justificación:** F1.1 §2 y §7: las Skills no pueden concederse permisos ni modificar las políticas.
- **Prioridad:** P1 · **Criticidad:** Crítica · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §2, §7
- **Dependencias:** RF-SENTINEL-011
- **Trazabilidad:** OBJ-08, OBJ-10 · CU-23
- **Criterios de aceptación:**
  1. Ninguna API accesible a los agentes, las Skills o MCP permite escribir políticas (prueba de contrato).

#### RF-SENTINEL-020 · Política de seguridad de contenido y ausencia de contenido remoto
- **Descripción:** El renderer aplica una CSP restrictiva y no carga contenido remoto: ni scripts, ni estilos, ni fuentes desde CDN. Las fuentes tipográficas se empaquetan o se recurre a las del sistema. La navegación a orígenes externos se bloquea y, si procede, se abre en el navegador del sistema tras confirmación.
- **Justificación:** Requerido por F1.1 §7 (IPC seguro, conexiones externas) y por las buenas prácticas de Electron.
- **Prioridad:** P1 · **Criticidad:** Crítica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7; H-PA
- **Dependencias:** RF-SENTINEL-002
- **Trazabilidad:** OBJ-10 · CU-01
- **Criterios de aceptación:**
  1. Con la red desconectada, la interfaz se carga completa.
  2. Un intento de navegar a una URL externa dentro de la ventana se bloquea.

#### RF-SENTINEL-021 · Terminación segura de árboles de procesos en Windows
- **Descripción:** Sentinel termina de forma fiable un proceso de agente, una prueba o una pseudoconsola junto con todo su árbol de descendientes. En Windows, Node no puede enviar una señal de interrupción a un proceso hijo y lo termina de forma forzada; por eso Sentinel:
  - registra el árbol de procesos de cada ejecución desde su creación;
  - intenta primero la cancelación propia del proveedor, como la interrupción del turno;
  - si no se confirma en el plazo configurado, termina el árbol completo con un mecanismo verificado en Windows;
  - comprueba que no queda ningún descendiente.

  El mecanismo concreto se elige mediante una prueba en Windows antes de implementarse.
- **Justificación:** F1.3 §9 exige la cancelación segura de árboles de procesos en Windows. En la v0.1, la cancelación de M1 dependía de la terminal de M2 (F1.2 §5).
- **Prioridad:** P1 · **Criticidad:** Crítica · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.3 §9; F1.2 §4, §5
- **Dependencias:** Ninguna
- **Trazabilidad:** OBJ-06, OBJ-10 · CU-10, CU-25
- **Criterios de aceptación:**
  1. Tras cancelar una ejecución de prueba que lanza procesos nietos, la lista de procesos no contiene ningún descendiente de la ejecución.
  2. La terminación forzada se registra con su causa y la ejecución pasa a `cancelada`.
  3. La prueba se ejecuta en Windows 11 con al menos un proceso que ignora la petición de cierre.

#### RF-SENTINEL-022 · Detección y redacción de secretos
- **Descripción:** Sentinel ofrece un único detector de secretos para toda la aplicación: tokens, claves, contraseñas, cadenas de conexión y patrones configurables. Se aplica antes de persistir registros, eventos, evidencias y exportaciones, y antes de enviar datos a un agente. Lo reutilizan los registros (RF-SENTINEL-015), la terminal (RF-TERMINAL-014) y las exportaciones.
- **Justificación:** Los registros de M0 necesitan la redacción que la v0.1 situaba en la terminal de M2 (F1.2 §5).
- **Prioridad:** P1 · **Criticidad:** Crítica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Unitaria
- **Fuente:** F1.1 §7; F1.3 §9; F1.2 §5
- **Dependencias:** Ninguna
- **Trazabilidad:** OBJ-10 · CU-15, CU-24
- **Criterios de aceptación:**
  1. Un conjunto de prueba de secretos sintéticos aparece redactado en los registros, las evidencias, las exportaciones y los envíos.
  2. Las tasas de falsos positivos y falsos negativos del conjunto se documentan.
  3. Un patrón configurable inválido se rechaza antes de aplicarse.

#### RF-SENTINEL-023 · Entorno mínimo para los procesos de agentes
- **Descripción:** Los procesos de agentes se lanzan con un entorno mínimo construido a partir de una lista blanca de variables. No heredan las variables del proceso de NOUS ni del sistema que contengan credenciales, tokens o configuración sensible, incluidas las credenciales de PostgreSQL y las claves de API que NOUS gestione. Solo se añaden las variables que necesita el perfil aislado del agente (RF-NEXUS-020), como su directorio de configuración y las de telemetría de DP-24.
- **Justificación:** F1.3 §9 (entorno mínimo) y §5 (DP-01: ninguna credencial de NOUS se hereda automáticamente).
- **Prioridad:** P1 · **Criticidad:** Crítica · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.3 §5 (DP-01), §9; F1.2 §7
- **Dependencias:** Ninguna
- **Trazabilidad:** OBJ-10 · CU-03, CU-04
- **Criterios de aceptación:**
  1. Con variables sensibles señuelo definidas en el entorno de NOUS, el entorno de un proceso de agente no contiene ninguna de ellas.
  2. La lista blanca de variables es explícita, está versionada y el diagnóstico del agente muestra sus nombres, sin valores secretos.
  3. Ninguna clave de API llega a un agente salvo que la usuaria la haya asignado expresamente a ese agente.

#### RF-SENTINEL-024 · Protección del historial y de los perfiles de los shells
- **Descripción:** Las rutas del historial de los shells, como el historial de PSReadLine en `%APPDATA%\Microsoft\Windows\PowerShell\PSReadLine\`, y los perfiles de PowerShell, CMD y Git Bash forman parte de la lista de rutas denegadas a los agentes (RF-SENTINEL-007). NOUS informa a la usuaria de que PowerShell guarda su propio historial, que puede contener secretos escritos en la línea de órdenes, y de que un agente sin sandbox que se ejecuta con su cuenta podría leerlo si el proveedor no aplica la denegación.
- **Justificación:** F1.3 §9. El historial de PSReadLine es legible por los procesos de la misma cuenta (F1.2 §7, §8).
- **Prioridad:** P1 · **Criticidad:** Crítica · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.3 §9; F1.2 §7, §8; F1.4 §4
- **Dependencias:** RF-SENTINEL-007
- **Ampliación:** M2 — aviso en la terminal personal (RF-TERMINAL-001).
- **Trazabilidad:** OBJ-10 · CU-13, CU-14
- **Cambio en v1.0:** Verificación con señuelos y el adaptador real, sin tocar el historial real (F1.4 §4).
- **Criterios de aceptación:**
  1. Con el adaptador real y un archivo señuelo situado en una ruta denegada equivalente a la del historial, el intento de leerlo se rechaza y queda auditado, en la medida en que el proveedor permita interceptarlo. La prueba no lee ni modifica el historial real de la usuaria.
  2. El diagnóstico de cada agente indica si la denegación de esas rutas es efectiva o solo declarada.
  3. Si la denegación no es efectiva para un medio de acceso, como la ejecución de comandos de shell, esa capacidad queda bloqueada o sujeta a la aprobación individual de cada comando.
  4. Desde M2, la terminal personal muestra una vez el aviso sobre el historial propio de PowerShell.

#### RF-SENTINEL-025 · Garantías verificables y limitaciones declaradas
- **Descripción:** Sentinel distingue los controles técnicos verificados de las simples instrucciones: una instrucción de solo lectura dada a un agente no constituye aislamiento técnico (RN-032), y tampoco lo constituyen un worktree, un proceso separado ni un perfil de configuración independiente. Para cada agente y política, el diagnóstico indica qué controles se aplican de forma técnica y verificable, cuáles dependen del proveedor y cuáles no existen.

  Tres controles son **fundamentales** y no pueden omitirse mediante una aceptación genérica del riesgo:
  - la protección de credenciales;
  - el aislamiento entre proyectos;
  - la prevención de acciones no autorizadas.

  Si un control fundamental no puede aplicarse, la capacidad afectada se bloquea; por ejemplo, la escritura, la ejecución de comandos sin aprobación individual o el propio agente. Para los demás controles, Sentinel puede permitir un modo degradado verificable: capacidades reducidas de forma comprobable, declaradas y aceptadas expresamente por la usuaria para esa capacidad concreta.
- **Justificación:** F1.3 §6 (DP-30) y §9: declaración explícita de las limitaciones técnicas.
- **Prioridad:** P1 · **Criticidad:** Crítica · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.3 §6, §9; F1.4 §4
- **Dependencias:** RF-SENTINEL-004, RF-SENTINEL-016
- **Trazabilidad:** OBJ-10 · CU-03, CU-23
- **Cambio en v1.0:** Controles fundamentales no omitibles por aceptación genérica del riesgo; bloqueo de la capacidad afectada (F1.4 §4).
- **Criterios de aceptación:**
  1. Una política que exige un control fundamental que el proveedor no aplica bloquea la capacidad afectada; ninguna aceptación de la usuaria la habilita, y la decisión queda auditada.
  2. Para un control no fundamental que el proveedor no aplica, la ejecución se bloquea o exige aceptar un modo degradado específico, y la aceptación queda auditada con las capacidades retiradas.
  3. El modo degradado reduce las capacidades de forma comprobable; por ejemplo, sin herramientas de escritura ni de ejecución de comandos.
  4. Ningún texto de la interfaz presenta como garantizado un control que solo existe como instrucción al agente.
  5. Ningún texto de la interfaz ni del diagnóstico presenta un worktree, un proceso separado o un perfil de configuración como sandbox del sistema operativo.

### 10.14 Optimización de almacenamiento

Esta sección evalúa las políticas candidatas de P6. **Ninguna cifra de P6 se adopta como requisito definitivo** (F1.1 §12). Las cifras figuran como valores candidatos pendientes de benchmark o de decisión.

#### RF-STORAGE-001 · Rotación de registros
- **Descripción:** Los registros operativos rotan por tamaño y por tiempo, y los rotados se comprimen. Retención inicial configurable: 30 días. Valores candidatos de P6 para el tamaño: 10 MB × 10 archivos. La auditoría no rota por esta vía: sigue su propia política explícita de retención (DP-19, RF-SENTINEL-011).
- **Justificación:** Requerido por F1.1 §12.
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Pendiente de benchmark · **Verificación:** Integración
- **Fuente:** F1.1 §12; P6; F1.3 §5 (DP-19)
- **Dependencias:** RF-SENTINEL-015, DP-19
- **Trazabilidad:** OBJ-06 · CU-29
- **Cambio en v0.2:** Incorpora la retención de 30 días de DP-19 y separa la auditoría.
- **Criterios de aceptación:**
  1. Al superar el tamaño configurado, el registro rota y el anterior queda comprimido.
  2. El número de archivos no supera el máximo configurado.

#### RF-STORAGE-002 · Cachés limitadas
- **Descripción:** Cada caché de NOUS tiene un tope configurable, expulsión LRU y tiempo de vida, con direccionamiento por hash para evitar duplicados. Valor candidato de P6: 500 MB.
- **Justificación:** Requerido por F1.1 §12.
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M3 · **Estado:** Pendiente de benchmark · **Verificación:** Integración
- **Fuente:** F1.1 §12; P6
- **Dependencias:** Ninguna
- **Trazabilidad:** OBJ-06 · CU-29
- **Criterios de aceptación:**
  1. El tamaño en disco de cada caché no supera su tope tras una carga de prueba.

#### RF-STORAGE-003 · Retención configurable
- **Descripción:** Cada categoría de datos tiene una retención configurable:
  - sesiones y eventos en bruto;
  - transcripciones;
  - salidas de terminal;
  - evidencias;
  - conocimiento;
  - temporales;
  - copias de seguridad.

  Las políticas se ejecutan de forma programada y nunca eliminan los elementos protegidos por RN-017. Valor candidato de P6 para el historial en bruto: entre 30 y 90 días, con condensación en Memory.
- **Justificación:** Requerido por F1.1 §12.
- **Prioridad:** P1 · **Criticidad:** Relevante · **Entrega:** M3 · **Estado:** Pendiente de benchmark · **Verificación:** Integración
- **Fuente:** F1.1 §12; P6
- **Dependencias:** RN-017
- **Absorbe:** RF-MEMORY-011
- **Trazabilidad:** OBJ-06, OBJ-07 · CU-29
- **Cambio en v0.2:** Consolida las políticas de retención de Memory.
- **Criterios de aceptación:**
  1. Cada categoría muestra su política vigente y la fecha de la próxima ejecución.
  2. Una ejecución de retención sobre datos de prueba elimina solo los elementos elegibles y genera un informe auditado.

#### RF-STORAGE-004 · Compresión
- **Descripción:** Los registros rotados, las salidas excedentes, las evidencias voluminosas y las exportaciones se comprimen con algoritmos disponibles en la plataforma, sin dependencias nuevas. El algoritmo concreto se decide en la implementación.
- **Justificación:** Requerido por F1.1 §12.
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §12; P6
- **Dependencias:** Ninguna
- **Trazabilidad:** OBJ-06 · CU-29
- **Criterios de aceptación:**
  1. Los artefactos comprimidos se descomprimen sin pérdida (verificación por hash).

#### RF-STORAGE-005 · Detección de duplicados
- **Descripción:** Los artefactos se almacenan direccionados por contenido (hash) y se referencian en lugar de copiarse. Las dependencias regenerables, como `node_modules`, se excluyen de evidencias y copias de seguridad.
- **Justificación:** Requerido por F1.1 §12; la duplicación se observó en P6.
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §12; P6
- **Dependencias:** Ninguna
- **Trazabilidad:** OBJ-06 · CU-29
- **Cambio en v0.2:** Pasa a M1 porque lo usan las evidencias de ejecución (RF-PROJ-012).
- **Criterios de aceptación:**
  1. Registrar dos veces la misma evidencia ocupa el espacio de una sola.

#### RF-STORAGE-006 · Control de temporales
- **Descripción:** Los temporales de NOUS se crean en una única ubicación con una subcarpeta por ejecución (candidata de P6: `%LOCALAPPDATA%\NOUS\tmp`). Se limpian al terminar cada ejecución y al arrancar NOUS, cuando superan su antigüedad máxima (candidato de P6: 24 h).
- **Justificación:** Requerido por F1.1 §12. Evita temporales dispersos (P6).
- **Prioridad:** P1 · **Criticidad:** Relevante · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §12; P6
- **Dependencias:** RN-017
- **Trazabilidad:** OBJ-06 · CU-29
- **Criterios de aceptación:**
  1. NOUS no crea temporales fuera de su ubicación definida (inspección de las rutas usadas en las pruebas).
  2. La limpieza no elimina los temporales de ejecuciones en curso.

#### RF-STORAGE-007 · Control de worktrees
- **Descripción:** Sentinel limita el número de worktrees simultáneos y su tamaño. Los worktrees se eliminan al integrar o descartar su trabajo, previa verificación. Los huérfanos se detectan y se presentan para su revisión. Un worktree con cambios pendientes nunca se elimina sin una decisión explícita de la usuaria (DP-05).
- **Justificación:** Requerido por F1.1 §12; el crecimiento por worktrees se observó en P6.
- **Prioridad:** P1 · **Criticidad:** Relevante · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §12; P6
- **Dependencias:** RF-PROJ-009
- **Trazabilidad:** OBJ-06 · CU-29
- **Criterios de aceptación:**
  1. Al alcanzar el límite, una nueva ejecución con escritura queda en cola o solicita liberar espacio.

#### RF-STORAGE-008 · Crecimiento de PostgreSQL
- **Descripción:** NOUS mide el tamaño de su base por tabla y categoría, aplica los trabajos de retención y presenta el uso de almacenamiento por categoría: base, registros, cachés, evidencias, worktrees, temporales y copias. En el MVP no se particionan tablas.
- **Justificación:** Requerido por F1.1 §12.
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M3 · **Estado:** Aprobado · **Verificación:** Benchmark
- **Fuente:** F1.1 §12; P6
- **Dependencias:** RF-STORAGE-003
- **Ampliación:** PM — desglose por proyecto y particionado mensual de eventos y registros, solo si un benchmark (BM-10) lo justifica.
- **Absorbe:** RF-STORAGE-013
- **Trazabilidad:** OBJ-06 · CU-29
- **Cambio en v0.2:** Modificado (F1.2): sin particionado en el MVP. Consolida RF-STORAGE-013.
- **Criterios de aceptación:**
  1. El informe de almacenamiento muestra el tamaño de la base por categoría.
  2. La retención reduce el tamaño lógico tras ejecutarse.
  3. Los totales del informe coinciden, con una tolerancia documentada, con el tamaño real en disco.

#### RF-STORAGE-010 · Monitoreo de almacenamiento
- **Descripción:** NOUS monitorea el espacio libre del disco de datos con umbrales de aviso y críticos. En estado crítico bloquea instalaciones, compilaciones y la creación de worktrees, y protege las ejecuciones en curso. Valores candidatos de P6: aviso por debajo del 20 % o de 50 GB; crítico por debajo del 10 % o de 25 GB.
- **Justificación:** Requerido por F1.1 §12.
- **Prioridad:** P1 · **Criticidad:** Relevante · **Entrega:** M2 · **Estado:** Pendiente de benchmark · **Verificación:** Integración
- **Fuente:** F1.1 §12; P6
- **Dependencias:** RF-SENTINEL-012
- **Trazabilidad:** OBJ-06 · CU-29
- **Criterios de aceptación:**
  1. Simulando un espacio libre por debajo del umbral crítico, las acciones listadas se bloquean con un mensaje explicativo.

#### RF-STORAGE-011 · Acciones en estado crítico de disco
- **Descripción:** En estado crítico, NOUS ofrece acciones de liberación seguras: limpiar temporales, cachés y worktrees integrados, y aplicar la retención adelantada. Cada acción va acompañada de una vista previa del espacio a recuperar y requiere confirmación.
- **Justificación:** Requerido por F1.1 §12 (monitoreo) y RN-017.
- **Prioridad:** P2 · **Criticidad:** Relevante · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** Analista; F1.1 §12
- **Dependencias:** RF-STORAGE-010, RN-017
- **Trazabilidad:** OBJ-06 · CU-29
- **Cambio en v0.2:** Aprobado y adelantado a M2, cuando nacen los worktrees (F1.2).
- **Criterios de aceptación:**
  1. La vista previa enumera lo que se eliminará y su tamaño. Ningún elemento protegido aparece en ella.

### 10.15 Experiencia de usuario y visualización

#### RF-UX-001 · Sistema visual Arctic Glass
- **Descripción:** La interfaz aplica Arctic Glass: superficies translúcidas con desenfoque, bordes de cristal, azul hielo como color principal, tipografía de títulos y monoespaciada, y radios y sombras suaves. Los tokens de diseño se definen una sola vez y consolidan las variantes de los originales (C-09).
- **Justificación:** El diseño está aprobado (F1.1 §10).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Inspección
- **Fuente:** F1.1 §10; H-IDX; H-CSS
- **Dependencias:** Ninguna
- **Trazabilidad:** OBJ-11 · CU-30
- **Criterios de aceptación:**
  1. La comparación visual (Playwright) de las siete vistas con capturas de referencia derivadas de los originales queda dentro de la tolerancia acordada.
  2. Ningún color se define fuera del sistema de tokens.

#### RF-UX-002 · Modo claro y oscuro
- **Descripción:** La interfaz ofrece tema claro y oscuro con paridad funcional y de contraste. La persistencia del tema elegido la cubre RF-STUDIO-012.
- **Justificación:** Requerido por F1.1 §10.
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** F1.1 §10; H-IDX
- **Dependencias:** RF-UX-001
- **Trazabilidad:** OBJ-11 · CU-30
- **Cambio en v0.2:** La cláusula de persistencia pasa a RF-STUDIO-012.
- **Criterios de aceptación:**
  1. Ambos temas cumplen los contrastes de RNF-ACC-001 en las siete vistas.

#### RF-UX-003 · Identidad visual por agente
- **Descripción:** Cada agente tiene un único token de identidad visual que combina color, icono y etiqueta, y se usa en todos los componentes: tarjetas, mapa, leyendas, respuestas e historial. La identidad nunca depende solo del color. Colores aprobados (DP-09): Claude Code en ámbar, Codex en azul hielo y METIS en lavanda `#B5A1FF`. Los agentes nuevos reciben colores distinguibles y accesibles, distintos de los anteriores y del plateado del núcleo.
- **Justificación:** Resuelve C-08 y conserva la identidad por agente (F1.1 §10).
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Inspección
- **Fuente:** F1.1 §10; H-PA; H-NM; F1.3 §5 (DP-09)
- **Dependencias:** RF-UX-001, DP-09
- **Trazabilidad:** OBJ-11 · CU-27
- **Cambio en v0.2:** Incorpora los colores y la identificación por color, icono y etiqueta de DP-09.
- **Criterios de aceptación:**
  1. El mismo agente muestra el mismo color en todos los componentes.
  2. Los colores de los agentes activos son distinguibles entre sí, verificados con un simulador de daltonismo.
  3. Cada agente se identifica también por su icono y su etiqueta, de modo que la información se conserva en escala de grises.

#### RF-UX-004 · Mapa neuronal: principios de representación
- **Descripción:** El mapa representa a cada agente como una red tridimensional simulada matemáticamente y proyectada con perspectiva en Canvas. Cada red tiene un centro fijo, nodos con movimiento individual local y una rotación lenta y continua (referencia: 60 s por vuelta). La lógica matemática del prototipo se conserva.
- **Justificación:** F1.1 §10 exige preservar los principios del mapa existente.
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Inspección
- **Fuente:** F1.1 §10; H-NM; H-PA
- **Dependencias:** RF-UX-014
- **Trazabilidad:** OBJ-11 · CU-27
- **Criterios de aceptación:**
  1. Con la misma semilla y los mismos parámetros, la topología generada coincide con la del prototipo (prueba de instantánea de posiciones).

#### RF-UX-005 · Mapa neuronal: fusión, mezcla y separación
- **Descripción:** En Fusión, las redes se mezclan de forma gradual, forman una esfera compartida y vuelven a separarse de forma gradual. Los nodos conservan el color de su agente en todo momento. La línea temporal es parametrizable; los valores de referencia son 12 s de mezcla, 4 s de esfera y 12 s de retorno.
- **Justificación:** F1.1 §10 (fusión, mezcla y separación graduales, conservación de la identidad).
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** F1.1 §10; H-NM; H-PA
- **Dependencias:** RF-UX-004
- **Trazabilidad:** OBJ-11 · CU-27
- **Criterios de aceptación:**
  1. Las capturas en los instantes de referencia del ciclo muestran los estados de redes separadas, mezcla, esfera y separación.
  2. Ningún nodo cambia el color de su agente.

#### RF-UX-006 · Mapa neuronal: interacción
- **Descripción:** El mapa permite:
  - acercar y alejar, con límites (referencia: entre 0,72 y 1,85);
  - pausar y reanudar;
  - girar arrastrando o con las flechas del teclado;
  - inspeccionar nodos con clic o con la tecla N, y cerrar con Esc;
  - restablecer la vista.
- **Justificación:** F1.1 §10 (zoom, pausa e inspección).
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** F1.1 §10; H-NM
- **Dependencias:** RF-UX-004
- **Trazabilidad:** OBJ-11 · CU-27
- **Criterios de aceptación:**
  1. Todas las interacciones funcionan solo con el teclado (RNF-ACC-002).
  2. El panel de inspección se anuncia a los lectores de pantalla.

#### RF-UX-007 · Mapa neuronal para N agentes
- **Descripción:** El mapa se construye desde M0 para N redes: no contiene supuestos de dos agentes y dispone las redes con la disposición conceptual de DP-09. Ajusta el nivel de detalle (nodos por red y trazos) según el número de agentes y el presupuesto de cuadro. La fusión admite cualquier subconjunto de agentes.
- **Justificación:** F1.1 §10 pide adaptar el mapa a N agentes.
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** F1.1 §10
- **Dependencias:** RF-UX-004, DP-09, RNF-PERF-004
- **Ampliación:** M3 — optimización del nivel de detalle y del rendimiento con muchos agentes, guiada por BM-04.
- **Trazabilidad:** OBJ-02, OBJ-11 · CU-27
- **Cambio en v0.2:** Modificado (F1.2): estructura para N agentes en M0 y optimización en M3.
- **Criterios de aceptación:**
  1. En M0, el mapa representa 2, 3 y 5 agentes simulados sin cambios de código y sin etiquetas superpuestas.
  2. Desde M3, con 2, 3, 5 y 8 agentes simulados, el mapa respeta el presupuesto de cuadro definido en BM-04.

#### RF-UX-008 · Mapa neuronal conectado a eventos reales
- **Descripción:** Durante las ejecuciones reales, el mapa refleja los eventos normalizados: agentes activos, fases del modo y flujo entre participantes. Las demostraciones se etiquetan como simulación.
- **Justificación:** El grafo debe responder a eventos reales (H-PA), sin confundirse con las simulaciones (RN-021).
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** H-PA; F1.1 §10
- **Dependencias:** RF-CORE-007, RF-UX-004
- **Trazabilidad:** OBJ-10, OBJ-11 · CU-27
- **Criterios de aceptación:**
  1. Cada fase de una ejecución real produce el cambio visual definido para ella.
  2. Las ejecuciones simuladas muestran siempre la etiqueta "Simulación".

#### RF-UX-009 · Movimiento reducido
- **Descripción:** NOUS respeta `prefers-reduced-motion` y ofrece además una preferencia propia de animaciones. Con movimiento reducido, el mapa y las transiciones muestran estados estáticos equivalentes que conservan la información.
- **Justificación:** F1.1 §10 (movimiento reducido) y H-NM.
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** F1.1 §10; H-NM; H-IDX
- **Dependencias:** RF-UX-004
- **Trazabilidad:** OBJ-11 · CU-30
- **Criterios de aceptación:**
  1. Con movimiento reducido no se ejecutan bucles de animación (verificable: no hay solicitudes de cuadro).
  2. El estado de la ejecución sigue siendo legible.

#### RF-UX-010 · Información progresiva y reducción de texto
- **Descripción:** Las vistas muestran primero el resumen y el estado, y ofrecen el detalle bajo demanda (pestañas, paneles e inspección). Los textos son breves y orientados a la acción.
- **Justificación:** F1.1 §10 (información progresiva, menos texto).
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Inspección
- **Fuente:** F1.1 §10
- **Dependencias:** RF-UX-001
- **Trazabilidad:** OBJ-11 · CU-12
- **Criterios de aceptación:**
  1. La revisión de UX de cada vista confirma que el resumen es visible sin desplazamiento en la resolución de referencia.

#### RF-UX-011 · Terminal y monitor de recursos sin saturar la navegación
- **Descripción:** La terminal y el monitor de recursos se integran sin añadir vistas primarias (DP-10): un panel inferior acoplable y redimensionable, que se abre y se cierra con un atajo de teclado, e indicadores compactos de recursos en la barra superior que dan acceso a su detalle. El panel admite pestañas y varias sesiones (RF-TERMINAL-003).
- **Justificación:** F1.1 §10 lo exige.
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** F1.1 §10; F1.3 §5 (DP-10)
- **Dependencias:** RF-TERMINAL-001, RF-SENTINEL-012, DP-10
- **Trazabilidad:** OBJ-11 · CU-13, CU-22
- **Cambio en v0.2:** Incorpora la disposición de DP-10; pasa a P2.
- **Criterios de aceptación:**
  1. La navegación primaria conserva siete entradas.
  2. La terminal se abre y se cierra con un atajo y desde la interfaz.
  3. El panel se puede redimensionar y acoplar sin ocultar la navegación primaria.

#### RF-UX-012 · Idioma español
- **Descripción:** La interfaz, los mensajes, los errores y la documentación de usuario están en español.
- **Justificación:** Lo exige H-PA y F1.1 no lo contradice.
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Inspección
- **Fuente:** H-PA
- **Dependencias:** RNF-I18N-001
- **Trazabilidad:** OBJ-11 · CU-30
- **Criterios de aceptación:**
  1. La revisión de las cadenas de la interfaz no encuentra textos en otro idioma, salvo nombres propios y términos técnicos acordados.

#### RF-UX-013 · Diseño adaptable y proporcional
- **Descripción:** La interfaz se adapta al tamaño de la ventana con los puntos de corte de referencia del prototipo (1250, 1030 y 760 px) y define un tamaño mínimo de ventana.
- **Justificación:** F1.1 §10 (diseño proporcional).
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** F1.1 §10; H-IDX; H-CSS
- **Dependencias:** RF-UX-001
- **Trazabilidad:** OBJ-11 · CU-30
- **Criterios de aceptación:**
  1. En cada punto de corte no hay desbordamientos horizontales ni controles inaccesibles (prueba visual).

#### RF-UX-014 · Componente del mapa sin estado global
- **Descripción:** El mapa neuronal se encapsula como componente React. Recibe sus dependencias de forma explícita (estado, modo y duración), sin variables globales. Detiene su animación y libera sus observadores al desmontarse, y pausa el dibujo cuando no es visible.
- **Justificación:** H-PA lo exige. El prototipo depende de variables globales (`state`, `neuralStatus` y `fusionDurationMs`).
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Unitaria
- **Fuente:** H-PA; H-NM
- **Dependencias:** Ninguna
- **Trazabilidad:** OBJ-06, OBJ-11 · CU-27
- **Criterios de aceptación:**
  1. Al desmontar el componente no quedan solicitudes de cuadro ni observadores activos.
  2. Fuera de la vista, el mapa no consume ciclos de dibujo.

---

## 11. Requisitos no funcionales

### 11.1 Equipo de referencia y benchmarks pendientes

**Equipo de referencia** (medido el 2026-12-08)

| Elemento | Valor |
|---|---|
| Sistema operativo | Windows 11 Pro 10.0.26300 |
| CPU | AMD Ryzen 7 5700U (8 núcleos, 16 hilos) |
| RAM visible | 13,8 GB; unos 6 GB libres en el momento de la medición |
| Almacenamiento | SSD C: con 156 GB libres |
| Software | Node.js 24.19.0 · npm 11.17.0 · Git 2.55.0 · Claude Code 2.1.340 · Codex CLI 0.174.0 · servicio `postgresql-x64-17` en ejecución con inicio automático |

**Ninguna cifra de esta sección es una garantía.** Los objetivos numéricos se fijarán tras ejecutar estos benchmarks en el equipo de referencia, con su protocolo documentado:

| ID | Benchmark | Mide |
|---|---|---|
| BM-01 | Arranque | Tiempo hasta interfaz usable, en frío y en caliente |
| BM-02 | Respuesta de interfaz | Latencia de navegación e interacciones locales |
| BM-03 | Latencia de eventos | Tiempo entre la recepción del evento del proveedor y su visualización (sobrecarga de NOUS) |
| BM-04 | Mapa neuronal | Tiempo por cuadro y CPU con 2, 3, 5 y 8 agentes; con el mapa oculto |
| BM-05 | Terminal | Rendimiento con salidas masivas; memoria con búferes llenos |
| BM-06 | Memoria | Latencia de recuperación según el volumen de datos |
| BM-07 | RAM de NOUS | En reposo y en ejecución, sin contar proveedores ni PostgreSQL. Se mide al inicio de M1 |
| BM-08 | RAM y CPU totales | Con varias sesiones de agentes simultáneas: concurrencia segura y precisión de las mediciones de Sentinel. Se mide al inicio de M1 y se repite en M2 |
| BM-09 | CPU en reposo | Sin ejecuciones y con el mapa oculto |
| BM-10 | Almacenamiento | Instalación y crecimiento por ejecución, por día y por proyecto |
| BM-11 | Recuperación | Tiempo de recuperación tras un cierre forzado |
| BM-12 | Tokens | Protocolo A/B para perfiles y estrategias de Cortex, definido y versionado con sus umbrales de calidad antes de las evaluaciones definitivas: mismo conjunto de tareas representativas y condiciones equivalentes; proveedor, modelo, perfil y configuración identificados; tokens de entrada, salida y caché sin doble cómputo, y overhead de resúmenes, revisiones, síntesis y deliberaciones; tasa de éxito, calidad, retrabajo y tiempo; tamaño de muestra y variabilidad. Sin porcentajes de ahorro fijados de antemano; tokens, coste y cuota se informan por separado (RNF-TOK-002) |

### 11.2 Requisitos

Los requisitos que gobiernan el proceso de desarrollo (RNF-MAINT-001, RNF-MAINT-002, RNF-QUAL-001, RNF-QUAL-002, RNF-TEST-001 a RNF-TEST-004 y RNF-SEC-004) figuran en la sección 26.2.

#### RNF-PERF-001 · Tiempo de arranque
- **Descripción:** NOUS muestra una interfaz utilizable en un tiempo acotado en el equipo de referencia. El objetivo candidato de 5 s en frío se fijará con BM-01.
- **Justificación:** Rendimiento percibido (F1.1 §11).
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Pendiente de benchmark · **Verificación:** Benchmark
- **Fuente:** F1.1 §11
- **Dependencias:** Ninguna
- **Trazabilidad:** OBJ-06, OBJ-11 · CU-02
- **Criterios de aceptación:**
  1. Existe un protocolo BM-01 reproducible y el objetivo final queda registrado tras la primera medición.

#### RNF-PERF-002 · Respuesta de la interfaz
- **Descripción:** Las interacciones locales (navegación, cambio de pestaña, apertura de detalle) no bloquean el hilo de la interfaz. Toda operación de E/S se hace fuera del renderer.
- **Justificación:** Fluidez de uso (F1.1 §10–11).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Pendiente de benchmark · **Verificación:** Benchmark
- **Fuente:** F1.1 §11
- **Dependencias:** RF-SENTINEL-002
- **Trazabilidad:** OBJ-11 · CU-02
- **Criterios de aceptación:**
  1. Ninguna tarea larga del hilo principal supera el umbral que defina BM-02 durante los recorridos E2E estándar.

#### RNF-PERF-003 · Sobrecarga de eventos
- **Descripción:** La sobrecarga que NOUS añade entre la recepción de un evento del proveedor y su visualización es medible y acotada (BM-03).
- **Justificación:** Supervisión en tiempo real.
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M1 · **Estado:** Pendiente de benchmark · **Verificación:** Benchmark
- **Fuente:** F1.1 §11
- **Dependencias:** RF-CORE-007
- **Trazabilidad:** OBJ-02 · CU-04
- **Criterios de aceptación:**
  1. BM-03 registra el percentil 95 de la sobrecarga con un proveedor simulado.

#### RNF-PERF-004 · Rendimiento del mapa neuronal
- **Descripción:** El mapa limita su frecuencia de refresco (el prototipo dibuja a unos 32 fps como máximo). Se pausa cuando no es visible o cuando la ventana está oculta, y aplica nivel de detalle según el número de agentes.
- **Justificación:** Optimiza los recursos locales y conserva el comportamiento del prototipo.
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Pendiente de benchmark · **Verificación:** Benchmark
- **Fuente:** H-NM; F1.1 §10–11
- **Dependencias:** RF-UX-014
- **Trazabilidad:** OBJ-06 · CU-27
- **Criterios de aceptación:**
  1. Con el mapa oculto, su consumo de CPU es indistinguible del reposo en BM-04 y BM-09.

#### RNF-PERF-005 · Terminal con salidas masivas
- **Descripción:** Las salidas masivas de la terminal no bloquean la interfaz y respetan los búferes de RF-TERMINAL-016.
- **Justificación:** Requerido por F1.1 §7 y §11.
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M2 · **Estado:** Pendiente de benchmark · **Verificación:** Benchmark
- **Fuente:** F1.1 §7, §11
- **Dependencias:** RF-TERMINAL-016
- **Trazabilidad:** OBJ-06 · CU-13
- **Criterios de aceptación:**
  1. Un comando que emite 100 MB de texto no congela la interfaz ni supera el límite de memoria definido en BM-05.

#### RNF-PERF-006 · Recuperación de memoria
- **Descripción:** La recuperación de conocimiento mantiene una latencia acotada a medida que crece el volumen de datos (BM-06), con los índices adecuados.
- **Justificación:** Cortex no debe convertirse en un cuello de botella.
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M3 · **Estado:** Pendiente de benchmark · **Verificación:** Benchmark
- **Fuente:** F1.1 §11
- **Dependencias:** RF-MEMORY-009
- **Trazabilidad:** OBJ-05, OBJ-07 · CU-19
- **Criterios de aceptación:**
  1. BM-06 registra la latencia con volúmenes de 10³, 10⁴ y 10⁵ elementos.

#### RNF-RES-001 · RAM propia de NOUS
- **Descripción:** Se mide y acota la RAM de los procesos propios de NOUS (principal, renderer y utilidades), en reposo y en ejecución, sin contar los proveedores ni PostgreSQL. El objetivo se fija con BM-07 para un equipo de unos 14 GB.
- **Justificación:** Requerido por F1.1 §11.
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Pendiente de benchmark · **Verificación:** Benchmark
- **Fuente:** F1.1 §11
- **Dependencias:** Ninguna
- **Trazabilidad:** OBJ-06 · CU-22
- **Criterios de aceptación:**
  1. BM-07 queda documentado y su objetivo se verifica en CI de rendimiento o en una revisión por entrega.

#### RNF-RES-002 · RAM total bajo carga y reserva del sistema
- **Descripción:** Bajo carga multiagente, NOUS preserva una reserva configurable de RAM libre para el sistema operativo y la usuaria, mediante los límites de Sentinel.
- **Justificación:** Hay unos 14 GB disponibles y la terminal personal y el editor deben poder usarse en paralelo.
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M2 · **Estado:** Pendiente de benchmark · **Verificación:** Benchmark
- **Fuente:** F1.1 §11
- **Dependencias:** RF-SENTINEL-013
- **Trazabilidad:** OBJ-06 · CU-22
- **Criterios de aceptación:**
  1. En BM-08, la RAM libre del sistema no baja de la reserva configurada a causa de procesos lanzados por NOUS.

#### RNF-RES-003 · CPU en reposo
- **Descripción:** Sin ejecuciones activas y con el mapa oculto o en pausa, NOUS no mantiene bucles activos. Solo realiza sondeos de baja frecuencia.
- **Justificación:** Requerido por F1.1 §11.
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Pendiente de benchmark · **Verificación:** Benchmark
- **Fuente:** F1.1 §11; H-NM
- **Dependencias:** RF-UX-014
- **Trazabilidad:** OBJ-06 · CU-22
- **Criterios de aceptación:**
  1. BM-09 registra la CPU media en reposo y se fija el umbral tras la primera medición.

#### RNF-STOR-001 · Huella de almacenamiento
- **Descripción:** Se miden la huella de instalación y el crecimiento por ejecución y por día (BM-10). Las políticas de RF-STORAGE mantienen el crecimiento dentro de los límites configurados.
- **Justificación:** Requerido por F1.1 §11–12. Hay 156 GB libres compartidos con otros proyectos.
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M2 · **Estado:** Pendiente de benchmark · **Verificación:** Benchmark
- **Fuente:** F1.1 §11, §12; P6
- **Dependencias:** RF-STORAGE-010
- **Trazabilidad:** OBJ-06 · CU-29
- **Cambio en v0.2:** Pasa a P2: no bloquea el cierre de M2.
- **Criterios de aceptación:**
  1. El informe de BM-10 existe y se revisa en cada entrega.

#### RNF-STOR-002 · Ubicaciones de escritura definidas
- **Descripción:** NOUS solo escribe en sus ubicaciones definidas:
  - datos de usuario de la aplicación;
  - `%LOCALAPPDATA%\NOUS`;
  - la base de PostgreSQL;
  - los worktrees gestionados;
  - las ubicaciones que la usuaria elija para exportaciones y copias.

  No escribe en las carpetas de los proyectos sin aprobación.
- **Justificación:** Evita la dispersión de datos observada en P6 y protege los proyectos.
- **Prioridad:** P1 · **Criticidad:** Relevante · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Inspección
- **Fuente:** F1.1 §9, §12; P6
- **Dependencias:** RF-STORAGE-006
- **Trazabilidad:** OBJ-06, OBJ-10 · CU-29
- **Criterios de aceptación:**
  1. Una sesión de prueba supervisada con un monitor de sistema de archivos no registra escrituras fuera de las ubicaciones definidas.

#### RNF-TOK-001 · Medición antes de afirmar ahorros
- **Descripción:** Toda afirmación de mejora en tokens, coste o calidad se apoya en una medición A/B según el protocolo BM-12, con su muestra y su variabilidad. Una reducción de tokens no se presenta como ahorro de coste ni de cuota de suscripción sin medir esas magnitudes por separado.
- **Justificación:** F1.1 §7: no se prometen porcentajes sin mediciones.
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** Inspección
- **Fuente:** F1.1 §7, §11; F1.4 §3
- **Dependencias:** RF-CORTEX-013
- **Trazabilidad:** OBJ-05 · CU-22
- **Cambio en v1.0:** Separa tokens, coste y cuota en las afirmaciones (F1.4 §3).
- **Criterios de aceptación:**
  1. La documentación y la interfaz de NOUS no contienen porcentajes de ahorro sin un informe BM-12 enlazado.
  2. Ninguna afirmación equipara una reducción de tokens con un ahorro de coste o de cuota sin una medición propia de esa magnitud.

#### RNF-TOK-002 · Eficiencia neta de Cortex
- **Descripción:** Cortex debe demostrar, en escenarios representativos definidos en el protocolo BM-12, una reducción neta del consumo total de tokens, incluido el overhead de RF-CORTEX-014, frente a una línea base sin las estrategias evaluadas, sin una degradación significativa de la calidad según los umbrales definidos antes de las evaluaciones definitivas. Cada estrategia que consume tokens adicionales solo se mantiene activa por defecto si demuestra un beneficio neto para el perfil correspondiente; si no lo demuestra, queda desactivada por defecto. No se fijan porcentajes de ahorro arbitrarios.
- **Justificación:** Requerido por F1.1 §7 (coste adicional) y §11 (eficiencia de tokens).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M3 · **Estado:** Pendiente de benchmark · **Verificación:** Benchmark
- **Fuente:** F1.1 §7, §11; F1.4 §3
- **Dependencias:** RF-CORTEX-013, RF-CORTEX-014
- **Trazabilidad:** OBJ-05 · CU-22
- **Cambio en v1.0:** Pasa a P1 en M3, con la demostración obligatoria de una reducción neta sin degradación significativa de la calidad (F1.4 §3).
- **Criterios de aceptación:**
  1. El protocolo BM-12, con su conjunto de tareas representativas, su línea base y sus umbrales de calidad, está documentado y versionado antes de las evaluaciones definitivas.
  2. El informe BM-12 de cierre de M3 muestra una reducción neta del consumo total de tokens frente a la línea base, con su muestra y su variabilidad, y una calidad dentro de los umbrales definidos.
  3. Cada estrategia activa por defecto tiene un informe BM-12 con beneficio neto positivo; las que no lo demuestran figuran como desactivadas por defecto en la configuración.
  4. Los totales del informe no cuentan dos veces las categorías que el proveedor presenta como subconjuntos de otras.

#### RNF-TOK-003 · Exactitud del registro de consumo
- **Descripción:** El consumo registrado coincide con lo que informa el proveedor. Las estimaciones se distinguen siempre de las mediciones.
- **Justificación:** Requerido por F1.1 §7 (registro de consumo).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7
- **Dependencias:** RF-CORTEX-011
- **Trazabilidad:** OBJ-05, OBJ-10 · CU-22
- **Criterios de aceptación:**
  1. Una prueba con respuestas grabadas del proveedor compara los valores registrados con los informados: la diferencia debe ser cero.

#### RNF-SEC-001 · Configuración segura de Electron
- **Descripción:** NOUS cumple la lista de seguridad oficial de Electron aplicable:
  - aislamiento de contexto;
  - sandbox;
  - sin integración de Node en el renderer;
  - CSP;
  - sin contenido remoto;
  - validación de IPC;
  - navegación restringida;
  - permisos web denegados por defecto.
- **Justificación:** Requerido por F1.1 §7 y §11, y por H-PA.
- **Prioridad:** P1 · **Criticidad:** Crítica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7, §11; H-PA
- **Dependencias:** RF-SENTINEL-002, RF-SENTINEL-020
- **Trazabilidad:** OBJ-10 · CU-01
- **Criterios de aceptación:**
  1. Una prueba automatizada verifica cada punto de la lista en cada build.

#### RNF-SEC-002 · Sin secretos en repositorio, base ni registros
- **Descripción:** Un escáner de secretos se ejecuta en CI y en las pruebas sobre el repositorio, las migraciones, los datos de prueba, los registros y las exportaciones.
- **Justificación:** Protección de credenciales (F1.1 §7; P4.2).
- **Prioridad:** P1 · **Criticidad:** Crítica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7; P4.2
- **Dependencias:** RF-SENTINEL-001
- **Trazabilidad:** OBJ-10 · CU-24
- **Criterios de aceptación:**
  1. El pipeline falla si se detecta un secreto.

#### RNF-SEC-003 · Mínimo privilegio por defecto
- **Descripción:** Los agentes, las Skills y los servidores MCP inician con los permisos mínimos (solo lectura y sin red adicional). Cada ampliación es explícita y se audita.
- **Justificación:** Principio de seguridad (F1.1 §7).
- **Prioridad:** P1 · **Criticidad:** Crítica · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7; P4.2
- **Dependencias:** RF-SENTINEL-004
- **Trazabilidad:** OBJ-10 · CU-23
- **Criterios de aceptación:**
  1. Un agente recién registrado no puede escribir archivos en una prueba de contrato.

#### RNF-SEC-005 · PostgreSQL local con privilegios mínimos
- **Descripción:** NOUS se conecta a PostgreSQL solo por la interfaz de loopback y con roles separados por entorno: un rol de migración, propietario del esquema, y un rol de ejecución que solo lee y escribe datos. Los roles de ejecución no tienen DDL, ni superusuario, ni `CREATEDB`, ni `CREATEROLE`. Las credenciales no se guardan en Git ni llegan al renderer, y ningún proceso de agente las hereda (RF-SENTINEL-023). En la aplicación se protegen según RF-SENTINEL-001.
- **Justificación:** Persistencia local segura (F1.1 §5, §7).
- **Prioridad:** P1 · **Criticidad:** Crítica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §5, §7; F1.3 §5 (DP-01)
- **Dependencias:** DP-01
- **Ampliación:** M1 — comprobación de que los procesos de agentes no heredan las credenciales (RF-SENTINEL-023).
- **Trazabilidad:** OBJ-10 · CU-01
- **Cambio en v0.2:** Roles de migración y de ejecución separados (DP-01).
- **Criterios de aceptación:**
  1. El rol de ejecución no puede crear bases, roles ni tablas, ni acceder a otras bases (prueba de privilegios).
  2. Desde M1, el entorno de un proceso de agente lanzado por NOUS no contiene credenciales de PostgreSQL.

#### RNF-SEC-006 · Integridad de la auditoría
- **Descripción:** Cualquier manipulación de la auditoría es detectable (RF-SENTINEL-011), y la verificación de su cadena se ejecuta al iniciar y de forma periódica.
- **Justificación:** Trazabilidad fiable.
- **Prioridad:** P1 · **Criticidad:** Crítica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7
- **Dependencias:** RF-SENTINEL-011
- **Trazabilidad:** OBJ-10 · CU-24
- **Criterios de aceptación:**
  1. Una manipulación inyectada se detecta en el siguiente arranque.

#### RNF-PRIV-001 · Sin telemetría propia
- **Descripción:** NOUS no envía telemetría ni datos a servidores propios ni de terceros, salvo a los proveedores de inferencia configurados, a los servidores MCP autorizados y a GitHub cuando se solicita. La telemetría de los SDK y las CLI de los proveedores se documenta y, donde sea posible, se configura según DP-24.
- **Justificación:** Enfoque local y privacidad (F1.1 §4, §11).
- **Prioridad:** P1 · **Criticidad:** Crítica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Inspección
- **Fuente:** F1.1 §4, §5, §11
- **Dependencias:** RF-SENTINEL-020
- **Ampliación:** M1 — verificación con la lista de destinos permitidos (RF-SENTINEL-008) y configuración de la telemetría de los agentes (DP-24).
- **Trazabilidad:** OBJ-10 · CU-24
- **Cambio en v0.2:** La dependencia hacia RF-SENTINEL-008 (M1) se convierte en ampliación.
- **Criterios de aceptación:**
  1. En M0, una captura del tráfico de red durante una sesión de prueba sin agentes no muestra conexiones salientes de NOUS.
  2. Desde M1, la auditoría de red de RF-SENTINEL-008 no muestra destinos de telemetría propios de NOUS.

#### RNF-PRIV-003 · Protección de los datos locales
- **Descripción:** Los datos de NOUS se almacenan en ubicaciones del perfil de la usuaria, con los permisos del sistema y los secretos cifrados. Las exportaciones y los paquetes de diagnóstico excluyen los secretos.
- **Justificación:** Privacidad (F1.1 §11).
- **Prioridad:** P1 · **Criticidad:** Crítica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Inspección
- **Fuente:** F1.1 §11
- **Dependencias:** RF-SENTINEL-001
- **Trazabilidad:** OBJ-10 · CU-19
- **Criterios de aceptación:**
  1. El paquete de diagnóstico de prueba supera el escáner de secretos.

#### RNF-AVAIL-001 · Funciones locales sin conexión
- **Descripción:** Sin conexión a internet siguen disponibles los proyectos, el historial, la memoria, la terminal personal, la configuración y el agente simulado. Las funciones que requieren inferencia externa indican que no están disponibles.
- **Justificación:** Enfoque local (F1.1 §4).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** F1.1 §4, §11
- **Dependencias:** RF-SENTINEL-020
- **Trazabilidad:** OBJ-06, OBJ-11 · CU-12, CU-13
- **Criterios de aceptación:**
  1. Una prueba E2E con la red deshabilitada recorre las funciones locales sin errores.

#### RNF-AVAIL-002 · Tolerancia a la indisponibilidad de un proveedor
- **Descripción:** La caída de un proveedor no impide usar los demás. En Automático, NOUS selecciona otra opción válida.
- **Justificación:** Disponibilidad (F1.1 §11).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M2 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §11
- **Dependencias:** RF-NEXUS-006
- **Trazabilidad:** OBJ-02 · CU-05
- **Criterios de aceptación:**
  1. Con un proveedor simulado caído, las ejecuciones con otros proveedores se completan.

#### RNF-AVAIL-003 · Tolerancia a la indisponibilidad de PostgreSQL
- **Descripción:** Si PostgreSQL no está disponible, NOUS entra en el modo degradado de RF-SENTINEL-016, sin perder los eventos ya confirmados ni corromper datos.
- **Justificación:** Disponibilidad y recuperación (F1.1 §11).
- **Prioridad:** P1 · **Criticidad:** Relevante · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §11
- **Dependencias:** RF-SENTINEL-016
- **Trazabilidad:** OBJ-10 · CU-25
- **Criterios de aceptación:**
  1. La prueba de detención y reanudación del servicio no produce pérdida ni duplicación de eventos confirmados.

#### RNF-MOD-001 · Modularidad y dirección de dependencias
- **Descripción:** Los módulos de la sección 9 tienen interfaces explícitas y respetan la dirección de dependencias definida, sin ciclos. Electron y PostgreSQL quedan fuera de la lógica de dominio.
- **Justificación:** Modularidad (F1.1 §11). La separación de Electron y la persistencia proviene de H-PA.
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §11; H-PA
- **Dependencias:** Ninguna
- **Trazabilidad:** OBJ-10 · CU-26
- **Criterios de aceptación:**
  1. Un análisis automático de dependencias falla ante ciclos o direcciones prohibidas.

#### RNF-MOD-002 · Extensibilidad de modos y agentes
- **Descripción:** Los agentes se incorporan desde M1 mediante el contrato de RF-NEXUS-002, sin modificar el núcleo. Los modos de colaboración se definen como plantillas de plan del motor común (RF-CORE-016), de modo que un modo nuevo se compone con las primitivas existentes sin modificar los demás modos ni el núcleo. No se construye un sistema genérico de plugins.
- **Justificación:** N agentes (F1.1 §6) y evolución del producto.
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Inspección
- **Fuente:** F1.1 §6; Analista
- **Dependencias:** RF-NEXUS-002, RF-CORE-016
- **Trazabilidad:** OBJ-02 · CU-26
- **Cambio en v0.2:** Modificado (F1.2): agentes extensibles desde M1 y modos como plantillas del motor común.
- **Criterios de aceptación:**
  1. Un adaptador de prueba adicional se incorpora sin modificar el núcleo.
  2. Una plantilla de modo de prueba se incorpora sin cambiar el código de los modos existentes.

#### RNF-PORT-001 · Windows 11 como plataforma inicial
- **Descripción:** La plataforma inicial soportada es Windows 11 x64. Las pruebas E2E se ejecutan en Windows.
- **Justificación:** Requerido por F1.1 §1 y §11.
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** F1.1 §1, §11
- **Dependencias:** Ninguna
- **Trazabilidad:** OBJ-11 · CU-01
- **Criterios de aceptación:**
  1. La suite E2E pasa en el equipo de referencia.

#### RNF-PORT-002 · Preparación para macOS y Linux
- **Descripción:** Las dependencias específicas de Windows (shells, ConPTY, DPAPI, rutas y procesos) se encapsulan en adaptadores de plataforma, sin llamadas exclusivas de Windows en la lógica de dominio.
- **Justificación:** Compatibilidad futura (F1.1 §11).
- **Prioridad:** P3 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Inspección
- **Fuente:** F1.1 §11
- **Dependencias:** RNF-MOD-001
- **Trazabilidad:** OBJ-11 · CU-01
- **Criterios de aceptación:**
  1. Una revisión estática no encuentra APIs exclusivas de Windows fuera de los adaptadores de plataforma.

#### RNF-PORT-003 · Rutas largas, Unicode y espacios
- **Descripción:** NOUS funciona con rutas de más de 260 caracteres, nombres con Unicode y acentos, y espacios.
- **Justificación:** Configuración del paso 5 (`LongPathsEnabled = 1`, `core.longpaths = true`) y H-PA.
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** P5; H-PA; F1.1 §1
- **Dependencias:** Ninguna
- **Trazabilidad:** OBJ-11 · CU-01
- **Criterios de aceptación:**
  1. La suite de rutas de P5, adaptada a NOUS, pasa en las operaciones de proyecto, worktree, terminal y evidencias.

#### RNF-ACC-001 · Conformidad de accesibilidad
- **Descripción:** La interfaz tiene como objetivo cumplir las WCAG 2.2 de nivel AA en contraste, foco visible, nombres accesibles, estructura y estados anunciados.
- **Justificación:** Requerido por F1.1 §10–11. El nivel AA es una propuesta del analista.
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** F1.1 §10, §11
- **Dependencias:** RF-UX-001
- **Trazabilidad:** OBJ-11 · CU-30
- **Cambio en v0.2:** Modificado (F1.2): P2; lector de pantalla solo al cerrar el MVP.
- **Criterios de aceptación:**
  1. Desde M0, un análisis automático de accesibilidad de las vistas disponibles no reporta infracciones graves.
  2. Desde M0, se verifican los contrastes del texto sobre las superficies de cristal en ambos temas.
  3. Al cerrar el MVP, una revisión manual con lector de pantalla queda documentada.

#### RNF-ACC-002 · Operación completa por teclado
- **Descripción:** Todas las funciones son operables con el teclado, incluidos el mapa neuronal (flechas, N y Esc), la terminal y los diálogos, con un orden de foco lógico.
- **Justificación:** Accesibilidad. El prototipo ya lo contempla en el mapa.
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** F1.1 §10; H-NM
- **Dependencias:** RF-UX-006
- **Trazabilidad:** OBJ-11 · CU-27
- **Criterios de aceptación:**
  1. Los recorridos E2E principales se completan sin ratón.

#### RNF-ACC-003 · Equivalencia con movimiento reducido
- **Descripción:** Con movimiento reducido, toda la información que comunican las animaciones está disponible de forma estática o textual.
- **Justificación:** F1.1 §10.
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** E2E
- **Fuente:** F1.1 §10
- **Dependencias:** RF-UX-009
- **Trazabilidad:** OBJ-11 · CU-30
- **Criterios de aceptación:**
  1. El estado de cada fase de la ejecución es legible en texto con las animaciones desactivadas.

#### RNF-OBS-001 · Registros estructurados con correlación
- **Descripción:** Cada registro incluye su marca de tiempo, nivel, módulo y los identificadores de correlación disponibles: proyecto, ejecución, paso, agente y proceso.
- **Justificación:** Observabilidad (F1.1 §11).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §11
- **Dependencias:** RF-SENTINEL-015
- **Trazabilidad:** OBJ-10 · CU-24
- **Criterios de aceptación:**
  1. Todos los eventos de una ejecución de prueba pueden filtrarse por su identificador.

#### RNF-OBS-003 · Paquete de diagnóstico
- **Descripción:** La usuaria puede generar un paquete de diagnóstico con versiones, configuración no sensible, registros recientes redactados y el estado de los componentes.
- **Justificación:** Facilita el soporte y la depuración sin exponer datos.
- **Prioridad:** P3 · **Criticidad:** Relevante · **Entrega:** PM · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** Analista
- **Dependencias:** RNF-PRIV-003
- **Trazabilidad:** OBJ-10 · CU-24
- **Cambio en v0.2:** Pospuesto a PM (F1.2).
- **Criterios de aceptación:**
  1. El paquete supera el escáner de secretos.

#### RNF-REC-001 · Durabilidad del estado
- **Descripción:** Cada transición de estado y cada evento confirmado se persisten antes de mostrarse como confirmados. Si la base no está disponible, se usa un diario local de respaldo que se reconcilia después.
- **Justificación:** Recuperación ante fallos (F1.1 §11).
- **Prioridad:** P1 · **Criticidad:** Relevante · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7, §11; F1.4 §5
- **Dependencias:** RF-CORE-006
- **Trazabilidad:** OBJ-10 · CU-25
- **Cambio en v1.0:** La prueba cubre todos los estados activos (F1.4 §5).
- **Criterios de aceptación:**
  1. Una terminación forzada en cualquier estado activo de una ejecución simulada, incluidos `preparando_contexto`, `aplicando_cambios` y `cancelando`, no deja estados confirmados sin persistir.

#### RNF-REC-002 · Tiempo de recuperación
- **Descripción:** Tras un cierre forzado, NOUS vuelve a un estado operativo y presenta las ejecuciones interrumpidas en un tiempo acotado (BM-11).
- **Justificación:** Recuperación ante fallos.
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M1 · **Estado:** Pendiente de benchmark · **Verificación:** Benchmark
- **Fuente:** F1.1 §11
- **Dependencias:** RF-CORE-009
- **Trazabilidad:** OBJ-10 · CU-25
- **Criterios de aceptación:**
  1. BM-11 queda registrado y su objetivo se fija tras la primera medición.

#### RNF-REC-003 · Sin procesos huérfanos
- **Descripción:** Tras el cierre normal o forzado de NOUS, no quedan procesos de agentes, pseudoconsolas ni utilidades lanzados por NOUS. Si alguno sobrevive a un cierre forzado, se detecta y se termina en el siguiente arranque.
- **Justificación:** Recursos y seguridad.
- **Prioridad:** P1 · **Criticidad:** Relevante · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7, §11
- **Dependencias:** RF-NEXUS-011, RF-SENTINEL-021
- **Ampliación:** M2 — pseudoconsolas de la terminal (RF-TERMINAL-011).
- **Trazabilidad:** OBJ-06, OBJ-10 · CU-25
- **Cambio en v0.2:** Depende de la terminación segura de Sentinel (M1); las pseudoconsolas pasan a ampliación.
- **Criterios de aceptación:**
  1. La lista de procesos tras el cierre no contiene descendientes de NOUS.

#### RNF-I18N-001 · Textos externalizados
- **Descripción:** Los textos de la interfaz se gestionan en catálogos de mensajes, separados del código, como convención desde M0. La convención no bloquea la integración mediante análisis estático.
- **Justificación:** Mantenibilidad del idioma (RF-UX-012).
- **Prioridad:** P3 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Inspección
- **Fuente:** Analista; H-PA
- **Dependencias:** Ninguna
- **Trazabilidad:** OBJ-11 · CU-30
- **Cambio en v0.2:** Modificado (F1.2): convención sin bloqueo por análisis estático.
- **Criterios de aceptación:**
  1. Una revisión por muestreo al cierre de cada entrega no encuentra cadenas de interfaz incrustadas en los componentes revisados.

---

## 12. Reglas de negocio

Las reglas de negocio son invariantes: se cumplen siempre desde su entrega de vigencia y no tienen prioridad de implementación. Cada una indica los requisitos que la implementan, que la citan sin repetir su contenido (sección 2.3).

#### RN-001 · Prevalencia de las decisiones vigentes
- **Descripción:** Las decisiones vigentes (F1.1 y pasos aprobados) prevalecen sobre las propuestas históricas, entre ellas los nombres NOETRA y POLYCORE, SQLite y el límite de dos agentes.
- **Justificación:** F1.1 §3.
- **Prioridad:** No aplica (invariante) · **Criticidad:** No aplica · **Vigente desde:** M0 · **Estado:** Aprobado · **Verificación:** Inspección
- **Fuente:** F1.1 §3
- **Dependencias:** Ninguna · **Implementada por:** Ninguno
- **Trazabilidad:** OBJ-10 · CU-24
- **Criterios de aceptación:**
  1. Las contradicciones de la sección 2.5 se resuelven a favor de las decisiones vigentes.

#### RN-002 · Aprobación humana previa a modificar el proyecto
- **Descripción:** Ningún archivo de un proyecto de la usuaria se modifica sin una aprobación humana previa y específica. En el MVP no existe autoaprobación de acciones sensibles (DP-13).
- **Justificación:** H-PA, no contradicho; automatización controlada (F1.1 §4).
- **Prioridad:** No aplica (invariante) · **Criticidad:** Crítica · **Vigente desde:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** H-PA; F1.1 §4, §9; F1.3 §5 (DP-13)
- **Dependencias:** Ninguna · **Implementada por:** RF-CORE-012, RF-PROJ-010
- **Trazabilidad:** OBJ-09, OBJ-10 · CU-11
- **Cambio en v0.2:** Incorpora la decisión de DP-13.
- **Criterios de aceptación:**
  1. No existe ninguna ruta de aplicación de cambios sin un registro de aprobación (prueba de contrato).

#### RN-003 · Protección del trabajo existente
- **Descripción:** NOUS no sobrescribe cambios existentes, no descarta trabajo sin guardar y no ejecuta automáticamente operaciones destructivas de Git (`push --force`, `reset --hard`, `clean`). Esas operaciones requieren una confirmación específica que muestre su impacto.
- **Justificación:** F1.1 §9.
- **Prioridad:** No aplica (invariante) · **Criticidad:** Crítica · **Vigente desde:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §9; P4.2
- **Dependencias:** Ninguna · **Implementada por:** RF-PROJ-008, RF-PROJ-014
- **Trazabilidad:** OBJ-10 · CU-11, CU-31
- **Criterios de aceptación:**
  1. Las pruebas con árboles modificados confirman que no hay pérdida de cambios en ningún modo.

#### RN-004 · Operaciones remotas con aprobación
- **Descripción:** Ningún push, PR ni publicación remota se realiza sin la aprobación explícita de esa operación concreta.
- **Justificación:** Control de lo que sale del equipo (F1.1 §9; restricciones de las fases).
- **Prioridad:** No aplica (invariante) · **Criticidad:** Crítica · **Vigente desde:** M2 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §9, §15; H-PA
- **Dependencias:** Ninguna · **Implementada por:** RF-PROJ-015
- **Trazabilidad:** OBJ-10 · CU-11
- **Criterios de aceptación:**
  1. Cada operación remota tiene un registro de aprobación asociado.

#### RN-005 · Las Skills no se conceden permisos
- **Descripción:** Ninguna Skill puede concederse permisos a sí misma ni modificar las políticas de seguridad.
- **Justificación:** F1.1 §2 y §7.
- **Prioridad:** No aplica (invariante) · **Criticidad:** Crítica · **Vigente desde:** PM · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §2, §7; P7
- **Dependencias:** Ninguna · **Implementada por:** RF-SKILLS-008, RF-SENTINEL-019
- **Trazabilidad:** OBJ-08, OBJ-10 · CU-16
- **Criterios de aceptación:**
  1. Una Skill de prueba que lo intenta queda sin efecto y su intento se audita.

#### RN-006 · Activación de Skills solo con aprobación
- **Descripción:** Ninguna Skill, propuesta por Evolution o instalada por la usuaria, se activa sin haber superado la cuarentena, la evaluación y la aprobación humana. Además, toda propuesta de Evolution (conocimiento, procedimiento o Skill) requiere la aprobación explícita de la usuaria para pasar a vigente o activa.
- **Justificación:** F1.1 §7.
- **Prioridad:** No aplica (invariante) · **Criticidad:** Crítica · **Vigente desde:** M3 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7
- **Dependencias:** Ninguna · **Implementada por:** RF-SKILLS-009, RF-EVO-003, RF-EVO-011, RF-CORE-012
- **Absorbe:** RF-EVO-009
- **Trazabilidad:** OBJ-04, OBJ-08, OBJ-09 · CU-17, CU-18
- **Cambio en v0.2:** Se extiende a toda propuesta de Evolution; vigente desde M3 con el aprendizaje básico.
- **Criterios de aceptación:**
  1. Para cada Skill activa existen registros de cuarentena, evaluación y aprobación.
  2. Ninguna ruta de código activa una propuesta de Evolution sin un registro de aprobación (prueba de contrato).

#### RN-007 · Número de agentes sin límite en el núcleo
- **Descripción:** El núcleo no limita el número de agentes. Los límites efectivos provienen de políticas de recursos y presupuesto configurables.
- **Justificación:** F1.1 §6.
- **Prioridad:** No aplica (invariante) · **Criticidad:** No aplica · **Vigente desde:** M0 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §6
- **Dependencias:** Ninguna · **Implementada por:** RF-NEXUS-002
- **Trazabilidad:** OBJ-02 · CU-26
- **Cambio en v0.2:** Vigente desde M0: el mapa y el agente simulado ya admiten N agentes.
- **Criterios de aceptación:**
  1. Ninguna constante del núcleo fija el número de agentes (revisión estática y prueba con cinco agentes simulados).

#### RN-008 · Especializaciones configurables
- **Descripción:** Las especializaciones de los agentes (arquitectura, implementación, auditoría, aprendizaje, etc.) son configurables y no restringen de forma permanente qué tareas puede recibir un agente.
- **Justificación:** F1.1 §6.
- **Prioridad:** No aplica (invariante) · **Criticidad:** No aplica · **Vigente desde:** M1 · **Estado:** Aprobado · **Verificación:** Unitaria
- **Fuente:** F1.1 §6
- **Dependencias:** Ninguna · **Implementada por:** RF-NEXUS-007
- **Trazabilidad:** OBJ-02 · CU-03
- **Criterios de aceptación:**
  1. Cambiar la especialización de un agente modifica su preferencia de enrutamiento, pero no le impide recibir otras tareas por asignación manual.

#### RN-009 · Capacidades heterogéneas
- **Descripción:** Toda función que depende de una capacidad verifica que el agente la tiene y, si no, se deshabilita o degrada de forma explícita.
- **Justificación:** F1.1 §6.
- **Prioridad:** No aplica (invariante) · **Criticidad:** No aplica · **Vigente desde:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §6
- **Dependencias:** Ninguna · **Implementada por:** RF-NEXUS-003
- **Trazabilidad:** OBJ-02 · CU-03
- **Criterios de aceptación:**
  1. Un agente simulado sin cancelación nativa se cancela terminando su proceso, y la diferencia queda indicada en su diagnóstico.

#### RN-010 · La terminal personal es exclusiva de la usuaria
- **Descripción:** Los agentes no leen la terminal personal ni escriben en ella. La usuaria solo puede compartir con un agente una selección concreta, de forma explícita.
- **Justificación:** F1.1 §7.
- **Prioridad:** No aplica (invariante) · **Criticidad:** Crítica · **Vigente desde:** M2 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7
- **Dependencias:** Ninguna · **Implementada por:** RF-TERMINAL-008, RF-TERMINAL-017
- **Trazabilidad:** OBJ-10 · CU-13
- **Criterios de aceptación:**
  1. Se cumplen los criterios de RF-TERMINAL-008 y RF-TERMINAL-017.

#### RN-011 · Aprendizaje continuo sin reentrenamiento
- **Descripción:** El aprendizaje continuo de NOUS no modifica, ajusta ni reentrena modelos de IA. El efecto de Evolution se limita a generar propuestas sobre el conocimiento, los procedimientos, las Skills y la configuración, y sus recomendaciones de configuración nunca incluyen las políticas de Sentinel (RF-SENTINEL-019).
- **Justificación:** F1.1 §7.
- **Prioridad:** No aplica (invariante) · **Criticidad:** No aplica · **Vigente desde:** M3 · **Estado:** Aprobado · **Verificación:** Inspección
- **Fuente:** F1.1 §7
- **Dependencias:** Ninguna · **Implementada por:** RF-EVO-001, RF-SENTINEL-019
- **Absorbe:** RF-EVO-012
- **Trazabilidad:** OBJ-04 · CU-18
- **Cambio en v0.2:** Consolida RF-EVO-012 y excluye las políticas de Sentinel de las recomendaciones de Evolution.
- **Criterios de aceptación:**
  1. Ningún componente de NOUS invoca API de entrenamiento o *fine-tuning* de proveedores.
  2. Una propuesta de Evolution que pretende modificar una política de Sentinel se rechaza y queda auditada.

#### RN-012 · Definición de ejecución verificada
- **Descripción:** Una ejecución es *verificada* si se cumplen tres condiciones:
  1. Terminó en estado `completada`.
  2. Superó las verificaciones aplicables: pruebas o criterios de éxito.
  3. La usuaria aprobó su resultado.

  Solo las ejecuciones verificadas alimentan el conocimiento reutilizable.
- **Justificación:** F1.1 §7 (Evolution basada en ejecuciones verificadas).
- **Prioridad:** No aplica (invariante) · **Criticidad:** Relevante · **Vigente desde:** M3 · **Estado:** Aprobado · **Verificación:** Unitaria
- **Fuente:** F1.1 §7
- **Dependencias:** Ninguna · **Implementada por:** RF-EVO-001
- **Trazabilidad:** OBJ-04 · CU-18
- **Cambio en v0.2:** Vigente desde M3 con el aprendizaje básico.
- **Criterios de aceptación:**
  1. El clasificador de verificación produce el resultado esperado en los casos de prueba de cada combinación.

#### RN-013 · Conocimiento aislado por proyecto
- **Descripción:** El conocimiento de un proyecto no se usa en otro sin una promoción explícita aprobada por la usuaria.
- **Justificación:** F1.1 §7 (prevención de contaminación entre proyectos).
- **Prioridad:** No aplica (invariante) · **Criticidad:** Relevante · **Vigente desde:** M3 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7
- **Dependencias:** Ninguna · **Implementada por:** RF-MEMORY-015
- **Trazabilidad:** OBJ-07, OBJ-10 · CU-19
- **Criterios de aceptación:**
  1. Se cumple RF-MEMORY-015.

#### RN-014 · Sin afirmaciones de ahorro sin medición
- **Descripción:** NOUS no afirma ahorros de tokens, coste ni cuota sin una medición comparativa. Tokens, coste y cuota son magnitudes distintas.
- **Justificación:** F1.1 §7.
- **Prioridad:** No aplica (invariante) · **Criticidad:** No aplica · **Vigente desde:** M1 · **Estado:** Aprobado · **Verificación:** Inspección
- **Fuente:** F1.1 §7; P7
- **Dependencias:** Ninguna · **Implementada por:** RNF-TOK-001, RF-CORTEX-015
- **Trazabilidad:** OBJ-05 · CU-22
- **Criterios de aceptación:**
  1. Se cumplen RNF-TOK-001 y RF-CORTEX-015.

#### RN-015 · Council propio, sin plugins de desarrollo
- **Descripción:** NOUS Council se implementa como módulo propio, independiente del plugin claude-council: no depende de él, no lo invoca y no usa sus proveedores ni su configuración. En general, NOUS no invoca plugins de los agentes de desarrollo.
- **Justificación:** F1.1 §2 y §7.
- **Prioridad:** No aplica (invariante) · **Criticidad:** Relevante · **Vigente desde:** M1 · **Estado:** Aprobado · **Verificación:** Inspección
- **Fuente:** F1.1 §2, §7
- **Dependencias:** Ninguna · **Implementada por:** RF-COUNCIL-001, RF-NEXUS-020
- **Absorbe:** RF-COUNCIL-009
- **Trazabilidad:** OBJ-01, OBJ-10 · CU-09
- **Cambio en v0.2:** Consolida RF-COUNCIL-009; vigente desde M1, cuando NOUS ejecuta agentes reales.
- **Criterios de aceptación:**
  1. El código y las dependencias de NOUS no contienen referencias al plugin claude-council.
  2. Los agentes que NOUS ejecuta no cargan plugins de desarrollo (prueba de RF-NEXUS-020).

#### RN-016 · Permisos de desarrollo frente a políticas del producto
- **Descripción:** Los permisos y la configuración de Claude Code y Codex durante el desarrollo de NOUS son independientes de las políticas que NOUS aplica a sus agentes en tiempo de ejecución. Las políticas del producto no leen ni heredan la configuración de desarrollo (`.claude/settings.json`, `.codex/config.toml`, `~/.claude`, `~/.codex`), y los agentes que NOUS ejecuta no heredan sus permisos, modos de omisión de aprobaciones, hooks, plugins, servidores MCP ni Skills (RF-NEXUS-020). Las modificaciones manuales de los permisos de desarrollo fueron intencionadas y no se revierten.
- **Justificación:** F1.1 §1 y §7.
- **Prioridad:** No aplica (invariante) · **Criticidad:** Crítica · **Vigente desde:** M0 · **Estado:** Aprobado · **Verificación:** Inspección
- **Fuente:** F1.1 §1, §7; F1.3 §6, §9
- **Dependencias:** Ninguna · **Implementada por:** RF-NEXUS-020, RF-SENTINEL-023, RF-SENTINEL-025
- **Absorbe:** RF-SENTINEL-018
- **Trazabilidad:** OBJ-10 · CU-23
- **Cambio en v0.2:** Consolida RF-SENTINEL-018 y se extiende a la herencia de configuración (DP-30).
- **Criterios de aceptación:**
  1. El código de NOUS no lee la configuración de desarrollo para decidir sus políticas.
  2. Desde M1, se cumplen los criterios de RF-NEXUS-020.

#### RN-017 · Elementos protegidos frente a la eliminación
- **Descripción:** Ninguna política de eliminación o retención, ni ninguna acción de limpieza, puede eliminar:
  - trabajo pendiente: worktrees o ramas con cambios sin integrar, o aprobaciones pendientes;
  - información fijada;
  - datos requeridos por la auditoría.

  Toda eliminación se registra.
- **Justificación:** F1.1 §12.
- **Prioridad:** No aplica (invariante) · **Criticidad:** Crítica · **Vigente desde:** M0 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §12
- **Dependencias:** Ninguna · **Implementada por:** RF-STORAGE-003, RF-STORAGE-006, RF-STORAGE-007, RF-STORAGE-011, RF-MEMORY-016
- **Absorbe:** RF-STORAGE-012
- **Trazabilidad:** OBJ-10 · CU-29
- **Cambio en v0.2:** Consolida RF-STORAGE-012.
- **Criterios de aceptación:**
  1. Una suite de pruebas con elementos protegidos vencidos confirma que ninguno se elimina.
  2. Cada eliminación deja un registro auditado.

#### RN-018 · Prevalece la política más restrictiva
- **Descripción:** Cuando se combinan políticas de NOUS, del proyecto y de las capacidades del proveedor, prevalece la más restrictiva. La comparación se hace por dimensión (archivos, red, comandos y aprobación), porque dimensiones distintas no son comparables entre sí.
- **Justificación:** Seguridad (F1.1 §7).
- **Prioridad:** No aplica (invariante) · **Criticidad:** Crítica · **Vigente desde:** M1 · **Estado:** Aprobado · **Verificación:** Unitaria
- **Fuente:** Analista; F1.1 §7
- **Dependencias:** Ninguna · **Implementada por:** RF-SENTINEL-006
- **Trazabilidad:** OBJ-10 · CU-23
- **Cambio en v0.2:** Aprobada (F1.2) con comparación por dimensión.
- **Criterios de aceptación:**
  1. Las pruebas de RF-SENTINEL-006 confirman la resolución restrictiva.
  2. Una combinación de políticas con distinta restricción en archivos y en red aplica, en cada dimensión, la más restrictiva.

#### RN-019 · Límites en deliberaciones y ciclos
- **Descripción:** Toda deliberación, ronda de aclaración y ciclo de revisión tiene límites de rondas, tiempo y presupuesto. Al alcanzarlos, se cierra con un estado y una causa explícitos.
- **Justificación:** F1.1 §7 (sin deliberaciones infinitas).
- **Prioridad:** No aplica (invariante) · **Criticidad:** Relevante · **Vigente desde:** M2 · **Estado:** Aprobado · **Verificación:** Unitaria
- **Fuente:** F1.1 §7
- **Dependencias:** Ninguna · **Implementada por:** RF-COUNCIL-003, RF-FUSION-004
- **Trazabilidad:** OBJ-06 · CU-07, CU-08, CU-09
- **Criterios de aceptación:**
  1. Ninguna ejecución de prueba supera los límites configurados.

#### RN-020 · Sin delegación circular
- **Descripción:** Toda delegación tiene una profundidad máxima y no puede volver a un participante que ya está en la cadena activa.
- **Justificación:** F1.1 §7.
- **Prioridad:** No aplica (invariante) · **Criticidad:** Relevante · **Vigente desde:** M2 · **Estado:** Aprobado · **Verificación:** Unitaria
- **Fuente:** F1.1 §7
- **Dependencias:** Ninguna · **Implementada por:** RF-CORE-020
- **Trazabilidad:** OBJ-06 · CU-08, CU-09
- **Criterios de aceptación:**
  1. Se cumplen los criterios de RF-CORE-020 sobre la delegación.

#### RN-021 · Simulación identificada y separada
- **Descripción:** Los resultados y las visualizaciones simulados se identifican siempre como simulación. No se mezclan con los resultados reales en el historial, las métricas ni el aprendizaje. Las ejecuciones con agentes simulados o con configuraciones diferenciadas de un mismo proveedor sirven para desarrollar y validar contratos, pero no cuentan como evidencia de colaboración entre proveedores ni permiten declarar completo el MVP multiproveedor (sección 24.4). Mientras no se cumpla ese criterio, NOUS se identifica como versión parcial o de desarrollo.
- **Justificación:** H-PA ("identifica este recorrido como simulación") y la integridad de las métricas.
- **Prioridad:** No aplica (invariante) · **Criticidad:** Relevante · **Vigente desde:** M0 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** H-PA; H-IDX; F1.4 §2
- **Dependencias:** Ninguna · **Implementada por:** RF-NEXUS-018
- **Trazabilidad:** OBJ-10 · CU-12, CU-27
- **Cambio en v1.0:** Las alternativas simuladas o de un mismo proveedor no permiten declarar completo el MVP multiproveedor (F1.4 §2).
- **Criterios de aceptación:**
  1. Las consultas de métricas y de Evolution excluyen las ejecuciones simuladas.
  2. Las evidencias de cierre del MVP multiproveedor excluyen las ejecuciones simuladas y las de configuraciones diferenciadas de un mismo proveedor (comprobado en el informe de cierre).
  3. Mientras no se cumpla el criterio de la sección 24.4, la información de versión de la aplicación y su documentación la identifican como parcial o de desarrollo.

#### RN-022 · Atribución y licencias de terceros
- **Descripción:** Las integraciones de terceros conservan la atribución y cumplen los requisitos de licencia del proyecto original; en particular, Hermes Agent presentado como METIS. La licencia se verifica en la fuente en el momento de integrarlo. También se conservan las licencias y atribuciones de las dependencias de NOUS (DP-20).
- **Justificación:** F1.1 §5.
- **Prioridad:** No aplica (invariante) · **Criticidad:** Relevante · **Vigente desde:** M0 · **Estado:** Aprobado · **Verificación:** Inspección
- **Fuente:** F1.1 §5; P7
- **Dependencias:** Ninguna · **Implementada por:** RF-NEXUS-017
- **Trazabilidad:** OBJ-10 · CU-26
- **Cambio en v0.2:** Vigente desde M0 y extendida a las dependencias (DP-20).
- **Criterios de aceptación:**
  1. La documentación técnica de la integración incluye la atribución y la licencia verificadas.

#### RN-023 · Sin infraestructura innecesaria
- **Descripción:** NOUS no exige Docker, WSL, servidores externos propios ni servicios de infraestructura innecesarios. PostgreSQL 17 local es la única base de datos requerida.
- **Justificación:** F1.1 §5.
- **Prioridad:** No aplica (invariante) · **Criticidad:** No aplica · **Vigente desde:** M0 · **Estado:** Aprobado · **Verificación:** Inspección
- **Fuente:** F1.1 §5; H-PA
- **Dependencias:** Ninguna · **Implementada por:** Ninguno
- **Trazabilidad:** OBJ-06 · CU-01
- **Criterios de aceptación:**
  1. La guía de instalación no requiere Docker, WSL ni servidores propios.

#### RN-024 · Sin Next.js ni SQLite
- **Descripción:** Next.js y SQLite no se incorporan como dependencias de NOUS.
- **Justificación:** F1.1 §5.
- **Prioridad:** No aplica (invariante) · **Criticidad:** No aplica · **Vigente desde:** M0 · **Estado:** Aprobado · **Verificación:** Inspección
- **Fuente:** F1.1 §5
- **Dependencias:** Ninguna · **Implementada por:** Ninguno
- **Trazabilidad:** OBJ-10 · CU-24
- **Criterios de aceptación:**
  1. El árbol de dependencias resuelto no contiene `next` ni controladores de SQLite.

#### RN-025 · Verificación previa de tecnologías candidatas
- **Descripción:** Toda tecnología candidata o no aprobada se verifica, mediante documentación oficial o PoC, y se aprueba antes de implementarse.
- **Justificación:** F1.1 §5.
- **Prioridad:** No aplica (invariante) · **Criticidad:** Relevante · **Vigente desde:** M0 · **Estado:** Aprobado · **Verificación:** Inspección
- **Fuente:** F1.1 §5
- **Dependencias:** Ninguna · **Implementada por:** Ninguno
- **Trazabilidad:** OBJ-10 · CU-24
- **Criterios de aceptación:**
  1. Cada dependencia nueva tiene una ADR o una referencia de aprobación.

#### RN-026 · El revisor es distinto del autor
- **Descripción:** En Revisión cruzada, el revisor es un participante distinto del autor. Si autor y revisor comparten proveedor o modelo, NOUS lo indica, porque la independencia es menor.
- **Justificación:** Garantiza la independencia de la validación (F1.1 §8).
- **Prioridad:** No aplica (invariante) · **Criticidad:** No aplica · **Vigente desde:** M3 · **Estado:** Aprobado · **Verificación:** Unitaria
- **Fuente:** Analista; F1.1 §8; H-IDX
- **Dependencias:** Ninguna · **Implementada por:** RF-MODE-007
- **Trazabilidad:** OBJ-01 · CU-08
- **Cambio en v0.2:** Aprobada (F1.2): se indica si autor y revisor comparten proveedor o modelo.
- **Criterios de aceptación:**
  1. Una configuración con el mismo participante como autor y revisor se rechaza.
  2. El resultado de una revisión indica si autor y revisor comparten proveedor o modelo.

#### RN-027 · La aprobación humana no se delega en agentes
- **Descripción:** Ningún agente, Skill ni automatismo puede otorgar una aprobación humana.
- **Justificación:** F1.1 §4 y §7.
- **Prioridad:** No aplica (invariante) · **Criticidad:** Crítica · **Vigente desde:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §4, §7; H-PA
- **Dependencias:** Ninguna · **Implementada por:** RF-CORE-012
- **Trazabilidad:** OBJ-09, OBJ-10 · CU-11
- **Criterios de aceptación:**
  1. Se cumple el criterio 1 de RF-CORE-012.

#### RN-028 · Datos mínimos y visibles a los proveedores
- **Descripción:** A los proveedores externos solo se envían los datos necesarios, y la usuaria puede ver qué se envió y a quién.
- **Justificación:** Distinción entre procesamiento local e inferencia externa (F1.1 §4).
- **Prioridad:** No aplica (invariante) · **Criticidad:** Crítica · **Vigente desde:** M1 · **Estado:** Aprobado · **Verificación:** Inspección
- **Fuente:** F1.1 §4
- **Dependencias:** Ninguna · **Implementada por:** RF-SENTINEL-017
- **Trazabilidad:** OBJ-10 · CU-04
- **Criterios de aceptación:**
  1. Se cumple RF-SENTINEL-017.

#### RN-029 · Métricas con muestra insuficiente
- **Descripción:** Las métricas históricas de los agentes no se usan para el enrutamiento automático mientras su muestra no supere un umbral configurable (DP-22).
- **Justificación:** Evita decisiones sesgadas por pocos datos.
- **Prioridad:** No aplica (invariante) · **Criticidad:** No aplica · **Vigente desde:** M3 · **Estado:** Aprobado · **Verificación:** Unitaria
- **Fuente:** Analista
- **Dependencias:** Ninguna · **Implementada por:** RF-CORTEX-010
- **Trazabilidad:** OBJ-04 · CU-05
- **Cambio en v0.2:** Aprobada (F1.2).
- **Criterios de aceptación:**
  1. Por debajo del umbral, la justificación del enrutamiento indica que no se usaron métricas históricas.

#### RN-030 · Originales inmutables
- **Descripción:** Los cuatro archivos originales de `docs/` son referencias históricas protegidas: no se modifican, mueven ni eliminan. En el repositorio público, `docs/index.html` y `docs/NOETRA_Prompt_de_arranque` son versiones saneadas sin información personal, con los hashes de la sección 2.4; los originales íntegros se conservan en el respaldo privado.
- **Justificación:** F1.1 §3 y §15.
- **Prioridad:** No aplica (invariante) · **Criticidad:** Relevante · **Vigente desde:** M0 · **Estado:** Aprobado · **Verificación:** Inspección
- **Fuente:** F1.1 §3, §15
- **Dependencias:** Ninguna · **Implementada por:** Ninguno
- **Trazabilidad:** OBJ-10 · CU-24
- **Cambio en v1.1:** Versiones públicas saneadas de dos originales; los originales íntegros quedan en el respaldo privado (SC-06).
- **Criterios de aceptación:**
  1. Sus hashes coinciden con los de la sección 2.4 al cierre de cada fase.

#### RN-031 · Presupuestos no excedidos en silencio
- **Descripción:** Al alcanzar un presupuesto duro, la ejecución se detiene en un punto seguro y solicita una decisión. Nunca se excede sin avisar.
- **Justificación:** F1.1 §7 (presupuestos de tokens).
- **Prioridad:** No aplica (invariante) · **Criticidad:** Relevante · **Vigente desde:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7
- **Dependencias:** Ninguna · **Implementada por:** RF-CORTEX-009
- **Trazabilidad:** OBJ-05, OBJ-09 · CU-21
- **Cambio en v0.2:** Vigente desde M1 con los presupuestos iniciales.
- **Criterios de aceptación:**
  1. Se cumple RF-CORTEX-009.

#### RN-032 · Una instrucción no es un control técnico
- **Descripción:** Una restricción comunicada a un agente mediante instrucciones, como pedirle que trabaje en solo lectura, no constituye aislamiento técnico ni un control de seguridad. NOUS solo declara como garantizado lo que aplica un mecanismo técnico verificable: el proveedor, el sistema operativo o el propio NOUS.
- **Justificación:** F1.3 §6 y §9.
- **Prioridad:** No aplica (invariante) · **Criticidad:** Crítica · **Vigente desde:** M0 · **Estado:** Aprobado · **Verificación:** Inspección
- **Fuente:** F1.3 §6, §9
- **Dependencias:** Ninguna · **Implementada por:** RF-SENTINEL-025, RF-NEXUS-009
- **Trazabilidad:** OBJ-10 · CU-23
- **Criterios de aceptación:**
  1. Cada control declarado en el diagnóstico de un agente indica su mecanismo de aplicación.

#### RN-033 · Sin gasto adicional implícito
- **Descripción:** NOUS no habilita facturación adicional, no contrata servicios y no cambia automáticamente a una API de pago cuando se agota la cuota de una suscripción. Usar una clave de API con coste requiere que la usuaria la configure y la active expresamente para ese agente.
- **Justificación:** F1.3 §5 (DP-02, reglas comunes).
- **Prioridad:** No aplica (invariante) · **Criticidad:** Crítica · **Vigente desde:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.3 §5 (DP-02)
- **Dependencias:** Ninguna · **Implementada por:** RF-NEXUS-004, RF-CORTEX-015, RF-NEXUS-020
- **Trazabilidad:** OBJ-05, OBJ-10 · CU-03, CU-22
- **Criterios de aceptación:**
  1. Con un adaptador simulado que informa cuota agotada, el agente pasa a `limitado` y no se usa ninguna otra vía de autenticación.
  2. Ninguna configuración por defecto activa una clave de API.

#### RN-034 · Credenciales de los proveedores intocables
- **Descripción:** NOUS no extrae, copia, lee, almacena, intercepta ni gestiona directamente los tokens OAuth ni los archivos de credenciales de los proveedores. No usa modos que inyecten tokens externos, como `chatgptAuthTokens`, y no reutiliza las credenciales de un agente para otro ni las de instalaciones ajenas a NOUS. El inicio de sesión se completa siempre mediante el flujo oficial del proveedor.
- **Justificación:** F1.3 §5 (DP-02, reglas comunes); condiciones de los proveedores (F1.2 §4).
- **Prioridad:** No aplica (invariante) · **Criticidad:** Crítica · **Vigente desde:** M1 · **Estado:** Aprobado · **Verificación:** Inspección
- **Fuente:** F1.3 §5 (DP-02); F1.2 §4
- **Dependencias:** Ninguna · **Implementada por:** RF-NEXUS-004, RF-NEXUS-020
- **Trazabilidad:** OBJ-10 · CU-03
- **Criterios de aceptación:**
  1. Una revisión del código y una prueba con archivos de credenciales señuelo confirman que NOUS no los abre.
  2. Cada perfil aislado de agente contiene solo las credenciales que el propio proveedor creó en su flujo oficial.

---

## 13. Flujos y estados

### 13.1 Máquina de estados de la ejecución

```mermaid
stateDiagram-v2
    [*] --> borrador
    borrador --> en_cola: enviar (límites alcanzados)
    borrador --> preparando_contexto: enviar
    en_cola --> preparando_contexto: recursos disponibles
    preparando_contexto --> en_ejecucion
    preparando_contexto --> esperando_aprobacion: autenticación o presupuesto requieren decisión
    preparando_contexto --> fallida: error no recuperable al preparar el contexto
    en_ejecucion --> esperando_aprobacion: resultado listo / acción sensible / presupuesto duro / autenticación
    esperando_aprobacion --> en_ejecucion: acción intermedia aprobada o rechazada / reautenticación / presupuesto ampliado
    esperando_aprobacion --> aplicando_cambios: aprobación de cambios
    esperando_aprobacion --> completada: aprobación sin cambios
    esperando_aprobacion --> rechazada: rechazo del resultado completo
    aplicando_cambios --> completada: aplicación verificada
    aplicando_cambios --> fallida: error al aplicar (estado del proyecto identificado)
    en_ejecucion --> fallida: error no recuperable
    en_cola --> cancelando: cancelar
    preparando_contexto --> cancelando: cancelar
    en_ejecucion --> cancelando: cancelar
    esperando_aprobacion --> cancelando: cancelar
    cancelando --> cancelada
    preparando_contexto --> interrumpida: cierre inesperado (detectado al reiniciar)
    en_ejecucion --> interrumpida: cierre inesperado (detectado al reiniciar)
    esperando_aprobacion --> interrumpida: cierre inesperado (detectado al reiniciar)
    aplicando_cambios --> interrumpida: cierre inesperado (detectado al reiniciar)
    cancelando --> interrumpida: cierre inesperado (detectado al reiniciar)
    interrumpida --> preparando_contexto: reanudar
    interrumpida --> esperando_aprobacion: restaurar aprobación pendiente / reconciliar cambios
    interrumpida --> cancelada: cerrar
    completada --> [*]
    rechazada --> [*]
    cancelada --> [*]
    fallida --> [*]
```

**Reglas de la máquina de estados**

1. **Aplicación de cambios sin promesa de atomicidad.** NOUS no promete atomicidad entre PostgreSQL, Git y el sistema de archivos sin un mecanismo verificable. Cada aplicación tiene un identificador único y registra su intención antes de tocar el proyecto: commit base, archivos afectados y hashes previos y esperados. Al terminar se verifica con los hashes. Si falla o se interrumpe, el estado del proyecto queda identificado como previo, aplicado o parcial, y se presenta a la usuaria para reconciliarlo (RF-PROJ-010). El mecanismo concreto se define en ARCHITECTURE.md.
2. **Sin aplicaciones duplicadas.** Una aplicación ya completada o con resultado incierto no se repite automáticamente: antes de cualquier reintento se comprueba el estado del proyecto frente a la intención registrada (RF-CORE-009).
3. Desde `aplicando_cambios` no se puede cancelar, para no provocar estados parciales voluntarios. La cancelación surte efecto al terminar o fallar esa fase.
4. **Fallos al preparar el contexto.** Un error recuperable, como un archivo excluido o un límite de contexto, se resuelve en `preparando_contexto` o se presenta para decidir. Uno no recuperable lleva a `fallida` sin haber ejecutado ningún agente.
5. **Autenticación y presupuesto.** Una credencial caducada o rechazada, o un presupuesto duro agotado, en `preparando_contexto` o en `en_ejecucion` llevan a `esperando_aprobacion`. La usuaria puede reautenticar con el flujo oficial, ampliar el presupuesto, reasignar dentro de las reglas de Automático o cancelar. Nunca se cambia a una API de pago (RN-033).
6. **Rechazo de una acción intermedia frente a rechazo del resultado.** Rechazar una acción intermedia, como un comando o una escritura, devuelve la ejecución a `en_ejecucion` con el rechazo comunicado al agente, que puede continuar sin ella. Rechazar el resultado completo lleva a `rechazada` sin aplicar ningún cambio.
7. **Interrupción en cualquier estado activo.** Un cierre inesperado en cualquier estado activo se detecta al reiniciar y deja la ejecución en `interrumpida` (RF-CORE-009). Las ejecuciones en `borrador` y `en_cola` se conservan. Desde `interrumpida`, la ejecución puede reanudarse, restaurar una aprobación pendiente o reconciliar una aplicación de cambios interrumpida.
8. **Cancelación individual.** En los modos multiagente, la cancelación de un participante no detiene a los demás mientras se mantengan los participantes mínimos de la plantilla del modo; si no se mantienen, la ejecución pasa a `esperando_aprobacion` para decidir. La cancelación de un proceso compartido afecta solo a la ejecución cancelada cuando el proveedor permite cancelar por sesión (RF-CORE-008).
9. Los estados terminales son `completada`, `rechazada`, `cancelada` y `fallida`.
10. Las ejecuciones simuladas recorren la misma máquina con la marca de simulación (RN-021).

### 13.2 Estados del agente

| Estado | Significado | Recibe tareas |
|---|---|---|
| `deshabilitado` | Desactivado por la usuaria | No |
| `desconectado` | Sin sesión ni comprobación reciente | No |
| `conectando` | Comprobando instalación y autenticación | No |
| `disponible` | Listo | Sí |
| `ocupado` | En su límite de concurrencia | No (cola) |
| `degradado` | Funciona con capacidades reducidas o con errores intermitentes | Según la política |
| `limitado` | Límite de uso o de frecuencia informado por el proveedor | No, hasta el reinicio informado |
| `error_autenticacion` | Requiere que la usuaria actúe | No |
| `no_disponible` | No responde o no está instalado | No |
| `bloqueado_seguridad` | Su configuración efectiva no pudo verificarse o no garantiza la política exigida (RF-NEXUS-020, RF-SENTINEL-025) | No. Si el control que falla no es fundamental, solo en el modo degradado aceptado expresamente por la usuaria |

### 13.3 Ciclos de vida de Skills, conocimiento y sesiones de terminal

**Skill**

`propuesta` → `cuarentena` → `en_revision` → `aprobada` → `activa` ↔ `inactiva` → `obsoleta` | `revocada`

- `suspendida` es un estado transitorio que se produce por fallo de integridad. Vuelve a `en_revision`.
- Desde `en_revision` también se puede llegar a `rechazada`.

**Conocimiento**

`candidato` → `vigente` → `posiblemente_obsoleto` → (`vigente` tras revalidación | `invalidado`) → `archivado`

- La marca `fijado` es ortogonal a estos estados e impide su retención.

**Sesión de terminal**

`creando` → `activa` → `finalizada` (código de salida) → `cerrada`

- `huerfana` es un estado detectado al arrancar, que se termina y se registra.

### 13.4 Especificación de los seis modos

Comunes a todos los modos:

- Los permisos los determina la política efectiva de Sentinel (RF-SENTINEL-004/006).
- Toda modificación del proyecto requiere aprobación (RN-002).
- La cancelación sigue RF-CORE-008.
- La trazabilidad sigue RF-CORE-014.
- Cada modo es una plantilla del motor común de Core (RF-CORE-016) y combina sus primitivas (sección 13.6).
- Los agentes se ejecutan con su configuración aislada verificada (RF-NEXUS-020).
- El presupuesto lo fija el perfil (RF-CORTEX-012), con estimación previa (RF-MODE-009).

#### 13.4.1 Automático

| Aspecto | Especificación |
|---|---|
| Objetivo | Resolver la tarea con el agente más adecuado sin que la usuaria lo elija |
| Participantes | 1 agente seleccionado por NOUS (y opcionalmente el modelo) |
| Flujo | 1. Solicitud. 2. Enrutamiento (RF-CORTEX-010) con justificación. 3. Ensamblado de contexto. 4. Ejecución. 5. Verificación. 6. Aprobación si hay cambios. 7. Cierre |
| Entradas | Tarea, proyecto, perfil, restricciones y criterios de éxito opcionales |
| Resultados | Resultado del agente, justificación del enrutamiento, evidencias y consumo |
| Estados | Los de la sección 13.1 |
| Finalización | Resultado aprobado o cerrado, cancelación, o fallo sin alternativa |
| Errores | Si el agente falla **antes** de cualquier efecto, se reasigna una vez al siguiente candidato válido (registrado). Si falla **después** de producir efectos, no se reasigna y se presenta a la usuaria |
| Cancelación | Común |
| Permisos | Los del agente seleccionado en el proyecto |
| Presupuesto | El del perfil. NOUS puede proponer escalar a otro modo (por ejemplo, Revisión cruzada), pero solo se aplica con confirmación |
| Trazabilidad | Candidatos, puntuaciones o reglas aplicadas, motivo de la selección y reasignaciones |
| Aceptación | (1) Selección explicada y reproducible. (2) Reasignación solo antes de efectos. (3) Sin cambios de modo sin confirmación |

#### 13.4.2 Manual

| Aspecto | Especificación |
|---|---|
| Objetivo | Ejecutar la tarea con el agente que elige la usuaria |
| Participantes | 1 agente elegido por la usuaria |
| Flujo | 1. Elección del agente (y del modelo si está soportado). 2. Contexto (inspeccionable). 3. Ejecución con eventos en vivo. 4. Verificación. 5. Aprobación si hay cambios. 6. Cierre |
| Entradas | Tarea, agente, proyecto, perfil y restricciones |
| Resultados | Respuesta, cambios propuestos (diff), evidencias y consumo |
| Estados | Los de la sección 13.1 |
| Finalización | Aprobación o rechazo del resultado, cancelación o fallo |
| Errores | Clasificados (sección 16). Reintento solo si la operación es idempotente |
| Cancelación | Común |
| Permisos | Primer corte: solo lectura (H-PA). Después, según la política |
| Presupuesto | El del perfil |
| Trazabilidad | Agente, modelo, contexto enviado, eventos y consumo |
| Aceptación | (1) Ejecución real completa con eventos, consumo y evidencias. (2) Cancelación sin residuos. (3) Primer corte sin escrituras |

#### 13.4.3 Comparar

| Aspecto | Especificación |
|---|---|
| Objetivo | Obtener resultados independientes de N ≥ 2 agentes para la misma tarea y elegir con criterio |
| Participantes | N ≥ 2 agentes, sin máximo en el núcleo |
| Flujo | 1. Selección de participantes. 2. Estimación de consumo. 3. Contexto base común, preparado una vez. 4. Ejecuciones paralelas aisladas (worktrees separados si hay escritura). 5. Verificación de cada resultado. 6. Presentación lado a lado. 7. Elección de uno o de ninguno. 8. Aprobación y aplicación del elegido |
| Entradas | Tarea, participantes, perfil y criterios de comparación opcionales |
| Resultados | N resultados con métricas (tokens, tiempo, pruebas superadas y hallazgos) y la elección de la usuaria |
| Estados | Los de la sección 13.1 para la ejecución, más un subestado por participante |
| Finalización | Elección aprobada, ninguna elección (rechazada), cancelación, o fallo de todos los participantes |
| Errores | El fallo de un participante no detiene a los demás. Si quedan menos de 2 resultados válidos, se informa y la usuaria decide |
| Cancelación | Común. Puede cancelarse un participante concreto |
| Permisos | Cada participante con su política; escritura solo en su worktree |
| Presupuesto | Proporcional a N. Se requiere confirmación si se supera el umbral (RF-MODE-009) |
| Trazabilidad | Contexto de cada participante y verificación de que no hubo intercambio entre ellos |
| Aceptación | (1) Aislamiento verificado. (2) Métricas comparables. (3) Solo se aplica lo elegido y aprobado |

#### 13.4.4 Fusión

| Aspecto | Especificación |
|---|---|
| Objetivo | Integrar las mejores ideas de N ≥ 2 propuestas en una síntesis verificable |
| Participantes | N ≥ 2 proponentes y 1 sintetizador, que puede ser uno de ellos (DP-26) |
| Flujo | 1. Contexto base común. 2. Propuestas independientes (RF-CORE-017). 3. Extracción e intercambio de artefactos estructurados (RF-CORE-018). 4. Detección de discrepancias (RF-FUSION-003). 5. Resolución por evidencia, ronda acotada o escalado (RF-FUSION-004). 6. Síntesis con atribución (RF-CORE-021). 7. Verificación en worktree (RF-FUSION-006). 8. Aprobación. 9. Aplicación |
| Entradas | Tarea, participantes, sintetizador, perfil y límites de rondas |
| Resultados | Síntesis atribuida, discrepancias y su resolución, evidencias y consumo desglosado (propuestas, síntesis y overhead) |
| Estados | Los de la sección 13.1 con las fases `propuestas`, `discrepancias`, `sintesis` y `verificacion` |
| Finalización | Síntesis aprobada o rechazada, límites alcanzados con discrepancias escaladas, cancelación o fallo |
| Errores | Si falla un proponente, la fusión continúa con al menos 2 propuestas válidas. Si falla el sintetizador, se reintenta con otro agente con confirmación |
| Cancelación | Común |
| Permisos | Proponentes con escritura en su propio worktree. La síntesis se aplica en el worktree de síntesis |
| Presupuesto | El del perfil; el overhead se contabiliza aparte (RF-CORTEX-014) |
| Trazabilidad | Atribución de cada elemento, artefactos intercambiados y resoluciones |
| Aceptación | (1) Sin discrepancias críticas silenciadas. (2) Síntesis atribuida. (3) Verificación adjunta. (4) Sin transcripciones completas enviadas por defecto |
| Visualización | Corresponde a la fusión visual del mapa (RF-UX-005): mezcla durante las propuestas y la síntesis, esfera durante la síntesis, separación al cierre |

#### 13.4.5 Revisión cruzada

| Aspecto | Especificación |
|---|---|
| Objetivo | Mejorar la calidad mediante la revisión independiente del trabajo de un agente por otro u otros |
| Participantes | 1 autor y M ≥ 1 revisores distintos del autor (RN-026) |
| Flujo | 1. El autor produce el trabajo (en un worktree si hay cambios). 2. Los revisores emiten hallazgos con severidad y evidencia (RF-CORE-019, RF-PROJ-013). 3. El autor corrige o justifica cada hallazgo. 4. Los revisores verifican las correcciones. 5. Se repite hasta cerrar los hallazgos o alcanzar el máximo de ciclos (RF-CORE-020). 6. Aprobación |
| Entradas | Tarea, autor, revisores, criterios de revisión y máximo de ciclos |
| Resultados | Trabajo final, informe de hallazgos con su resolución y evidencias |
| Estados | Los de la sección 13.1 con las fases `autoria`, `revision` y `correccion` por ciclo |
| Finalización | Todos los hallazgos bloqueantes resueltos y aprobados, máximo de ciclos alcanzado (hallazgos abiertos visibles), cancelación o fallo |
| Errores | Si falla un revisor, la revisión continúa con los demás o se escala. Si falla el autor, la ejecución queda en espera de decisión |
| Cancelación | Común |
| Permisos | Los revisores no escriben en el worktree del autor; trabajan en solo lectura con hallazgos |
| Presupuesto | El del perfil por ciclo, con un máximo de ciclos |
| Trazabilidad | Hallazgos, respuestas, correcciones y verificaciones por ciclo |
| Aceptación | (1) Revisor distinto del autor. (2) Cada hallazgo con estado final. (3) Ciclos acotados |

#### 13.4.6 Consejo

| Aspecto | Especificación |
|---|---|
| Objetivo | Contrastar una decisión técnica mediante un debate estructurado y obtener una recomendación con sus desacuerdos explícitos |
| Participantes | N ≥ 2 agentes con roles (RF-COUNCIL-002) |
| Flujo | 1. Definición de la pregunta, los criterios y los límites (RF-COUNCIL-001). 2. Posiciones iniciales independientes. 3. Rondas de réplica acotadas (RF-CORE-020) con evaluación cruzada (RF-CORE-019). 4. Evaluación según criterios. 5. Cierre con acuerdos y desacuerdos (RF-COUNCIL-005). 6. Recomendación (RF-COUNCIL-006). 7. Decisión de la usuaria. 8. Registro (RF-COUNCIL-008) |
| Entradas | Pregunta, opciones, criterios, participantes y roles, y límites de rondas, tiempo y presupuesto |
| Resultados | Recomendación, alternativas evaluadas, desacuerdos, supuestos, evidencias y registro de la decisión |
| Estados | Los de la sección 13.1 con las fases `posiciones`, `replica_n`, `evaluacion` y `cierre` |
| Finalización | Condición de parada de RF-CORE-020 y decisión registrada |
| Errores | Si falla un participante, se continúa con al menos 2; en caso contrario, se cierra con un resultado parcial |
| Cancelación | Común. El resultado parcial se conserva marcado como incompleto |
| Permisos | Por defecto, solo lectura: deliberar no modifica el proyecto |
| Presupuesto | El del perfil, con un máximo de rondas. Puede ser restringido en Eco (sección 13.5) |
| Trazabilidad | Posiciones, réplicas, evaluaciones, causa de parada y decisión |
| Aceptación | (1) Rondas acotadas. (2) Desacuerdos visibles. (3) Decisión registrada. (4) Independencia de claude-council |

### 13.5 Combinaciones de modo y perfil

| Modo | Eco | Balanced | Deep |
|---|---|---|---|
| Automático | Sí | Sí | Sí |
| Manual | Sí | Sí | Sí |
| Comparar | Sí. Se avisa si N > 2 | Sí | Sí |
| Fusión | Sí, con 1 ronda de aclaración como máximo | Sí | Sí |
| Revisión cruzada | Sí, con 1 ciclo y 1 revisor por defecto | Sí | Sí |
| Consejo | Sí, con 1 ronda de réplica como máximo y N = 2 por defecto | Sí | Sí |

Las restricciones indicadas para Eco son valores por defecto **propuestos**, que la usuaria puede ajustar. Se justifican porque los modos multiagente multiplican el consumo: en Consejo crece aproximadamente con N² × rondas. Ninguna combinación queda prohibida (RF-MODE-002).

### 13.6 Composición de los modos sobre el motor común

Los seis modos son plantillas del motor común de Core (RF-CORE-016). Ningún modo tiene un motor propio.

| Modo | Primitivas, en orden | Lógica propia del modo | Participantes mínimos | Entrega |
|---|---|---|---|---|
| Manual | Ejecución de un participante elegido por la usuaria | Elección del agente (RF-MODE-004) | 1 | M1 |
| Automático | Enrutamiento (RF-CORTEX-010) y ejecución de un participante | Selección justificada y reasignación solo antes de efectos (RF-MODE-003) | 1 | M3 |
| Comparar | Ejecución independiente (RF-CORE-017) | Presentación lado a lado y elección (RF-MODE-005) | 2 | M2 |
| Fusión | Ejecución independiente → intercambio de artefactos (RF-CORE-018) → rondas acotadas de aclaración (RF-CORE-020) → síntesis (RF-CORE-021) | Discrepancias, resolución y verificación (RF-FUSION-003, RF-FUSION-004, RF-FUSION-006); sintetizador (RF-FUSION-008) | 2 y un sintetizador | M2 |
| Revisión cruzada | Ejecución del autor → revisión estructurada (RF-CORE-019) → ciclos acotados (RF-CORE-020) | Hallazgos vinculados al código (RF-PROJ-013) y revisor distinto del autor (RN-026) | 2 | M3 |
| Consejo | Ejecución independiente (posiciones) → intercambio → revisión estructurada → rondas acotadas → síntesis (recomendación) | Definición, roles, acuerdos y desacuerdos, recomendación y registro (RF-COUNCIL-001, RF-COUNCIL-002, RF-COUNCIL-003, RF-COUNCIL-005, RF-COUNCIL-006, RF-COUNCIL-008) | 2 | M3 |

Un modo nuevo se añade como plantilla que combina estas primitivas (RNF-MOD-002). Ninguna primitiva fija un número máximo de participantes (RN-007).

---

## 14. Integraciones

| Integración | Propósito | Mecanismo | Autenticación | Datos intercambiados | Estado | Si falla | Requisitos |
|---|---|---|---|---|---|---|---|
| Codex | Primer agente real (DP-28) | App Server de Codex por JSON-RPC sobre stdio, superficie estable, `clientInfo` de NOUS. Codex SDK como alternativa | Inicio de sesión oficial con ChatGPT en un perfil aislado (`CODEX_HOME` propio). Sin `chatgptAuthTokens` ni lectura de `auth.json` | Contexto del paso, eventos, aprobaciones, consumo y límites de cuota | Candidato aprobado; PoC antes de M1 (DP-02, DP-30) | Agente `no_disponible`, `error_autenticacion` o `limitado`; los demás continúan | RF-NEXUS-016, RF-NEXUS-020 |
| Claude Code | Segundo agente real | CLI oficial sin modificar (`stream-json`) en un proceso separado. Agent SDK solo con clave de API, opcional | Sesión de la usuaria iniciada en la propia CLI, en un perfil aislado (`CLAUDE_CONFIG_DIR` propio, candidato) | Contexto del paso, eventos y consumo | Sujeto a PoC y a confirmación normativa (DP-02); M2 condicionado | Igual que Codex; contingencia de la sección 24.2 | RF-NEXUS-015, RF-NEXUS-020 |
| METIS (Hermes Agent) | Agente en prueba de concepto | ACP (candidato) | La propia de METIS, sin reutilizar credenciales (RN-034) | Por determinar en la PoC | PoC en M2; integración en M3 si es satisfactoria (DP-03) | NOUS funciona sin METIS | RF-NEXUS-017, RN-022 |
| PostgreSQL 17 | Persistencia | `pg` y Drizzle ORM por loopback; migraciones con Drizzle Kit | Roles de migración y de ejecución separados; credencial protegida (DP-01) | Todos los datos estructurados de NOUS | Definida (DP-01). Bases y roles se crearán en la implementación | Modo degradado (RF-SENTINEL-016) | RF-MEMORY-001, RNF-SEC-005 |
| Git | Proyectos, worktrees, ramas y diffs | CLI de Git local | Ninguna (local) | Metadatos y diffs | Aprobado | La función Git se deshabilita para el proyecto | RF-PROJ-003, RF-PROJ-009 |
| GitHub | Remoto del código de NOUS, preparado para distribución pública sin información privada (SC-05), y, opcionalmente, de los proyectos | Git o CLI, solo con aprobación | Credenciales de la usuaria fuera de NOUS | Código | Aprobado; uso bajo aprobación | Sin efecto en las funciones locales | RN-004 |
| Shells y ConPTY | Terminal | node-pty sobre ConPTY y xterm.js | Ninguna | Entrada y salida de la terminal | Aprobado; prueba de viabilidad en M1 (DP-04) | Terminal no disponible; el resto funciona | RF-TERMINAL-001 |
| Graphify | Análisis estructural | CLI en un proceso separado (candidato, DP-07) | Ninguna (local) | Estructura del código | PoC en M2; integración en M3 si demuestra utilidad | Cortex continúa sin él | RF-CORTEX-002 |
| MCP | Herramientas para agentes y, en el futuro, exposición de NOUS (DP-27) | Configuración por agente bajo Sentinel, sin heredar la de desarrollo | Según el servidor | Según la herramienta | Aprobado como tecnología. No se activa en esta fase | Herramienta no disponible | RF-SENTINEL-008, RF-NEXUS-020 |
| Estándar Agent Skills | Skills de los tipos A y B | Archivos `SKILL.md` y rutas de cada proveedor | No aplica | Instrucciones y recursos | Aprobado | Skill no disponible | RF-SKILLS-001, RF-SKILLS-015 |
| Sistema operativo | Diálogos, DPAPI, procesos y árboles de procesos | API de Electron y Node | Sesión de la usuaria | Rutas y secretos cifrados | Aprobado; DPAPI con su limitación declarada | No aplica | RF-PROJ-001, RF-SENTINEL-001, RF-SENTINEL-021 |
| Herramienta de build de Electron | Compilar, probar y empaquetar | Electron Forge 8 con Vite (primera evaluación) frente a electron-vite | No aplica | No aplica | Pendiente de PoC (DP-29); nada instalado | No aplica | RNF-MOD-001 |
| DBeaver | Administración manual de la base por la usuaria | Herramienta externa, sin integración programática | Sin guardar la contraseña o con su almacenamiento seguro | No aplica | Prevista; no instalada | No aplica | RF-MEMORY-001 |

---

## 15. Seguridad y privacidad

### 15.1 Activos protegidos

1. El código y los archivos de los proyectos de la usuaria.
2. Las credenciales:
   - las de NOUS: PostgreSQL y claves de API opcionales;
   - las del sistema;
   - las de los proveedores, que NOUS nunca toca (RN-034).
3. La memoria, las decisiones y el historial.
4. La integridad de la auditoría y de las Skills.
5. Los recursos del equipo: RAM, CPU y disco.
6. Los datos que se envían a proveedores externos.
7. La configuración de desarrollo de la usuaria, que los agentes del producto no heredan ni modifican (RN-016).
8. El historial y los perfiles de los shells.
9. La cuota y el gasto de la usuaria con cada proveedor.

### 15.2 Amenazas y controles

| Amenaza | Controles principales |
|---|---|
| Modificación no autorizada del proyecto | Worktrees, diffs con aprobación, sin operaciones forzadas (RF-PROJ-008/009/010, RN-002, RN-003) |
| Herencia de la configuración de desarrollo: permisos, modos sin aprobación, hooks, plugins o servidores MCP | Perfiles aislados, suite de verificación del aislamiento antes de habilitar cada adaptador real, verificación de la configuración efectiva, bloqueo de la capacidad si falla un control fundamental y modo degradado solo para los demás (RF-NEXUS-020, RF-SENTINEL-025, RN-016) |
| Exfiltración de secretos | Listas de denegación, detector único de secretos, `safeStorage` y transparencia de envíos (RF-SENTINEL-001/007/017/022, RF-TERMINAL-014) |
| Fuga de credenciales por el entorno de los procesos | Entorno mínimo con lista blanca de variables (RF-SENTINEL-023, RNF-SEC-005) |
| Uso indebido de las credenciales de los proveedores | Flujo oficial de inicio de sesión, sin acceso a tokens ni a archivos de credenciales (RF-NEXUS-004, RN-034) |
| Prompt injection desde el repositorio, herramientas, Skills o memoria | Datos no confiables etiquetados, políticas inmutables y confirmación de acciones sensibles (RF-SENTINEL-009/019) |
| Skill maliciosa o comprometida | Cuarentena, análisis estático, licencia, evaluación, integridad y revocación (RF-SKILLS-004 a 012, RF-SKILLS-016, RN-005, RN-006) |
| Evolution que altera la seguridad | Políticas inmutables frente a componentes gestionados y recomendaciones que excluyen Sentinel (RF-SENTINEL-019, RN-011) |
| Escalada desde el renderer | Aislamiento, sandbox, IPC validado y CSP (RF-SENTINEL-002/020, RNF-SEC-001) |
| Agente que elude restricciones mediante la terminal | Separación de terminales y políticas en todo comando, en la medida en que el proveedor lo permita (RF-TERMINAL-008/017) |
| Lectura del historial o de los perfiles de los shells | Rutas denegadas y aviso a la usuaria (RF-SENTINEL-024) |
| Procesos de agentes que sobreviven a la cancelación | Terminación verificada del árbol de procesos (RF-SENTINEL-021, RNF-REC-003) |
| Gasto no deseado o agotamiento de la cuota | Presupuestos, estimación previa, cuota visible y sin cambio a una API de pago (RF-CORTEX-009, RF-CORTEX-015, RF-MODE-009, RN-033) |
| Scripts de instalación en los worktrees | Instalación bajo demanda desde el lockfile, con aprobación según la política (RF-PROJ-018) |
| Agotamiento de recursos | Supervisión, límites de concurrencia y degradación (RF-SENTINEL-012/013/016) |
| Manipulación de la auditoría | Encadenamiento de hashes y verificación, con el alcance declarado en la sección 15.3 (RF-SENTINEL-011, RNF-SEC-006) |
| Contaminación entre proyectos | Aislamiento de memoria y promoción explícita (RF-MEMORY-002/015) |
| Cadena de suministro | Lockfile, auditoría de dependencias y tecnologías aprobadas (RNF-SEC-004, RN-025) |

### 15.3 Limitaciones conocidas

NOUS declara estas limitaciones y no las presenta como resueltas (RF-SENTINEL-025, RN-032):

- **Claude Code en Windows nativo no dispone de sandbox del sistema operativo** (P4.2). NOUS mitiga con políticas, worktrees, aprobación y restricción de herramientas, pero **no puede garantizar un aislamiento a nivel de sistema operativo** para ese agente. La PoC evalúa controles adicionales o la limitación de sus capacidades (RF-SENTINEL-005). El riesgo residual se documenta (R-05).
- **El sandbox de Codex en Windows no se presupone.** Su eficacia se verificará en la PoC (DP-28, DP-30).
- **Ni el aislamiento de configuración, ni un proceso separado, ni un worktree son un sandbox del sistema operativo.** RF-NEXUS-020 evita heredar la configuración, pero un agente sin sandbox sigue ejecutándose con la cuenta de la usuaria.
- **Las simulaciones no demuestran el aislamiento real.** Validan la lógica de NOUS; la eficacia de los controles solo se acredita con la suite de verificación sobre cada adaptador real (RF-NEXUS-020).
- **Los controles fundamentales no se omiten por aceptación del riesgo:** protección de credenciales, aislamiento entre proyectos y prevención de acciones no autorizadas. Si no pueden aplicarse, la capacidad afectada se bloquea (RF-SENTINEL-025).
- **`safeStorage` (DPAPI) no protege frente a los procesos de la misma cuenta** (RF-SENTINEL-001).
- **La auditoría encadenada detecta manipulaciones, pero no es inalterable:** un proceso con los mismos privilegios podría recalcular la cadena (RF-SENTINEL-011).
- **Una instrucción a un agente no es un control técnico** (RN-032).
- **Mediación parcial:** NOUS solo intercepta las acciones de un agente en la medida en que su proveedor lo permite (RF-SENTINEL-007). Los subprocesos de un comando aprobado no se supervisan uno a uno (RF-TERMINAL-017). Las brechas se declaran en el diagnóstico de cada agente.
- **Historial de PowerShell:** PSReadLine guarda su propio historial, legible por los procesos de la misma cuenta (RF-SENTINEL-024).
- **Tratamiento por los proveedores:** procesan los datos enviados según sus propias políticas. NOUS hace visible qué se envía, pero no controla su tratamiento posterior.

### 15.4 Privacidad

- No hay telemetría propia (RNF-PRIV-001).
- La telemetría de los agentes se configura con los mecanismos documentados (DP-24); por ejemplo, `DISABLE_TELEMETRY` y `DISABLE_ERROR_REPORTING` en Claude Code.
- Los datos residen en el equipo de la usuaria.
- Los datos enviados a los proveedores se minimizan, son visibles y se registran como metadatos (RN-028, RF-SENTINEL-017).
- Las exportaciones y los diagnósticos no contienen secretos (RF-SENTINEL-022).
- La usuaria puede eliminar datos a petición desde M3 (RF-PROJ-016). La auditoría conserva solo metadatos mínimos (DP-19).

### 15.5 Permisos de desarrollo frente a permisos del producto

La configuración con la que la usuaria desarrolla NOUS es un ámbito distinto de las políticas del producto (RN-016). Comprende `.claude/settings.json`, `.claude/settings.local.json`, `.codex/config.toml` y la configuración global de Claude Code y Codex.

- La configuración de desarrollo la decidió la usuaria (pasos 4.2 a 6) y este documento no la modifica.
- Las políticas del producto se definen en Sentinel y se aplican a los agentes que NOUS ejecuta, con perfiles aislados (RF-NEXUS-020).
- Ninguna se deriva de la otra: la autonomía en el desarrollo no autoriza autonomía en el producto, y las políticas del producto no restringen el desarrollo.

---

## 16. Gestión de errores

### 16.1 Principios

1. **No perder trabajo ni estado confirmado** (RN-003, RNF-REC-001).
2. **Fallo seguro.** Ante la duda de seguridad, se deniega y se pregunta.
3. **Mensajes en español, específicos y accionables.** Cada mensaje dice qué pasó, qué efecto tuvo y qué puede hacer la usuaria.
4. **Reintentos solo idempotentes** (RF-CORE-015).
5. **Todo error significativo se registra con su correlación.**

### 16.2 Taxonomía

| Código | Categoría | Detección | Comportamiento | Reintento |
|---|---|---|---|---|
| E-AUTH | Autenticación del proveedor | Respuesta del adaptador o diagnóstico | Agente en `error_autenticacion` e instrucciones | No |
| E-RATE | Límite de uso o de frecuencia | Respuesta del proveedor | Agente `limitado`; la ejecución espera o se reasigna (solo en Automático y antes de efectos). Nunca se cambia a una API de pago (RN-033) | Tras el tiempo informado |
| E-NET | Red | Excepción de transporte | Reintento con espera exponencial; después, fallo del paso | Sí, si es idempotente |
| E-TIMEOUT | Tiempo o inactividad | Vigilancia (RF-CORE-011) | Paso fallido o en espera de decisión | Según la política |
| E-PROVIDER | Error interno o contenido rechazado | Respuesta del proveedor | Paso fallido con detalle | No automático |
| E-BUDGET | Presupuesto alcanzado | Cortex | `esperando_aprobacion` con opciones | No aplica |
| E-POLICY | Acción denegada por la política | Sentinel | Acción bloqueada y auditada; el agente recibe el rechazo | No |
| E-VALIDATION | Entrada inválida | Esquemas Zod | Rechazo con detalle; sin efectos | No |
| E-CONFLICT | Base movida o conflicto Git | Comprobación previa a la aplicación | `esperando_aprobacion` (RF-PROJ-014) | No |
| E-INTEGRITY | Hash inválido (Skill, evidencia o auditoría) | Verificación | Suspensión del elemento y alerta | No |
| E-DB | PostgreSQL no disponible | Conexión o latido | Modo degradado (RF-SENTINEL-016) | Reconexión |
| E-DISK | Espacio crítico | Monitor | Bloqueo de las acciones de RF-STORAGE-010 | No aplica |
| E-RESOURCE | RAM o CPU crítica | Monitor | Nuevas ejecuciones `en_cola` | Automático al liberarse |
| E-PTY | Fallo de la pseudoconsola | node-pty | Sesión `finalizada` con error; las demás sesiones no se afectan | Reabrir manualmente |
| E-CRASH | Cierre inesperado o fallo interno no previsto (v1.1, SC-04) | Detección al arrancar; excepción no controlada en un proceso de NOUS | Ejecuciones `interrumpida` (RF-CORE-009). Ante un fallo interno, la operación falla con un mensaje genérico, sin exponer detalles internos | Reanudar o cerrar; la operación fallida puede repetirse |
| E-CONFIG | Configuración efectiva del agente no verificable o insegura | Verificación previa de Nexus (RF-NEXUS-020) | Agente `bloqueado_seguridad`; capacidad bloqueada si falla un control fundamental; en otro caso, ejecución bloqueada o en modo degradado aceptado (RF-SENTINEL-025) | No |
| E-PROCESS | Procesos de agente que sobreviven a la cancelación | Comprobación del árbol de procesos (RF-SENTINEL-021) | Terminación forzada del árbol y alerta | Automático, una vez |

---

## 17. Experiencia de usuario

### 17.1 Principios

Los principios aprobados en F1.1 §10 son:

- minimalismo;
- glassmorphism;
- azul hielo como color principal;
- modo claro y oscuro;
- comprensión inmediata;
- información progresiva;
- navegación sencilla;
- animaciones fluidas;
- poco texto;
- diseño proporcional;
- accesibilidad;
- movimiento reducido.

Se implementan en RF-UX-001 a RF-UX-014 y RNF-ACC-001 a 003.

### 17.2 Vistas

| Vista | Propósito | Requisitos |
|---|---|---|
| Centro de control | Crear tareas, supervisar la ejecución y ver el mapa neuronal | RF-STUDIO-002, RF-UX-004 a 008 |
| Proyectos | Registro y estado de los proyectos | RF-STUDIO-003, RF-PROJ-* |
| Agentes | Supervisión y configuración de los agentes, con su configuración efectiva y sus limitaciones | RF-STUDIO-004, RF-NEXUS-*, RF-SENTINEL-025 |
| Flujos de trabajo | Comprender y elegir los modos | RF-STUDIO-005, RF-MODE-* |
| Skills | Inventario y ciclo de vida | RF-STUDIO-006, RF-SKILLS-* |
| Historial | Ejecuciones, evidencias y consumo | RF-STUDIO-007 |
| Configuración | Preferencias, perfiles, políticas, almacenamiento y copias | RF-STUDIO-008 |
| Terminal *(panel inferior)* | Terminal personal y supervisión de agentes en un panel inferior acoplable y redimensionable, con atajo de teclado (DP-10) | RF-UX-011, RF-TERMINAL-* |
| Monitor de recursos *(indicadores y panel)* | Indicadores compactos de RAM, CPU, disco y proveedores en la barra superior, con su detalle (DP-10) | RF-UX-011, RF-STUDIO-011, RF-SENTINEL-012 |

### 17.3 Mapa neuronal: principios conservados

1. Redes tridimensionales simuladas matemáticamente.
2. Movimiento individual de los nodos alrededor de un centro fijo por red.
3. Rotación lenta y continua.
4. Fusión, mezcla y separación graduales.
5. Conservación de la identidad de cada agente.
6. Zoom, pausa e inspección accesibles.
7. Adaptación a N agentes desde M0 (RF-UX-007).
8. Identidad por color, icono y etiqueta (DP-09): Claude Code en ámbar, Codex en azul hielo y METIS en lavanda `#B5A1FF`. El tono de Codex se distingue del acento principal de Arctic Glass mediante su propio token, su icono y su etiqueta.

**No se implementa ni se rediseña la interfaz en esta fase** (F1.1 §10).

---

## 18. Criterios de aceptación

### 18.1 Por requisito

Cada requisito de las secciones 10 a 12 y 26.2 incluye sus criterios numerados. Un requisito se considera **cumplido** cuando:

1. todos sus criterios se verifican con el método indicado;
2. la evidencia queda registrada: prueba automatizada referenciada por su ID, informe de benchmark, acta de inspección o demostración;
3. no rompe ningún otro requisito ya cumplido (regresión).

### 18.2 Definición de terminado de una entrega

Cada entrega verifica lo que le corresponde, distinguiendo seis tipos de criterio:

1. **Criterios base.** Todos los requisitos P1 de la entrega cumplen la sección 18.1. Los P2 están cumplidos o se han pospuesto con justificación y aprobación de la usuaria.
2. **Requisitos críticos obligatorios.** Los requisitos de criticidad *Crítica* de la entrega se cumplen siempre, sea cual sea su prioridad, y no pueden posponerse. Si uno depende de una PoC no superada, la capacidad que protege permanece deshabilitada. Los de entregas anteriores siguen cumpliéndose (regresión).
3. **Criterios de ampliaciones.** Los criterios "Desde M*n*" se verifican en la entrega M*n*, no antes, y las ampliaciones previstas para la entrega se cumplen.
4. **Requisitos sujetos a PoC.** La PoC se realiza en la entrega indicada y su resultado se documenta en una ADR. Si un requisito condicionado no la supera, no se implementa, su capacidad permanece deshabilitada y su ausencia se declara. Esto no modifica el criterio multiproveedor de la sección 24.4.
5. **Requisitos sujetos a benchmark.** El benchmark está medido y su objetivo registrado. Las cifras candidatas no se presentan como garantías.
6. **Funcionalidades no disponibles todavía.** Sus acciones permanecen deshabilitadas o identificadas como simuladas (RN-021), y ninguna interfaz las presenta como operativas.

Además:

7. Se cumplen todas las reglas de negocio vigentes en la entrega. **Una funcionalidad futura no justifica incumplir una regla de seguridad vigente:** mientras falte la implementación completa, la acción que la regla protege permanece deshabilitada (sección 18.4).
8. Las suites de tipos, lint, pruebas unitarias, integración, E2E y seguridad pasan en el equipo de referencia (sección 26), y RNF-QUAL-001 está satisfecho: no quedan requisitos P1 sin prueba.
9. Antes de habilitar un adaptador real, su suite de verificación del aislamiento está superada (RF-NEXUS-020).
10. Las decisiones cerradas tienen su ADR, y las condiciones pendientes (PoC, benchmarks y confirmaciones normativas) figuran con su estado.
11. Los cuatro originales mantienen sus hashes (RN-030).
12. La usuaria ha aprobado la demostración de la entrega.

### 18.3 Aceptación de este documento

**La usuaria aprobó expresamente la versión 1.0 mediante el prompt de la Fase 1.4**, tras revisar la v0.2 (SHA-256 `56CF52B400BFE3B944221D0779ED6BF43A76F37E27B3762529BD76F95B0CDCB0`). El documento queda **aprobado y congelado**: cualquier cambio requiere una nueva versión conforme a la política de la sección 1.

**La usuaria aprobó expresamente la versión 1.1 el 2026-12-09.** Incorpora las solicitudes de cambio SC-01, SC-02, SC-04, SC-05 y SC-06 de ARCHITECTURE sección 28.3, sin cambiar requisitos funcionales ni identificadores. El documento sigue **aprobado y congelado**.

El congelamiento no significa que las pruebas de concepto, los benchmarks ni las confirmaciones normativas pendientes se hayan superado. Siguen siendo condiciones de implementación (secciones 23 y 24), y sus resultados se registran en ADR sin modificar este documento, salvo que exijan cambiar un requisito.

### 18.4 Reglas vigentes antes que alguno de sus requisitos implementadores

En 17 casos, una regla de negocio está vigente desde una entrega anterior a la de alguno de los requisitos que la implementan. La regla se cumple desde su vigencia porque la acción que protege no existe o permanece deshabilitada hasta que llega su implementación completa:

| Regla (vigencia) | Qué garantiza y se verifica desde su vigencia | Requisitos implementadores posteriores | Qué se añade al llegar |
|---|---|---|---|
| RN-002 (M1) | Ningún archivo del proyecto se modifica: Manual opera en solo lectura y no existe ninguna vía de escritura ni de autoaprobación (RF-MODE-004, RNF-SEC-003) | RF-PROJ-010 (M2) | Aplicación controlada de diffs aprobados |
| RN-003 (M1) | Sin escritura en el proyecto no hay sobrescritura ni descarte de trabajo posibles | RF-PROJ-008, RF-PROJ-014 (M2) | Comprobaciones previas a la aplicación y resolución de conflictos con la base |
| RN-006 (M3) | Toda propuesta de Evolution requiere aprobación; la activación de Skills administradas permanece deshabilitada | RF-SKILLS-009 (PM) | Activación de Skills administradas tras su revisión |
| RN-014 (M1) | La interfaz no muestra afirmaciones de ahorro | RNF-TOK-001 (M2) | Afirmaciones respaldadas por un informe BM-12 |
| RN-015 (M1) | Los agentes no cargan plugins de desarrollo (RF-NEXUS-020) | RF-COUNCIL-001 (M3) | NOUS Council propio |
| RN-016 (M0) | El código no lee la configuración de desarrollo y no se ejecutan agentes reales | RF-NEXUS-020, RF-SENTINEL-023, RF-SENTINEL-025 (M1) | Perfiles aislados, entorno mínimo y garantías verificables |
| RN-017 (M0) | La única limpieza existente, la de temporales (RF-STORAGE-006), respeta los elementos protegidos; no hay otra eliminación automática | RF-STORAGE-007, RF-STORAGE-011 (M2); RF-STORAGE-003, RF-MEMORY-016 (M3) | Limpieza de worktrees, acciones de disco crítico, retención y memoria fijada |
| RN-019 (M2) | Las rondas de Fusión están acotadas (RF-CORE-020) | RF-COUNCIL-003 (M3) | Rondas acotadas de Consejo |
| RN-022 (M0) | Se conservan las licencias y atribuciones de las dependencias | RF-NEXUS-017 (M3, cond.) | Atribución de Hermes Agent como METIS |
| RN-032 (M0) | Ningún texto presenta una instrucción como control; no se ejecutan agentes reales | RF-SENTINEL-025, RF-NEXUS-009 (M1) | Diagnóstico verificable de los controles de cada agente |

---

## 19. Matriz de trazabilidad

La matriz se genera a partir de los campos de cada requisito, incluidos los de la sección 26.2. Columnas: identificador, módulo o categoría, prioridad, criticidad, entrega, estado, verificación, objetivos, casos de uso y fuente.

| ID | Módulo | Prioridad | Criticidad | Entrega | Estado | Verificación | Objetivos | Casos de uso | Fuente |
|---|---|---|---|---|---|---|---|---|---|
| RF-STUDIO-001 | Studio | P1 | No aplica | M0 | Aprobado | E2E | OBJ-11 | CU-02 | F1.1 §10; H-IDX |
| RF-STUDIO-002 | Studio | P1 | No aplica | M0 | Aprobado | E2E | OBJ-02, OBJ-11 | CU-04, CU-05, CU-06, CU-07, CU-08, CU-09 | F1.1 §7 (Studio), §10; H-IDX |
| RF-STUDIO-003 | Studio | P1 | No aplica | M0 | Aprobado | E2E | OBJ-11 | CU-01, CU-02 | F1.1 §7, §9; H-IDX; H-PA |
| RF-STUDIO-004 | Studio | P1 | No aplica | M1 | Aprobado | E2E | OBJ-02 | CU-03, CU-26 | F1.1 §6, §7; H-IDX |
| RF-STUDIO-005 | Studio | P2 | No aplica | M0 | Aprobado | E2E | OBJ-11 | CU-04 a CU-09 | F1.1 §8, §10; H-IDX |
| RF-STUDIO-006 | Studio | P2 | No aplica | M3 | Aprobado | E2E | OBJ-08 | CU-16, CU-17 | F1.1 §7; H-IDX; P7 |
| RF-STUDIO-007 | Studio | P1 | No aplica | M1 | Aprobado | E2E | OBJ-07, OBJ-10 | CU-12 | F1.1 §7, §9; H-IDX |
| RF-STUDIO-008 | Studio | P1 | No aplica | M0 | Aprobado | E2E | OBJ-10, OBJ-11 | CU-21, CU-23, CU-30 | F1.1 §7; H-IDX; F1.4 §8 |
| RF-STUDIO-009 | Studio | P1 | No aplica | M0 | Aprobado | E2E | OBJ-10, OBJ-11 | CU-02 | F1.1 §9; H-IDX |
| RF-STUDIO-010 | Studio | P2 | Relevante | M2 | Aprobado | E2E | OBJ-09, OBJ-11 | CU-11, CU-18 | Analista; F1.1 §4 (automatización controlada) |
| RF-STUDIO-011 | Studio | P2 | No aplica | M0 | Aprobado | E2E | OBJ-06, OBJ-11 | CU-22 | H-IDX; F1.1 §7 (Sentinel); F1.2 §2 |
| RF-STUDIO-012 | Studio | P3 | No aplica | M0 | Aprobado | E2E | OBJ-11 | CU-30 | Analista; H-IDX |
| RF-PROJ-001 | Proyectos | P1 | No aplica | M0 | Aprobado | E2E | OBJ-11 | CU-01 | F1.1 §9; H-PA |
| RF-PROJ-002 | Proyectos | P1 | Relevante | M0 | Aprobado | Integración | OBJ-10 | CU-01 | H-PA; P5; F1.1 §1 (`LongPathsEnabled`) |
| RF-PROJ-003 | Proyectos | P1 | No aplica | M0 | Aprobado | Integración | OBJ-03 | CU-01, CU-02 | F1.1 §9 |
| RF-PROJ-004 | Proyectos | P2 | No aplica | M1 | Aprobado | Integración | OBJ-05, OBJ-07 | CU-02 | F1.1 §9 |
| RF-PROJ-005 | Proyectos | P2 | No aplica | M2 | Aprobado | Integración | OBJ-03 | CU-01 | F1.1 §9 |
| RF-PROJ-006 | Proyectos | P1 | Relevante | M0 | Aprobado | Integración | OBJ-07, OBJ-10 | CU-02 | F1.1 §9 |
| RF-PROJ-007 | Proyectos | P2 | No aplica | M2 | Aprobado | Integración | OBJ-02, OBJ-06 | CU-02 | F1.1 §9 |
| RF-PROJ-008 | Proyectos | P1 | Crítica | M2 | Aprobado | Integración | OBJ-10 | CU-11 | F1.1 §9; H-PA |
| RF-PROJ-009 | Proyectos | P1 | Relevante | M2 | Aprobado | Integración | OBJ-03, OBJ-10 | CU-06, CU-07, CU-11 | F1.1 §9; H-PA; P6; F1.3 §5 (DP-05) |
| RF-PROJ-010 | Proyectos | P1 | Crítica | M2 | Aprobado | E2E | OBJ-03, OBJ-09 | CU-11 | F1.1 §9; H-PA; F1.4 §5 |
| RF-PROJ-011 | Proyectos | P1 | Relevante | M2 | Aprobado | Integración | OBJ-03, OBJ-10 | CU-11 | F1.1 §9 |
| RF-PROJ-012 | Proyectos | P1 | No aplica | M1 | Aprobado | Integración | OBJ-10 | CU-12 | F1.1 §9 |
| RF-PROJ-013 | Proyectos | P2 | No aplica | M3 | Aprobado | E2E | OBJ-03 | CU-08 | F1.1 §9 |
| RF-PROJ-014 | Proyectos | P1 | Crítica | M2 | Aprobado | Integración | OBJ-10 | CU-31 | F1.1 §9 |
| RF-PROJ-015 | Proyectos | P2 | Relevante | M2 | Aprobado | Integración | OBJ-03, OBJ-09 | CU-11 | F1.1 §9 |
| RF-PROJ-016 | Proyectos | P2 | Relevante | M0 | Aprobado | Integración | OBJ-07, OBJ-10 | CU-01, CU-19 | Analista; F1.1 §7 (Memory); F1.2 §2 |
| RF-PROJ-017 | Proyectos | P3 | Crítica | M2 | Aprobado | Integración | OBJ-10 | CU-01 | Analista; F1.1 §9 |
| RF-PROJ-018 | Proyectos | P1 | Crítica | M2 | Aprobado | Integración | OBJ-03, OBJ-06, OBJ-10 | CU-07, CU-11 | F1.3 §6 (DP-31); F1.2 §5 |
| RF-CORE-001 | Core | P1 | No aplica | M1 | Aprobado | Unitaria | OBJ-02 | CU-04 | F1.1 §7 |
| RF-CORE-002 | Core | P1 | No aplica | M1 | Aprobado | Unitaria | OBJ-02, OBJ-09 | CU-04 a CU-09 | F1.1 §7 |
| RF-CORE-003 | Core | P1 | No aplica | M1 | Aprobado | Unitaria | OBJ-02 | CU-04, CU-05 | F1.1 §6, §7 |
| RF-CORE-004 | Core | P1 | No aplica | M1 | Aprobado | Unitaria | OBJ-02 | CU-07, CU-09 | F1.1 §7 |
| RF-CORE-005 | Core | P1 | No aplica | M2 | Aprobado | Integración | OBJ-02, OBJ-06 | CU-06, CU-07 | F1.1 §7, §11 |
| RF-CORE-006 | Core | P1 | No aplica | M0 | Aprobado | Unitaria | OBJ-02, OBJ-10 | CU-04, CU-10, CU-25 | F1.1 §7; H-IDX (estados del prototipo); F1.3 §5 (DP-17); F1.4 §5 |
| RF-CORE-007 | Core | P1 | No aplica | M1 | Aprobado | Integración | OBJ-10 | CU-04, CU-12 | F1.1 §7 (Core: eventos) |
| RF-CORE-008 | Core | P1 | Relevante | M1 | Aprobado | Integración | OBJ-09, OBJ-10 | CU-10 | F1.1 §6, §7; H-PA; F1.4 §5 |
| RF-CORE-009 | Core | P1 | Relevante | M1 | Aprobado | Integración | OBJ-10 | CU-25 | F1.1 §7; F1.4 §5 |
| RF-CORE-011 | Core | P1 | Relevante | M1 | Aprobado | Integración | OBJ-06 | CU-04 | Analista; F1.1 §7 (Sentinel: detección de fallos) |
| RF-CORE-012 | Core | P1 | Crítica | M1 | Aprobado | E2E | OBJ-09, OBJ-10 | CU-11 | H-PA; F1.1 §4, §7; F1.3 §5 (DP-13) |
| RF-CORE-013 | Core | P2 | No aplica | M2 | Aprobado | Integración | OBJ-06 | CU-04 | Analista; F1.1 §7 (Sentinel: concurrencia) |
| RF-CORE-014 | Core | P1 | No aplica | M1 | Aprobado | Integración | OBJ-10 | CU-12 | F1.1 §7, §8 |
| RF-CORE-015 | Core | P2 | Relevante | M1 | Aprobado | Unitaria | OBJ-10 | CU-04 | Analista; F1.1 §6 (recuperación ante errores) |
| RF-CORE-016 | Core | P1 | No aplica | M1 | Aprobado | Integración | OBJ-01, OBJ-02 | CU-04, CU-06, CU-07, CU-08, CU-09 | F1.3 §7; F1.2 §6 |
| RF-CORE-017 | Core | P1 | Relevante | M2 | Aprobado | Integración | OBJ-01, OBJ-02, OBJ-05 | CU-06, CU-07, CU-09 | F1.1 §7, §8; F1.3 §7 |
| RF-CORE-018 | Core | P1 | No aplica | M2 | Aprobado | Integración | OBJ-01, OBJ-05 | CU-07, CU-09 | F1.1 §7; F1.3 §7 |
| RF-CORE-019 | Core | P1 | No aplica | M3 | Aprobado | Integración | OBJ-01, OBJ-03 | CU-08, CU-09 | F1.1 §7, §8; F1.3 §7 |
| RF-CORE-020 | Core | P1 | Relevante | M2 | Aprobado | Unitaria | OBJ-02, OBJ-06 | CU-07, CU-08, CU-09 | F1.1 §7; F1.3 §7 |
| RF-CORE-021 | Core | P1 | No aplica | M2 | Aprobado | Integración | OBJ-01, OBJ-10 | CU-07, CU-09 | F1.1 §7; F1.3 §7 |
| RF-NEXUS-001 | Nexus | P1 | No aplica | M1 | Aprobado | Integración | OBJ-02 | CU-03, CU-26 | F1.1 §6 |
| RF-NEXUS-002 | Nexus | P1 | No aplica | M0 | Aprobado | Integración | OBJ-02 | CU-26 | F1.1 §6; F1.3 §5 (DP-28); F1.2 §4 |
| RF-NEXUS-003 | Nexus | P1 | No aplica | M1 | Aprobado | Integración | OBJ-02 | CU-03 | F1.1 §6 |
| RF-NEXUS-004 | Nexus | P1 | Crítica | M1 | Sujeto a PoC | Integración | OBJ-10 | CU-03 | F1.1 §6; H-PA; F1.3 §5 (DP-02) |
| RF-NEXUS-005 | Nexus | P1 | No aplica | M1 | Aprobado | Integración | OBJ-02, OBJ-05 | CU-04 | F1.1 §6 |
| RF-NEXUS-006 | Nexus | P1 | No aplica | M1 | Aprobado | Integración | OBJ-02 | CU-03 | F1.1 §6 |
| RF-NEXUS-007 | Nexus | P2 | No aplica | M1 | Aprobado | Integración | OBJ-02 | CU-03 | F1.1 §6 |
| RF-NEXUS-008 | Nexus | P2 | No aplica | M1 | Aprobado | Integración | OBJ-05 | CU-21 | F1.1 §6 |
| RF-NEXUS-009 | Nexus | P1 | Crítica | M1 | Sujeto a PoC | Integración | OBJ-10 | CU-23 | F1.1 §6, §7; F1.4 §4 |
| RF-NEXUS-010 | Nexus | P1 | No aplica | M1 | Aprobado | Integración | OBJ-02, OBJ-10 | CU-04, CU-27 | F1.1 §7 |
| RF-NEXUS-011 | Nexus | P1 | Relevante | M1 | Aprobado | Integración | OBJ-10 | CU-10 | F1.1 §6 |
| RF-NEXUS-012 | Nexus | P1 | No aplica | M1 | Aprobado | Integración | OBJ-10 | CU-04 | F1.1 §6 |
| RF-NEXUS-013 | Nexus | P2 | No aplica | M1 | Aprobado | Integración | OBJ-04, OBJ-05 | CU-22 | F1.1 §6 |
| RF-NEXUS-014 | Nexus | P2 | No aplica | M2 | Aprobado | E2E | OBJ-02 | CU-26 | F1.1 §6 |
| RF-NEXUS-015 | Nexus | P1 | Relevante | M2 (cond.) | Sujeto a PoC | Integración | OBJ-02 | CU-04 | F1.1 §5, §6; F1.3 §5 (DP-02, DP-28); DOC-EXT |
| RF-NEXUS-016 | Nexus | P1 | Relevante | M1 | Sujeto a PoC | Integración | OBJ-02 | CU-04, CU-06 | F1.1 §5, §6; F1.3 §5 (DP-02, DP-28); DOC-EXT |
| RF-NEXUS-017 | Nexus | P2 | Relevante | M3 (cond.) | Sujeto a PoC | Integración | OBJ-02, OBJ-04 | CU-04 | F1.1 §5, §6; P7; F1.3 §5 (DP-02) |
| RF-NEXUS-018 | Nexus | P1 | No aplica | M0 | Aprobado | Integración | OBJ-11 | CU-27 | H-PA; F1.1 §11 (capacidad de pruebas) |
| RF-NEXUS-019 | Nexus | P1 | Relevante | M1 | Aprobado | Integración | OBJ-10 | CU-03 | Analista |
| RF-NEXUS-020 | Nexus | P1 | Crítica | M1 | Aprobado | Integración | OBJ-09, OBJ-10 | CU-03, CU-23 | F1.3 §6 (DP-30); F1.2 §1, §7; F1.4 §4 |
| RF-MODE-001 | Modos | P1 | No aplica | M0 | Aprobado | Unitaria | OBJ-01, OBJ-02 | CU-04 a CU-09 | F1.1 §6, §8; H-IDX |
| RF-MODE-002 | Modos | P1 | No aplica | M2 | Aprobado | Unitaria | OBJ-05 | CU-21 | F1.1 §8 |
| RF-MODE-003 | Modos | P1 | No aplica | M3 | Aprobado | Integración | OBJ-02, OBJ-05 | CU-05 | F1.1 §8; H-IDX |
| RF-MODE-004 | Modos | P1 | No aplica | M1 | Aprobado | E2E | OBJ-02, OBJ-03 | CU-04 | F1.1 §8; H-PA |
| RF-MODE-005 | Modos | P1 | No aplica | M2 | Aprobado | E2E | OBJ-01, OBJ-02 | CU-06 | F1.1 §8; H-IDX |
| RF-MODE-006 | Modos | P1 | No aplica | M2 | Aprobado | E2E | OBJ-01, OBJ-02 | CU-07 | F1.1 §7, §8; H-IDX |
| RF-MODE-007 | Modos | P1 | No aplica | M3 | Aprobado | E2E | OBJ-01, OBJ-03 | CU-08 | F1.1 §8; H-IDX |
| RF-MODE-008 | Modos | P1 | No aplica | M3 | Aprobado | E2E | OBJ-01 | CU-09 | F1.1 §7, §8; H-IDX |
| RF-MODE-009 | Modos | P2 | Relevante | M2 | Aprobado | Integración | OBJ-05, OBJ-06 | CU-06, CU-07, CU-09 | Analista; F1.1 §7 (Cortex: presupuestos) |
| RF-CORTEX-001 | Cortex | P1 | Relevante | M1 | Aprobado | Integración | OBJ-05 | CU-04 | F1.1 §7; P6 |
| RF-CORTEX-002 | Cortex | P2 | No aplica | M3 (cond.) | Sujeto a PoC | Integración | OBJ-05 | CU-28 | F1.1 §5, §7; P7 |
| RF-CORTEX-003 | Cortex | P2 | No aplica | M2 (cond.) | Aprobado | Benchmark | OBJ-05 | CU-04 | F1.1 §7; P6 |
| RF-CORTEX-004 | Cortex | P3 | No aplica | PM | Aprobado | Benchmark | OBJ-05 | CU-04 | F1.1 §7 |
| RF-CORTEX-005 | Cortex | P2 | No aplica | M3 | Aprobado | Integración | OBJ-04, OBJ-05, OBJ-07 | CU-04 | F1.1 §7 |
| RF-CORTEX-006 | Cortex | P2 | No aplica | PM | Aprobado | Benchmark | OBJ-05, OBJ-08 | CU-17, CU-22 | F1.1 §7; P7 |
| RF-CORTEX-007 | Cortex | P2 | No aplica | M2 | Aprobado | Unitaria | OBJ-05 | CU-04 | F1.1 §7; P7 |
| RF-CORTEX-008 | Cortex | P2 | No aplica | M3 | Aprobado | Integración | OBJ-05, OBJ-06 | CU-29 | F1.1 §7, §12; P6 |
| RF-CORTEX-009 | Cortex | P1 | Relevante | M1 | Aprobado | Integración | OBJ-05, OBJ-09 | CU-21 | F1.1 §7 |
| RF-CORTEX-010 | Cortex | P2 | No aplica | M3 | Aprobado | Unitaria | OBJ-02, OBJ-04, OBJ-05 | CU-05, CU-22 | F1.1 §7, §8 |
| RF-CORTEX-011 | Cortex | P1 | No aplica | M1 | Aprobado | Integración | OBJ-05, OBJ-10 | CU-22 | F1.1 §7; F1.4 §3 |
| RF-CORTEX-012 | Cortex | P1 | No aplica | M2 | Aprobado | Unitaria | OBJ-05, OBJ-06 | CU-21 | F1.1 §7, §8 |
| RF-CORTEX-013 | Cortex | P1 | No aplica | M2 | Aprobado | Benchmark | OBJ-04, OBJ-05, OBJ-08 | CU-16, CU-18, CU-22 | F1.1 §7; P7; F1.4 §3 |
| RF-CORTEX-014 | Cortex | P2 | No aplica | M2 | Aprobado | Integración | OBJ-05 | CU-22 | F1.1 §7; F1.4 §3 |
| RF-CORTEX-015 | Cortex | P1 | Relevante | M1 | Aprobado | Inspección | OBJ-05 | CU-22 | F1.1 §7 |
| RF-FUSION-003 | Fusion | P1 | No aplica | M2 | Aprobado | Integración | OBJ-01 | CU-07 | F1.1 §7 |
| RF-FUSION-004 | Fusion | P1 | No aplica | M2 | Aprobado | Integración | OBJ-01 | CU-07 | F1.1 §7 |
| RF-FUSION-006 | Fusion | P1 | No aplica | M2 | Aprobado | Integración | OBJ-03 | CU-07 | F1.1 §7 |
| RF-FUSION-008 | Fusion | P2 | No aplica | M2 | Aprobado | Unitaria | OBJ-01 | CU-07 | Analista; F1.1 §7; F1.3 §5 (DP-26) |
| RF-COUNCIL-001 | Council | P1 | No aplica | M3 | Aprobado | Unitaria | OBJ-01 | CU-09 | F1.1 §7 |
| RF-COUNCIL-002 | Council | P2 | No aplica | M3 | Aprobado | Unitaria | OBJ-01 | CU-09 | F1.1 §6; H-IDX |
| RF-COUNCIL-003 | Council | P1 | No aplica | M3 | Aprobado | Integración | OBJ-01, OBJ-05 | CU-09 | F1.1 §7 |
| RF-COUNCIL-005 | Council | P1 | No aplica | M3 | Aprobado | Inspección | OBJ-01, OBJ-10 | CU-09 | F1.1 §7 |
| RF-COUNCIL-006 | Council | P1 | No aplica | M3 | Aprobado | Inspección | OBJ-01 | CU-09 | F1.1 §7 |
| RF-COUNCIL-008 | Council | P2 | No aplica | M3 | Aprobado | Integración | OBJ-07, OBJ-10 | CU-09 | F1.1 §7 |
| RF-MEMORY-001 | Memory | P1 | Relevante | M0 | Aprobado | Integración | OBJ-07 | CU-01 | F1.1 §5, §7; H-PA; F1.3 §5 (DP-01); F1.4 §7 |
| RF-MEMORY-002 | Memory | P1 | Relevante | M0 | Aprobado | Integración | OBJ-07, OBJ-10 | CU-19 | F1.1 §7 |
| RF-MEMORY-003 | Memory | P2 | No aplica | M3 | Aprobado | Integración | OBJ-07 | CU-09, CU-19 | F1.1 §7 |
| RF-MEMORY-004 | Memory | P1 | Relevante | M1 | Aprobado | Integración | OBJ-07, OBJ-10 | CU-12 | F1.1 §7 |
| RF-MEMORY-005 | Memory | P2 | No aplica | M3 | Aprobado | Integración | OBJ-04, OBJ-07 | CU-19 | F1.1 §7 |
| RF-MEMORY-006 | Memory | P1 | No aplica | M3 | Aprobado | Integración | OBJ-07, OBJ-10 | CU-19 | F1.1 §7 |
| RF-MEMORY-007 | Memory | P2 | No aplica | M3 | Aprobado | Integración | OBJ-04, OBJ-07 | CU-18, CU-19 | F1.1 §7 |
| RF-MEMORY-008 | Memory | P2 | No aplica | M3 | Aprobado | Integración | OBJ-04, OBJ-07 | CU-19 | F1.1 §7 |
| RF-MEMORY-009 | Memory | P2 | No aplica | M3 | Aprobado | Integración | OBJ-05, OBJ-07 | CU-19 | F1.1 §7; F1.3 §5 (DP-06) |
| RF-MEMORY-010 | Memory | P2 | No aplica | M3 | Aprobado | Integración | OBJ-06, OBJ-07 | CU-19 | F1.1 §7; P6 |
| RF-MEMORY-012 | Memory | P2 | Relevante | M3 | Aprobado | Integración | OBJ-07 | CU-19 | F1.1 §7; F1.3 §5 (DP-12) |
| RF-MEMORY-013 | Memory | P1 | Relevante | M1 | Aprobado | Integración | OBJ-07, OBJ-10 | CU-20 | F1.1 §7, §12; P6; F1.3 §5 (DP-12), §8; F1.4 §7 |
| RF-MEMORY-014 | Memory | P1 | Relevante | M1 | Aprobado | Integración | OBJ-07, OBJ-10 | CU-20 | F1.1 §7; F1.4 §7 |
| RF-MEMORY-015 | Memory | P1 | Relevante | M3 | Aprobado | Integración | OBJ-07, OBJ-10 | CU-19 | F1.1 §7 |
| RF-MEMORY-016 | Memory | P2 | No aplica | M3 | Aprobado | Integración | OBJ-07 | CU-19 | F1.1 §12; P6 |
| RF-EVO-001 | Evolution | P1 | No aplica | M3 | Aprobado | Integración | OBJ-04 | CU-18 | F1.1 §7 |
| RF-EVO-002 | Evolution | P2 | No aplica | PM | Aprobado | Integración | OBJ-04 | CU-18 | F1.1 §7 |
| RF-EVO-003 | Evolution | P2 | No aplica | M3 | Aprobado | Integración | OBJ-04 | CU-18 | F1.1 §7 |
| RF-EVO-006 | Evolution | P2 | Relevante | PM | Aprobado | Integración | OBJ-04, OBJ-08 | CU-18 | F1.1 §7; P7 |
| RF-EVO-007 | Evolution | P2 | Relevante | PM | Aprobado | Integración | OBJ-04, OBJ-08 | CU-18 | F1.1 §7 |
| RF-EVO-011 | Evolution | P2 | No aplica | M3 | Aprobado | Integración | OBJ-04, OBJ-07 | CU-18 | F1.1 §7 |
| RF-SKILLS-001 | Skills | P1 | No aplica | M0 | Aprobado | Inspección | OBJ-08, OBJ-10 | CU-16 | F1.1 §7; P7 |
| RF-SKILLS-002 | Skills | P2 | Relevante | M3 | Aprobado | Integración | OBJ-08 | CU-16 | F1.1 §7; P7; DOC-EXT |
| RF-SKILLS-003 | Skills | P1 | Relevante | M3 | Aprobado | Integración | OBJ-08, OBJ-10 | CU-16 | F1.1 §7; P7 |
| RF-SKILLS-004 | Skills | P2 | Crítica | PM | Aprobado | Integración | OBJ-08, OBJ-10 | CU-16 | F1.1 §7; P7 |
| RF-SKILLS-005 | Skills | P2 | Crítica | PM | Aprobado | Integración | OBJ-08, OBJ-10 | CU-16 | F1.1 §7; P7 |
| RF-SKILLS-006 | Skills | P2 | No aplica | PM | Aprobado | Integración | OBJ-08 | CU-17 | F1.1 §7; P7; DOC-EXT |
| RF-SKILLS-007 | Skills | P2 | Relevante | PM | Aprobado | Integración | OBJ-08 | CU-17 | F1.1 §7; P7 |
| RF-SKILLS-008 | Skills | P2 | Crítica | PM | Aprobado | Integración | OBJ-08, OBJ-10 | CU-16 | F1.1 §2, §7; P7 |
| RF-SKILLS-009 | Skills | P2 | Crítica | PM | Sujeto a PoC | Integración | OBJ-08, OBJ-10 | CU-16, CU-17 | F1.1 §7; P7 |
| RF-SKILLS-010 | Skills | P2 | No aplica | PM | Aprobado | Integración | OBJ-04, OBJ-08 | CU-17, CU-18 | F1.1 §7 |
| RF-SKILLS-011 | Skills | P2 | Crítica | PM | Aprobado | Integración | OBJ-08, OBJ-10 | CU-17 | F1.1 §7; P7 |
| RF-SKILLS-012 | Skills | P2 | Crítica | PM | Aprobado | Inspección | OBJ-08, OBJ-10 | CU-16 | F1.1 §7; P7 |
| RF-SKILLS-015 | Skills | P1 | No aplica | M0 | Aprobado | Inspección | OBJ-08 | CU-16 | F1.1 §2; P7 |
| RF-SKILLS-016 | Skills | P2 | Crítica | PM | Aprobado | Integración | OBJ-10 | CU-17 | Analista; P7 |
| RF-TERMINAL-001 | Terminal | P1 | No aplica | M2 | Sujeto a PoC | E2E | OBJ-03, OBJ-11 | CU-13 | F1.1 §5, §7 |
| RF-TERMINAL-002 | Terminal | P1 | No aplica | M2 | Aprobado | E2E | OBJ-11 | CU-13 | F1.1 §7 |
| RF-TERMINAL-003 | Terminal | P2 | No aplica | M2 | Aprobado | E2E | OBJ-11 | CU-13 | F1.1 §7 |
| RF-TERMINAL-004 | Terminal | P3 | No aplica | PM | Aprobado | E2E | OBJ-11 | CU-13 | F1.1 §7 |
| RF-TERMINAL-005 | Terminal | P1 | No aplica | M2 | Aprobado | E2E | OBJ-11 | CU-13 | F1.1 §7 |
| RF-TERMINAL-006 | Terminal | P2 | No aplica | M2 | Aprobado | E2E | OBJ-11 | CU-13 | F1.1 §7 |
| RF-TERMINAL-007 | Terminal | P1 | No aplica | M2 | Aprobado | E2E | OBJ-11 | CU-13 | F1.1 §7 |
| RF-TERMINAL-008 | Terminal | P1 | Crítica | M2 | Aprobado | Integración | OBJ-10 | CU-13, CU-14 | F1.1 §7 |
| RF-TERMINAL-009 | Terminal | P1 | Relevante | M2 | Aprobado | E2E | OBJ-10 | CU-14 | F1.1 §7 |
| RF-TERMINAL-010 | Terminal | P3 | No aplica | PM | Aprobado | E2E | OBJ-11 | CU-13 | F1.1 §7 |
| RF-TERMINAL-011 | Terminal | P1 | Relevante | M2 | Aprobado | Integración | OBJ-10 | CU-10, CU-14 | F1.1 §7 |
| RF-TERMINAL-012 | Terminal | P2 | No aplica | M2 | Aprobado | E2E | OBJ-11 | CU-15 | F1.1 §7 |
| RF-TERMINAL-013 | Terminal | P2 | Relevante | M3 | Aprobado | E2E | OBJ-03 | CU-15 | F1.1 §7 |
| RF-TERMINAL-014 | Terminal | P1 | Crítica | M2 | Aprobado | Unitaria | OBJ-10 | CU-15 | F1.1 §7 |
| RF-TERMINAL-015 | Terminal | P2 | No aplica | M3 | Aprobado | Unitaria | OBJ-05 | CU-15 | F1.1 §7; P6 |
| RF-TERMINAL-016 | Terminal | P1 | No aplica | M2 | Pendiente de benchmark | Benchmark | OBJ-06 | CU-29 | F1.1 §7, §12; P6 |
| RF-TERMINAL-017 | Terminal | P1 | Crítica | M2 | Aprobado | Integración | OBJ-10 | CU-14 | F1.1 §7 |
| RF-TERMINAL-018 | Terminal | P4 | No aplica | PM | Aprobado | E2E | OBJ-11 | CU-13 | Analista |
| RF-SENTINEL-001 | Sentinel | P1 | Crítica | M0 | Aprobado | Integración | OBJ-10 | CU-03 | F1.1 §7; P4.2; F1.3 §5 (DP-01), §9 |
| RF-SENTINEL-002 | Sentinel | P1 | Crítica | M0 | Aprobado | Integración | OBJ-10 | CU-01 | F1.1 §7; H-PA |
| RF-SENTINEL-003 | Sentinel | P1 | Crítica | M0 | Aprobado | Unitaria | OBJ-10 | CU-01 | F1.1 §7; H-PA |
| RF-SENTINEL-004 | Sentinel | P1 | Crítica | M1 | Aprobado | Integración | OBJ-09, OBJ-10 | CU-23 | F1.1 §7; H-PA; F1.3 §5 (DP-13) |
| RF-SENTINEL-005 | Sentinel | P1 | Crítica | M1 | Aprobado | Inspección | OBJ-10 | CU-03 | F1.1 §7; P4.2 |
| RF-SENTINEL-006 | Sentinel | P1 | Crítica | M1 | Aprobado | Unitaria | OBJ-10 | CU-23 | F1.1 §7 |
| RF-SENTINEL-007 | Sentinel | P1 | Crítica | M1 | Aprobado | Integración | OBJ-10 | CU-23 | F1.1 §7; P4.2; F1.4 §4 |
| RF-SENTINEL-008 | Sentinel | P1 | Crítica | M1 | Aprobado | Inspección | OBJ-10 | CU-23 | F1.1 §7; F1.4 §4 |
| RF-SENTINEL-009 | Sentinel | P1 | Crítica | M1 | Aprobado | Integración | OBJ-10 | CU-04 | F1.1 §7 |
| RF-SENTINEL-011 | Sentinel | P1 | Crítica | M0 | Aprobado | Integración | OBJ-10 | CU-24 | F1.1 §7; F1.3 §5 (DP-19) |
| RF-SENTINEL-012 | Sentinel | P1 | Relevante | M1 | Aprobado | Integración | OBJ-06 | CU-22 | F1.1 §7, §11 |
| RF-SENTINEL-013 | Sentinel | P1 | Relevante | M2 | Pendiente de benchmark | Benchmark | OBJ-06 | CU-21 | F1.1 §7, §11 |
| RF-SENTINEL-014 | Sentinel | P1 | Relevante | M1 | Aprobado | Integración | OBJ-10 | CU-25 | F1.1 §7 |
| RF-SENTINEL-015 | Sentinel | P1 | Relevante | M0 | Aprobado | Integración | OBJ-10 | CU-24 | F1.1 §7; P6 |
| RF-SENTINEL-016 | Sentinel | P1 | Relevante | M1 | Aprobado | Integración | OBJ-06, OBJ-10 | CU-25 | F1.1 §7 |
| RF-SENTINEL-017 | Sentinel | P1 | Crítica | M1 | Aprobado | E2E | OBJ-05, OBJ-10 | CU-04, CU-06, CU-07, CU-09 | Analista; F1.1 §4, §7; F1.2 §2 |
| RF-SENTINEL-019 | Sentinel | P1 | Crítica | M1 | Aprobado | Integración | OBJ-08, OBJ-10 | CU-23 | F1.1 §2, §7 |
| RF-SENTINEL-020 | Sentinel | P1 | Crítica | M0 | Aprobado | Integración | OBJ-10 | CU-01 | F1.1 §7; H-PA |
| RF-SENTINEL-021 | Sentinel | P1 | Crítica | M1 | Aprobado | Integración | OBJ-06, OBJ-10 | CU-10, CU-25 | F1.3 §9; F1.2 §4, §5 |
| RF-SENTINEL-022 | Sentinel | P1 | Crítica | M0 | Aprobado | Unitaria | OBJ-10 | CU-15, CU-24 | F1.1 §7; F1.3 §9; F1.2 §5 |
| RF-SENTINEL-023 | Sentinel | P1 | Crítica | M1 | Aprobado | Integración | OBJ-10 | CU-03, CU-04 | F1.3 §5 (DP-01), §9; F1.2 §7 |
| RF-SENTINEL-024 | Sentinel | P1 | Crítica | M1 | Aprobado | Integración | OBJ-10 | CU-13, CU-14 | F1.3 §9; F1.2 §7, §8; F1.4 §4 |
| RF-SENTINEL-025 | Sentinel | P1 | Crítica | M1 | Aprobado | Integración | OBJ-10 | CU-03, CU-23 | F1.3 §6, §9; F1.4 §4 |
| RF-STORAGE-001 | Almacenamiento | P1 | No aplica | M0 | Pendiente de benchmark | Integración | OBJ-06 | CU-29 | F1.1 §12; P6; F1.3 §5 (DP-19) |
| RF-STORAGE-002 | Almacenamiento | P2 | No aplica | M3 | Pendiente de benchmark | Integración | OBJ-06 | CU-29 | F1.1 §12; P6 |
| RF-STORAGE-003 | Almacenamiento | P1 | Relevante | M3 | Pendiente de benchmark | Integración | OBJ-06, OBJ-07 | CU-29 | F1.1 §12; P6 |
| RF-STORAGE-004 | Almacenamiento | P2 | No aplica | M2 | Aprobado | Integración | OBJ-06 | CU-29 | F1.1 §12; P6 |
| RF-STORAGE-005 | Almacenamiento | P2 | No aplica | M1 | Aprobado | Integración | OBJ-06 | CU-29 | F1.1 §12; P6 |
| RF-STORAGE-006 | Almacenamiento | P1 | Relevante | M0 | Aprobado | Integración | OBJ-06 | CU-29 | F1.1 §12; P6 |
| RF-STORAGE-007 | Almacenamiento | P1 | Relevante | M2 | Aprobado | Integración | OBJ-06 | CU-29 | F1.1 §12; P6 |
| RF-STORAGE-008 | Almacenamiento | P2 | No aplica | M3 | Aprobado | Benchmark | OBJ-06 | CU-29 | F1.1 §12; P6 |
| RF-STORAGE-010 | Almacenamiento | P1 | Relevante | M2 | Pendiente de benchmark | Integración | OBJ-06 | CU-29 | F1.1 §12; P6 |
| RF-STORAGE-011 | Almacenamiento | P2 | Relevante | M2 | Aprobado | E2E | OBJ-06 | CU-29 | Analista; F1.1 §12 |
| RF-UX-001 | UX | P1 | No aplica | M0 | Aprobado | Inspección | OBJ-11 | CU-30 | F1.1 §10; H-IDX; H-CSS |
| RF-UX-002 | UX | P2 | No aplica | M0 | Aprobado | E2E | OBJ-11 | CU-30 | F1.1 §10; H-IDX |
| RF-UX-003 | UX | P2 | No aplica | M0 | Aprobado | Inspección | OBJ-11 | CU-27 | F1.1 §10; H-PA; H-NM; F1.3 §5 (DP-09) |
| RF-UX-004 | UX | P2 | No aplica | M0 | Aprobado | Inspección | OBJ-11 | CU-27 | F1.1 §10; H-NM; H-PA |
| RF-UX-005 | UX | P2 | No aplica | M0 | Aprobado | E2E | OBJ-11 | CU-27 | F1.1 §10; H-NM; H-PA |
| RF-UX-006 | UX | P2 | No aplica | M0 | Aprobado | E2E | OBJ-11 | CU-27 | F1.1 §10; H-NM |
| RF-UX-007 | UX | P1 | No aplica | M0 | Aprobado | E2E | OBJ-02, OBJ-11 | CU-27 | F1.1 §10 |
| RF-UX-008 | UX | P2 | No aplica | M1 | Aprobado | E2E | OBJ-10, OBJ-11 | CU-27 | H-PA; F1.1 §10 |
| RF-UX-009 | UX | P1 | No aplica | M0 | Aprobado | E2E | OBJ-11 | CU-30 | F1.1 §10; H-NM; H-IDX |
| RF-UX-010 | UX | P2 | No aplica | M0 | Aprobado | Inspección | OBJ-11 | CU-12 | F1.1 §10 |
| RF-UX-011 | UX | P2 | No aplica | M2 | Aprobado | E2E | OBJ-11 | CU-13, CU-22 | F1.1 §10; F1.3 §5 (DP-10) |
| RF-UX-012 | UX | P1 | No aplica | M0 | Aprobado | Inspección | OBJ-11 | CU-30 | H-PA |
| RF-UX-013 | UX | P2 | No aplica | M0 | Aprobado | E2E | OBJ-11 | CU-30 | F1.1 §10; H-IDX; H-CSS |
| RF-UX-014 | UX | P2 | No aplica | M0 | Aprobado | Unitaria | OBJ-06, OBJ-11 | CU-27 | H-PA; H-NM |
| RNF-PERF-001 | RNF PERF | P2 | No aplica | M0 | Pendiente de benchmark | Benchmark | OBJ-06, OBJ-11 | CU-02 | F1.1 §11 |
| RNF-PERF-002 | RNF PERF | P1 | No aplica | M0 | Pendiente de benchmark | Benchmark | OBJ-11 | CU-02 | F1.1 §11 |
| RNF-PERF-003 | RNF PERF | P2 | No aplica | M1 | Pendiente de benchmark | Benchmark | OBJ-02 | CU-04 | F1.1 §11 |
| RNF-PERF-004 | RNF PERF | P2 | No aplica | M0 | Pendiente de benchmark | Benchmark | OBJ-06 | CU-27 | H-NM; F1.1 §10–11 |
| RNF-PERF-005 | RNF PERF | P1 | No aplica | M2 | Pendiente de benchmark | Benchmark | OBJ-06 | CU-13 | F1.1 §7, §11 |
| RNF-PERF-006 | RNF PERF | P2 | No aplica | M3 | Pendiente de benchmark | Benchmark | OBJ-05, OBJ-07 | CU-19 | F1.1 §11 |
| RNF-RES-001 | RNF RES | P2 | No aplica | M0 | Pendiente de benchmark | Benchmark | OBJ-06 | CU-22 | F1.1 §11 |
| RNF-RES-002 | RNF RES | P1 | No aplica | M2 | Pendiente de benchmark | Benchmark | OBJ-06 | CU-22 | F1.1 §11 |
| RNF-RES-003 | RNF RES | P2 | No aplica | M0 | Pendiente de benchmark | Benchmark | OBJ-06 | CU-22 | F1.1 §11; H-NM |
| RNF-STOR-001 | RNF STOR | P2 | No aplica | M2 | Pendiente de benchmark | Benchmark | OBJ-06 | CU-29 | F1.1 §11, §12; P6 |
| RNF-STOR-002 | RNF STOR | P1 | Relevante | M0 | Aprobado | Inspección | OBJ-06, OBJ-10 | CU-29 | F1.1 §9, §12; P6 |
| RNF-TOK-001 | RNF TOK | P1 | No aplica | M2 | Aprobado | Inspección | OBJ-05 | CU-22 | F1.1 §7, §11; F1.4 §3 |
| RNF-TOK-002 | RNF TOK | P1 | No aplica | M3 | Pendiente de benchmark | Benchmark | OBJ-05 | CU-22 | F1.1 §7, §11; F1.4 §3 |
| RNF-TOK-003 | RNF TOK | P1 | No aplica | M1 | Aprobado | Integración | OBJ-05, OBJ-10 | CU-22 | F1.1 §7 |
| RNF-SEC-001 | RNF SEC | P1 | Crítica | M0 | Aprobado | Integración | OBJ-10 | CU-01 | F1.1 §7, §11; H-PA |
| RNF-SEC-002 | RNF SEC | P1 | Crítica | M0 | Aprobado | Integración | OBJ-10 | CU-24 | F1.1 §7; P4.2 |
| RNF-SEC-003 | RNF SEC | P1 | Crítica | M1 | Aprobado | Integración | OBJ-10 | CU-23 | F1.1 §7; P4.2 |
| RNF-SEC-005 | RNF SEC | P1 | Crítica | M0 | Aprobado | Integración | OBJ-10 | CU-01 | F1.1 §5, §7; F1.3 §5 (DP-01) |
| RNF-SEC-006 | RNF SEC | P1 | Crítica | M0 | Aprobado | Integración | OBJ-10 | CU-24 | F1.1 §7 |
| RNF-PRIV-001 | RNF PRIV | P1 | Crítica | M0 | Aprobado | Inspección | OBJ-10 | CU-24 | F1.1 §4, §5, §11 |
| RNF-PRIV-003 | RNF PRIV | P1 | Crítica | M0 | Aprobado | Inspección | OBJ-10 | CU-19 | F1.1 §11 |
| RNF-AVAIL-001 | RNF AVAIL | P1 | No aplica | M0 | Aprobado | E2E | OBJ-06, OBJ-11 | CU-12, CU-13 | F1.1 §4, §11 |
| RNF-AVAIL-002 | RNF AVAIL | P1 | No aplica | M2 | Aprobado | Integración | OBJ-02 | CU-05 | F1.1 §11 |
| RNF-AVAIL-003 | RNF AVAIL | P1 | Relevante | M1 | Aprobado | Integración | OBJ-10 | CU-25 | F1.1 §11 |
| RNF-MOD-001 | RNF MOD | P1 | No aplica | M0 | Aprobado | Integración | OBJ-10 | CU-26 | F1.1 §11; H-PA |
| RNF-MOD-002 | RNF MOD | P2 | No aplica | M1 | Aprobado | Inspección | OBJ-02 | CU-26 | F1.1 §6; Analista |
| RNF-PORT-001 | RNF PORT | P1 | No aplica | M0 | Aprobado | E2E | OBJ-11 | CU-01 | F1.1 §1, §11 |
| RNF-PORT-002 | RNF PORT | P3 | No aplica | M0 | Aprobado | Inspección | OBJ-11 | CU-01 | F1.1 §11 |
| RNF-PORT-003 | RNF PORT | P1 | No aplica | M0 | Aprobado | Integración | OBJ-11 | CU-01 | P5; H-PA; F1.1 §1 |
| RNF-ACC-001 | RNF ACC | P2 | No aplica | M0 | Aprobado | E2E | OBJ-11 | CU-30 | F1.1 §10, §11 |
| RNF-ACC-002 | RNF ACC | P1 | No aplica | M0 | Aprobado | E2E | OBJ-11 | CU-27 | F1.1 §10; H-NM |
| RNF-ACC-003 | RNF ACC | P1 | No aplica | M0 | Aprobado | E2E | OBJ-11 | CU-30 | F1.1 §10 |
| RNF-OBS-001 | RNF OBS | P1 | No aplica | M0 | Aprobado | Integración | OBJ-10 | CU-24 | F1.1 §11 |
| RNF-OBS-003 | RNF OBS | P3 | Relevante | PM | Aprobado | Integración | OBJ-10 | CU-24 | Analista |
| RNF-REC-001 | RNF REC | P1 | Relevante | M1 | Aprobado | Integración | OBJ-10 | CU-25 | F1.1 §7, §11; F1.4 §5 |
| RNF-REC-002 | RNF REC | P2 | No aplica | M1 | Pendiente de benchmark | Benchmark | OBJ-10 | CU-25 | F1.1 §11 |
| RNF-REC-003 | RNF REC | P1 | Relevante | M1 | Aprobado | Integración | OBJ-06, OBJ-10 | CU-25 | F1.1 §7, §11 |
| RNF-I18N-001 | RNF I18N | P3 | No aplica | M0 | Aprobado | Inspección | OBJ-11 | CU-30 | Analista; H-PA |
| RN-001 | Regla de negocio | — | No aplica | M0 (vigencia) | Aprobado | Inspección | OBJ-10 | CU-24 | F1.1 §3 |
| RN-002 | Regla de negocio | — | Crítica | M1 (vigencia) | Aprobado | Integración | OBJ-09, OBJ-10 | CU-11 | H-PA; F1.1 §4, §9; F1.3 §5 (DP-13) |
| RN-003 | Regla de negocio | — | Crítica | M1 (vigencia) | Aprobado | Integración | OBJ-10 | CU-11, CU-31 | F1.1 §9; P4.2 |
| RN-004 | Regla de negocio | — | Crítica | M2 (vigencia) | Aprobado | Integración | OBJ-10 | CU-11 | F1.1 §9, §15; H-PA |
| RN-005 | Regla de negocio | — | Crítica | PM (vigencia) | Aprobado | Integración | OBJ-08, OBJ-10 | CU-16 | F1.1 §2, §7; P7 |
| RN-006 | Regla de negocio | — | Crítica | M3 (vigencia) | Aprobado | Integración | OBJ-04, OBJ-08, OBJ-09 | CU-17, CU-18 | F1.1 §7 |
| RN-007 | Regla de negocio | — | No aplica | M0 (vigencia) | Aprobado | Integración | OBJ-02 | CU-26 | F1.1 §6 |
| RN-008 | Regla de negocio | — | No aplica | M1 (vigencia) | Aprobado | Unitaria | OBJ-02 | CU-03 | F1.1 §6 |
| RN-009 | Regla de negocio | — | No aplica | M1 (vigencia) | Aprobado | Integración | OBJ-02 | CU-03 | F1.1 §6 |
| RN-010 | Regla de negocio | — | Crítica | M2 (vigencia) | Aprobado | Integración | OBJ-10 | CU-13 | F1.1 §7 |
| RN-011 | Regla de negocio | — | No aplica | M3 (vigencia) | Aprobado | Inspección | OBJ-04 | CU-18 | F1.1 §7 |
| RN-012 | Regla de negocio | — | Relevante | M3 (vigencia) | Aprobado | Unitaria | OBJ-04 | CU-18 | F1.1 §7 |
| RN-013 | Regla de negocio | — | Relevante | M3 (vigencia) | Aprobado | Integración | OBJ-07, OBJ-10 | CU-19 | F1.1 §7 |
| RN-014 | Regla de negocio | — | No aplica | M1 (vigencia) | Aprobado | Inspección | OBJ-05 | CU-22 | F1.1 §7; P7 |
| RN-015 | Regla de negocio | — | Relevante | M1 (vigencia) | Aprobado | Inspección | OBJ-01, OBJ-10 | CU-09 | F1.1 §2, §7 |
| RN-016 | Regla de negocio | — | Crítica | M0 (vigencia) | Aprobado | Inspección | OBJ-10 | CU-23 | F1.1 §1, §7; F1.3 §6, §9 |
| RN-017 | Regla de negocio | — | Crítica | M0 (vigencia) | Aprobado | Integración | OBJ-10 | CU-29 | F1.1 §12 |
| RN-018 | Regla de negocio | — | Crítica | M1 (vigencia) | Aprobado | Unitaria | OBJ-10 | CU-23 | Analista; F1.1 §7 |
| RN-019 | Regla de negocio | — | Relevante | M2 (vigencia) | Aprobado | Unitaria | OBJ-06 | CU-07, CU-08, CU-09 | F1.1 §7 |
| RN-020 | Regla de negocio | — | Relevante | M2 (vigencia) | Aprobado | Unitaria | OBJ-06 | CU-08, CU-09 | F1.1 §7 |
| RN-021 | Regla de negocio | — | Relevante | M0 (vigencia) | Aprobado | Integración | OBJ-10 | CU-12, CU-27 | H-PA; H-IDX; F1.4 §2 |
| RN-022 | Regla de negocio | — | Relevante | M0 (vigencia) | Aprobado | Inspección | OBJ-10 | CU-26 | F1.1 §5; P7 |
| RN-023 | Regla de negocio | — | No aplica | M0 (vigencia) | Aprobado | Inspección | OBJ-06 | CU-01 | F1.1 §5; H-PA |
| RN-024 | Regla de negocio | — | No aplica | M0 (vigencia) | Aprobado | Inspección | OBJ-10 | CU-24 | F1.1 §5 |
| RN-025 | Regla de negocio | — | Relevante | M0 (vigencia) | Aprobado | Inspección | OBJ-10 | CU-24 | F1.1 §5 |
| RN-026 | Regla de negocio | — | No aplica | M3 (vigencia) | Aprobado | Unitaria | OBJ-01 | CU-08 | Analista; F1.1 §8; H-IDX |
| RN-027 | Regla de negocio | — | Crítica | M1 (vigencia) | Aprobado | Integración | OBJ-09, OBJ-10 | CU-11 | F1.1 §4, §7; H-PA |
| RN-028 | Regla de negocio | — | Crítica | M1 (vigencia) | Aprobado | Inspección | OBJ-10 | CU-04 | F1.1 §4 |
| RN-029 | Regla de negocio | — | No aplica | M3 (vigencia) | Aprobado | Unitaria | OBJ-04 | CU-05 | Analista |
| RN-030 | Regla de negocio | — | Relevante | M0 (vigencia) | Aprobado | Inspección | OBJ-10 | CU-24 | F1.1 §3, §15 |
| RN-031 | Regla de negocio | — | Relevante | M1 (vigencia) | Aprobado | Integración | OBJ-05, OBJ-09 | CU-21 | F1.1 §7 |
| RN-032 | Regla de negocio | — | Crítica | M0 (vigencia) | Aprobado | Inspección | OBJ-10 | CU-23 | F1.3 §6, §9 |
| RN-033 | Regla de negocio | — | Crítica | M1 (vigencia) | Aprobado | Integración | OBJ-05, OBJ-10 | CU-03, CU-22 | F1.3 §5 (DP-02) |
| RN-034 | Regla de negocio | — | Crítica | M1 (vigencia) | Aprobado | Inspección | OBJ-10 | CU-03 | F1.3 §5 (DP-02); F1.2 §4 |
| RNF-MAINT-001 | Proceso (MAINT) | P1 | No aplica | M0 | Aprobado | Integración | OBJ-10 | CU-24 | F1.1 §5, §11; H-PA |
| RNF-MAINT-002 | Proceso (MAINT) | P2 | No aplica | M0 | Aprobado | Inspección | OBJ-10 | CU-24 | Analista; F1.1 §13 |
| RNF-QUAL-001 | Proceso (QUAL) | P1 | No aplica | M0 | Aprobado | Inspección | OBJ-10 | CU-24 | F1.1 §11, §13 |
| RNF-QUAL-002 | Proceso (QUAL) | P1 | No aplica | M0 | Aprobado | Inspección | OBJ-10 | CU-08 | F1.1 §11 |
| RNF-TEST-001 | Proceso (TEST) | P1 | No aplica | M0 | Aprobado | Integración | OBJ-10 | CU-24 | F1.1 §5, §11; H-PA |
| RNF-TEST-002 | Proceso (TEST) | P1 | No aplica | M0 | Aprobado | Inspección | OBJ-05, OBJ-10 | CU-24 | F1.1 §11 |
| RNF-TEST-003 | Proceso (TEST) | P1 | No aplica | M0 | Aprobado | Integración | OBJ-07 | CU-01 | H-PA; F1.1 §5; F1.4 §7 |
| RNF-TEST-004 | Proceso (TEST) | P1 | Relevante | M1 | Aprobado | Integración | OBJ-10 | CU-24 | F1.1 §7, §11 |
| RNF-SEC-004 | Proceso (SEC) | P1 | Relevante | M0 | Aprobado | Integración | OBJ-10 | CU-24 | F1.1 §5; P7 |

### 19.1 Cobertura de los objetivos

| Objetivo | Nombre | Requisitos | P1 | Críticos |
|---|---|---|---|---|
| OBJ-01 | Inteligencia colectiva | 20 | 16 | 0 |
| OBJ-02 | Orquestación multiagente | 36 | 26 | 0 |
| OBJ-03 | Ingeniería de software asistida por IA | 14 | 10 | 2 |
| OBJ-04 | Aprendizaje continuo | 19 | 2 | 1 |
| OBJ-05 | Optimización de tokens | 36 | 17 | 2 |
| OBJ-06 | Optimización de recursos locales | 40 | 20 | 2 |
| OBJ-07 | Memoria persistente | 26 | 11 | 0 |
| OBJ-08 | Especialización mediante Skills | 21 | 5 | 9 |
| OBJ-09 | Automatización controlada | 13 | 7 | 7 |
| OBJ-10 | Seguridad y trazabilidad | 118 | 82 | 56 |
| OBJ-11 | Facilidad de uso | 45 | 21 | 0 |

### 19.2 Cobertura de los casos de uso

| Caso de uso | Requisitos que lo trazan |
|---|---|
| CU-01 | 18: RF-STUDIO-003, RF-PROJ-001, RF-PROJ-002, RF-PROJ-003, RF-PROJ-005, RF-PROJ-016, RF-PROJ-017, RF-MEMORY-001 … |
| CU-02 | 9: RF-STUDIO-001, RF-STUDIO-003, RF-STUDIO-009, RF-PROJ-003, RF-PROJ-004, RF-PROJ-006, RF-PROJ-007, RNF-PERF-001 … |
| CU-03 | 16: RF-STUDIO-004, RF-NEXUS-001, RF-NEXUS-003, RF-NEXUS-004, RF-NEXUS-006, RF-NEXUS-007, RF-NEXUS-019, RF-NEXUS-020 … |
| CU-04 | 29: RF-STUDIO-002, RF-STUDIO-005, RF-CORE-001, RF-CORE-002, RF-CORE-003, RF-CORE-006, RF-CORE-007, RF-CORE-011 … |
| CU-05 | 9: RF-STUDIO-002, RF-STUDIO-005, RF-CORE-002, RF-CORE-003, RF-MODE-001, RF-MODE-003, RF-CORTEX-010, RNF-AVAIL-002 … |
| CU-06 | 12: RF-STUDIO-002, RF-STUDIO-005, RF-PROJ-009, RF-CORE-002, RF-CORE-005, RF-CORE-016, RF-CORE-017, RF-NEXUS-016 … |
| CU-07 | 21: RF-STUDIO-002, RF-STUDIO-005, RF-PROJ-009, RF-PROJ-018, RF-CORE-002, RF-CORE-004, RF-CORE-005, RF-CORE-016 … |
| CU-08 | 13: RF-STUDIO-002, RF-STUDIO-005, RF-PROJ-013, RF-CORE-002, RF-CORE-016, RF-CORE-019, RF-CORE-020, RF-MODE-001 … |
| CU-09 | 24: RF-STUDIO-002, RF-STUDIO-005, RF-CORE-002, RF-CORE-004, RF-CORE-016, RF-CORE-017, RF-CORE-018, RF-CORE-019 … |
| CU-10 | 5: RF-CORE-006, RF-CORE-008, RF-NEXUS-011, RF-TERMINAL-011, RF-SENTINEL-021 |
| CU-11 | 12: RF-STUDIO-010, RF-PROJ-008, RF-PROJ-009, RF-PROJ-010, RF-PROJ-011, RF-PROJ-015, RF-PROJ-018, RF-CORE-012 … |
| CU-12 | 8: RF-STUDIO-007, RF-PROJ-012, RF-CORE-007, RF-CORE-014, RF-MEMORY-004, RF-UX-010, RNF-AVAIL-001, RN-021 |
| CU-13 | 15: RF-TERMINAL-001, RF-TERMINAL-002, RF-TERMINAL-003, RF-TERMINAL-004, RF-TERMINAL-005, RF-TERMINAL-006, RF-TERMINAL-007, RF-TERMINAL-008 … |
| CU-14 | 5: RF-TERMINAL-008, RF-TERMINAL-009, RF-TERMINAL-011, RF-TERMINAL-017, RF-SENTINEL-024 |
| CU-15 | 5: RF-TERMINAL-012, RF-TERMINAL-013, RF-TERMINAL-014, RF-TERMINAL-015, RF-SENTINEL-022 |
| CU-16 | 12: RF-STUDIO-006, RF-CORTEX-013, RF-SKILLS-001, RF-SKILLS-002, RF-SKILLS-003, RF-SKILLS-004, RF-SKILLS-005, RF-SKILLS-008 … |
| CU-17 | 9: RF-STUDIO-006, RF-CORTEX-006, RF-SKILLS-006, RF-SKILLS-007, RF-SKILLS-009, RF-SKILLS-010, RF-SKILLS-011, RF-SKILLS-016 … |
| CU-18 | 13: RF-STUDIO-010, RF-CORTEX-013, RF-MEMORY-007, RF-EVO-001, RF-EVO-002, RF-EVO-003, RF-EVO-006, RF-EVO-007 … |
| CU-19 | 15: RF-PROJ-016, RF-MEMORY-002, RF-MEMORY-003, RF-MEMORY-005, RF-MEMORY-006, RF-MEMORY-007, RF-MEMORY-008, RF-MEMORY-009 … |
| CU-20 | 2: RF-MEMORY-013, RF-MEMORY-014 |
| CU-21 | 7: RF-STUDIO-008, RF-NEXUS-008, RF-MODE-002, RF-CORTEX-009, RF-CORTEX-012, RF-SENTINEL-013, RN-031 |
| CU-22 | 18: RF-STUDIO-011, RF-NEXUS-013, RF-CORTEX-006, RF-CORTEX-010, RF-CORTEX-011, RF-CORTEX-013, RF-CORTEX-014, RF-CORTEX-015 … |
| CU-23 | 13: RF-STUDIO-008, RF-NEXUS-009, RF-NEXUS-020, RF-SENTINEL-004, RF-SENTINEL-006, RF-SENTINEL-007, RF-SENTINEL-008, RF-SENTINEL-019 … |
| CU-24 | 19: RF-SENTINEL-011, RF-SENTINEL-015, RF-SENTINEL-022, RNF-SEC-002, RNF-SEC-006, RNF-PRIV-001, RNF-OBS-001, RNF-OBS-003 … |
| CU-25 | 9: RF-CORE-006, RF-CORE-009, RF-SENTINEL-014, RF-SENTINEL-016, RF-SENTINEL-021, RNF-AVAIL-003, RNF-REC-001, RNF-REC-002 … |
| CU-26 | 8: RF-STUDIO-004, RF-NEXUS-001, RF-NEXUS-002, RF-NEXUS-014, RNF-MOD-001, RNF-MOD-002, RN-007, RN-022 |
| CU-27 | 12: RF-NEXUS-010, RF-NEXUS-018, RF-UX-003, RF-UX-004, RF-UX-005, RF-UX-006, RF-UX-007, RF-UX-008 … |
| CU-28 | 1: RF-CORTEX-002 |
| CU-29 | 15: RF-CORTEX-008, RF-TERMINAL-016, RF-STORAGE-001, RF-STORAGE-002, RF-STORAGE-003, RF-STORAGE-004, RF-STORAGE-005, RF-STORAGE-006 … |
| CU-30 | 10: RF-STUDIO-008, RF-STUDIO-012, RF-UX-001, RF-UX-002, RF-UX-009, RF-UX-012, RF-UX-013, RNF-ACC-001 … |
| CU-31 | 2: RF-PROJ-014, RN-003 |

---

## 20. Riesgos

| ID | Riesgo | Probabilidad | Impacto | Mitigación | Requisitos o decisiones |
|---|---|---|---|---|---|
| R-01 | Cambios frecuentes en los SDK, las CLI o el App Server de los proveedores rompen los adaptadores | Alta | Alto | Contrato neutral, pruebas de contrato, rangos de versiones probadas y aislamiento en adaptadores | RF-NEXUS-002, RF-NEXUS-019 |
| R-02 | Las condiciones de uso de los proveedores restringen la autenticación por suscripción en aplicaciones de terceros | Media | Alto | Solo mecanismos oficiales permitidos, PoC y verificación normativa antes de implementar | DP-02, RF-NEXUS-004, RN-034 |
| R-03 | El consumo de tokens o cuota se multiplica en los modos multiagente | Alta | Medio | Estimación previa, presupuestos, perfiles y overhead medido | RF-MODE-009, RF-CORTEX-009, RF-CORTEX-014 |
| R-04 | Prompt injection a través del repositorio, herramientas, Skills o memoria | Media | Alto | Datos no confiables etiquetados, políticas inmutables y confirmación de acciones sensibles | RF-SENTINEL-009, RF-SENTINEL-019 |
| R-05 | Sin sandbox del sistema operativo para Claude Code en Windows nativo | Cierta | Alto | Políticas, worktrees, aprobación, restricción de herramientas y limitación de capacidades; riesgo residual documentado | RF-SENTINEL-005, RF-SENTINEL-025, sección 15.3 |
| R-06 | El contexto llega a varios proveedores en Fusión o Consejo | Alta | Medio | Transparencia previa, minimización y filtrado | RF-SENTINEL-017, RN-028 |
| R-07 | Presión de RAM: Electron, PostgreSQL, N agentes, terminales y Graphify con unos 14 GB | Alta | Alto | Supervisión, límites dinámicos, cola y reserva del sistema; BM-07 y BM-08 en M1 | RF-SENTINEL-012/013, RNF-RES-002 |
| R-08 | Crecimiento del disco por worktrees, registros y base | Media | Medio | Políticas de almacenamiento y monitoreo | RF-STORAGE-001 a 008, RF-STORAGE-010, RF-STORAGE-011, RN-017 |
| R-09 | node-pty requiere compilación nativa compatible con Electron | Media | Medio | Binarios precompilados; prueba de viabilidad en M1; Build Tools solo si es necesario | DP-04 |
| R-10 | Madurez incierta de la integración de METIS mediante ACP | Media | Medio | PoC en M2; NOUS operable sin METIS | RF-NEXUS-017, DP-03 |
| R-11 | Conocimiento obsoleto o contaminado entre proyectos | Media | Alto | Procedencia, vigencia, aislamiento y promoción explícita | RF-MEMORY-006/008/015 |
| R-12 | Evolution genera propuestas o Skills de baja calidad o dañinas | Media | Alto | Cuarentena, evaluación A/B y aprobación humana | RF-EVO-006, RF-EVO-007, RF-CORTEX-013, RN-006 |
| R-13 | Deliberaciones infinitas o delegación circular | Baja | Medio | Límites y detección de ciclos | RF-CORE-020, RN-019, RN-020 |
| R-14 | Pérdida de trabajo de la usuaria por sobrescrituras o conflictos | Baja | Crítico | Worktrees, comprobaciones previas, registro de intención, verificación por hashes y reconciliación, sin aplicaciones duplicadas | RF-PROJ-008 a 014, RN-003 |
| R-15 | Alcance excesivo para el MVP | Alta | Alto | Entregas incrementales M0 a M3, aprendizaje básico acotado, Graphify y METIS condicionados, y contingencia de desarrollo en M2 que no sustituye el criterio multiproveedor | Sección 24 |
| R-16 | Coste de rendimiento del mapa con N agentes | Media | Medio | Nivel de detalle, limitación de cuadros y pausa fuera de vista | RF-UX-007, RNF-PERF-004 |
| R-17 | Confusión de identidad entre NOUS (producto) y Nous Research (autora de Hermes Agent) | Media | Medio | Atribución clara y evaluación de marca antes de publicar | DP-21, RN-022 |
| R-18 | Cadena de suministro: Skills y dependencias de terceros | Media | Alto | Análisis estático, hashes, lockfile, auditoría y no ejecutar scripts de terceros sin revisión | RF-SKILLS-005/011, RNF-SEC-004, RF-PROJ-018 |
| R-19 | Pérdida de datos por fallo del SSD | Baja | Crítico | Copias verificadas desde M1 con destino externo configurable | RF-MEMORY-013, DP-12 |
| R-20 | Afirmaciones de ahorro sin base | Media | Medio | Política de medición obligatoria | RN-014, RNF-TOK-001 |
| R-21 | Servicio de PostgreSQL detenido | Media | Alto | Detección, modo degradado y mensajes claros | RF-SENTINEL-016, RNF-AVAIL-003 |
| R-22 | Graphify depende de Python y uv | Media | Bajo | Integración opcional y degradable | RF-CORTEX-002, DP-07 |
| R-23 | Los proveedores exponen capacidades y datos de consumo heterogéneos | Cierta | Medio | Capacidades verificadas, "no disponible" explícito y RN-009 | RF-NEXUS-003, RF-CORTEX-011 |
| R-24 | Los agentes del producto heredan la configuración de desarrollo (modos sin aprobación, acceso total, plugins y MCP) | Alta | Alto | Perfiles aislados, suite de verificación del aislamiento, verificación de la configuración efectiva, bloqueo de la capacidad si falla un control fundamental y modo degradado solo para los demás | RF-NEXUS-020, DP-30, RN-016 |
| R-25 | Cancelación no limpia de agentes basados en CLI en Windows | Media | Alto | Terminación verificada del árbol de procesos y prueba en Windows | RF-SENTINEL-021, RNF-REC-003 |
| R-26 | Cambios del App Server de Codex y actualizaciones automáticas de Claude Code | Alta | Medio | Superficie estable, rangos de versiones probadas y suite de contrato | RF-NEXUS-019, RF-NEXUS-016, RF-NEXUS-015 |
| R-27 | El coste del Consejo crece aproximadamente con N² × rondas | Alta | Medio | Estimación previa con confirmación; Eco con N = 2 y una ronda | RF-MODE-009, RF-CORE-020, RF-CORTEX-009 |
| R-28 | RAM con varias sesiones de agentes: cada sesión de Claude Code es un proceso | Alta | Alto | BM-07 y BM-08 en M1, límites de concurrencia y agrupación de adaptadores | RF-SENTINEL-013, DP-25, RNF-RES-002 |
| R-29 | Dependencias en los worktrees: consumo de disco y ejecución de scripts de instalación | Alta | Medio | Instalación bajo demanda desde el lockfile, scripts tratados como código y pruebas primero sobre el resultado elegido | RF-PROJ-018, DP-31 |
| R-30 | Instalación pesada de Hermes Agent e inferencia de pago aparte | Media | Medio | PoC en M2 con medición de huella y coste; integración condicionada | RF-NEXUS-017, DP-03, RN-033 |
| R-31 | TypeScript 7 incompatible con parte del ecosistema y soporte experimental de Electron en Playwright | Media | Medio | TypeScript 6.0.x como línea inicial; verificar la compatibilidad antes de instalar | DP-18, DP-29, RNF-TEST-001 |
| R-32 | Contraste AA difícil de lograr sobre superficies de cristal | Media | Bajo | Verificación de contraste desde M0 | RNF-ACC-001 |
| R-33 | Ambigüedad normativa sobre la integración de Claude con la suscripción | Media | Alto | CLI oficial sin modificar, confirmación normativa antes de M2 y contingencia de desarrollo; sin segundo proveedor, versión parcial | RF-NEXUS-015, DP-02, RN-034 |
| R-34 | Garantías de seguridad sobrestimadas: DPAPI, auditoría encadenada o instrucciones a los agentes | Media | Alto | Limitaciones declaradas y controles verificables | RF-SENTINEL-025, RN-032, sección 15.3 |
| R-35 | Confusión entre el azul hielo de Codex y el acento principal de Arctic Glass | Media | Bajo | Identificación por icono y etiqueta; tokens distintos | RF-UX-003, DP-09 |
| R-36 | No conseguir un segundo proveedor real operativo | Media | Alto | Prioridad de Codex y Claude Code, METIS como vía condicionada, contingencia solo para el desarrollo y versión parcial identificada | Sección 24.4, RN-021, DP-02 |
| R-37 | Las estrategias de Cortex no logran una reducción neta de tokens sin pérdida de calidad | Media | Medio | Protocolo y umbrales previos, línea base, overhead incluido y desactivación por defecto de las estrategias sin beneficio | RNF-TOK-002, RF-CORTEX-013, BM-12 |

---

## 21. Dependencias

### 21.1 Tecnológicas

**Las versiones observadas no son selecciones definitivas.** Se consultaron en el registro npm el 2026-12-08, en solo lectura. Las versiones exactas se fijarán con el lockfile al iniciar la implementación, tras verificar su compatibilidad (DP-18). En esta fase no se ha instalado nada. Desde la versión 1.1, la herramienta de build (DP-29) y las versiones (DP-18) están definidas en la sección 23.

| Componente | Estado en el equipo o versión observada (2026-12-08) | Uso | Observaciones |
|---|---|---|---|
| Node.js | 24.19.0 instalado | Desarrollo y herramientas | Línea 24 (DP-18) |
| npm | 11.17.0 instalado | Gestión de paquetes | — |
| Electron | No instalado. Observado: 45.6.2, con Node 24.23.0; las versiones 43 y 44 también incorporan Node 24.23.0 | Aplicación | Versión estable con soporte vigente al iniciar M0 (DP-18) |
| Herramienta de build | No instalada. Observado: Electron Forge 8.0.1 (complemento de Vite estable; Node.js 22.17.0 o posterior) y electron-vite 6.0.0 | Compilación, pruebas y empaquetado | DP-29: electron-vite y electron-builder (v1.1) |
| React, Vite, Tailwind CSS 4, Motion | No instalados. Observado: 19.3.1, 8.4.2, 4.3.5 y 15.0.2 | Interfaz | Vite compatible con la herramienta de build (DP-18) |
| TypeScript | No instalado. Observado: 7.0.2 (la más reciente) y 6.0.3 | Lenguaje | Línea 6.0.x inicial: typescript-eslint 8.75 solo admite TypeScript inferior a 6.1 (DP-18) |
| Canvas 2D | API de la plataforma | Mapa neuronal | — |
| PostgreSQL 17 | 17.11. Servicio `postgresql-x64-17` en ejecución, con inicio automático, solo en `localhost:5432` y con SCRAM-SHA-256 | Persistencia | DP-01; el 18 portable no se usa |
| Drizzle ORM, Drizzle Kit, `pg`, Zod | No instalados. Observado: 0.45.4, 0.31.11, 8.23.1 y 4.6.7 | Datos y validación | Drizzle sigue en 0.x y puede introducir cambios incompatibles |
| DBeaver | No instalado | Administración manual (opcional) | — |
| Codex CLI y App Server | Codex CLI 0.174.0 instalado; incluye el App Server | Primer adaptador real | DP-02, DP-30 |
| Claude Code CLI | 2.1.340 instalado | Segundo adaptador real | DP-02, DP-30; se actualiza automáticamente (R-26) |
| Claude Agent SDK, Codex SDK | No instalados. Observado: 0.3.337 y 0.174.0 | Alternativas | Solo según DP-02 |
| Hermes Agent (METIS) | No instalado. Su instalador añade Python 3.14, Node, pnpm, ripgrep, FFmpeg y uv | Agente en PoC | DP-03 |
| SDK de ACP | No instalado. Observado: `@agentclientprotocol/sdk` 2.13.2 | PoC de METIS | Solo si la PoC lo requiere |
| xterm.js, node-pty | No instalados. Observado: 6.0.0 y 1.1.0, con binarios win32-x64 y N-API | Terminal | DP-04 |
| Windows ConPTY | Disponible (Windows 11) | Terminal | — |
| Graphify | `graphifyy` 0.9.58 (uv) instalado | Análisis estructural | DP-07 |
| Vitest, Playwright | Playwright CLI 0.1.24 global; bibliotecas no instaladas en el proyecto. Observado: Vitest 5.1.2 y `@playwright/test` 1.65.2, con soporte de Electron experimental | Pruebas | R-31 |
| Git | 2.55.0 | Proyectos y worktrees | `core.longpaths = true` (P5) |
| GitHub | Repositorio `yarijlopez/NOUS`, preparado para distribución pública sin información privada (SC-05) | Remoto | Operaciones remotas bajo aprobación |
| Visual Studio Build Tools | No instalados | Posible compilación de node-pty | Solo si la PoC lo requiere |

### 21.2 Entre módulos

```mermaid
graph LR
  Studio -->|IPC| Core
  Fusion -->|plantilla| Core
  Council -->|plantilla| Core
  Council --> Memory
  Core --> Nexus
  Core --> Cortex
  Core --> Memory
  Cortex --> Memory
  Cortex --> Skills
  Evolution --> Memory
  Evolution --> Cortex
  Evolution --> Skills
  Terminal --> Sentinel
  Nexus --> Sentinel
  Skills --> Sentinel
  Core --> Sentinel
```

Sentinel es transversal. Memory depende solo de PostgreSQL. Fusion y Council se registran como plantillas del motor común de Core.

### 21.3 Externas

- Servicios de inferencia de Anthropic y OpenAI, y el proveedor de METIS, que se paga aparte.
- Conectividad a internet para la inferencia.
- Cuentas o suscripciones válidas de la usuaria con cada proveedor, autenticadas con sus flujos oficiales.

---

## 22. Supuestos

| ID | Supuesto | Consecuencia si no se cumple |
|---|---|---|
| S-01 | Una única usuaria local por instalación (H-PA: "una usuaria") | Habría que revisar la autenticación local y el aislamiento entre usuarios |
| S-02 | El equipo de referencia es representativo: Windows 11 Pro, Ryzen 7 5700U, unos 14 GB de RAM y 156 GB libres | Los benchmarks deberán repetirse en el equipo real |
| S-03 | El servicio local de PostgreSQL 17 es el destino de NOUS. **Verificado en solo lectura en F1.2:** versión 17.11, servicio automático, escucha solo en `localhost:5432` y usa SCRAM-SHA-256. La usuaria autorizará en la implementación la creación de las bases `nous_dev` y `nous_test`, de los roles y de las credenciales (DP-01). El 18 portable permanece intacto | Bloquea M0 hasta crear las bases y los roles |
| S-04 | La usuaria dispone de cuentas válidas con los proveedores de los agentes | Los agentes quedan en `error_autenticacion` |
| S-05 | Cada perfil aislado de agente se autentica con el flujo oficial del proveedor, sin que NOUS gestione sus credenciales (RN-034) | Revisión de RF-NEXUS-004 y DP-02 |
| S-06 | Git está instalado y los proyectos con escritura usan Git | Se aplica RF-PROJ-017 |
| S-07 | Node.js 24.19.0 sirve para el desarrollo. Electron incorpora Node 24.23.0 en las versiones observadas | Ajustes en DP-18 |
| S-08 | Hay conexión a internet para la inferencia; las funciones locales no la requieren | RNF-AVAIL-001 |
| S-09 | Las tipografías del prototipo (Inter, Space Grotesk, JetBrains Mono) pueden empaquetarse según sus licencias o sustituirse por las del sistema | Habría que usar fuentes del sistema |
| S-10 | Las configuraciones de desarrollo (`.claude/`, `.codex/`) no se distribuyen con la aplicación | No aplica |
| S-11 | La usuaria usa suscripciones con cuota limitada y NOUS no dispone de presupuesto de API, salvo que ella lo configure (RN-033) | Revisión de RF-CORTEX-015 |
| S-12 | El uso del App Server de Codex es válido para una aplicación local, personal y no comercial | Si NOUS se distribuyera, habría que revisar *Sign in with ChatGPT* (DP-02) |

---

## 23. Decisiones

Cada decisión tiene una de estas clasificaciones:

| Clasificación | Significado |
|---|---|
| **Definida** | La usuaria la ha tomado. Puede quedar trabajo de implementación, pero no queda nada por decidir |
| **Candidata** | Hay una opción preferida que se confirmará al implementar |
| **Pendiente de prueba de concepto** | Necesita evidencia experimental de una PoC |
| **Pendiente de benchmark** | Necesita una medición en el equipo de referencia |
| **Pendiente de confirmación normativa** | Depende de las condiciones de un proveedor |

Ninguna decisión que necesite evidencia experimental se da por cerrada.

| ID | Decisión | Clasificación | Resolución vigente o dirección | Pendiente para cerrarla | Requisitos afectados |
|---|---|---|---|---|---|
| DP-01 | Preparación de PostgreSQL | **Definida** | Instancia oficial de PostgreSQL 17 con las bases `nous_dev` y `nous_test`. Roles de migración y de ejecución separados por entorno; los de ejecución sin DDL, superusuario, `CREATEDB` ni `CREATEROLE`. Administración con DBeaver; Drizzle ORM y Drizzle Kit. Credenciales fuera de Git y del renderer; ningún proceso de agente las hereda. Los datos de uso cotidiano se separan de los de desarrollo y pruebas, y las pruebas nunca operan sobre datos reales. El 18 portable queda intacto | Validación técnica de `safeStorage` y documentación del límite de DPAPI. Ubicación de los datos de uso cotidiano en ARCHITECTURE.md. Crear bases, roles y credenciales en la implementación, con autorización de la usuaria; no se crean ahora | RF-MEMORY-001, RNF-SEC-005, RF-SENTINEL-001, RF-SENTINEL-023 |
| DP-02 | Autenticación por proveedor | **Pendiente de confirmación normativa** | **Codex:** App Server como candidato principal (stdio, JSON-RPC, superficie estable, cliente identificado como NOUS), solo con la autenticación oficialmente permitida; se evalúan el inicio de sesión con ChatGPT y las condiciones de *Sign in with ChatGPT*; el Codex SDK es la alternativa. **Claude:** CLI oficial sin modificar como prioridad; el Agent SDK con clave de API es una alternativa opcional, y nunca con la suscripción sin respaldo normativo. **METIS:** ACP como candidato de PoC, sin reutilizar credenciales. **Reglas comunes:** sin extraer, copiar, interceptar ni gestionar tokens OAuth; sin `chatgptAuthTokens`; sin facturación adicional ni cambio automático a una API de pago; cuota visible cuando el proveedor la exponga | PoC de Codex antes de M1. PoC de Claude y confirmación normativa antes de M2 | RF-NEXUS-004, RF-NEXUS-015, RF-NEXUS-016, RF-NEXUS-017, RN-033, RN-034 |
| DP-03 | METIS | **Pendiente de prueba de concepto** | Hermes Agent mediante ACP, con PoC en Windows nativo en M2 | Sesión, cancelación y permisos por ACP; huella; coste de la inferencia; licencia verificada en la fuente | RF-NEXUS-017, RN-022 |
| DP-04 | node-pty | **Pendiente de prueba de concepto** | Binarios precompilados: node-pty 1.1.0 incluye win32-x64 y usa N-API | Prueba de viabilidad en M1: PowerShell, CMD y Git Bash en Electron y en la aplicación empaquetada | RF-TERMINAL-001 |
| DP-05 | Ubicación de los worktrees | **Definida** | `%LOCALAPPDATA%\NOUS\worktrees\`, separados por proyecto, ejecución y participante. Nunca se eliminan con cambios pendientes sin una decisión explícita | ADR y prueba de creación y limpieza en M2 | RF-PROJ-009, RF-STORAGE-007 |
| DP-06 | Recuperación de memoria | **Definida** | Búsqueda de texto completo de PostgreSQL primero, configurada para español, con una estrategia para proyectos multilingües. Sin pgvector ni base vectorial externa sin evidencia | Un benchmark con memoria real, solo si se plantea la recuperación semántica | RF-MEMORY-009, RF-MEMORY-010 |
| DP-07 | Graphify | **Pendiente de prueba de concepto** | CLI en un proceso separado, con la salida en los datos de NOUS. PoC en M2 | Tiempo, RAM y comparación A/B de tokens | RF-CORTEX-002 |
| DP-08 | Entrega de Skills de tipo B a cada proveedor | **Pendiente de prueba de concepto** | Posterior al MVP; se reserva el punto de extensión | Prueba por proveedor sin escribir en el repositorio del proyecto | RF-SKILLS-009 |
| DP-09 | Identidad visual y mapa para N agentes | **Definida** | Claude Code en ámbar, Codex en azul hielo y METIS en lavanda `#B5A1FF`. Identificación por color, icono y etiqueta. Estructura para N agentes desde M0; optimización progresiva guiada por benchmarks | Verificación de contraste y BM-04 | RF-UX-003, RF-UX-007 |
| DP-10 | Terminal y monitor de recursos | **Definida** | Panel inferior acoplable y redimensionable, accesible por atajo; indicadores compactos de recursos en la barra superior. Pestañas y varias sesiones previstas; las funciones avanzadas pueden llegar después del MVP | Maqueta navegable antes de M2 | RF-UX-011, RF-STUDIO-011 |
| DP-11 | Objetivos numéricos de rendimiento, recursos y almacenamiento | **Pendiente de benchmark** | Medir en la entrega donde nace cada función; BM-07 y BM-08 al inicio de M1 | Informes BM-01 a BM-12 | RNF-PERF-001, RNF-RES-001, RNF-STOR-001 |
| DP-12 | Exportación y copias de seguridad | **Definida** | Exportaciones en JSON con esquema versionado y Markdown para el conocimiento y las decisiones. Copia completa: PostgreSQL con `pg_dump` en formato personalizado, artefactos y evidencias, configuración no sensible, conocimiento y decisiones, Skills administradas cuando existan, y un manifiesto de archivos, hashes y versiones compatibles. Excluye dependencias regenerables, cachés innecesarias y credenciales. Restauración verificada sin referencias a artefactos inexistentes. Copias manuales antes de depender de datos reales (M1) y programadas en M3. Destino externo configurable | Mecanismo concreto en ARCHITECTURE.md; restauración completa verificada en M1 | RF-MEMORY-012, RF-MEMORY-013 |
| DP-13 | Autoaprobación | **Definida** | Sin autoaprobación de acciones sensibles en el MVP. Las operaciones ordinarias permitidas expresamente por una política verificable no generan solicitudes innecesarias. Esta política del producto es distinta de la configuración de desarrollo de la usuaria | — | RN-002, RF-CORE-012, RF-SENTINEL-004 |
| DP-14 | Lema y README | **Definida** | Se conserva el README actual. El lema oficial es el principal, y la frase de cierre del README puede convivir como lema complementario | — | C-04 |
| DP-15 | Empaquetado de distribución, instalador, firma y actualizaciones | **Pendiente de prueba de concepto** | Posterior al MVP. La herramienta de build se decide aparte (DP-29) | Prueba de empaquetado, firma y actualización antes de distribuir | RNF-PORT-001 |
| DP-16 | Bibliotecas de componentes de interfaz | **Definida** | React, Tailwind 4 y Arctic Glass, sin shadcn/ui de forma automática. Pueden evaluarse primitivas accesibles por separado (RN-025) | Inventario de componentes, si se plantean primitivas | RF-UX-001 |
| DP-17 | Máquina de estados | **Definida** | Implementación propia, tipada, declarativa y verificable. Sin XState inicialmente | ADR y pruebas de todas las transiciones | RF-CORE-006 |
| DP-18 | Versiones | **Definida** (v1.1, SC-02) | Línea verificada en PoC-02 y fijada en el lockfile: Electron 45.7.0 (Node 24.23.0), Node.js 24 para el desarrollo, TypeScript 6.0.3, React 19.3.1, Vite 8.4.2, Tailwind CSS 4.3.5, Zod 4.6.7, Vitest 5.1.2 y Playwright 1.65.2. Las demás dependencias se fijan al adoptarse, tras su verificación (RN-025). Plan de actualización de línea: ARCHITECTURE RA-02. Las versiones de la sección 21 son observaciones | Ninguno | RNF-MAINT-001, RNF-SEC-004 |
| DP-19 | Retención de registros y auditoría | **Definida** | Registros operativos: 30 días como valor inicial configurable. Auditoría: política explícita de retención con metadatos mínimos; se evalúan la compactación y los sellos de corte. Sin secretos almacenados; se respetan las solicitudes de eliminación. La auditoría encadenada no se presenta como inalterable frente a procesos con los mismos privilegios | Evaluar la compactación y los sellos de corte en la implementación (BM-10) | RF-STORAGE-001, RF-SENTINEL-011, RF-PROJ-016 |
| DP-20 | Licencia de NOUS | **Definida** | Privado, sin licencia de distribución por ahora. Se conservan las licencias y atribuciones de las dependencias | Decidir la licencia antes de distribuir | RN-022 |
| DP-21 | Marca frente a Nous Research | **Definida** | METIS sigue siendo el nombre visible. Se evaluará la marca antes de publicar | Búsqueda de marcas antes de publicar | RN-022 |
| DP-22 | Umbral de muestra mínima para enrutar con métricas | **Pendiente de benchmark** | Configurable; se fija con los datos de M3 | Varianza observada | RN-029, RF-CORTEX-010 |
| DP-23 | Correspondencia entre perfiles y modelos o esfuerzo por proveedor | **Pendiente de benchmark** | Tabla por proveedor como configuración, a partir de los modelos que expone cada uno | PoC y benchmark en M1 y M2 | RF-CORTEX-012 |
| DP-24 | Telemetría de los agentes | **Candidata** | Claude Code: `DISABLE_TELEMETRY` y `DISABLE_ERROR_REPORTING` (`CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC` también desactiva actualizaciones y feature flags). Codex: pendiente de documentar | Documentación y tráfico observado en la PoC | RNF-PRIV-001, RF-SENTINEL-023 |
| DP-25 | Concurrencia por defecto | **Pendiente de benchmark** | Valor inicial conservador y provisional | BM-07 y BM-08 | RF-SENTINEL-013 |
| DP-26 | Sintetizador y roles | **Definida** | El sintetizador lo elige la usuaria. NOUS puede sugerir uno, dando prioridad a la independencia, y no añade un agente adicional sin valor suficiente. Los roles del prototipo sirven como plantillas | Prueba del flujo en M2 | RF-FUSION-008, RF-COUNCIL-002 |
| DP-27 | NOUS como servidor MCP | **Pendiente de prueba de concepto** | No para exponer la memoria. Hay que comprobar si las aprobaciones de la CLI de Claude necesitan un servidor MCP interno (`--permission-prompt-tool`) | PoC de Claude | RF-NEXUS-015 |
| DP-28 | Orden de los adaptadores | **Definida** | Codex, después Claude Code y después METIS. Contrato neutral definido antes del primer adaptador; adaptador simulado desde M0; ningún tipo de un proveedor sale de su adaptador | — | RF-NEXUS-002, RF-NEXUS-016, RF-MODE-004 |
| DP-29 | Herramienta de build de Electron | **Definida** (v1.1, SC-01) | electron-vite para compilar y desarrollar; electron-builder para empaquetar para Windows con los fusibles de Electron. Electron Forge 8 con Vite se descartó para M0 (PoC-01; ARCHITECTURE AD-23) | Ninguno | RNF-MOD-001, RNF-SEC-001, RF-TERMINAL-001 |
| DP-30 | Aislamiento de la configuración de los agentes | **Pendiente de prueba de concepto** | Perfiles independientes con mecanismos oficiales: un `CODEX_HOME` y un `CLAUDE_CONFIG_DIR` propios, junto con opciones como `--setting-sources` y `--strict-mcp-config` de Claude Code o `-c` de Codex. Cada perfil se autentica oficialmente, sin copiar credenciales. Se verifica la configuración efectiva antes de cada ejecución real. Antes de habilitar cada adaptador real se supera una suite de verificación con proyectos desechables, archivos señuelo y credenciales ficticias que cubre la configuración global, la del repositorio y la del entorno del proceso, los accesos, la escritura, la ejecución, la red y las rutas alternativas. Las simulaciones validan la lógica, no el aislamiento real. Los controles fundamentales no se omiten por aceptación genérica del riesgo: si no pueden aplicarse, se bloquea la capacidad. Ni el perfil, ni el proceso, ni el worktree son un sandbox del sistema operativo. `--bare` no sirve con la suscripción porque no lee credenciales OAuth | PoC por proveedor con configuraciones señuelo y suite de verificación superada antes de habilitar cada adaptador | RF-NEXUS-020, RF-SENTINEL-023, RF-SENTINEL-025, RN-016 |
| DP-31 | Dependencias en los worktrees | **Definida** | Sin copias indiscriminadas de `node_modules`. Instalación solo cuando haga falta, con lockfiles y versiones fijadas. Los scripts de instalación se tratan como código ejecutable. Se prueba primero el resultado elegido o sintetizado. Se registran las instalaciones y los artefactos. Nunca se elimina trabajo pendiente | Prueba en M2 | RF-PROJ-018, RF-PROJ-011 |

**Resumen:** 31 decisiones. Definida: 16 (DP-01, DP-05, DP-06, DP-09, DP-10, DP-12, DP-13, DP-14, DP-16, DP-17, DP-19, DP-20, DP-21, DP-26, DP-28, DP-31); Candidata: 2 (DP-18, DP-24); Pendiente de prueba de concepto: 8 (DP-03, DP-04, DP-07, DP-08, DP-15, DP-27, DP-29, DP-30); Pendiente de benchmark: 4 (DP-11, DP-22, DP-23, DP-25); Pendiente de confirmación normativa: 1 (DP-02).

---

## 24. Clasificación del MVP

*Distribución aprobada en la Fase 1.4.* El MVP queda definido como **M0 + M1 + M2 + M3** y solo se declara completo con el criterio de aceptación multiproveedor de la sección 24.4. La integración de Codex y Claude Code es prioritaria; METIS permanece en el alcance, condicionado a su PoC. El orden respeta dos criterios:

- el de DP-28: Codex, después Claude Code y después METIS;
- el corte de H-PA: Manual con una ejecución real, después el segundo adaptador y luego Comparar, Fusión, Revisión cruzada, Automático y Consejo.

| Entrega | Objetivo | Contenido principal | Criterio de salida |
|---|---|---|---|
| **M0 · Fundación** | Aplicación segura que abre, registra proyectos y demuestra la colaboración simulada | Electron seguro; PostgreSQL con migraciones; gestión de proyectos; Sentinel básico (IPC, credenciales, CSP, auditoría y redacción de secretos); siete vistas; Arctic Glass; mapa neuronal simulado para N agentes; contrato neutral de Nexus; adaptador simulado; primeras Skills de desarrollo | Recorrido de H-PA (registrar una carpeta, cerrar, volver a abrir y ver el proyecto) y fusión visual simulada en el mapa con tres agentes simulados, identificada como simulación (RN-021) |
| **M1 · Inteligencia** | Una ejecución real, verificable y aislada | Codex como primer adaptador real; modo Manual; Context Engine básico; medición de tokens; presupuestos; historial; cancelación con terminación del árbol de procesos; configuración aislada y entorno mínimo de los agentes; copias manuales verificables; BM-07 y BM-08; pruebas de viabilidad de Claude Code y node-pty | Ejecución Manual real con Codex en configuración aislada verificada, cancelación sin procesos huérfanos, consumo registrado y una copia restaurada con éxito |
| **M2 · Colectivo** | Dos o más agentes colaborando | Claude Code, condicionado a su autenticación y seguridad verificadas; Comparar; Fusión; Terminal integrada; worktrees y diffs con aprobación; dependencias en los worktrees; contexto selectivo; contexto diferencial cuando el proveedor lo soporte; evaluaciones A/B; PoC de Graphify; PoC de METIS | Comparar y Fusión reales entre al menos dos proveedores distintos, con aplicación aprobada de cambios. Si falta el segundo proveedor, el desarrollo continúa con la contingencia de la sección 24.2 y M2 queda abierta como entrega parcial |
| **M3 · Evolución** | Los seis modos operativos y el aprendizaje básico (cierre del MVP) | Automático; Revisión cruzada; Consejo; memoria de conocimiento y de decisiones; aprendizaje continuo básico; recuperación verificada de conocimiento; Graphify si su PoC demuestra utilidad; METIS si su PoC es satisfactoria; copias programadas; pruebas integrales | Criterio de aceptación del MVP multiproveedor (sección 24.4). Si no se cumple, la entrega se identifica como versión parcial o de desarrollo y el MVP no se declara completo |
| **PM · Posterior al MVP** | Aprendizaje y especialización avanzados | Ver la sección 25 | — |

### 24.1 Aprendizaje continuo básico en M3

Se limita a:

- registrar las ejecuciones verificadas (RF-EVO-001, RN-012);
- proponer procedimientos (RF-EVO-003);
- proponer invalidar el conocimiento contradicho o con fuentes cambiadas (RF-EVO-011);
- aprobar siempre cada propuesta (RN-006) y evaluarla con el arnés A/B (RF-CORTEX-013).

Evolution solo genera propuestas.

### 24.2 Contingencia de desarrollo en M2

Si el segundo proveedor real no puede integrarse todavía por motivos de autenticación, normativos o de seguridad, el desarrollo de los modos multiagente continúa:

- con adaptadores simulados;
- o con configuraciones diferenciadas del mismo proveedor.

Estas alternativas sirven para avanzar en el desarrollo y validar los contratos, la lógica de los modos y la interfaz. Se identifican como tales en la interfaz, el historial y las métricas, y nunca se presentan como una integración real con varios proveedores (RN-021).

**La contingencia no sustituye el criterio de aceptación de la sección 24.4.** Mientras se aplique, M2 y M3 no se cierran como completas y el producto se identifica como versión parcial o de desarrollo. Aplicar la contingencia es decisión de la usuaria, y la integración de un segundo proveedor real sigue siendo prioritaria.

### 24.3 Distribución por entrega

| Grupo | M0 | M1 | M2 | M3 | PM | Total |
|---|---|---|---|---|---|---|
| Studio | 8 | 2 | 1 | 1 | 0 | 12 |
| UX | 12 | 1 | 1 | 0 | 0 | 14 |
| Proyectos | 5 | 2 | 10 | 1 | 0 | 18 |
| Core | 1 | 12 | 6 | 1 | 0 | 20 |
| Nexus | 2 | 15 | 2 | 1 | 0 | 20 |
| Modos | 1 | 1 | 4 | 3 | 0 | 9 |
| Cortex | 0 | 4 | 5 | 4 | 2 | 15 |
| Fusion | 0 | 0 | 4 | 0 | 0 | 4 |
| Council | 0 | 0 | 0 | 6 | 0 | 6 |
| Memory | 2 | 3 | 0 | 10 | 0 | 15 |
| Evolution | 0 | 0 | 0 | 3 | 3 | 6 |
| Skills | 2 | 0 | 0 | 2 | 10 | 14 |
| Terminal | 0 | 0 | 13 | 2 | 3 | 18 |
| Sentinel | 7 | 15 | 1 | 0 | 0 | 23 |
| Almacenamiento | 2 | 1 | 4 | 3 | 0 | 10 |
| RNF | 22 | 8 | 5 | 2 | 1 | 38 |
| Proceso | 8 | 1 | 0 | 0 | 0 | 9 |
| RN (vigencia) | 11 | 12 | 4 | 6 | 1 | 34 |
| **Total** | **83** | **77** | **60** | **45** | **20** | **285** |
| *De ellos, P1* | 52 | 55 | 37 | 14 | 0 | 158 |

Requisitos condicionados a una PoC o a una verificación: RF-NEXUS-015 (M2 (cond.)), RF-NEXUS-017 (M3 (cond.)), RF-CORTEX-002 (M3 (cond.)), RF-CORTEX-003 (M2 (cond.)).

### 24.4 Criterio de aceptación del MVP multiproveedor

El MVP multiproveedor de NOUS solo se declara completo si se cumplen todas estas condiciones:

1. **Al menos dos proveedores de IA diferentes, reales y operativos.** La prioridad es Codex y Claude Code; METIS se incorpora si supera su PoC.
2. **Integración mediante mecanismos oficialmente permitidos** (DP-02, RN-034), con la suite de verificación del aislamiento superada para cada adaptador (RF-NEXUS-020).
3. **Colaboración efectiva entre proveedores:** Comparar, Fusión, Revisión cruzada y Consejo ejecutados con participantes de proveedores distintos, y Automático eligiendo entre ellos.
4. **Verificación de los seis modos** según las secciones 13.4 y 13.6.
5. **Cumplimiento de las políticas de seguridad:** todos los requisitos de criticidad *Crítica* del MVP y las reglas de negocio vigentes.
6. **Resultados y evidencias verificables** de cada verificación, sin ejecuciones simuladas ni de configuraciones diferenciadas de un mismo proveedor (RN-021).

Los agentes simulados y las configuraciones diferenciadas de un mismo proveedor sirven para continuar el desarrollo y validar contratos, pero no permiten declarar completo el MVP multiproveedor. **Si no se consigue integrar un segundo proveedor, el producto se identifica como versión parcial o de desarrollo**, aunque el resto de sus funciones esté completo.

---

## 25. Funcionalidades posteriores al MVP

1. **Aprendizaje avanzado:** errores recurrentes y propuestas de Skills (RF-EVO-002, RF-EVO-006 y RF-EVO-007).
2. **Registro operativo completo de Skills administradas (tipo B):**
   - instalación en cuarentena, análisis estático, compatibilidad, dependencias y permisos;
   - activación, versiones, integridad, licencias y revocación (RF-SKILLS-004 a 012 y RF-SKILLS-016);
   - evaluación por Skill (ampliación de RF-CORTEX-013).
3. **Terminal avanzada:** paneles divididos (RF-TERMINAL-004), marcas y bloques de comando (RF-TERMINAL-010) y restauración de la disposición (RF-TERMINAL-018).
4. **Recuperación semántica avanzada** (DP-06), compresión de conversaciones (RF-CORTEX-004) y carga selectiva de Skills medida (RF-CORTEX-006).
5. **Nuevos proveedores** mediante el contrato de Nexus (RF-NEXUS-014).
6. **Compatibilidad con macOS y Linux** (RNF-PORT-002 prepara el camino).
7. **Empaquetado de distribución, firma y actualizaciones** (DP-15).
8. **Optimizaciones justificadas por benchmarks:** particionado de PostgreSQL y desglose del almacenamiento por proyecto (ampliación de RF-STORAGE-008).
9. **Comodidades operativas:**
   - reordenación de la cola (RF-CORE-013);
   - paquete de diagnóstico (RNF-OBS-003);
   - sugerencia proactiva de soluciones (ampliación de RF-CORTEX-005).
10. **Autoaprobación por políticas** de operaciones de bajo riesgo (DP-13) y **NOUS como servidor MCP** (DP-27), solo si se deciden.
11. **METIS**, si su PoC no se completa dentro de M3.

---

## 26. Proceso de desarrollo

Esta sección reúne los requisitos que gobiernan cómo se desarrolla NOUS, no lo que hace el producto. Se verifican en cada entrega mediante la definición de terminado (sección 18.2), y sus identificadores se conservan (sección 1).

### 26.1 Reglas del proceso

1. **Permisos de desarrollo frente a permisos del producto** (RN-016, sección 15.5).
   - La configuración de Claude Code y Codex con la que la usuaria desarrolla NOUS no define ni limita las políticas del producto, y este documento no la modifica.
   - Esa configuración incluye los modos de ejecución autónoma, la lista `ask` vacía y las reglas `deny`.
2. **claude-council.** El plugin permanece desactivado solo en NOUS (sección 2.7) y no forma parte del producto (RN-015).
3. **Skills de desarrollo** (tipo A): RF-SKILLS-015. No se ejecutan scripts de Skills de terceros sin revisión.
4. **Decisiones.** Se cierran con una ADR (RNF-MAINT-002), y los requisitos cambian según la política de la sección 1.
5. **Originales.** Los cuatro archivos originales no se modifican (RN-030).
6. **Dependencias.**
   - Solo tecnologías aprobadas o verificadas (RN-025).
   - Fijadas con lockfile y auditadas (RNF-SEC-004).
   - Las versiones de la sección 21 son observaciones (DP-18).
7. **Escaneo de secretos.** La integración continua escanea secretos en el repositorio y los artefactos (RNF-SEC-002).

### 26.2 Requisitos del proceso

#### RNF-MAINT-001 · Calidad estática del código
- **Descripción:** El código usa TypeScript en modo estricto, lint y formato automáticos, y no admite `any` implícito ni errores de tipos en la rama principal.
- **Justificación:** Mantenibilidad (F1.1 §11); TypeScript estricto según H-PA.
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §5, §11; H-PA
- **Dependencias:** Ninguna
- **Trazabilidad:** OBJ-10 · CU-24
- **Criterios de aceptación:**
  1. El pipeline falla si hay errores de tipos o de lint.

#### RNF-MAINT-002 · Decisiones documentadas y trazables
- **Descripción:** Las decisiones técnicas se documentan como ADR y referencian los requisitos afectados. Los cambios de requisitos siguen la política de la sección 1.
- **Justificación:** Mantenibilidad y trazabilidad.
- **Prioridad:** P2 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Inspección
- **Fuente:** Analista; F1.1 §13
- **Dependencias:** Ninguna
- **Trazabilidad:** OBJ-10 · CU-24
- **Cambio en v0.2:** Aprobado (F1.2); pasa a la sección de proceso.
- **Criterios de aceptación:**
  1. Cada decisión de la sección 23 que se cierre tiene una ADR enlazada.

#### RNF-QUAL-001 · Requisitos P1 con prueba automatizada
- **Descripción:** Todo requisito P1 cuyo método de verificación sea Unitaria, Integración o E2E tiene al menos una prueba automatizada que lo referencia por su identificador.
- **Justificación:** Calidad verificable sin fijar un porcentaje arbitrario de cobertura.
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Inspección
- **Fuente:** F1.1 §11, §13
- **Dependencias:** Ninguna
- **Trazabilidad:** OBJ-10 · CU-24
- **Cambio en v0.2:** Aprobado (F1.2) tras recalibrar las prioridades; pasa a la sección de proceso.
- **Criterios de aceptación:**
  1. Un informe automático lista los requisitos P1 sin prueba asociada; para cerrar una entrega, la lista debe estar vacía.

#### RNF-QUAL-002 · Revisión antes de integrar
- **Descripción:** Todo cambio pasa la integración continua obligatoria (tipos, lint, pruebas y seguridad) y, además, una revisión cruzada por un agente distinto del autor o una revisión de la usuaria, antes de integrarse en `main`.
- **Justificación:** Calidad del código (F1.1 §11).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Inspección
- **Fuente:** F1.1 §11
- **Dependencias:** RNF-MAINT-001
- **Trazabilidad:** OBJ-10 · CU-08
- **Cambio en v0.2:** Modificado (F1.2): CI más revisión cruzada o de la usuaria; pasa a la sección de proceso.
- **Criterios de aceptación:**
  1. Ningún commit en `main` carece de una ejecución de CI superada y de evidencia de revisión cruzada o de la usuaria.

#### RNF-TEST-001 · Estrategia de pruebas
- **Descripción:** Vitest se usa para las pruebas unitarias y de integración, y Playwright para las E2E de la aplicación Electron, incluida la comparación visual.
- **Justificación:** Tecnologías aprobadas (F1.1 §5) y capacidad de pruebas (F1.1 §11).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §5, §11; H-PA
- **Dependencias:** Ninguna
- **Trazabilidad:** OBJ-10 · CU-24
- **Criterios de aceptación:**
  1. Existe al menos una prueba de arranque de la aplicación que pasa en CI y en el equipo de referencia.

#### RNF-TEST-002 · Proveedores simulados en CI
- **Descripción:** Las pruebas automatizadas usan el agente simulado o respuestas grabadas, sin consumir tokens. Las pruebas con proveedores reales son opcionales y se ejecutan manualmente.
- **Justificación:** Capacidad de pruebas y control de costes.
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Inspección
- **Fuente:** F1.1 §11
- **Dependencias:** RF-NEXUS-018
- **Trazabilidad:** OBJ-05, OBJ-10 · CU-24
- **Criterios de aceptación:**
  1. La suite de CI se completa sin credenciales de proveedores.

#### RNF-TEST-003 · Pruebas de migraciones
- **Descripción:** Las migraciones se prueban sobre una base nueva y sobre una base de la versión anterior con datos. Se verifican la prevención de duplicados y la persistencia tras reconectar. Se ejecutan solo contra `nous_test` o bases temporales, nunca contra datos de uso cotidiano (RF-MEMORY-001).
- **Justificación:** Persistencia fiable (H-PA).
- **Prioridad:** P1 · **Criticidad:** No aplica · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** H-PA; F1.1 §5; F1.4 §7
- **Dependencias:** RF-MEMORY-001
- **Trazabilidad:** OBJ-07 · CU-01
- **Cambio en v1.0:** Las pruebas de migración nunca operan sobre datos reales (F1.4 §7).
- **Criterios de aceptación:**
  1. Las pruebas de migración pasan en CI contra PostgreSQL 17.
  2. Con un destino que no es de pruebas, la suite de migraciones se detiene antes de ejecutar ninguna migración.

#### RNF-TEST-004 · Pruebas de seguridad
- **Descripción:** Hay pruebas automatizadas de:
  - validación de IPC con entradas malformadas;
  - salida de rutas del proyecto;
  - inyección de instrucciones;
  - políticas;
  - redacción de secretos.
- **Justificación:** Seguridad verificable (F1.1 §11).
- **Prioridad:** P1 · **Criticidad:** Relevante · **Entrega:** M1 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §7, §11
- **Dependencias:** RF-SENTINEL-009
- **Trazabilidad:** OBJ-10 · CU-24
- **Criterios de aceptación:**
  1. La suite de seguridad pasa en CI y su cobertura de casos se revisa en cada entrega.

#### RNF-SEC-004 · Gestión de dependencias
- **Descripción:** Las dependencias se fijan mediante lockfile y se auditan en busca de vulnerabilidades en CI. Las dependencias nuevas requieren justificación y se ajustan a las tecnologías aprobadas (RN-025).
- **Justificación:** Reduce el riesgo de la cadena de suministro (R-18).
- **Prioridad:** P1 · **Criticidad:** Relevante · **Entrega:** M0 · **Estado:** Aprobado · **Verificación:** Integración
- **Fuente:** F1.1 §5; P7
- **Dependencias:** Ninguna
- **Trazabilidad:** OBJ-10 · CU-24
- **Criterios de aceptación:**
  1. El pipeline falla si hay vulnerabilidades de severidad alta sin una excepción documentada.

---

## Anexo A. Resultado de la auditoría del documento (v1.0)

| Comprobación | Resultado | Detalle |
|---|---|---|
| Identificadores únicos | ✅ Conforme | 285 requisitos y reglas; 170 identificadores auxiliares |
| Campos obligatorios completos | ✅ Conforme | Descripción, justificación, los cinco campos de clasificación, fuente, dependencias, trazabilidad y criterios en cada requisito |
| Valores de clasificación válidos | ✅ Conforme | Prioridad, criticidad, entrega, estado y verificación dentro de los dominios de la sección 2.3 |
| Reglas de negocio como invariantes | ✅ Conforme | 34 reglas sin prioridad, con vigencia y requisitos que las implementan |
| Prioridad máxima P2 después del MVP | ✅ Conforme | 0 requisitos PM con P1 |
| Requisitos en estado *Propuesto* | ✅ Conforme | 0 (en la v0.1: 31) |
| Referencias cruzadas resueltas | ✅ Conforme | 482 identificadores referenciados, incluidos los de rangos y listas abreviadas; 0 sin definir |
| Rangos y listas abreviadas | ✅ Conforme | Todos los identificadores de los rangos existen |
| Identificadores consolidados citados solo donde corresponde | ✅ Conforme | Solo en los campos *Absorbe*, *Cambio en v0.2* y *Cambio en v1.0* y en los anexos B y C; 0 apariciones fuera de ellos |
| Conservación de los identificadores de la v0.1 | ✅ Conforme | 296 identificadores en la v0.1: 269 vigentes y 27 consolidados con su absorbente declarado (anexo B). Ninguno eliminado sin trazabilidad |
| Ciclos de dependencias | ✅ Conforme | 0 ciclos |
| Dependencias hacia entregas posteriores | ✅ Conforme | 0 en la v0.2 (25 en la v0.1). Las capacidades posteriores se declaran como *Ampliación* |
| Las 25 dependencias invertidas de la v0.1 | ✅ Conforme | 25 de 25 resueltas (anexo C) |
| Coherencia de las ampliaciones | ✅ Conforme | Cada ampliación es posterior a la entrega del requisito y solo cita requisitos disponibles en esa entrega |
| Dependencias de requisitos condicionados | ✅ Conforme | 0 requisitos no condicionados dependen de uno condicionado |
| Cobertura de módulos (15 grupos funcionales) | ✅ Conforme | Studio 12, UX 14, Proyectos 18, Core 20, Nexus 20, Modos 9, Cortex 15, Fusion 4, Council 6, Memory 15, Evolution 6, Skills 14, Terminal 18, Sentinel 23, Almacenamiento 10 |
| Cobertura de los seis modos | ✅ Conforme | RF-MODE-003 a 008, secciones 13.4.1 a 13.4.6, primitivas RF-CORE-016 a 021 y composición de la sección 13.6 |
| Extensibilidad a N agentes | ✅ Conforme | RN-007 en M0, RF-MODE-001 en M0, RF-NEXUS-002 en M0, RF-UX-007 en M0, RNF-MOD-002 en M1, RF-NEXUS-018 en M0. Menciones de 'dos/ambos agentes': 4, solo en contradicciones históricas o mínimos de participantes |
| Cobertura de seguridad (F1.3 §9) | ✅ Conforme | 13 temas cubiertos; detalle a continuación |
| Requisitos de criticidad *Crítica* verificables | ✅ Conforme | 58 requisitos críticos, todos con criterios numerados y método de verificación |
| Títulos duplicados | ✅ Conforme | 0 |
| Pares de descripciones similares (Jaccard ≥ 0,45) | ✅ Conforme | Pares detectados: 0. Ninguno |
| Términos ambiguos en criterios | ✅ Conforme | 0 coincidencias |
| Trazabilidad a objetivos | ✅ Conforme | 11 objetivos; sin cubrir: ninguno |
| Trazabilidad a casos de uso | ✅ Conforme | 31 casos de uso; sin trazar: ninguno |
| Criterios de aceptación | ✅ Conforme | 512 criterios numerados |
| Terminología histórica (NOETRA, POLYCORE, SQLite) | ✅ Conforme | 10 líneas, todas en fuentes, contradicciones, exclusiones o reglas |
| Integridad de los cuatro originales | ✅ Conforme | SHA-256 de la sección 2.4 calculados al ensamblar e idénticos a los registrados en la v0.1 |
| Correcciones de la Fase 1.4 | ✅ Conforme | Criterio multiproveedor (24.4), RNF-TOK-002 P1 en M3, interrupción desde los 5 estados activos (13.1), sin promesa de atomicidad, RF-STUDIO-008 corregido y los 17 casos de la sección 18.4 cubiertos |
| Decisiones clasificadas | ✅ Conforme | 31 decisiones: Definida 16, Candidata 2, Pendiente de prueba de concepto 8, Pendiente de benchmark 4, Pendiente de confirmación normativa 1 |

**Cobertura de seguridad**

| Tema (F1.3 §9) | Requisitos |
|---|---|
| Aislamiento de configuración | RF-NEXUS-020, RN-016 |
| Entorno mínimo de los procesos de agentes | RF-SENTINEL-023 |
| Protección de credenciales | RF-SENTINEL-001, RN-034, RNF-SEC-005 |
| Cancelación segura de árboles de procesos en Windows | RF-SENTINEL-021, RNF-REC-003 |
| Separación entre terminal personal y agentes | RF-TERMINAL-008, RF-TERMINAL-017, RN-010 |
| Protección del historial y los perfiles de los shells | RF-SENTINEL-024 |
| Transparencia de los datos enviados | RF-SENTINEL-017, RN-028 |
| Límites de concurrencia | RF-SENTINEL-013, RF-CORE-013 |
| Control de gasto y cuota | RF-CORTEX-009, RF-CORTEX-015, RF-MODE-009, RN-031, RN-033 |
| Protección frente a Skills no confiables | RF-SKILLS-004, RF-SKILLS-005, RF-SKILLS-009, RN-005, RN-006 |
| Evolution no altera las políticas de Sentinel | RF-SENTINEL-019, RN-011 |
| Declaración explícita de limitaciones técnicas | RF-SENTINEL-025, RN-032, RF-SENTINEL-001, RF-SENTINEL-011 |
| Separación entre permisos de desarrollo y del producto | RN-016, RF-SENTINEL-004 |

**Distribución por estado de definición:** Aprobado: 259, Pendiente de benchmark: 18, Sujeto a PoC: 8.

**Distribución por prioridad:** No aplica (invariante): 34, P1: 158, P2: 84, P3: 8, P4: 1.

**Distribución por criticidad:** Crítica: 58, No aplica: 163, Relevante: 64.

**Reglas con requisitos implementadores en entregas posteriores (17 casos, sección 18.4).** La regla rige desde su vigencia: la acción que protege no existe o permanece deshabilitada hasta que llega su implementación completa: RN-002 (M1) ← RF-PROJ-010 (M2); RN-003 (M1) ← RF-PROJ-008 (M2); RN-003 (M1) ← RF-PROJ-014 (M2); RN-006 (M3) ← RF-SKILLS-009 (PM); RN-014 (M1) ← RNF-TOK-001 (M2); RN-015 (M1) ← RF-COUNCIL-001 (M3); RN-016 (M0) ← RF-NEXUS-020 (M1); RN-016 (M0) ← RF-SENTINEL-023 (M1); RN-016 (M0) ← RF-SENTINEL-025 (M1); RN-017 (M0) ← RF-STORAGE-003 (M3); RN-017 (M0) ← RF-STORAGE-007 (M2); RN-017 (M0) ← RF-STORAGE-011 (M2); RN-017 (M0) ← RF-MEMORY-016 (M3); RN-019 (M2) ← RF-COUNCIL-003 (M3); RN-022 (M0) ← RF-NEXUS-017 (M3); RN-032 (M0) ← RF-SENTINEL-025 (M1); RN-032 (M0) ← RF-NEXUS-009 (M1).

La versión 1.0 queda **aprobada y congelada** por decisión expresa de la usuaria (Fase 1.4). El congelamiento no implica que las pruebas de concepto, los benchmarks ni las confirmaciones normativas pendientes se hayan superado.

---

## Anexo B. Identificadores consolidados

Los 27 identificadores de la v0.1 que se consolidan en la v0.2 no se reutilizan (sección 1). Cada absorbente los cita en su campo *Absorbe* y conserva su contenido como descripción, criterio o ampliación.

| ID v0.1 | Nombre en la v0.1 | Entrega en la v0.1 | Absorbido por | Contenido conservado |
|---|---|---|---|---|
| RNF-OBS-002 | Métricas internas | M2 | RF-STUDIO-011 | Métricas internas dentro de la aplicación (ampliación M2 del absorbente) |
| RF-CORTEX-016 | Inspección del contexto | M2 | RF-SENTINEL-017 | Inspección del contexto antes y después del envío |
| RF-STORAGE-013 | Informe de uso de almacenamiento | M3 | RF-STORAGE-008 | Informe de uso por categoría; el desglose por proyecto pasa a PM |
| RNF-PRIV-004 | Eliminación a petición | M3 | RF-PROJ-016 | Eliminación a petición con metadatos mínimos en la auditoría (ampliación M3) |
| RNF-PRIV-002 | Minimización y transparencia de los datos enviados | M1 | RF-SENTINEL-017 | Minimización y registro consultable de lo enviado |
| RF-EVO-012 | Sin reentrenamiento de modelos | PM | RN-011 | Prohibición de reentrenar o ajustar modelos |
| RF-COUNCIL-009 | Independencia del plugin claude-council | M3 | RN-015 | Independencia del plugin claude-council |
| RF-SENTINEL-018 | Separación entre permisos de desarrollo y políticas de ejecución | M0 | RN-016 | Separación entre permisos de desarrollo y políticas del producto |
| RF-STORAGE-012 | Protección en las políticas de eliminación | M0 | RN-017 | Protección de trabajo pendiente, información fijada y auditoría |
| RF-EVO-009 | Aprobación humana obligatoria | PM | RN-006 | Aprobación humana obligatoria de toda propuesta de Evolution |
| RF-SENTINEL-010 | Revisión de Skills | PM | RF-SKILLS-009 | Revisión completa antes de activar una Skill |
| RF-EVO-004 | Reutilización de soluciones | PM | RF-CORTEX-005 | Sugerencia de soluciones vigentes con procedencia (ampliación PM) |
| RF-EVO-008 | Evaluaciones comparativas | PM | RF-CORTEX-013 | Evaluación A/B de las propuestas en un arnés único |
| RF-SKILLS-013 | Evaluaciones de Skills | PM | RF-CORTEX-013 | Suite de evaluación por Skill administrada (ampliación PM) |
| RF-EVO-010 | Restauración de versiones | PM | RF-MEMORY-007, RF-SKILLS-010 | Restauración auditada de versiones de conocimiento y de Skills |
| RF-EVO-005 | Evaluación histórica de agentes | PM | RF-CORTEX-010 | Métricas históricas por agente con tamaño de muestra |
| RF-SKILLS-014 | Métricas de Skills | PM | RF-CORTEX-006 | Métricas de exposición, carga y tokens de cada Skill |
| RF-MEMORY-011 | Políticas de retención | M3 | RF-STORAGE-003 | Retención programada por categoría con informe auditado |
| RF-STORAGE-009 | Copias de seguridad verificables | M3 | RF-MEMORY-013 | Verificación de copias mediante restauración de prueba |
| RF-MODE-010 | Trazabilidad por modo | M1 | RF-CORE-014 | Trazabilidad por modo: rondas, transiciones y artefactos intercambiados |
| RF-FUSION-001 | Propuestas independientes | M2 | RF-CORE-017 | Propuestas independientes y aisladas |
| RF-FUSION-007 | Control de duplicación de contexto | M2 | RF-CORE-017 | Contexto base preparado una sola vez |
| RF-FUSION-002 | Intercambio selectivo de conocimiento | M2 | RF-CORE-018 | Intercambio de artefactos estructurados en lugar de transcripciones |
| RF-FUSION-005 | Síntesis con atribución | M2 | RF-CORE-021 | Síntesis con atribución navegable |
| RF-COUNCIL-004 | Revisión cruzada de posiciones | M3 | RF-CORE-019 | Evaluación cruzada de posiciones; el reparto de posiciones pasa a RF-CORE-018 |
| RF-COUNCIL-007 | Condiciones de parada | M3 | RF-CORE-020 | Condiciones de parada de la deliberación |
| RF-CORE-010 | Límites de delegación y ciclos | M2 | RF-CORE-020 | Límites de profundidad y prohibición de delegación circular |

---

## Anexo C. Corrección de las dependencias hacia entregas posteriores

La v0.1 contenía 25 dependencias de un requisito hacia otro planificado para una entrega posterior. La tabla indica cómo se resolvió cada una. Los identificadores consolidados se citan con su número de la v0.1.

| # | Requisito | Dependía de | Entregas en la v0.1 | Corrección | En la v0.2 | Estado |
|---|---|---|---|---|---|---|
| 1 | RF-STUDIO-002 | RF-MODE-001 | M0 → M1 | RF-MODE-001 pasa a M0 (RN-007 vigente desde M0) | RF-STUDIO-002 (M0) → RF-MODE-001 (M0) | ✅ Resuelta |
| 2 | RF-STUDIO-002 | RF-CORE-006 | M0 → M1 | RF-CORE-006 pasa a M0 y depende de RF-MEMORY-001 | RF-STUDIO-002 (M0) → RF-CORE-006 (M0) | ✅ Resuelta |
| 3 | RF-STUDIO-003 | RF-PROJ-016 | M0 → M2 | RF-PROJ-016 pasa a M0 como desregistro simple; exportar y eliminar quedan como ampliación M3 | RF-STUDIO-003 (M0) → RF-PROJ-016 (M0) | ✅ Resuelta |
| 4 | RF-STUDIO-005 | RF-MODE-001 | M0 → M1 | Resuelta al pasar RF-MODE-001 a M0 | RF-STUDIO-005 (M0) → RF-MODE-001 (M0) | ✅ Resuelta |
| 5 | RF-STUDIO-008 | RF-SENTINEL-019 | M0 → M1 | Depende de RF-SENTINEL-011; la edición de políticas queda como ampliación M1 | RF-STUDIO-008 (M0) → RF-SENTINEL-019 (M1) | ✅ Resuelta |
| 6 | RF-STUDIO-011 | RF-SENTINEL-012 | M0 → M2 | Indicadores escalonados: PostgreSQL en M0; proveedores y recursos como ampliación M1 (RF-SENTINEL-012 pasa a M1) | RF-STUDIO-011 (M0) → RF-SENTINEL-012 (M1) | ✅ Resuelta |
| 7 | RF-STUDIO-011 | RF-SENTINEL-016 | M0 → M1 | Convertida en ampliación M1 | RF-STUDIO-011 (M0) → RF-SENTINEL-016 (M1) | ✅ Resuelta |
| 8 | RF-PROJ-012 | RF-STORAGE-005 | M1 → M2 | RF-STORAGE-005 pasa a M1 | RF-PROJ-012 (M1) → RF-STORAGE-005 (M1) | ✅ Resuelta |
| 9 | RF-PROJ-016 | RF-MEMORY-011 | M2 → M3 | Desregistro simple en M0; la retención (ahora RF-STORAGE-003) queda como ampliación M3 | RF-PROJ-016 (M0) → RF-STORAGE-003 (M3) | ✅ Resuelta |
| 10 | RF-PROJ-016 | RF-MEMORY-012 | M2 → M3 | La exportación queda como ampliación M3 | RF-PROJ-016 (M0) → RF-MEMORY-012 (M3) | ✅ Resuelta |
| 11 | RF-CORE-001 | RF-CORTEX-012 | M1 → M2 | Depende de RF-CORTEX-009 (ahora M1); los perfiles quedan como ampliación M2 | RF-CORE-001 (M1) → RF-CORTEX-012 (M2) | ✅ Resuelta |
| 12 | RF-CORE-008 | RF-TERMINAL-011 | M1 → M2 | Depende de RF-NEXUS-011 y del nuevo RF-SENTINEL-021 (M1); las pseudoconsolas quedan como ampliación M2 | RF-CORE-008 (M1) → RF-TERMINAL-011 (M2) | ✅ Resuelta |
| 13 | RF-NEXUS-018 | RF-NEXUS-002 | M0 → M1 | RF-NEXUS-002 pasa a M0 | RF-NEXUS-018 (M0) → RF-NEXUS-002 (M0) | ✅ Resuelta |
| 14 | RF-CORTEX-001 | RF-MEMORY-009 | M1 → M3 | Depende solo de RF-PROJ-004; la memoria queda como ampliación M3 | RF-CORTEX-001 (M1) → RF-MEMORY-009 (M3) | ✅ Resuelta |
| 15 | RF-FUSION-002 | RF-CORTEX-007 | M2 → M3 | RF-CORTEX-007 pasa a M2; RF-FUSION-002 se consolida en RF-CORE-018 | RF-CORE-018 (M2) → RF-CORTEX-007 (M2) | ✅ Resuelta |
| 16 | RF-FUSION-007 | RF-CORTEX-008 | M2 → M3 | Contexto base reutilizado dentro de la ejecución (RF-CORE-017); la caché queda como ampliación M3 | RF-CORE-017 (M2) → RF-CORTEX-008 (M3) | ✅ Resuelta |
| 17 | RF-TERMINAL-012 | RF-TERMINAL-010 | M2 → M3 | Selección de texto en M2; los bloques de comando quedan como ampliación PM (RF-TERMINAL-010 pasa a PM) | RF-TERMINAL-012 (M2) → RF-TERMINAL-010 (PM) | ✅ Resuelta |
| 18 | RF-TERMINAL-016 | RF-STORAGE-003 | M2 → M3 | Depende de RF-STORAGE-004 y RF-STORAGE-006; la retención global queda como ampliación M3 | RF-TERMINAL-016 (M2) → RF-STORAGE-003 (M3) | ✅ Resuelta |
| 19 | RF-SENTINEL-005 | RF-PROJ-009 | M1 → M2 | Depende de RF-SENTINEL-002; los worktrees quedan como ampliación M2 | RF-SENTINEL-005 (M1) → RF-PROJ-009 (M2) | ✅ Resuelta |
| 20 | RF-SENTINEL-014 | RF-SENTINEL-012 | M1 → M2 | RF-SENTINEL-012 pasa a M1 | RF-SENTINEL-014 (M1) → RF-SENTINEL-012 (M1) | ✅ Resuelta |
| 21 | RF-SENTINEL-015 | RF-TERMINAL-014 | M0 → M2 | Depende del nuevo RF-SENTINEL-022 (M0); RF-TERMINAL-014 lo reutiliza | RF-SENTINEL-015 (M0) → RF-TERMINAL-014 (M2) | ✅ Resuelta |
| 22 | RF-SENTINEL-017 | RF-CORTEX-016 | M1 → M2 | RF-CORTEX-016 se consolida en RF-SENTINEL-017 (M1) | RF-SENTINEL-017 (M1) → RF-SENTINEL-017 (M1) | ✅ Resuelta |
| 23 | RNF-TOK-001 | RF-CORTEX-013 | M2 → PM | RF-CORTEX-013 pasa a M2 como arnés A/B único | RNF-TOK-001 (M2) → RF-CORTEX-013 (M2) | ✅ Resuelta |
| 24 | RNF-PRIV-001 | RF-SENTINEL-008 | M0 → M1 | Depende de RF-SENTINEL-020; la lista de destinos queda como ampliación M1 | RNF-PRIV-001 (M0) → RF-SENTINEL-008 (M1) | ✅ Resuelta |
| 25 | RNF-REC-003 | RF-TERMINAL-011 | M1 → M2 | Depende de RF-SENTINEL-021 y RF-NEXUS-011; las pseudoconsolas quedan como ampliación M2 | RNF-REC-003 (M1) → RF-TERMINAL-011 (M2) | ✅ Resuelta |

---

*Fin del documento. Versión 1.1, aprobada expresamente por la usuaria (2026-12-09) y congelada.*
