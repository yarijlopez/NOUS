# NOUS — Arquitectura de software

> **Muchas mentes. Una inteligencia en evolución.**

| Campo | Valor |
|---|---|
| Documento | NOUS-ARQ · Arquitectura formal de software |
| Versión | 1.3 |
| Estado | **Aprobado y congelado.** Aprobado por la usuaria en el prompt de la Fase 3 (2026-12-09). Las decisiones condicionadas a pruebas de concepto **no** quedan resueltas por el congelamiento (política de cambios, punto 5). |
| Fase | 3 — Aprobación de la documentación rectora (borrador en la Fase 2.1, consolidación en la Fase 2) |
| Documento rector | `docs/REQUIREMENTS.md` v1.1, aprobado y congelado. SHA-256 `70BE41912BD6493AC88073B2875DBEE5C1D87A4203E0B045100EF990B076D51A` |
| Repositorio | `yarijlopez/NOUS` · rama `main` · preparado para distribución pública sin información privada (SC-05) |
| Ruta | `docs/ARCHITECTURE.md` |
| Documentos relacionados | `docs/DOMAIN_MODEL.md` · `docs/SECURITY.md` · `docs/DESIGN_SYSTEM.md` · `docs/DEVELOPMENT_STANDARDS.md` · `AGENTS.md` · `CLAUDE.md` |

---

## 1. Control de versión

| Versión | Fecha | Autoría | Estado | Cambios |
|---|---|---|---|---|
| 0.1 | 2026-12-08 | Redactado por Claude Code (Opus 5.5) bajo la dirección de la usuaria | Borrador para revisión | Versión inicial de la Fase 2.1 |
| 0.2 | 2026-12-08 | Claude Code (Opus 5.5) | Candidato a aprobación final | Consolidación de la Fase 2: puentes de persistencia (AD-26) y esquema lógico (AD-27); deduplicación de eventos de host y reinicio de hosts (sección 12.3); cierre de suscripciones saturadas (sección 12.2); cancelación con procesos por sesión (sección 14.6); tratamiento de las observaciones de la sección 28.3; mapa documental (sección 2.5) y referencias a los documentos de la Fase 2 |
| 1.0 | 2026-12-09 | Claude Code (Opus 5.5) | Aprobado y congelado | Aprobación de la usuaria. Confirmaciones sensibles con diálogo nativo de `main` y token vinculado a la acción, sus parámetros, su contexto y su vigencia (sección 12.2 y AD sobre IPC); política de registro de resultados de PoC |
| 1.1 | 2026-12-09 | Claude Code (Opus 5.5) | Aprobado y congelado | Registro de los resultados de PoC-01, PoC-02 y PoC-03 (secciones 5.1, 5.2, 26.14, AD-15 y AD-23; evidencias en `docs/poc/PoC-01-02-03.md`). Sin cambios de diseño |
| 1.2 | 2026-12-09 | Claude Code (Opus 5.5) | Aprobado y congelado | Registro de las decisiones de la usuaria: aceptación de AD-23 y aprobación de ESLint, Prettier, Gitleaks y GitHub Actions tras su verificación (RN-025; sección 5.2). Solicitudes de cambio SC-01 a SC-05 (sección 28.3). Sin cambios de diseño |
| 1.3 | 2026-12-09 | Claude Code (Opus 5.5) | Aprobado y congelado | Aprobación de SC-01, SC-02, SC-04 y SC-05 e incorporación en REQUIREMENTS v1.1; nueva SC-06 (versiones públicas saneadas de dos originales, registradas en `docs/publicacion/PUBLICACION.md`); referencias y hashes actualizados. SC-03 sigue abierta. Sin cambios de diseño |

**Política de cambios**

1. Este documento está subordinado a REQUIREMENTS.md v1.1. Si una decisión de arquitectura exigiera cambiar un requisito congelado, se registra una solicitud de cambio (sección 28.3) y el requisito se mantiene intacto hasta que la usuaria la apruebe.
2. Los identificadores propios de este documento son estables y no se reutilizan:
   - `AD-nn`: decisiones de arquitectura (sección 27);
   - `PoC-nn`: pruebas de concepto (sección 26);
   - `RA-nn`: riesgos de arquitectura (sección 28);
   - `SC-nn`: solicitudes de cambio a REQUIREMENTS.md (sección 28.3).
3. Mientras el documento sea un borrador, sus decisiones tienen el estado *Propuesta*. Las que dependen de evidencia experimental figuran como *Condicionadas* a una PoC concreta y no se consideran resueltas hasta registrar su resultado.
4. El registro de decisiones permanece dentro de este documento (sección 27). No se crean archivos ADR independientes.
5. Desde la versión 1.0 el documento está congelado. Solo cambia por una solicitud de cambio aprobada (sección 28.3) o para **registrar el resultado de una PoC** y cerrar las decisiones condicionadas a ella (secciones 5.2, 26 y 27). Cada registro de resultados crea una versión 1.x, cita sus evidencias y no altera el diseño aprobado; si el resultado exige cambiar el diseño, se tramita como solicitud de cambio.

---

## 2. Propósito y alcance

### 2.1 Propósito

Este documento define **cómo se construye NOUS**: procesos, módulos, capas, contratos, persistencia, seguridad, recuperación, pruebas y evolución por entregas. Fija las fronteras técnicas que deben respetar Claude Code, Codex y cualquier agente que participe en el desarrollo.

REQUIREMENTS.md fija **qué** debe hacer NOUS. Este documento no reinterpreta, amplía ni relaja ningún requisito. Cuando un requisito deja la elección del mecanismo a la arquitectura, este documento la selecciona y la justifica. En particular:

- la aplicación y reconciliación de cambios (REQUIREMENTS §13.1, RF-PROJ-010);
- las copias completas (RF-MEMORY-013);
- la ubicación de los datos de uso cotidiano (RF-MEMORY-001, DP-01).

### 2.2 Alcance

| Incluido | Excluido (otros documentos) |
|---|---|
| Arquitectura de contexto, contenedores, procesos y componentes | Modelo detallado de entidades, tablas y restricciones: `DOMAIN_MODEL.md` |
| Responsabilidades y contratos de los 11 módulos | Modelo de amenazas detallado: `SECURITY.md` |
| Estructura del repositorio y reglas de dependencias | Especificación visual y componentes de diseño: `DESIGN_SYSTEM.md` |
| Diseño conceptual de los adaptadores de agentes | Código de aplicación, dependencias instaladas y Skills |
| Persistencia, consistencia, recuperación y copias | Creación de bases, roles o migraciones |
| Estrategia de pruebas, benchmarks y evaluaciones A/B | Ejecución de pruebas de concepto |
| Plan de pruebas de concepto y evolución por entregas | Empaquetado, firma y distribución (posterior al MVP, DP-15) |

### 2.3 Lenguaje normativo

| Término | Significado en este documento |
|---|---|
| **Debe** | Obligatorio para la implementación. Su incumplimiento es un defecto de arquitectura |
| **Debería** | Recomendado. Apartarse exige una justificación registrada |
| **Puede** | Opción permitida |
| **Candidato** | Opción preferida, pendiente de confirmar al implementar o en una PoC |
| **Condicionado** | Depende del resultado de una PoC o de una confirmación normativa. No se da por comprobado |
| **Valor candidato** | Cifra inicial pendiente de benchmark. Nunca es una garantía (REQUIREMENTS §11.1) |

Los fragmentos de tipos que aparecen en este documento son **esquemas ilustrativos** de los contratos, no código de aplicación. La forma definitiva de cada contrato se fija al implementarlo, respetando su semántica.

### 2.4 Audiencia

- La usuaria, que aprueba el documento.
- Claude Code, Codex y los futuros agentes de desarrollo, que lo usan como frontera técnica.
- Los documentos de la Fase 2, que lo detallan sin contradecirlo.

### 2.5 Mapa documental

| Documento | Responsabilidad | Prevalece en |
|---|---|---|
| `docs/REQUIREMENTS.md` v1.1 | Qué debe hacer NOUS. Congelado | Todo lo funcional |
| `docs/ARCHITECTURE.md` | Cómo se construye: procesos, módulos, contratos, consistencia, PoC y decisiones AD | Estructura técnica |
| `docs/DOMAIN_MODEL.md` | Agregados, invariantes, estados, eventos, casos de uso y esquema lógico de PostgreSQL | Datos y reglas de dominio |
| `docs/SECURITY.md` | Modelo de amenazas, controles, suite de aislamiento y riesgo residual | Controles de seguridad |
| `docs/DESIGN_SYSTEM.md` | Tokens, componentes, vistas, mapa neuronal y accesibilidad | Presentación visual |
| `docs/DEVELOPMENT_STANDARDS.md` | Normas de código, calidad, Git, CI, desarrollo asistido por IA y Skills de desarrollo | Proceso de desarrollo |
| `AGENTS.md` y `CLAUDE.md` | Instrucciones operativas compactas para los agentes de desarrollo | Nada: solo remiten a los anteriores |

Ante una contradicción entre documentos prevalece REQUIREMENTS.md; entre los demás, el documento responsable del tema según esta tabla. La contradicción se corrige en el documento subordinado.

---

## 3. Fuentes de autoridad

### 3.1 Jerarquía

1. **REQUIREMENTS.md v1.0** (SHA-256 `85558AD34664C02B837D49F129995232656E1DF2102B6FE31D5E396DF0BBDDFE`, verificado antes de comenzar la Fase 2.1). Es la fuente de autoridad funcional y prevalece siempre.
2. **Este documento**, subordinado al anterior.
3. **Documentación oficial vigente** de cada tecnología, consultada en solo lectura (sección 3.3).
4. **Referencias históricas** (H-PA, prototipos de diseño). Valen solo donde no las contradice una decisión vigente (RN-001).

Las pruebas de concepto, las confirmaciones normativas y los benchmarks pendientes conservan el estado que les asigna REQUIREMENTS.md §23. Este documento no los da por superados.

### 3.2 Fuentes del repositorio inspeccionadas

| Fuente | SHA-256 (prefijo) | Uso en este documento |
|---|---|---|
| `docs/REQUIREMENTS.md` v1.0 | `85558AD34664C02B` | Fuente funcional completa: módulos, requisitos, reglas, decisiones DP-01 a DP-31, entregas y criterio multiproveedor |
| `README.md` | `6175259D3986917C` | Visión pública y funcionalidades previstas. No se modifica |
| `docs/index.html` | `37DD2E3C054BD92F` (versión pública saneada; original `66F31477F2BF12A7`) | Prototipo de Studio: siete vistas (`workspace`, `projects`, `agents`, `flows`, `skills`, `history`, `settings`), navegación y textos de referencia. Original inmutable (RN-030) |
| `docs/neural-map.js` | `02AB0B1DFBE1E2C9` | Elemento personalizado `neural-map`: topología, proyección 3D en Canvas 2D, ciclo de fusión de 12 s + 4 s + 12 s, `ResizeObserver`, `IntersectionObserver`, `visibilitychange` y `prefers-reduced-motion`. Depende de variables globales como `fusionDurationMs` (RF-UX-014). Original inmutable |
| `docs/studio.css` | `BBE55F1AC0FE00B3` | Tokens de Arctic Glass (`--accent`, `--aurora`, `--bg`, `--faint`, `--ink`, `--key`, `--line`, `--muted`, `--panel`, `--side`, `--sub`). Original inmutable |
| `docs/NOETRA_Prompt_de_arranque` | `2336DD87E018CCC4` (versión pública saneada; original `A80EC324F25827BD`) | Histórico H-PA: recorrido inicial, encapsulado del mapa, IPC limitado y siguiente corte. Prevalece REQUIREMENTS donde difiere (PostgreSQL frente a SQLite, N agentes, Codex primero) |
| `.claude/settings.json`, `.claude/settings.local.json`, `.codex/config.toml` | — | Configuración **de desarrollo** de la usuaria. Se inspeccionó para separar ámbitos (RN-016, REQUIREMENTS §15.5). No se modifica ni se usa como política del producto |

No hay informes técnicos de las fases anteriores dentro del repositorio. Sus conclusiones aceptadas ya están incorporadas en REQUIREMENTS.md con las fuentes `P4.2` a `P7`, `F1.1` a `F1.4` y `DOC-EXT`.

### 3.3 Documentación oficial consultada (2026-12-08)

Todas las consultas fueron de solo lectura. Las versiones observadas no son selecciones: se fijan con el lockfile al implementar (DP-18).

| Tema | Fuente oficial | Hallazgo relevante para la arquitectura |
|---|---|---|
| Seguridad de Electron | <https://www.electronjs.org/docs/latest/tutorial/security> | Validar el remitente de todo mensaje IPC; comprobar el origen del *frame* frente a una lista permitida; el *frame* puede ser nulo |
| IPC y MessagePorts | <https://www.electronjs.org/docs/latest/tutorial/ipc> · <https://www.electronjs.org/docs/latest/tutorial/message-ports> | Los `MessagePort` solo se transfieren con `postMessage`, no con `send` ni `invoke`; el ejemplo oficial condiciona la entrega del puerto al `senderFrame` esperado |
| `utilityProcess` | <https://www.electronjs.org/docs/latest/api/utility-process> · <https://www.electronjs.org/docs/latest/api/parent-port> | `fork` solo después de `ready`; `env` por defecto es `process.env` (debe pasarse explícito); `stdin` solo admite `ignore`; `serviceName` aparece en `app.getAppMetrics()`; comunicación por `process.parentPort` |
| `safeStorage` | <https://www.electronjs.org/docs/latest/api/safe-storage> · <https://www.electronjs.org/docs/latest/breaking-changes> | **La API síncrona (`isEncryptionAvailable`, `encryptString`, `decryptString`) está obsoleta desde Electron 45 y se elimina en Electron 46.** La API asíncrona (`isAsyncEncryptionAvailable`, `encryptStringAsync`, `decryptStringAsync`) protege las claves con DPAPI y tiene el mismo modelo: protege frente a otras cuentas, no frente a procesos de la misma cuenta |
| Versiones de Electron | <https://releases.electronjs.org/> | Líneas estables 45.6.x, 44.12.x y 43.9.x con Node.js 24.23.0. **Electron 46 (alfa) incorpora Node.js 26.14.0** |
| App Server de Codex | <https://learn.chatgpt.com/docs/app-server> (redirección permanente desde `developers.openai.com/codex/app-server`) | JSON-RPC por stdio con mensajes JSONL; `initialize` + `initialized`; `thread/start`, `thread/resume`, `turn/start`, `turn/steer`, `turn/interrupt`; notificaciones `item/*`, `turn/completed`, `thread/tokenUsage/updated`; aprobaciones `item/commandExecution/requestApproval` e `item/fileChange/requestApproval`; `account/rateLimits/read`; generación de esquemas por versión (`generate-ts`, `generate-json-schema`); métodos experimentales tras `capabilities.experimentalApi`; `chatgptAuthTokens` es experimental y la autenticación del App Server **no se ha permitido nunca para servicios comerciales o alojados** |
| CLI de Claude Code | <https://code.claude.com/docs/en/headless> · <https://code.claude.com/docs/en/cli-usage> · <https://code.claude.com/docs/en/env-vars> | `-p` con `--output-format stream-json` e `--input-format stream-json`; `--include-partial-messages`; `--resume`, `--session-id`, `--no-session-persistence`; `--permission-mode`, `--permission-prompt-tool` (herramienta MCP), `--permission-prompts none` (deniega en lugar de esperar); `--setting-sources`, `--settings`, `--strict-mcp-config`, `--mcp-config`, `--safe-mode`, `--disable-slash-commands`; `--bare` no lee credenciales OAuth; `CLAUDE_CONFIG_DIR`; `DISABLE_AUTOUPDATER`. **La interrupción documentada usa SIGINT**, que Node no puede enviar a un hijo en Windows |
| Condiciones de Anthropic | <https://code.claude.com/docs/en/legal-and-compliance> · <https://code.claude.com/docs/en/agent-sdk/overview> · <https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-claude-plan> | No se permite a terceros ofrecer el inicio de sesión de Claude.ai ni intermediar credenciales de suscripción; cada usuaria se autentica con sus propias credenciales; el binario no se modifica. El encaje de NOUS (aplicación personal que lanza la CLI oficial con la sesión de la propia usuaria) **sigue pendiente de confirmación normativa (DP-02)** |
| Agent Client Protocol | <https://agentclientprotocol.com/protocol/v1/prompt-turn> · <https://agentclientprotocol.com/protocol/v2/overview> | `session/new`, `session/prompt`, `session/update`, `session/cancel` (notificación) y `session/request_permission`. **Coexisten las versiones 1 y 2** con semánticas de cancelación distintas |
| Hermes Agent | <https://github.com/NousResearch/hermes-agent> | `hermes acp` lo ejecuta como servidor ACP por stdio. Se observan incidencias abiertas en su adaptador ACP (anuncio de capacidades MCP) |
| MCP | <https://modelcontextprotocol.io/specification/2025-11-25/changelog> · <https://modelcontextprotocol.io/specification/2026-07-28/changelog> | Revisión 2025-11-25 y revisión 2026-07-28 con cambios incompatibles. La versión aplicable se fija en la PoC que la necesite |
| Job Objects de Windows | <https://learn.microsoft.com/en-us/windows/win32/procthread/job-objects> | `JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE` termina los procesos del trabajo y de sus trabajos hijos; la evasión depende de `JOB_OBJECT_LIMIT_BREAKAWAY_OK`; Node no expone esta API |
| Búsqueda de texto en PostgreSQL 17 | <https://www.postgresql.org/docs/17/textsearch-controls.html> · <https://www.postgresql.org/docs/17/textsearch-tables.html> · <https://www.postgresql.org/docs/17/unaccent.html> | Configuración `spanish`; `websearch_to_tsquery` no produce errores de sintaxis; índices GIN sobre `tsvector`; `unaccent` como diccionario filtrante en una configuración propia |
| node-pty | <https://github.com/microsoft/node-pty> | Pseudoconsolas sobre ConPTY en Windows |
| Instrucciones de Claude Code | <https://code.claude.com/docs/en/memory> | Claude Code lee `AGENTS.md` solo si no existe `CLAUDE.md`; con `CLAUDE.md`, la reutilización oficial es la importación `@AGENTS.md`. Objetivo de menos de 200 líneas por archivo (aplicado en `CLAUDE.md`) |
| `AGENTS.md` en Codex | <https://learn.chatgpt.com/docs/agent-configuration/agents-md> (redirección desde `developers.openai.com/codex/guides/agents-md`) | Codex concatena los `AGENTS.md` desde la raíz del proyecto hasta el directorio de trabajo, con un límite combinado de 32 KiB por defecto |

**Señales no oficiales que orientan las PoC.** Varias incidencias públicas del ecosistema describen que, en node-pty 1.1.0, la terminación por defecto en Windows lanza un proceso auxiliar con `child_process.fork`, que falla en aplicaciones Electron empaquetadas sin el *fuse* `RunAsNode`, y que la opción de ConPTY incluido evita ese camino. No son documentación oficial: se tratan como hipótesis que PoC-07 debe confirmar o descartar.

**Documentación consultada en la Fase 1.3** y recogida en REQUIREMENTS §2.8: Electron Forge 8.0.1 (complemento de Vite estable), opciones de aislamiento de la CLI de Claude Code y `CODEX_HOME`.

---

## 4. Principios arquitectónicos

### 4.1 Principios adoptados

| Principio | Adopción | Aplicación concreta en NOUS |
|---|---|---|
| Monolito modular | **Sí** | Una sola aplicación Electron y un solo paquete npm. Los 11 módulos son paquetes lógicos con interfaz pública, no servicios desplegables (AD-01) |
| Arquitectura hexagonal | **Sí, proporcional** | Dominio y aplicación sin Electron, PostgreSQL, Node ni React; adaptadores en la infraestructura (RNF-MOD-001). Solo se crean puertos con un uso real (sección 9.1) |
| Separación dominio, aplicación, infraestructura y presentación | **Sí** | Capas internas de cada módulo y presentación en el renderer y en el *gateway* IPC (sección 9.1) |
| Puertos y adaptadores | **Sí** | Puertos para proveedores de agentes, persistencia, Git, sistema de archivos, procesos, reloj y credenciales |
| Inversión de dependencias | **Sí** | Los casos de uso dependen de puertos; las implementaciones se inyectan en las raíces de composición |
| Contratos tipados | **Sí** | Tipos TypeScript y esquemas Zod en cada frontera de confianza: IPC, procesos auxiliares, adaptadores y archivos importados (sección 12) |
| Composición explícita de dependencias | **Sí** | Raíces de composición manuales en `main` y en cada proceso auxiliar. Sin contenedor de inyección ni decoradores (AD-04) |
| Eventos internos | **Sí** | Bus de eventos en proceso, tipado, con registro persistente y secuencia monótona. Sin *broker* externo (AD-08) |
| Máquinas de estados declarativas | **Sí** | Tabla de transiciones propia, tipada y verificable, sin XState inicialmente (DP-17, AD-09) |
| Persistencia local | **Sí** | PostgreSQL 17 por loopback, almacén de artefactos en disco y diario local de respaldo (AD-12) |
| Mínimo privilegio | **Sí** | Renderer aislado; procesos de agentes con entorno mínimo; roles de base de datos separados; políticas por defecto de solo lectura (RNF-SEC-003) |
| Fallo seguro | **Sí** | Ante una duda de seguridad se bloquea la capacidad; ante una duda de consistencia no se reaplica nada (RF-SENTINEL-025, RF-CORE-009) |
| Observabilidad | **Sí** | Registros estructurados con correlación, métricas internas y diagnósticos locales, sin telemetría (sección 22) |
| Testabilidad | **Sí** | Dominio puro, puertos sustituibles, agente simulado determinista y reloj inyectable (sección 24) |
| Extensibilidad | **Sí, con límites** | Nuevos agentes por el contrato de Nexus y nuevos modos como plantillas del motor común (RNF-MOD-002). Sin puntos de extensión especulativos |

### 4.2 Elementos que no se adoptan

| Elemento | Motivo |
|---|---|
| Microservicios, Kubernetes, Redis, *brokers* externos, infraestructura distribuida | Una usuaria y un equipo; ninguna necesidad demostrada (RN-023) |
| Docker o WSL como requisito | Excluidos (C-05); Windows 11 nativo es la plataforma inicial (RNF-PORT-001) |
| Next.js, SQLite | Excluidos por RN-024 |
| Contenedor de inyección de dependencias, decoradores, *frameworks* de módulos | La composición manual es suficiente y más legible |
| Biblioteca de estado global en el renderer, enrutador externo | No figuran entre las tecnologías aprobadas; React cubre siete vistas sin ellas (AD-20) |
| Abstracciones genéricas sin segundo uso (repositorio genérico, bus distribuido, motor de *plugins*) | REQUIREMENTS §9: no se introducen abstracciones sin un segundo uso real |
| Un proceso por módulo | Coste de memoria sin beneficio; solo se separan los procesos que lo justifican (sección 7.3) |

---

## 5. Decisiones y alternativas

### 5.1 Resumen de las decisiones principales

| Tema | Decisión | Alternativas evaluadas | Motivo principal | Registro |
|---|---|---|---|---|
| Estilo | Monolito modular hexagonal en un paquete npm | Monorepo con *workspaces*; capas globales | Proporcional, una sola compilación, fronteras verificables por herramientas | AD-01 |
| Organización del código | Por módulo funcional, con capas dentro de cada módulo | Solo por capas | Cohesión por módulo y trazabilidad con REQUIREMENTS §9 | AD-02 |
| Procesos | `main` + renderer aislado + `agent-host` (desde M0) + `pty-host` (M2) | Adaptadores en `main`; un proceso por adaptador; un proceso por módulo | Aislar fallos y carga de los agentes sin multiplicar procesos | AD-03 |
| Composición | Raíces de composición manuales por proceso | Contenedor de inyección | Sin dependencias nuevas; dependencias explícitas | AD-04 |
| IPC | Contratos con nombre y esquema Zod, `invoke` para órdenes y consultas, `MessagePort` para flujos | `ipcRenderer` genérico; un único canal genérico | Superficie mínima y validable (RF-SENTINEL-002) | AD-05, AD-06 |
| Agentes | Contrato neutral; adaptadores en `agent-host`; clientes de protocolo por tipo de transporte | SDK de cada proveedor en `main` | Aislamiento de tipos de proveedor y de fallos (DP-28) | AD-07 |
| Eventos | Bus en proceso con registro persistente y secuencia monótona | *Broker* externo | Sin infraestructura nueva (RN-023) | AD-08 |
| Estados | Máquina declarativa propia | XState | DP-17 | AD-09 |
| Consistencia | Diario de operaciones con intención, idempotencia, verificación por hashes y reconciliación | Transacción distribuida; aplicación "atómica" | No existe atomicidad verificable entre PostgreSQL, Git y archivos (REQUIREMENTS §13.1) | AD-10 |
| Datos | Bases `nous_dev`, `nous_test` y **`nous_app`** con raíces de archivos separadas por entorno y salvaguarda verificable | Una base con esquemas por entorno | Separación física y comprobable (RF-MEMORY-001) | AD-11 |
| Artefactos | Almacén direccionado por contenido (SHA-256) con metadatos en PostgreSQL | Binarios en la base | Deduplicación (RF-STORAGE-005), copias y verificación de integridad | AD-12 |
| Credenciales | API asíncrona de `safeStorage`; secretos solo en memoria del proceso que los usa | API síncrona; variables de entorno | La API síncrona desaparece en Electron 46; RF-SENTINEL-023 | AD-15 |
| Terminación de procesos | Cancelación del proveedor, después terminación del árbol con un mecanismo elegido por PoC | Solo `kill` de Node | RF-SENTINEL-021 | AD-16 (condicionada a PoC-06) |
| Frontend | React con *stores* externos mínimos y bucle Canvas independiente de React | Biblioteca de estado global; mapa como estado React | Rendimiento del mapa y tecnologías aprobadas | AD-20, AD-21 |
| Migraciones | SQL generado por Drizzle Kit, revisado y versionado; control de sentencias destructivas | Sincronización directa del esquema | Cambios de esquema explícitos y auditables | AD-13 |
| Roles y auditoría | Rol de ejecución sin DDL; historial y auditoría de solo inserción con cadena de *hashes* | Un único rol propietario | RNF-SEC-005, RNF-SEC-006 | AD-14 |
| Configuración de agentes | Perfiles aislados por agente con verificación de la configuración efectiva y suite de aislamiento | Configuración global de la usuaria | RN-016, RF-NEXUS-020 | AD-17 (condicionada a PoC-04) |
| Consumo y presupuestos | Libro de consumo con clase de medición y relación de inclusión; presupuestos con clase de aplicación declarada | Un total por llamada | Sin doble cómputo ni límites aparentes (RF-CORTEX-011) | AD-18 |
| Estrategias de Cortex | Desactivadas por defecto hasta demostrar beneficio neto con un arnés A/B único | Activas por defecto | RNF-TOK-002 | AD-19 |
| Terminal | `pty-host` con un `MessagePort` por sesión, control de flujo y búferes acotados | node-pty en `main`; salida por `send` | Proteger `main` y el renderer de salidas masivas | AD-22 (condicionada a PoC-07) |
| Búsqueda | Texto completo de PostgreSQL con `spanish`, `simple` y `unaccent` | pgvector; motor externo | DP-06 | AD-24 |
| Pruebas | Deterministas por defecto; proveedores reales solo en pruebas manuales con presupuesto | Proveedores reales en CI | RNF-TEST-002 | AD-25 |
| Persistencia entre módulos | Memory es la única dueña de PostgreSQL; los módulos sin dependencia permitida hacia Memory usan puertos propios implementados por puentes en la raíz de composición | Acceso directo de cada módulo a `pg` | Respeta el grafo de REQUIREMENTS §21.2 sin excepciones | AD-26 |
| Esquema lógico | Un esquema `nous` por base, migraciones sin calificar y un esquema por ejecución en `nous_test` | Un esquema por módulo | Pruebas aisladas y migraciones únicas | AD-27 |
| Herramienta de build | electron-vite para compilar y desarrollar; electron-builder para empaquetar con fusibles | Electron Forge 8 con Vite; Forge como empaquetador | PoC-01: cubre todo el alcance sin parches ni plugins experimentales | AD-23 |

### 5.2 Clasificación de tecnologías

| Tecnología | Clasificación | Papel en la arquitectura | Condición |
|---|---|---|---|
| Electron (línea estable con Node 24) | **Aprobada**; versión **45.7.0** fijada por PoC-02 | Contenedor de escritorio | DP-18. Ver RA-02: Electron 46 trae Node 26 |
| React, Vite, TypeScript (línea 6.0.x), Tailwind CSS 4, Motion | **Aprobadas**; versiones fijadas por PoC-02 (React 19.3.1, Vite 8.4.2, TypeScript 6.0.3, Tailwind CSS 4.3.5; Motion 15.0.2 al adoptarse) | Interfaz y compilación | DP-18; Vite 8 verificado con electron-vite 6 |
| Canvas 2D | **Aprobada** | Mapa neuronal | — |
| Node.js 24 y npm | **Aprobadas** | Herramientas de desarrollo | El Node embebido lo fija Electron |
| PostgreSQL 17, `pg`, Drizzle ORM, Drizzle Kit, Zod | **Aprobadas** | Persistencia y validación | Drizzle sigue en 0.x: versión fijada y migraciones revisadas |
| Vitest, Playwright | **Aprobadas** | Pruebas | El soporte de Electron en Playwright es experimental (R-31, PoC-01) |
| xterm.js, node-pty, ConPTY | **Aprobadas**; **condicionadas** | Terminal | PoC-07 (DP-04) |
| Codex App Server | **Candidata** | Primer adaptador real | PoC-05 y DP-02 |
| Codex SDK | **Alternativa** | Adaptador de Codex si el App Server no es viable | Solo si PoC-05 lo justifica |
| CLI oficial de Claude Code | **Candidata condicionada** | Segundo adaptador real | PoC-05 y confirmación normativa (DP-02) |
| Claude Agent SDK | **Alternativa condicionada** | Solo con clave de API activada por la usuaria | RN-033, DP-02 |
| ACP (METIS / Hermes Agent) | **Condicionada** | Tercer adaptador | PoC-08 (DP-03) |
| Graphify | **Condicionada** | Análisis estructural de Cortex | PoC-09 (DP-07) |
| Estándar Agent Skills | **Aprobada** | Skills de tipo A y B | Entrega de tipo B por proveedor: PoC-10 (DP-08) |
| MCP | **Aprobada como tecnología**; sin activar | Herramientas de agentes y, quizá, aprobaciones de Claude | PoC-11 (DP-27) |
| electron-vite 6.0.0 y electron-builder 26.18.0 | **Elegidas por PoC-01** | Compilación, desarrollo y empaquetado con fusibles | AD-23. Electron Forge 8 con Vite: descartada para M0 (plugin experimental y *hook* propio para módulos nativos) |
| ESLint con typescript-eslint | **Aprobada** por la usuaria (2026-12-09) tras su verificación (RN-025): ESLint 10.16.0, @eslint/js 10.0.1 y typescript-eslint 8.75.0, licencia MIT, firmas del registro npm verificadas | Lint y reglas de importación | Implícita en RNF-MAINT-001; compatible con TypeScript 6.0.3 (PoC-02) |
| Prettier (formato), Gitleaks (escáner de secretos), GitHub Actions (CI) | **Aprobadas** por la usuaria (2026-12-09) tras su verificación (RN-025). Prettier 3.10.2 (MIT, firma del registro npm verificada). Gitleaks 8.30.1 (MIT): binario oficial de la versión publicada, suma SHA-256 comprobada con el fichero de sumas de la publicación, uso local temporal sin instalación global. GitHub Actions: `actions/checkout` v7.0.1 y `actions/setup-node` v7.2.0 (MIT), fijadas por *hash* de commit comprobado contra su etiqueta; permisos `contents: read`, `persist-credentials: false`, sin secretos y solo con `workflow_dispatch` | Formato automático, escaneo de secretos y pipeline de CI | Exigidas como función por RNF-MAINT-001, RNF-SEC-002 y RNF-TEST-003; herramienta concreta sujeta a RN-025 en M0 (`DEVELOPMENT_STANDARDS.md`, DS-01 a DS-03) |
| Entorno DOM para Vitest (jsdom o happy-dom) | **Candidata no aprobada** | Pruebas de componentes React | Verificación previa (RN-025); no es imprescindible (sección 24) |
| Módulo nativo para Job Objects | **Candidata no aprobada** | Terminación de árboles de procesos | Solo si PoC-06 la elige y la usuaria aprueba la dependencia (RN-025) |
| XState, shadcn/ui, bibliotecas de estado o enrutado | **No adoptadas** | — | DP-16, DP-17 |
| Next.js, SQLite, Docker, WSL, Redis, *brokers*, Kubernetes | **Descartadas** | — | RN-023, RN-024, C-05 |
| pgvector o bases vectoriales externas | **Descartadas sin evidencia** | — | DP-06 |

---

## 6. Arquitectura de contexto

NOUS es una aplicación de escritorio local para **una usuaria** (S-01) en Windows 11. Orquesta agentes de IA externos sobre proyectos locales. No depende de servidores propios (REQUIREMENTS §3.2).

```mermaid
flowchart LR
  U([Usuaria])
  subgraph EQ["Equipo de la usuaria · Windows 11 · una cuenta"]
    N["NOUS<br/>(aplicación Electron)"]
    PG[("PostgreSQL 17<br/>servicio local · loopback")]
    FS[["Proyectos de la usuaria<br/>y datos de NOUS en disco"]]
    GIT["Git CLI"]
    CLI["CLI oficiales de los agentes<br/>codex app-server · claude · hermes acp"]
    SH["Shells<br/>PowerShell · CMD · Git Bash"]
    OS["Windows<br/>DPAPI · ConPTY · procesos"]
  end
  subgraph EXT["Servicios externos"]
    OAI["OpenAI<br/>(Codex)"]
    ANT["Anthropic<br/>(Claude Code)"]
    MET["Proveedor de METIS<br/>(DP-03)"]
    GH["GitHub<br/>(solo con aprobación)"]
  end
  U <--> N
  N <--> PG
  N <--> FS
  N --> GIT
  N --> CLI
  N --> SH
  N --> OS
  CLI --> OAI
  CLI --> ANT
  CLI --> MET
  GIT -.->|"operaciones remotas<br/>con aprobación (RN-004)"| GH
```

| Sistema externo | Interfaz | Dirección | Confianza | Requisitos |
|---|---|---|---|---|
| Usuaria | Interfaz de Studio | Bidireccional | Única autoridad para aprobar (RN-027) | RF-CORE-012 |
| PostgreSQL 17 | `pg` por loopback con roles separados | NOUS → PG | Confiable dentro del equipo; credenciales protegidas | RF-MEMORY-001, RNF-SEC-005 |
| Sistema de archivos | API de Node desde procesos privilegiados | Bidireccional | Contenido de proyectos **no confiable** como instrucción (RF-SENTINEL-009) | RNF-STOR-002, RF-SENTINEL-007 |
| Git CLI | Procesos de corta duración | NOUS → Git | Herramienta local | RF-PROJ-003, RF-PROJ-009 |
| CLI de agentes | stdio (JSON-RPC o NDJSON) | Bidireccional | Salidas **no confiables**; ejecución con la cuenta de la usuaria | RF-NEXUS-015 a RF-NEXUS-017 |
| Proveedores de IA | A través de su propia CLI | Saliente desde la CLI | Externos; datos mínimos y visibles (RN-028) | RF-SENTINEL-017 |
| Shells y ConPTY | node-pty | Bidireccional | Terminal personal de la usuaria | RF-TERMINAL-001 |
| Windows | Electron y Node | — | DPAPI no protege frente a la misma cuenta (RF-SENTINEL-001) | RF-SENTINEL-021 |
| GitHub | Git, solo bajo aprobación | Saliente | Externo | RN-004 |

NOUS **nunca** habla directamente con las API de los proveedores en la configuración por defecto: lo hace la CLI oficial de cada agente, con su propia autenticación (RN-034). La única excepción posible es el Claude Agent SDK con una clave de API que la usuaria configure y active expresamente (RN-033, DP-02).

---

## 7. Arquitectura de contenedores y procesos

### 7.1 Procesos

```mermaid
flowchart TB
  subgraph APP["Aplicación NOUS (misma cuenta de Windows)"]
    direction TB
    R["Renderer · Studio<br/>React · sandbox · contextIsolation"]
    P["Preload<br/>contextBridge · API mínima"]
    M["Main<br/>composición · IPC · Core · Cortex · Memory<br/>Evolution · Skills · Sentinel · Fusion · Council"]
    AH["agent-host (utilityProcess)<br/>adaptadores de Nexus · supervisor de procesos"]
    PH["pty-host (utilityProcess, M2)<br/>sesiones de terminal personal"]
  end
  PR["Procesos de proveedor<br/>codex app-server · claude -p · hermes acp"]
  TP["Procesos de herramientas<br/>pruebas · instalaciones · Graphify"]
  SHL["Shells en ConPTY"]
  BK["pg_dump / pg_restore<br/>(corta duración)"]
  GT["git (corta duración)"]
  PG[("PostgreSQL 17")]

  R <-->|"invoke (contratos Zod)"| P
  P <-->|"ipcRenderer / ipcMain"| M
  R <-.->|"MessagePort de flujo<br/>(entregado por Main)"| M
  M <-->|"MessagePort<br/>protocolo de host"| AH
  M <-->|"MessagePort<br/>protocolo de host"| PH
  R <-.->|"MessagePort por sesión<br/>(M2)"| PH
  AH --> PR
  AH --> TP
  PH --> SHL
  M --> BK
  M --> GT
  M <--> PG
```

| Proceso | Tipo | Ciclo de vida | Responsabilidades | Privilegios y datos | Entrega |
|---|---|---|---|---|---|
| **Main** | Proceso principal de Electron | Toda la sesión | Ciclo de vida y ventanas; raíz de composición; *gateway* IPC; módulos de aplicación (Core, Cortex, Fusion, Council, Memory, Evolution, Skills, Sentinel); acceso a PostgreSQL, Git y archivos de NOUS; supervisión de los procesos auxiliares | Único proceso que descifra credenciales de NOUS y abre conexiones a PostgreSQL | M0 |
| **Renderer** | `BrowserWindow` con `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false` | Mientras la ventana existe | Studio: vistas, estado de interfaz, mapa neuronal | Sin acceso a Node, archivos, procesos, base de datos ni credenciales (RF-SENTINEL-002) | M0 |
| **Preload** | Script aislado de la ventana | Con el renderer | Puente mínimo y tipado con `contextBridge` | Solo los canales permitidos | M0 |
| **agent-host** | `utilityProcess` (`serviceName: "nous-agent-host"`) | Bajo demanda; se detiene tras un periodo de inactividad configurable | Adaptadores de Nexus (simulado desde M0; Codex en M1; Claude Code en M2; METIS en M3 condicionado); clientes de protocolo; supervisión y terminación de procesos de proveedores y de herramientas; búferes de salida | Sin credenciales de PostgreSQL. Recibe por mensaje, por ejecución, solo la credencial concreta que un perfil necesite (p. ej., una clave de API activada por la usuaria) | M0 |
| **pty-host** | `utilityProcess` (`serviceName: "nous-pty-host"`) | Bajo demanda, mientras haya sesiones de terminal personal | Sesiones de node-pty sobre ConPTY, control de flujo, búferes y volcado del excedente | Sin credenciales de NOUS. Entorno de la usuaria sin variables internas de NOUS | M2 (condicionado a PoC-07) |
| **Procesos de proveedor** | Hijos de `agent-host` | Por sesión de agente o por turno, según el proveedor | CLI oficiales sin modificar | Entorno mínimo (RF-SENTINEL-023) y perfil aislado (RF-NEXUS-020) | M1+ |
| **Procesos de herramientas** | Hijos de `agent-host` | Por operación | Pruebas, instalaciones de dependencias y Graphify en nombre de una ejecución | Entorno mínimo; directorio de trabajo en el *worktree* | M2+ |
| **git** | Hijos de `main`, corta duración | Por operación | Detección del repositorio, *worktrees*, diffs y aplicación | Entorno mínimo; nunca operaciones remotas sin aprobación | M0+ |
| **pg_dump / pg_restore** | Hijos de `main`, corta duración | Por copia o restauración | Copias completas | Recibe la credencial solo en su entorno de proceso | M1 |
| **Shells** | Hijos de `pty-host` en ConPTY | Por sesión personal | Terminal de la usuaria | Entorno de la usuaria | M2 |

### 7.2 Reglas de procesos

1. **La separación de procesos no es aislamiento de seguridad del sistema operativo.** Todos los procesos se ejecutan con la cuenta de la usuaria. La separación aporta aislamiento de fallos, capacidad de respuesta y un único punto de supervisión, pero no un sandbox (RF-SENTINEL-005, REQUIREMENTS §15.3).
2. Ningún secreto se coloca en `process.env` de `main` ni de los procesos auxiliares. Cada secreto se entrega solo al proceso que lo necesita, por el canal más estrecho posible (AD-15).
3. Los procesos auxiliares se crean siempre con un `env` explícito, nunca con el valor por defecto `process.env` de `utilityProcess.fork`.
4. `main` registra cada proceso que crea, directa o indirectamente, con su PID, su hora de creación, su ejecución y su función (RF-SENTINEL-021). La hora de creación evita confundir un PID reutilizado.
5. Al arrancar, `main` reconcilia ese registro: termina los procesos huérfanos de una sesión anterior que sigan vivos y lo registra (RNF-REC-003).
6. Un proceso auxiliar caído no derriba `main`. Core marca los pasos afectados según la taxonomía de errores, y la supervisión intenta un reinicio acotado del proceso auxiliar.
7. Los *worker threads* no se crean por defecto. Pueden añadirse en `main` o en `agent-host` para cálculo intensivo, como el *hash* de muchos archivos o el cálculo de diffs, si BM-02 o BM-03 muestran bloqueos del bucle de eventos.

### 7.3 Qué requiere realmente un proceso independiente

| Operación | Proceso | Justificación |
|---|---|---|
| Adaptadores de agentes y lectura de sus flujos | `agent-host` | Flujos de alto volumen y protocolos externos: un fallo o un bloqueo no debe afectar a la interfaz ni a la persistencia. Agrupa la supervisión de los árboles de procesos de los agentes (RF-SENTINEL-005, RF-NEXUS-015, RF-NEXUS-016) |
| Pruebas, instalaciones y Graphify | Hijos de `agent-host` | Se ejecutan en nombre de una ejecución y comparten su supervisión y su política. Ya son procesos externos; no necesitan un *host* propio |
| Terminal personal | `pty-host` | Módulo nativo con riesgo de bloqueo; separación estricta entre terminal personal y procesos de agentes (RF-TERMINAL-008) |
| Core, Cortex, Memory, Sentinel, Fusion, Council, Evolution, Skills | `main` | Lógica de aplicación con E/S asíncrona. Separarlos añadiría serialización y memoria sin beneficio. Como se comunican por puertos, podrían moverse a un `utilityProcess` si un benchmark lo exigiera |
| Git y copias | Procesos de corta duración | Ya son procesos externos |

**Alternativas descartadas:** adaptadores dentro de `main` (un adaptador defectuoso bloquearía la interfaz); un proceso por adaptador (multiplica la memoria; puede reconsiderarse si BM-07 y BM-08 lo aconsejan); un proceso por módulo (sin beneficio).

### 7.4 Flujo de una ejecución

```mermaid
sequenceDiagram
  autonumber
  actor U as Usuaria
  participant R as Renderer
  participant M as Main (Core)
  participant CX as Cortex
  participant S as Sentinel
  participant AH as agent-host
  participant CLI as CLI del proveedor
  U->>R: Ctrl+Enter
  R->>M: run.create (contrato validado)
  M->>M: validar tarea, persistir borrador y transición
  M->>CX: preparar contexto (presupuesto y perfil)
  CX->>S: filtrar rutas y secretos
  CX-->>M: manifiesto de contexto
  M->>S: decisión de política y entorno mínimo
  M->>AH: agent.turn.start (sesión, contexto, política efectiva)
  AH->>CLI: protocolo del proveedor (stdio)
  CLI-->>AH: eventos del proveedor
  AH-->>M: eventos normalizados (secuencia)
  M->>M: persistir evento y después distribuirlo
  M-->>R: flujo por MessagePort (lotes)
  CLI-->>AH: solicitud de aprobación
  AH-->>M: approval.requested
  M-->>R: aprobación pendiente
  U->>R: aprobar o rechazar
  R->>M: approval.resolve
  M->>AH: decisión
  AH->>CLI: respuesta al proveedor
```

---

## 8. Arquitectura de componentes

### 8.1 Componentes por proceso

```mermaid
flowchart TB
  subgraph MAIN["Main"]
    BOOT["Bootstrap y raíz de composición"]
    WIN["Gestor de ventanas"]
    GW["Gateway IPC<br/>validación de remitente y esquema"]
    BUS["Bus de eventos y registro de eventos"]
    subgraph MODS["Módulos de aplicación"]
      CORE["Core<br/>motor · estados · planificador · proyectos · aplicación de cambios · recuperación"]
      FUS["Fusion"]
      COU["Council"]
      CTX["Cortex"]
      MEM["Memory"]
      EVO["Evolution"]
      SKL["Skills"]
      SEN["Sentinel"]
      NXC["Nexus (lado main)<br/>registro de agentes · cliente de host"]
      TRM["Terminal (lado main)<br/>broker de sesiones · monitor de procesos de agentes"]
    end
    HS["Supervisor de procesos auxiliares"]
  end
  subgraph AHOST["agent-host"]
    AR["Runtime del host"]
    AD["Adaptadores<br/>simulado · Codex · Claude Code · METIS"]
    PCL["Clientes de protocolo<br/>JSON-RPC stdio · NDJSON stream-json"]
    PS["Supervisor de procesos<br/>árbol · entorno mínimo · terminación"]
    RB["Búferes de salida"]
  end
  subgraph PHOST["pty-host (M2)"]
    PSM["Gestor de sesiones"]
    PTY["Adaptador node-pty / ConPTY"]
    FC["Control de flujo y búferes"]
  end
  subgraph REND["Renderer"]
    SHELL["Shell de Studio y navegación"]
    VIEWS["Siete vistas"]
    MAP["Mapa neuronal (Canvas)"]
    TP["Panel de terminal (M2)"]
    ST["Stores: interfaz · lectura de ejecuciones · búferes de flujo"]
    API["Cliente tipado de window.nous"]
  end
  GW --> CORE
  GW --> SEN
  CORE --> NXC
  NXC <--> AR
  TRM <--> PSM
  API <--> GW
  ST <-.->|"MessagePort"| BUS
```

### 8.2 Responsabilidades transversales de `main`

| Componente | Responsabilidad | No hace |
|---|---|---|
| Bootstrap y raíz de composición | Determinar el entorno (sección 16.3), cargar la configuración, verificar la salvaguarda de entorno, abrir la base, crear los módulos y conectar sus puertos | Lógica de negocio |
| Gestor de ventanas | Crear la `BrowserWindow` con las opciones seguras, aplicar la CSP, bloquear la navegación y las ventanas nuevas (RF-SENTINEL-020) | Cargar contenido remoto |
| Gateway IPC | Registrar solo los canales del contrato; validar remitente y esquema; traducir errores a la envoltura común; invocar un único caso de uso por canal | Decidir políticas: delega en Sentinel |
| Bus de eventos | Ordenar, persistir y distribuir los eventos internos (sección 12.4) | Transportar datos de alto volumen, como la salida de la terminal |
| Supervisor de procesos auxiliares | Crear `agent-host` y `pty-host`, vigilar su latido, reiniciarlos de forma acotada y detenerlos al cerrar | Terminar árboles de procesos de agentes: lo hace `agent-host` bajo la orden de Sentinel |

---

## 9. Capas y módulos

### 9.1 Capas

| Capa | Contenido | Puede depender de | No puede depender de |
|---|---|---|---|
| **Dominio** (`domain/`) | Entidades, objetos de valor, reglas puras, máquinas de estados y políticas puras | `shared/kernel`; tipos públicos de otros módulos permitidos | Node, Electron, PostgreSQL, Drizzle, React, E/S, reloj real |
| **Aplicación** (`application/`) | Casos de uso, puertos de salida (interfaces), servicios de aplicación, DTO y suscriptores de eventos | Dominio propio, `shared/*`, API pública de los módulos permitidos (sección 11) | Infraestructura de cualquier módulo, Node, Electron, PostgreSQL |
| **Infraestructura** (`infrastructure/`) | Adaptadores de los puertos: PostgreSQL con Drizzle, sistema de archivos, Git CLI, procesos, `safeStorage`, node-pty, clientes de protocolo | Aplicación y dominio propios, `shared/*`, bibliotecas externas aprobadas | Otros módulos, salvo su API pública |
| **Presentación** | Renderer (Studio) y *gateway* IPC de `main` | Renderer: contratos IPC. *Gateway*: API pública de los módulos | Renderer: cualquier módulo, Node o Electron |

Cada módulo expone una única superficie pública (`public.ts`): casos de uso de entrada, DTO, eventos y puertos que otros módulos pueden implementar o consumir. Nada fuera de ella es importable desde otro módulo.

**Puertos solo con uso real.** Un puerto se crea cuando existe al menos una implementación real y una sustitución en pruebas, o dos implementaciones reales. No se crean repositorios genéricos ni interfaces "por si acaso".

**Módulos que abarcan varios procesos.** Nexus y Terminal tienen una parte en `main` (registro, *broker*, decisiones) y otra en su proceso auxiliar (adaptadores, pseudoconsolas). Las dos partes se comunican solo por el protocolo de host (sección 12.3). Las funciones puras de Sentinel (detector de secretos, normalización de rutas, construcción del entorno mínimo) son código compartido que también se ejecuta en los procesos auxiliares; las **decisiones** de política se toman siempre en `main`.

### 9.2 Asignación de los grupos de requisitos

| Grupo de REQUIREMENTS | Módulo propietario | Observación |
|---|---|---|
| RF-STUDIO, RF-UX | Studio | Presentación |
| RF-PROJ | Core (componente `projects`) | Registro, *worktrees*, diffs y aplicación; persistencia en Memory; rutas y políticas en Sentinel |
| RF-CORE | Core | Motor común |
| RF-NEXUS | Nexus | Contrato y adaptadores |
| RF-MODE | Core (plantillas Manual, Automático, Comparar y Revisión cruzada), Fusion y Council | Las seis plantillas usan el mismo motor (REQUIREMENTS §13.6) |
| RF-CORTEX | Cortex | Incluye el arnés A/B único |
| RF-FUSION, RF-COUNCIL | Fusion, Council | Lógica propia de su modo |
| RF-MEMORY | Memory | Incluye copias y restauración |
| RF-EVO | Evolution | — |
| RF-SKILLS | Skills | Tipo A: herramientas del repositorio; tipo B: registro del producto |
| RF-TERMINAL | Terminal | — |
| RF-SENTINEL | Sentinel | — |
| RF-STORAGE | Memory (retención, compresión, duplicados, crecimiento de PostgreSQL) y Sentinel (disco, temporales, *worktrees*) | Reparto de REQUIREMENTS §9 |
| RNF y RN | Transversales | Sección 29 indica el componente que los aplica |

### 9.3 NOUS Studio

| Aspecto | Definición |
|---|---|
| Propósito | Interfaz principal: navegación, siete vistas, supervisión, visualización neuronal y configuración |
| Responsabilidades | Shell y navegación de siete vistas; Centro de control (`Ctrl+Enter`); presentación del estado de ejecución y de los agentes; resolución de aprobaciones por la usuaria; panel de terminal y monitor de recursos (DP-10); mapa neuronal para N agentes; temas claro y oscuro; movimiento reducido; accesibilidad y textos externalizados |
| Excluidas | Orquestación, acceso a datos o procesos, validación autoritativa (la hace `main`), decisiones de política, persistencia de secretos |
| Componentes internos | `AppShell`, `Navigation`, vistas (`workspace`, `projects`, `agents`, `flows`, `skills`, `history`, `settings`), `NeuralMap`, `TerminalPanel` (M2), `ResourceIndicators`, `ApprovalCenter`, *stores* (interfaz, lectura de ejecuciones, búferes de flujo), `NousClient`, catálogo de textos, tema |
| Puertos | `NousClient`: fachada tipada sobre `window.nous` (órdenes, consultas y suscripciones) |
| Adaptadores | Puente del preload; receptores de `MessagePort` |
| Contratos | `shared/contracts/ipc` (sección 12.2) |
| Casos de uso principales | Registrar y abrir proyectos; crear y lanzar tareas; aprobar o rechazar; cancelar; consultar historial, evidencias y consumo; revisar el diagnóstico de los agentes; cambiar preferencias y políticas con confirmación |
| Eventos | Consume `run.*`, `step.*`, `agent.*`, `approval.*`, `budget.*`, `resource.*`, `system.mode.*`, `terminal.*`. No produce eventos de dominio: emite órdenes |
| Dependencias permitidas | Contratos IPC, `shared/kernel` (solo código puro), React, Tailwind CSS 4, Motion |
| Errores | Envoltura `Result` de los contratos con códigos E-* (REQUIREMENTS §16.2) y mensajes accionables en español; límites de error por vista; resincronización ante huecos en la secuencia de eventos |
| Pruebas | Lógica de *stores* y transformaciones en entorno Node; componentes mediante E2E y regresión visual con Playwright; pruebas de teclado y de movimiento reducido |
| Entrega | M0: shell, siete vistas, Proyectos, mapa para N agentes con simulación. M1: Agentes, Historial, mapa con eventos reales. M2: panel de terminal, aprobaciones y notificaciones, métricas internas. M3: vista Skills |
| Trazabilidad | RF-STUDIO-001 a 012, RF-UX-001 a 014, RNF-ACC-001 a 003, RNF-PERF-001, 002, 004, RNF-I18N-001, RF-SENTINEL-020 |

### 9.4 NOUS Core

| Aspecto | Definición |
|---|---|
| Propósito | Motor común de orquestación y colaboración, y gestión de proyectos |
| Responsabilidades | Tareas, planes, ejecuciones, pasos, participantes y roles; dependencias y paralelismo; cola; máquina de estados; aprobaciones; cancelación; tiempos límite; reintentos controlados; recuperación; registro completo; las cinco primitivas; plantillas Manual, Automático, Comparar y Revisión cruzada; registro de las plantillas de Fusion y Council; proyectos, *worktrees*, diffs y aplicación de cambios |
| Excluidas | Hablar con proveedores (Nexus); preparar contexto o medir consumo (Cortex); decidir políticas (Sentinel); lógica propia de Fusión y Consejo |
| Componentes internos | `TaskService`, `Planner`, `ModeRegistry`, `CollaborationEngine` (primitivas), `ExecutionStateMachine`, `StepRunner`, `Scheduler`, `ApprovalService`, `CancellationService`, `TimeoutWatchdog`, `RetryPolicy`, `RecoveryService`, `EventRouter`, `EvidenceService`, `projects/` (`ProjectRegistry`, `GitService`, `WorktreeManager`, `DiffService`, `ChangeApplier`, `DependencyPreparer`) |
| Puertos | Salida: `AgentGateway` (Nexus), `ContextPort` y `BudgetPort` (Cortex), `RunStore`, `EventStore`, `ApprovalStore`, `ProjectStore`, `WorktreeStore`, `OperationJournal`, `ArtifactStore` (Memory), `PolicyDecisionPoint`, `AuditSink`, `ResourceSignals`, `ProcessControl` (Sentinel), `GitPort`, `ProjectFiles`, `Clock`, `IdGenerator`. Entrada: casos de uso públicos y `ModeTemplateRegistry` |
| Adaptadores | Git CLI (`execFile`, entorno mínimo); sistema de archivos con escritura por archivo temporal y renombrado; reloj del sistema |
| Contratos | `RunPlan`, `StepSpec`, `ModeTemplate`, `Primitive`, `ApprovalRequest`, eventos `run.*`, `step.*`, `approval.*`, `operation.*` |
| Casos de uso principales | `createTask`, `startRun`, `cancelRun`, `cancelParticipant`, `resolveApproval`, `resumeRun`, `reconcileOperation`, `registerProject`, `applyApprovedChanges` |
| Eventos | Produce `run.*`, `step.*`, `approval.*`, `operation.*`, `project.*`. Consume `agent.event.*` (Nexus), `budget.*` (Cortex), `resource.*` y `system.mode.*` (Sentinel) |
| Dependencias permitidas | Nexus, Cortex, Memory y Sentinel (API pública). Nunca Fusion ni Council |
| Errores | Transiciones inválidas rechazadas y auditadas sin efectos; taxonomía E-* por paso; reintento solo de operaciones idempotentes propias (RF-CORE-015) |
| Pruebas | Unitarias de la tabla de transiciones (todas las transiciones de REQUIREMENTS §13.1) y de las plantillas; integración del motor con el agente simulado; inyección de fallos y cierres en cada estado activo; aplicación de cambios con fallos inyectados |
| Entrega | M0: máquina de estados, registro de proyectos. M1: tareas, plan, Manual, aprobaciones, cancelación, recuperación. M2: paralelismo, cola, primitivas de colaboración, Comparar, *worktrees* y aplicación. M3: revisión estructurada, Automático y Revisión cruzada |
| Trazabilidad | RF-CORE-001 a 021, RF-PROJ-001 a 018, RF-MODE-001 a 005 y 007, RNF-REC-001, RN-002, RN-003, RN-019, RN-020, RN-026, RN-027 |

### 9.5 NOUS Nexus

| Aspecto | Definición |
|---|---|
| Propósito | Integrar agentes heterogéneos mediante un contrato neutral |
| Responsabilidades | Registro de agentes; capacidades declaradas y verificadas; diagnóstico; autenticación oficial; sesiones y turnos; normalización de eventos; aprobaciones del proveedor; cancelación; consumo y límites del plan; compatibilidad de versiones; perfiles aislados y suite de verificación del aislamiento |
| Excluidas | Decidir qué agente actúa (Core y Cortex); decidir políticas (Sentinel); preparar contexto (Cortex) |
| Componentes internos | Lado `main`: `AgentRegistry`, `CapabilityRegistry`, `AgentHostClient`, `ProfileManager`, `EffectiveConfigVerifier`, `IsolationSuiteRunner`, `VersionCompatibility`, `HealthMonitor`. Lado `agent-host`: `AdapterRuntime`, `SimulatedAdapter`, `CodexAppServerAdapter`, `ClaudeCodeCliAdapter`, `MetisAcpAdapter`, `JsonRpcStdioClient`, `StreamJsonClient`, normalizadores de eventos, `UsageMapper` |
| Puertos | `AgentAdapter` (contrato neutral, sección 13.2), `ProviderProcess` (lanzamiento supervisado), `ProfileStore`, `AgentStore` (puente sobre Memory, AD-26) |
| Adaptadores | Simulado, Codex (App Server), Claude Code (CLI oficial), METIS (ACP) |
| Contratos | `shared/contracts/agent`: capacidades, sesión, turno, eventos normalizados, solicitudes de aprobación, consumo, cuota, errores |
| Casos de uso principales | `diagnoseAgent`, `verifyIsolation`, `openSession`, `startTurn`, `resolveProviderApproval`, `cancelTurn`, `closeSession`, `readQuota` |
| Eventos | Produce `agent.status.*`, `agent.event.*` (taxonomía normalizada), `agent.usage.*`, `agent.quota.*`, `agent.approval.requested`. Consume `approval.resolved`, `run.cancel.requested` |
| Dependencias permitidas | Sentinel (política efectiva, entorno mínimo, terminación de procesos) |
| Errores | Clasificación E-AUTH, E-RATE, E-NET, E-TIMEOUT, E-PROVIDER, E-CONFIG (RF-NEXUS-012); mensajes no válidos del proveedor aíslan la sesión, no el host |
| Pruebas | Suite común de contrato para todos los adaptadores (sección 24.4); reproducción de transcripciones grabadas y saneadas; pruebas de protocolo con mensajes malformados, excesivos o desordenados; suite de aislamiento solo con adaptadores reales y manual |
| Entrega | M0: contrato y adaptador simulado. M1: Codex, diagnóstico, perfiles aislados, compatibilidad. M2: Claude Code (condicionado), PoC de METIS. M3: METIS si su PoC es satisfactoria |
| Trazabilidad | RF-NEXUS-001 a 020, RN-007 a 009, RN-021, RN-022, RN-034, RNF-AVAIL-002 |

### 9.6 NOUS Cortex

| Aspecto | Definición |
|---|---|
| Propósito | Seleccionar el contexto mínimo útil y gestionar el consumo con evidencia |
| Responsabilidades | Interpretar las necesidades de contexto; resolver fuentes; recuperar selectivamente; filtrar información sensible; eliminar redundancias; ensamblar con referencias; presupuestos; registro del consumo; perfiles; enrutamiento; caché; arnés A/B único |
| Excluidas | Persistir conocimiento (Memory); decidir políticas de acceso (Sentinel); enviar al proveedor (Nexus) |
| Componentes internos | `ContextPlanner`, `SourceResolver`, `Retriever`, `SensitivityFilter`, `Deduplicator`, `Assembler`, `TokenEstimator`, `BudgetManager`, `ContextManifestService`, `ConsumptionLedger`, `ProfileCatalog`, `StrategyRegistry`, `DiffContextTracker` (M2 condicionado), `Router` (M3), `ContextCache` (M3), `GraphifyClient` (M3 condicionado), `AbHarness` (M2) |
| Puertos | `SourceReader` (archivos del proyecto con `PathGuard`), `KnowledgeQuery` (Memory), `SkillCatalog` (Skills), `StructureAnalyzer` (Graphify), `LedgerStore`, `ManifestStore`, `BudgetStore`, `ResourceProfileStore`, `ExperimentStore` (Memory) |
| Adaptadores | Lector de archivos con *hash*; cliente de Graphify en un proceso supervisado; persistencia del libro de consumo |
| Contratos | `ContextRequest`, `ContextManifest` (referencias con ruta, rango y *hash*), `Budget`, `UsageRecord`, `StrategyFlag`, `AbExperiment` |
| Casos de uso principales | `prepareContext`, `checkBudget`, `recordUsage`, `recommendRoute`, `runExperiment`, `previewContext` |
| Eventos | Produce `budget.warning`, `budget.exhausted`, `context.prepared`, `usage.recorded`. Consume `agent.usage.*`, `run.completed`, `knowledge.changed` |
| Dependencias permitidas | Memory, Skills (y Sentinel para filtrado y rutas) |
| Errores | E-BUDGET con pausa en un punto seguro (RN-031); fuentes ilegibles o denegadas se excluyen y se informan; Graphify no disponible: se continúa sin él |
| Pruebas | Unitarias del ensamblado, deduplicación, estimación y contabilidad sin doble cómputo; integración con proyectos de prueba; evaluaciones A/B según el protocolo BM-12 |
| Entrega | M1: contexto selectivo, presupuestos, registro y cuota. M2: perfiles, redundancias, A/B, overhead, contexto diferencial condicionado. M3: recuperación de conocimiento, caché, enrutamiento, Graphify condicionado. PM: compresión de conversaciones y Skills selectivas |
| Trazabilidad | RF-CORTEX-001 a 015, RNF-TOK-001 a 003, RN-014, RN-028, RN-029, RN-031, RN-033 |

### 9.7 NOUS Fusion

| Aspecto | Definición |
|---|---|
| Propósito | Lógica propia del modo Fusión sobre el motor común |
| Responsabilidades | Plantilla de Fusión; detección y clasificación de discrepancias; resolución mediante rondas de aclaración acotadas; selección del sintetizador; verificación del resultado |
| Excluidas | Ejecutar participantes, intercambiar artefactos, acotar rondas o sintetizar por su cuenta: usa las primitivas de Core |
| Componentes internos | `FusionTemplate`, `DiscrepancyDetector`, `DiscrepancyResolver`, `SynthesizerSelector`, `FusionVerification` |
| Puertos | `ModeTemplateRegistry` y API de primitivas de Core |
| Adaptadores | Ninguno propio |
| Contratos | `Discrepancy` (decisión de diseño, hecho verificable, alcance, riesgo, estilo), `Resolution`, `SynthesisPlan` |
| Casos de uso principales | Ejecutar Fusión; resolver una discrepancia; verificar la síntesis en un *worktree* |
| Eventos | Produce `fusion.discrepancy.*`, `fusion.synthesis.*`. Consume los eventos de las primitivas |
| Dependencias permitidas | Core (API pública) |
| Errores | Discrepancias sin resolver al agotar las rondas se presentan como tales; una síntesis que falla la verificación no se presenta como aprobable |
| Pruebas | Plantilla con el agente simulado y discrepancias controladas; verificación en *worktree* de prueba |
| Entrega | M2 |
| Trazabilidad | RF-FUSION-003, 004, 006, 008, RF-MODE-006 |

### 9.8 NOUS Council

| Aspecto | Definición |
|---|---|
| Propósito | Lógica propia del modo Consejo sobre el motor común |
| Responsabilidades | Definición de la deliberación; roles; fases; acuerdos y desacuerdos; evaluación y recomendación; registro de la decisión |
| Excluidas | Revisar o acotar rondas por su cuenta; depender del plugin claude-council (RN-015) |
| Componentes internos | `CouncilTemplate`, `DeliberationDefinition`, `RoleCatalog`, `AgreementAnalyzer`, `RecommendationBuilder`, `DecisionRecorder` |
| Puertos | `ModeTemplateRegistry` y primitivas de Core; `DecisionStore` y `DeliberationStore` (Memory) |
| Adaptadores | Ninguno propio |
| Contratos | `Deliberation`, `Position`, `Agreement`, `Recommendation`, `DecisionRecord` |
| Casos de uso principales | Definir y ejecutar una deliberación; registrar la decisión |
| Eventos | Produce `council.position.*`, `council.recommendation.ready`, `decision.recorded`. Consume los eventos de las primitivas |
| Dependencias permitidas | Core y Memory (API pública) |
| Errores | Límites de rondas, tiempo y presupuesto con cierre explícito (RN-019) |
| Pruebas | Plantilla con agentes simulados, crecimiento del consumo con N y rondas, registro de la decisión |
| Entrega | M3 |
| Trazabilidad | RF-COUNCIL-001, 002, 003, 005, 006, 008, RF-MODE-008, RN-015 |

### 9.9 NOUS Memory

| Aspecto | Definición |
|---|---|
| Propósito | Persistencia y ciclo de vida del conocimiento y del historial |
| Responsabilidades | Esquema y migraciones; repositorios; historial inmutable de ejecuciones; memoria por proyecto; conocimiento tipificado, decisiones, procedencia, versiones y vigencia; búsqueda de texto completo; retención; almacén de artefactos; copias, restauración y exportación; diario local de respaldo |
| Excluidas | Decidir qué conocimiento es válido (la usuaria, a partir de Evolution); supervisar el disco (Sentinel) |
| Componentes internos | `Database` (conexiones y transacciones), `MigrationRunner`, `EnvironmentGuard`, repositorios por agregado, `ArtifactStore`, `VersioningService` (compartido con Skills), `KnowledgeLifecycle`, `ValidityTracker`, `SearchService`, `RetentionService`, `BackupService`, `RestoreService`, `ExportService`, `FallbackJournal` |
| Puertos | Repositorios expuestos a los demás módulos; `BlobStorage`; `DumpTool` (pg_dump y pg_restore) |
| Adaptadores | `pg` + Drizzle; sistema de archivos con escritura atómica por archivo; procesos de PostgreSQL de corta duración |
| Contratos | Tipos de los agregados (detalle en DOMAIN_MODEL.md), `ArtifactRef` (SHA-256), `BackupManifest`, `RetentionPolicy` |
| Casos de uso principales | Persistir y consultar ejecuciones; buscar conocimiento; versionar y restaurar; aplicar retención; crear, verificar y restaurar copias; exportar |
| Eventos | Produce `knowledge.changed`, `backup.*`, `retention.*`, `db.availability.*`. Consume `run.*` para el historial y `evolution.proposal.approved` |
| Dependencias permitidas | Solo `shared/*` y PostgreSQL (REQUIREMENTS §9) |
| Errores | E-DB con paso al modo degradado y diario local (RNF-AVAIL-003, RNF-REC-001); E-INTEGRITY ante *hash* de artefacto inválido |
| Pruebas | Integración contra `nous_test` con esquema por ejecución de prueba; migraciones sobre base nueva y sobre la versión anterior con datos (RNF-TEST-003); restauración completa con verificación de referencias |
| Entrega | M0: persistencia, migraciones, memoria por proyecto. M1: historial, copias manuales y restauración. M3: conocimiento, decisiones, versiones, vigencia, búsqueda, exportación, retención, copias programadas |
| Trazabilidad | RF-MEMORY-001 a 016, RF-STORAGE-003, 004, 005, 008, RNF-SEC-005, RNF-AVAIL-003, RNF-REC-001, RN-013, RN-017 |

### 9.10 NOUS Evolution

| Aspecto | Definición |
|---|---|
| Propósito | Aprendizaje continuo basado en ejecuciones verificadas, sin reentrenar modelos |
| Responsabilidades | Seleccionar ejecuciones verificadas (RN-012); extraer evidencias; generar propuestas de procedimiento e invalidación (M3), y de errores recurrentes y Skills (PM); pedir evaluación A/B cuando la propuesta afecta al comportamiento de los agentes |
| Excluidas | Activar nada sin aprobación; reentrenar modelos; proponer o modificar políticas de Sentinel; promover información no verificada |
| Componentes internos | `VerifiedRunCollector`, `EvidenceExtractor`, `ProposalGenerator`, `InvalidationProposer`, `ProposalQueue`, `EvaluationRequester` |
| Puertos | `RunHistoryQuery`, `KnowledgeWriter` (solo crea candidatos), `ProposalStore` (Memory), `ExperimentPort` (Cortex), `SkillDraftPort` (Skills, PM) |
| Adaptadores | Ninguno propio |
| Contratos | `Proposal` (tipo, evidencia, procedencia, estado), `EvaluationRequest` |
| Casos de uso principales | Generar propuestas tras una ejecución verificada; presentar la cola de revisión; aplicar la decisión de la usuaria |
| Eventos | Produce `evolution.proposal.created`, `evolution.proposal.approved`, `evolution.proposal.rejected`. Consume `run.verified`, `knowledge.changed` |
| Dependencias permitidas | Memory, Cortex y Skills. **Nunca Sentinel** |
| Errores | Una propuesta sin evidencia verificable no se crea; un fallo de evaluación deja la propuesta en revisión |
| Pruebas | Unitarias de la selección (RN-012) y de la exclusión de políticas; integración del flujo completo con aprobación simulada de la usuaria en pruebas |
| Entrega | M3: registro de ejecuciones verificadas, procedimientos e invalidación. PM: errores recurrentes y propuestas de Skills |
| Trazabilidad | RF-EVO-001, 002, 003, 006, 007, 011, RN-011, RN-012 |

### 9.11 NOUS Skills

| Aspecto | Definición |
|---|---|
| Propósito | Registro y ciclo de vida de las Skills de tipo A y B |
| Responsabilidades | Separar tipos A y B; herramientas del repositorio para el tipo A (fuente única, réplica generada, bloqueo); descubrimiento y registro (M3); cuarentena, análisis estático, compatibilidad, dependencias, permisos, activación, versiones, integridad, licencias y revocación (PM) |
| Excluidas | Conceder permisos (Sentinel); activar sin aprobación (RN-006); escribir en el repositorio del proyecto para entregar Skills |
| Componentes internos | Tipo A: `tools/skills/` (fuera de la aplicación). Tipo B: `SkillRegistry`, `SkillStore`, `QuarantineService`, `StaticAnalyzer`, `IntegrityVerifier`, `CompatibilityMatrix`, `ActivationService`, `RevocationService`, `SkillDelivery` (condicionado a PoC-10) |
| Puertos | `SkillCatalog` (consumido por Cortex), `PermissionRequestPort` (Sentinel), `VersioningService` (Memory), `SkillRegistryStore` (puente sobre Memory, AD-26), `CapabilityQuery` (Nexus) |
| Adaptadores | Almacén de archivos fuera de las rutas que escanean los agentes; verificador de *hash* |
| Contratos | `SkillManifest`, `SkillVersion`, `SkillState` (REQUIREMENTS §13.3), `PermissionRequest` |
| Casos de uso principales | Registrar; poner en cuarentena; analizar; aprobar; activar por proyecto; revocar; verificar integridad antes de cada uso |
| Eventos | Produce `skill.*`. Consume `evolution.proposal.approved` (PM) |
| Dependencias permitidas | Sentinel, Nexus (consulta de capacidades) y Memory (versionado) |
| Errores | E-INTEGRITY: suspensión y alerta; dependencias o compatibilidad no satisfechas bloquean la activación |
| Pruebas | Validación de la réplica y del bloqueo del tipo A; ciclo de vida completo con Skills de prueba; análisis estático con muestras maliciosas |
| Entrega | M0: distinción de tipos y diseño del tipo A (implementación en fase posterior). M3: descubrimiento y registro. PM: ciclo operativo completo |
| Trazabilidad | RF-SKILLS-001 a 012, 015, 016, RN-005, RN-006 |

### 9.12 NOUS Terminal

| Aspecto | Definición |
|---|---|
| Propósito | Terminal personal real y supervisión de solo lectura de los procesos de agentes |
| Responsabilidades | Sesiones de PowerShell, CMD y Git Bash; pestañas; redimensionamiento; directorio por proyecto; entrada y salida; cancelación; búferes limitados; filtrado de secretos al persistir; vistas de procesos de agentes; compartir una selección (M3) |
| Excluidas | Ejecutar acciones de agentes; permitir que un agente lea, escriba o cree sesiones personales |
| Componentes internos | Lado `main`: `TerminalBroker`, `AgentProcessMonitor`, `SelectionShare` (M3), `OutputReducer` (M3). Lado `pty-host`: `SessionManager`, `ShellCatalog`, `PtyAdapter`, `FlowController`, `RingBuffer`, `OverflowWriter` |
| Puertos | `PtyPort`, `ShellDiscovery`, `OverflowStorage`, `TerminalSessionStore` (puente sobre Memory, AD-26) |
| Adaptadores | node-pty sobre ConPTY; archivos comprimidos con tiempo de vida |
| Contratos | `TerminalSession`, `TerminalChunk`, `ResizeRequest`, `ProcessView` |
| Casos de uso principales | Abrir, escribir, redimensionar, interrumpir y cerrar sesiones; observar procesos de agentes; compartir una selección con vista previa |
| Eventos | Produce `terminal.session.*`. Consume `process.*` de `agent-host` para las vistas de solo lectura |
| Dependencias permitidas | Sentinel |
| Errores | E-PTY: la sesión termina con error y las demás continúan |
| Pruebas | Integración con shells reales en el equipo de referencia; salidas masivas (BM-05); secuencias de control no confiables; separación de sesiones |
| Entrega | M2 (condicionado a PoC-07). M3: análisis asistido y reducción de repeticiones. PM: paneles divididos, marcas y bloques, restauración de la disposición |
| Trazabilidad | RF-TERMINAL-001 a 018, RN-010, RNF-PERF-005 |

### 9.13 NOUS Sentinel

| Aspecto | Definición |
|---|---|
| Propósito | Seguridad, políticas, auditoría, recursos, fallos, degradación y declaración de garantías |
| Responsabilidades | Credenciales; IPC seguro y validación; políticas por agente y proyecto con prevalencia de la más restrictiva; acciones sensibles; acceso a rutas; red; *prompt injection*; auditoría encadenada; registros; recursos y concurrencia; detección de fallos y modos degradados; transparencia de envíos; inmutabilidad de políticas; CSP; árboles de procesos; secretos; entorno mínimo; historial de shells; garantías verificables; disco, temporales y *worktrees* |
| Excluidas | Lógica funcional de los módulos. No depende de ningún módulo funcional |
| Componentes internos | `PolicyStore`, `PolicyEngine`, `PolicyDecisionPoint`, `SensitiveActionCatalog`, `PathGuard`, `NetworkPolicy`, `EnvBuilder`, `CredentialVault`, `SecretDetector`, `AuditLog`, `Logger`, `ResourceMonitor`, `ConcurrencyAdvisor`, `FailureDetector`, `DegradationManager`, `ProcessRegistry`, `TreeTerminator`, `StorageMonitor`, `TempManager`, `WorktreeQuota`, `GuaranteeDiagnostics`, `IpcGuard`, `OutboundDataRecorder` |
| Puertos | `SecretVault` (`safeStorage`), `AuditStore`, `PolicyStore`, `ProcessStore`, `ProcessEnumerator`, `ProcessKiller`, `DiskInfo`, `MetricsSource` |
| Adaptadores | `safeStorage` asíncrono; puentes sobre Memory para `AuditStore`, `PolicyStore` y `ProcessStore` (AD-26), con la tabla de auditoría de solo inserción para el rol de ejecución; enumeración y terminación de procesos de Windows (PoC-06); `fs.statfs`; `app.getAppMetrics()` |
| Contratos | `Policy`, `PolicyDecision` (permitir, denegar, requerir aprobación, bloquear capacidad), `AuditEntry`, `GuaranteeReport`, `ResourceSnapshot`, `SystemMode` |
| Casos de uso principales | Decidir una acción; construir el entorno de un proceso; registrar en la auditoría; verificar la cadena; supervisar recursos; terminar un árbol; diagnosticar garantías; cambiar una política con confirmación |
| Eventos | Produce `resource.*`, `system.mode.*`, `policy.changed`, `audit.verified`, `process.*`. Consume `agent.event.*` para la transparencia de envíos y la detección de fallos |
| Dependencias permitidas | Solo `shared/*`, el sistema operativo y PostgreSQL |
| Errores | E-POLICY, E-CONFIG, E-INTEGRITY, E-RESOURCE, E-DISK, E-PROCESS (REQUIREMENTS §16.2). Ante una duda de seguridad, bloquea |
| Pruebas | Suite de seguridad (RNF-TEST-004): IPC malformado, rutas, *junctions*, entorno, secretos, CSP, inmutabilidad de políticas, cadena de auditoría; suite de aislamiento con adaptadores reales |
| Entrega | M0: credenciales, IPC, validación, auditoría, registros, CSP, secretos, temporales. M1: políticas, procesos, rutas, red, inyección, recursos, fallos, degradación, transparencia, entorno mínimo, historial de shells, garantías. M2: concurrencia, disco y *worktrees* |
| Trazabilidad | RF-SENTINEL-001 a 025, RF-STORAGE-001, 006, 007, 010, 011, RNF-SEC-001 a 006, RNF-PRIV-001, 003, RNF-RES-001 a 003, RNF-OBS-001, RN-016, RN-018, RN-032 |

### 9.14 Mecanismos compartidos sin duplicación

| Mecanismo | Único propietario | Consumidores |
|---|---|---|
| Orquestación y primitivas | Core (`CollaborationEngine`) | Fusion, Council, plantillas de Core |
| Evaluación A/B | Cortex (`AbHarness`) | Evolution, Skills, BM-12 |
| Versionado | Memory (`VersioningService`) | Conocimiento, decisiones, Skills de tipo B |
| Retención | Memory (`RetentionService`), con RN-017 | Todas las categorías de datos |
| Detector de secretos | Sentinel (`SecretDetector`) | Registros, eventos, evidencias, terminal, exportaciones, contexto |
| Decisión de política | Sentinel (`PolicyDecisionPoint`) | Core, Nexus, Terminal, Skills, *gateway* IPC |
| Terminación de procesos | Sentinel (`TreeTerminator`), ejecutado en el proceso que creó el árbol | Nexus, Terminal, Core |

---

## 10. Estructura del repositorio

### 10.1 Organización por módulo frente a organización por capas

| Criterio | Por capas (`domain/`, `application/`, `infrastructure/` globales) | **Por módulo, con capas dentro (elegida)** |
|---|---|---|
| Cohesión | Un cambio funcional toca varias carpetas lejanas | Un cambio funcional se concentra en su módulo |
| Trazabilidad con REQUIREMENTS §9 | Indirecta | Directa: un directorio por módulo |
| Fronteras entre módulos | Difíciles de verificar | Verificables por ruta (`src/modules/<m>/`) |
| Riesgo | Capa de dominio común que crece sin dueño | Duplicación entre módulos; se mitiga con `shared/kernel` y los mecanismos únicos de la sección 9.14 |

La estructura se decide en AD-02. **No se crea ningún directorio en esta fase.**

### 10.2 Árbol propuesto

```text
NOUS/
├── AGENTS.md · CLAUDE.md                   # instrucciones compactas para agentes de desarrollo
├── package.json · package-lock.json        # un único paquete npm (AD-01)
├── tsconfig.base.json · tsconfig.*.json     # configuraciones por destino: main, preload, renderer, hosts, tests
├── eslint.config.*                          # incluye las reglas de importación de la sección 11
├── vitest.config.* · playwright.config.*
├── <configuración de build>                 # según PoC-01 (DP-29)
├── src/
│   ├── shared/                              # sin Node, Electron, DOM ni E/S
│   │   ├── kernel/                          # Result, errores E-*, identificadores, tiempo inyectable, eventos base
│   │   └── contracts/
│   │       ├── ipc/                         # canales renderer ↔ main + esquemas Zod
│   │       ├── host/                        # protocolo main ↔ agent-host / pty-host
│   │       ├── agent/                       # contrato neutral de Nexus
│   │       └── events/                      # taxonomía de eventos internos y normalizados
│   ├── modules/
│   │   ├── core/        {domain, application, infrastructure, projects, public.ts}
│   │   ├── nexus/       {domain, application, infrastructure/{host-client, profiles}, adapters/{simulated, codex, claude-code, metis, protocol}, public.ts}
│   │   ├── cortex/      {domain, application, infrastructure, public.ts}
│   │   ├── fusion/      {domain, application, public.ts}
│   │   ├── council/     {domain, application, public.ts}
│   │   ├── memory/      {domain, application, infrastructure/{postgres/schema, artifacts, backup, journal}, public.ts}
│   │   ├── evolution/   {domain, application, public.ts}
│   │   ├── skills/      {domain, application, infrastructure, public.ts}
│   │   ├── terminal/    {domain, application, infrastructure/{broker, pty}, public.ts}
│   │   └── sentinel/    {domain, application, infrastructure/{vault, audit, processes, os}, public.ts}
│   └── app/
│       ├── main/                            # bootstrap, raíz de composición, ventanas, gateway IPC, supervisor de hosts, bridges/ (AD-26)
│       ├── preload/                         # puente contextBridge
│       ├── hosts/
│       │   ├── agent-host/                  # entrada y raíz de composición del utilityProcess de agentes
│       │   └── pty-host/                    # entrada del utilityProcess de terminal (M2)
│       └── renderer/                        # NOUS Studio
│           ├── shell/                       # AppShell, navegación, temas, atajos
│           ├── views/                       # workspace, projects, agents, flows, skills, history, settings
│           ├── components/                  # componentes visuales reutilizables de Arctic Glass
│           ├── neural-map/                  # componente React + motor Canvas (lógica matemática del prototipo)
│           ├── terminal/                    # integración de xterm.js (M2)
│           ├── state/                       # stores externos y lectura de ejecuciones
│           ├── i18n/                        # catálogo de textos en español
│           └── styles/                      # tokens de Arctic Glass y Tailwind CSS 4
├── db/
│   └── migrations/                          # SQL generado por Drizzle Kit, revisado y versionado
├── tests/
│   ├── integration/                         # PostgreSQL (nous_test), Git, archivos, procesos
│   ├── contract/                            # suite común de adaptadores; transcripciones grabadas y saneadas
│   ├── ipc/                                 # contratos IPC y validación del remitente
│   ├── security/                            # RNF-TEST-004 y suite de aislamiento (manual con adaptadores reales)
│   ├── recovery/                            # inyección de fallos y cierres
│   ├── e2e/                                 # Playwright con Electron
│   ├── visual/                              # regresión visual
│   ├── real/                                # pruebas con proveedores reales: manuales y con presupuesto
│   └── fixtures/                            # proyectos desechables, señuelos y credenciales ficticias
├── bench/                                   # protocolos e instrumentos de BM-01 a BM-12
├── evals/                                   # conjuntos de tareas versionados del protocolo BM-12
├── docs/
│   ├── REQUIREMENTS.md · ARCHITECTURE.md · DOMAIN_MODEL.md
│   ├── SECURITY.md · DESIGN_SYSTEM.md · DEVELOPMENT_STANDARDS.md
│   └── index.html · neural-map.js · studio.css · NOETRA_Prompt_de_arranque   # referencias de diseño originales (RN-030)
├── .agents/skills/                          # Skills de tipo A: fuente única (fase posterior, RF-SKILLS-015)
├── .claude/skills/                          # réplica generada del tipo A
├── skills.lock.json                         # trazabilidad del tipo A
└── tools/
    ├── skills/                              # sincronización y validación del tipo A
    ├── arch/                                # verificador de dependencias y ciclos (sección 11.4)
    ├── db/                                  # salvaguarda de entorno para migraciones y pruebas
    └── trace/                               # informe de requisitos P1 sin prueba (RNF-QUAL-001)
```

**Reglas de la estructura**

1. Las pruebas unitarias se colocan junto al código (`*.test.ts`). Las suites transversales viven en `tests/`.
2. Los originales de diseño permanecen en `docs/` sin modificarse ni moverse (RN-030). Studio los usa como referencia, no como código: la lógica matemática del mapa se porta a `neural-map/` conservando su comportamiento (RF-UX-004).
3. El esquema de Drizzle vive en `modules/memory/infrastructure/postgres/schema`. Las migraciones generadas se guardan en `db/migrations` y se revisan antes de confirmarlas.
4. `.agents/`, `.claude/skills/`, `skills.lock.json` y `tools/skills/` corresponden al diseño P7 y se crean en la fase de Skills, no en esta. `.claude/settings*.json` y `.codex/config.toml` son configuración de desarrollo: no se distribuyen (S-10) y no forman parte del producto.
5. Los adaptadores de Nexus residen en `modules/nexus/adapters/`. Solo los importa la raíz de composición de `agent-host`.

---

## 11. Reglas de dependencias

### 11.1 Dependencias entre módulos

Se respeta la dirección de REQUIREMENTS §9 y §21.2. Sentinel es transversal y no depende de ningún módulo funcional.

```mermaid
flowchart LR
  Studio -.->|"solo contratos IPC"| GW["Gateway IPC (main)"]
  GW --> Core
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
  Skills --> Nexus
  Terminal --> Sentinel
  Nexus --> Sentinel
  Skills --> Sentinel
  Core --> Sentinel
  Cortex --> Sentinel
  Memory --> PG[(PostgreSQL)]
```

| Módulo | Puede importar la API pública de | Nunca importa |
|---|---|---|
| Core | Nexus, Cortex, Memory, Sentinel | Fusion, Council, Evolution, Terminal, Studio |
| Fusion | Core | El resto |
| Council | Core, Memory | El resto |
| Nexus | Sentinel | Core, Cortex, Memory, Skills y el resto |
| Cortex | Memory, Skills, Sentinel | Core, Nexus, Evolution |
| Memory | — | Todos |
| Evolution | Memory, Cortex, Skills | Sentinel y el resto |
| Skills | Sentinel, Nexus, Memory (solo `VersioningService`) | Core, Cortex, Evolution |
| Terminal | Sentinel | Core y el resto: se comunica por eventos |
| Sentinel | — | Todos los módulos funcionales |

**Notas**

- Cortex usa Sentinel solo para el filtrado de rutas y secretos (funciones puras y `PolicyDecisionPoint`). Es una dependencia hacia un módulo transversal y no crea ciclos.
- Skills usa el `VersioningService` de Memory porque REQUIREMENTS exige un único mecanismo de versionado (RF-MEMORY-007, RF-SKILLS-010). Memory no depende de Skills.
- La raíz de composición de `main` registra las plantillas de Fusion y Council en el `ModeTemplateRegistry` de Core. Core no conoce esos módulos (RNF-MOD-002).
- **Puentes de persistencia (AD-26).** Nexus, Terminal y Sentinel no pueden depender de Memory, y Skills solo puede usar su `VersioningService`. Cuando necesitan persistir, declaran un puerto propio (`AgentStore`, `TerminalSessionStore`, `AuditStore`, `PolicyStore`, `ProcessStore`, `SkillRegistryStore`) que implementa un puente en `app/main/bridges/` usando la API pública de Memory. El puente pertenece a la raíz de composición y no crea dependencias entre módulos.
- Terminal no importa Nexus ni Core. Recibe la actividad de los procesos de agentes como eventos del bus y como flujos de `agent-host`.

### 11.2 Dependencias entre capas y procesos

| Origen | Puede importar | Prohibido |
|---|---|---|
| `shared/kernel` | Biblioteca estándar de TypeScript | Cualquier otro código del repositorio; Node; Electron; DOM |
| `shared/contracts` | `shared/kernel`, Zod | Módulos, Node, Electron |
| `modules/*/domain` | `shared/kernel`, `shared/contracts`, dominio propio, tipos públicos de los módulos permitidos | Aplicación, infraestructura, Node, Electron, `pg`, Drizzle, React |
| `modules/*/application` | Dominio propio, `shared/*`, API pública de los módulos permitidos | Infraestructura de cualquier módulo, Node, Electron, `pg`, Drizzle |
| `modules/*/infrastructure` y `adapters` | Aplicación y dominio propios, `shared/*`, bibliotecas aprobadas | Infraestructura de otros módulos |
| `app/main` | Todo lo anterior (raíz de composición) | `app/renderer`, `app/preload` |
| `app/preload` | `shared/contracts/ipc`, `electron` (`contextBridge`, `ipcRenderer`) | Módulos, Node |
| `app/hosts/agent-host` | Nexus (adaptadores e infraestructura), funciones puras de Sentinel, `shared/*` | Core, Cortex, Memory, PostgreSQL |
| `app/hosts/pty-host` | Infraestructura de Terminal, funciones puras de Sentinel, `shared/*` | Nexus, Core, PostgreSQL |
| `app/renderer` | `shared/contracts/ipc`, `shared/kernel`, React, Tailwind CSS 4, Motion | `modules/*`, Node, Electron, `pg` |
| Pruebas | Cualquier capa del módulo probado | Datos reales: solo entorno `test` (sección 16.4) |

### 11.3 Reglas adicionales

1. **Sin ciclos** entre módulos, entre capas ni entre archivos de un mismo módulo.
2. **Ningún tipo de un proveedor sale de su adaptador** (DP-28). Los tipos generados a partir de los esquemas del App Server, de stream-json o de ACP solo se importan dentro de `adapters/<proveedor>/`.
3. **Electron y PostgreSQL quedan fuera del dominio** (RNF-MOD-001).
4. **Solo la infraestructura de Memory importa `pg` o Drizzle.** Memory es la única dueña del esquema y de las migraciones. Los demás módulos acceden a sus datos por la API pública de Memory o, si su dependencia hacia Memory no está permitida, por los puentes de la raíz de composición (AD-26).
5. **Solo `app/main` crea procesos auxiliares**, y solo la infraestructura de Sentinel, Nexus, Terminal y Memory (`pg_dump`) lanza procesos hijos, siempre con el `EnvBuilder`.
6. Las dependencias externas nuevas requieren la verificación previa de RN-025 y quedan fijadas en el lockfile (RNF-SEC-004).
7. **Las dependencias específicas de Windows** (shells, ConPTY, DPAPI, rutas, enumeración y terminación de procesos) **se confinan en adaptadores de plataforma** de la infraestructura de Sentinel, Terminal y Core. El dominio y la aplicación no llaman a APIs exclusivas de Windows (RNF-PORT-002).

### 11.4 Verificación automática

- **Reglas de importación de ESLint** (`no-restricted-imports` por patrones de ruta) en cada capa y proceso.
- **Verificador propio** en `tools/arch/`, basado en el compilador de TypeScript, que ya es una dependencia. Recorre el grafo de importaciones, comprueba la matriz de las secciones 11.1 y 11.2 y detecta ciclos. Se ejecuta en CI y falla ante cualquier infracción.
- **Configuraciones de TypeScript por destino.** El renderer no incluye los tipos de Node, y el dominio no incluye los de Node ni los del DOM.

No se añade una herramienta externa de análisis de dependencias sin la verificación de RN-025.

---

## 12. Contratos de comunicación

### 12.1 Principios

1. **Todo lo que cruza una frontera de confianza se valida con Zod en el receptor**: IPC, protocolo de host, mensajes de proveedores, archivos importados y configuraciones.
2. **Envoltura común de resultados:** `{ ok: true, value }` o `{ ok: false, error: { code, message, details?, correlationId } }`, con `code` de la taxonomía E-* (REQUIREMENTS §16.2). Las excepciones no cruzan fronteras.
3. **Versionado:** cada familia de contratos tiene una versión. Dentro de la aplicación, las tres partes se compilan juntas. Para los datos persistidos y los proveedores externos, la compatibilidad se gestiona de forma explícita (secciones 13.7 y 16.7).
4. **Límites de tamaño** en todos los canales: un mensaje que supere su límite se rechaza con E-VALIDATION y no se procesa parcialmente. Los valores son candidatos y se fijan con BM-03 y BM-05.
5. **Correlación:** todo mensaje lleva los identificadores disponibles: proyecto, ejecución, paso, agente, proceso y solicitud (RNF-OBS-001).

### 12.2 IPC entre renderer y main

| Tipo | Mecanismo | Uso | Ejemplos |
|---|---|---|---|
| Orden | `ipcRenderer.invoke` → `ipcMain.handle` | Cambia el estado; siempre devuelve una envoltura | `project.register`, `run.create`, `run.cancel`, `approval.resolve`, `policy.update` |
| Consulta | `invoke` | Lectura sin efectos, paginada y limitada | `project.list`, `run.get`, `history.search`, `agent.diagnostics` |
| Suscripción | `MessagePort` entregado por `main` | Flujos de eventos y de salida, por lotes | Eventos de ejecución, indicadores de recursos, salida de la terminal |

**Preload**

- Expone `window.nous` con `contextBridge.exposeInMainWorld`: un objeto congelado con una función por operación del contrato. Nunca expone `ipcRenderer` ni un `send` o `invoke` genéricos.
- Valida en el renderer la forma de la petición para dar errores tempranos. Esa validación no sustituye a la de `main`.
- Recibe los `MessagePort` de suscripción mediante un único canal de entrega y los envuelve en objetos con métodos de lectura y cierre.

**Gateway IPC de main**

1. Registra solo los canales declarados en `shared/contracts/ipc`. Cada canal tiene un esquema de entrada, un esquema de salida, un caso de uso y una clasificación (orden, consulta o acción sensible).
2. **Valida el remitente** en cada mensaje: el `webContents` debe pertenecer a una ventana registrada por NOUS; `event.senderFrame` debe existir, ser el *frame* principal y tener el origen de la aplicación (en producción, el esquema local de NOUS; en desarrollo, el servidor de Vite en loopback). Un remitente no válido se rechaza y se audita.
3. **Valida la entrada** con Zod (RF-SENTINEL-003) y rechaza los campos desconocidos.
4. Las acciones sensibles (resolución de aprobaciones de acciones sensibles, cambio de políticas, habilitación de capacidades o adaptadores, aceptación de un modo degradado, eliminación de datos y restauración) no se ejecutan con una confirmación que proceda solo del renderer (RF-STUDIO-008, RN-027):
   - `main` registra la solicitud, calcula la forma canónica de sus parámetros y muestra un **diálogo nativo de confirmación** propio, con el texto generado por `main` a partir de los parámetros validados;
   - solo si la usuaria confirma en ese diálogo, `main` emite un **token de un solo uso** vinculado a la acción, al *hash* de sus parámetros canónicos, a su contexto (proyecto, ejecución o aprobación y la versión de la entidad), al `webContents` y marco de origen, y a una vigencia corta;
   - al recibir la orden, `main` recalcula el *hash*, comprueba todos los vínculos, la vigencia y que el contexto no haya cambiado, y consume el token de forma atómica antes de ejecutar. Cualquier discrepancia rechaza la orden y se audita.
5. Limita la frecuencia por canal para contener un renderer comprometido o defectuoso.

**Flujos por `MessagePort`**

- `main` crea un `MessageChannelMain` por ventana y suscripción, entrega un extremo al renderer con `webContents.postMessage` tras validar el *frame* y conserva el otro.
- Los eventos se envían **por lotes** cada pocos milisegundos (valor candidato pendiente de BM-03) y llevan una **secuencia monótona por ejecución**. El renderer detecta los huecos y pide una resincronización por consulta.
- **Contrapresión:** cada suscripción tiene una cola acotada. Los eventos de estado (transiciones, aprobaciones, errores) nunca se descartan. Los eventos de alta frecuencia (deltas de texto, salida) se fusionan o se resumen si la cola se llena, y se marca la pérdida.
- **Saturación persistente:** si la cola de eventos de estado de una suscripción supera su límite (renderer bloqueado o defectuoso), `main` cierra ese puerto y el renderer se resincroniza por consulta al recuperarse. `main` nunca se bloquea esperando al renderer y ningún evento persistido se pierde, porque la consulta lo recupera de la base.

### 12.3 Protocolo de host (main ↔ agent-host y pty-host)

- Transporte: `MessagePort` del `utilityProcess` (`child.postMessage` y `process.parentPort`).
- Mensajes: `request` (con `id`), `response` (con el mismo `id`), `event` (con secuencia) y `cancel` (con el `id` de la petición).
- Validación con Zod en ambos extremos. El host desconfía de `main` lo mínimo imprescindible, pero valida igualmente para detectar defectos.
- **Latido:** el host emite un latido periódico. Si falta, `main` lo considera colgado, marca las operaciones afectadas y lo reinicia de forma acotada (RF-SENTINEL-014).
- **Arranque:** el primer mensaje del host declara su versión de protocolo y sus capacidades. Una discrepancia impide usarlo.
- **Datos binarios:** la salida de terminal viaja como `Uint8Array` por puertos dedicados, sin JSON.
- **Identidad y deduplicación de eventos:** cada evento de un host lleva una clave de origen estable (instancia del host, sesión, turno y secuencia local). `main` la persiste con una restricción de unicidad, de modo que un reenvío tras una reconexión no duplica eventos (DOMAIN_MODEL.md, tabla `events`).
- **Reinicio de un host:** los turnos en curso del host caído se marcan como interrumpidos y no se reenvían si ya se habían enviado al proveedor (RF-CORE-015); los pasos afectados se resuelven según la sección 14.5. Antes de arrancar la nueva instancia, los procesos hijos del host anterior se terminan con el mecanismo de la sección 19.5.

### 12.4 Eventos internos

| Campo | Contenido |
|---|---|
| `id` | Identificador único (idempotencia de la persistencia y de la reconciliación) |
| `type` | Nombre jerárquico (`run.state.changed`, `agent.event.tool_requested`…) |
| `seq` | Secuencia monótona por ejecución, asignada por `EventRouter` |
| `at` | Marca de tiempo del reloj inyectable |
| `correlation` | Proyecto, ejecución, paso, participante, agente y proceso |
| `simulated` | `true` en las ejecuciones simuladas (RN-021) |
| `payload` | Validado por el esquema del tipo; secretos ya redactados |

**Reglas**

1. **Persistir y después publicar.** Un evento confirmado se guarda antes de distribuirse y de mostrarse como confirmado (RNF-REC-001).
2. El bus es en proceso, tipado y con suscriptores registrados en las raíces de composición. Un suscriptor que falla no afecta a los demás; su error se registra.
3. Los eventos normalizados de los agentes siguen la taxonomía de RF-NEXUS-010. El evento original del proveedor solo se conserva si la política de retención lo permite.
4. Los eventos de alta frecuencia (deltas de texto) se agregan en el host y se persisten como bloques, no uno a uno. Sus límites se fijan con BM-03.

### 12.5 Puntos de validación

| Frontera | Validación |
|---|---|
| Renderer → main | Remitente, esquema, frecuencia y token de confirmación para acciones sensibles |
| main ↔ hosts | Esquema y versión de protocolo |
| Proveedor → adaptador | Esquema por versión del proveedor, tamaño máximo por mensaje y por línea, correlación de identificadores, orden de los eventos |
| Archivos importados (copias, exportaciones, Skills) | Esquema versionado, *hashes* y tamaño |
| Configuración de NOUS | Esquema con valores por defecto seguros. Un archivo inválido no se aplica parcialmente |

---

## 13. Arquitectura de agentes (NOUS Nexus)

### 13.1 Principios

1. **Contrato neutral primero.** El contrato se define antes del primer adaptador real y lo implementa desde M0 el agente simulado (RF-NEXUS-002, RF-NEXUS-018).
2. **Capacidades heterogéneas.** Nada supone que todos los proveedores sean iguales (RN-009). Cada capacidad tiene un estado: *verificada*, *declarada* o *desconocida* (RF-NEXUS-003).
3. **Autenticación solo por el flujo oficial.** NOUS no extrae, copia, lee, almacena, intercepta ni reutiliza tokens OAuth ni archivos de credenciales; no usa `chatgptAuthTokens` (RN-034, RF-NEXUS-004).
4. **Sin facturación implícita.** Ningún adaptador cambia por su cuenta a una API de pago (RN-033).
5. **Orden de integración** (DP-28): simulado (M0), Codex (M1), Claude Code (M2, condicionado), METIS (M3, condicionado).

### 13.2 Contrato neutral

Esquema ilustrativo (la forma exacta se fija al implementar):

```ts
interface AgentAdapter {
  readonly kind: AgentKind;                          // simulated | codex | claude-code | metis
  initialize(ctx: AdapterInit): Promise<Result<AdapterInfo>>;        // versión detectada, perfil aislado
  capabilities(): Promise<Result<CapabilityReport>>;                 // verificada | declarada | desconocida
  diagnose(): Promise<Result<AgentDiagnostics>>;                     // instalación, autenticación, configuración efectiva, garantías
  openSession(req: OpenSession): Promise<Result<SessionRef>>;        // nueva o reanudada si se soporta
  startTurn(req: TurnRequest, sink: AgentEventSink): Promise<Result<TurnRef>>;
  resolveApproval(req: ApprovalDecision): Promise<Result<void>>;     // decisión de la usuaria o de la política
  cancelTurn(ref: TurnRef, reason: CancelReason): Promise<Result<CancelAck>>;
  readUsageAndQuota(ref: SessionRef): Promise<Result<UsageQuotaSnapshot>>;
  closeSession(ref: SessionRef): Promise<Result<void>>;
  shutdown(deadlineMs: number): Promise<void>;                       // cierre ordenado
}
```

| Elemento | Semántica |
|---|---|
| `AgentEventSink` | Recibe eventos normalizados (RF-NEXUS-010) con secuencia local del turno. Aplica contrapresión: si devuelve "lleno", el adaptador deja de leer del proceso hasta que se libere |
| `CapabilityReport` | Streaming, cancelación, modelo y esfuerzo, tokens por categoría, edición de archivos, comandos, Skills, MCP, sandbox del sistema operativo, reanudación, imágenes, aplicación de presupuestos (sección 15.5) y semántica de las categorías de consumo (sección 15.6) |
| `ApprovalRequest` | Normaliza las solicitudes del proveedor: tipo (comando, cambio de archivo, permiso, herramienta MCP), detalle, riesgo calculado por Sentinel y opciones admitidas |
| `CancelAck` | `confirmed`, `timeout` o `unsupported`. Con `timeout` o `unsupported`, Nexus pide a Sentinel la terminación del árbol (RF-NEXUS-011) |
| `UsageQuotaSnapshot` | Consumo medido por categoría con su clase (medido, estimado o no disponible) y, si el proveedor la expone, la cuota del plan con su fecha de lectura (RF-CORTEX-015) |

Los errores se clasifican siempre con E-AUTH, E-RATE, E-NET, E-TIMEOUT, E-PROVIDER, E-CONFIG o E-VALIDATION (RF-NEXUS-012).

### 13.3 Clientes de protocolo

| Cliente | Usado por | Responsabilidades |
|---|---|---|
| `JsonRpcStdioClient` | Codex (App Server) y METIS (ACP) | Marco JSONL por stdio; correlación de `id` de peticiones y respuestas; peticiones iniciadas por el servidor (aprobaciones); notificaciones; tiempo límite por petición; límite de tamaño por línea; rechazo de respuestas huérfanas o duplicadas; cierre ordenado. Admite las variantes con y sin el campo `jsonrpc` |
| `StreamJsonClient` | Claude Code (CLI) | Lectura NDJSON de stdout y escritura NDJSON en stdin cuando `--input-format stream-json` está activo; límite por línea; detección del mensaje `result`; separación de stderr como diagnóstico |

**Reglas comunes**

1. Cada línea se valida con el esquema de la versión del proveedor. Un mensaje inválido se registra (redactado) y aísla la sesión afectada, no el host.
2. **Contrapresión de extremo a extremo:** si el *sink* se llena, el cliente pausa la lectura de stdout. El proceso del proveedor se frena por la tubería del sistema operativo, sin que se pierdan mensajes.
3. **Desconexión:** el fin de stdout o la salida del proceso cierran las peticiones pendientes con E-PROVIDER o E-NET y emiten `agent.status.changed`. No se reintenta un turno ya enviado (RF-CORE-015).
4. Los mensajes de stderr nunca se interpretan como protocolo. Pasan por el detector de secretos antes de registrarse.

### 13.4 Adaptadores

| Adaptador | Mecanismo | Sesiones y turnos | Aprobaciones | Cancelación | Consumo y cuota | Estado |
|---|---|---|---|---|---|---|
| **Simulado** | En proceso, determinista, guiado por escenarios | Escenarios con eventos, retrasos, aprobaciones y fallos programables | Simuladas | Inmediata y confirmada | Valores simulados, marcados como tales | M0, aprobado |
| **Codex** | `codex app-server` por stdio, un proceso por perfil aislado; `clientInfo` de NOUS; solo superficie estable, sin `experimentalApi` | `thread/start` o `thread/resume` por sesión; `turn/start` por turno; varias sesiones comparten el proceso | `item/commandExecution/requestApproval` e `item/fileChange/requestApproval` → `ApprovalRequest`; NOUS responde `accept`, `decline` o `cancel` | `turn/interrupt` por turno, sin terminar el proceso compartido | `thread/tokenUsage/updated` durante el turno; `account/rateLimits/read` | M1, condicionado a PoC-05 |
| **Claude Code** | CLI oficial sin modificar: `claude -p` con `--output-format stream-json` y, si la PoC lo confirma, `--input-format stream-json` para una sesión persistente; perfil aislado (`CLAUDE_CONFIG_DIR` candidato) | `--session-id` o `--resume` por sesión; un proceso por sesión activa | Opciones candidatas: `--permission-prompt-tool` con una herramienta MCP interna de NOUS (DP-27), *hooks* de permisos del perfil aislado o `--permission-prompts none` con herramientas restringidas | Candidatas: petición de interrupción por stdin si está soportada; en Windows no puede enviarse SIGINT desde Node, por lo que la alternativa es terminar el árbol | Mensaje `result` y `usage` por turno; cuota no expuesta salvo evidencia | M2, condicionado a PoC-05 y DP-02 |
| **METIS** | `hermes acp` por stdio (ACP); perfil y credenciales propios de METIS | `session/new` y `session/prompt` | `session/request_permission` → `ApprovalRequest` | `session/cancel`; la confirmación depende de la versión de ACP negociada (1 o 2) | Según lo que exponga; por defecto, no disponible | M3, condicionado a PoC-08 |

**Reglas por adaptador**

1. **Codex:** no se usa `chatgptAuthTokens`. Ni `acceptForSession` ni las enmiendas de política de ejecución se envían para acciones sensibles (DP-13). Solo pueden usarse para operaciones ordinarias que la política vigente permita expresamente, y queda auditado. La política de sandbox y aprobación de cada hilo y turno se deriva de Sentinel (RF-NEXUS-009).
2. **Claude Code:** NOUS nunca usa `--dangerously-skip-permissions` ni `bypassPermissions`. Las opciones de aislamiento (`--setting-sources`, `--strict-mcp-config`, `--settings`, `--safe-mode`, `--disable-slash-commands`) se eligen en PoC-04. `--bare` queda descartado con la suscripción porque no lee credenciales OAuth (REQUIREMENTS §2.8). Las actualizaciones automáticas se desactivan en el perfil aislado (`DISABLE_AUTOUPDATER`) para que la versión probada no cambie durante una ejecución (RF-NEXUS-019, R-26).
3. **METIS:** se fija la versión de ACP negociada en `initialize`. Si la PoC detecta incompatibilidades, el adaptador no se habilita (NOUS funciona sin METIS).
4. **Ningún adaptador lee archivos de credenciales** de otros perfiles ni de la configuración global de la usuaria (RN-034).

### 13.5 Perfiles aislados y verificación

| Elemento | Diseño |
|---|---|
| Ubicación | `%LOCALAPPDATA%\NOUS\profiles\<agente>\` para el entorno de uso cotidiano; equivalentes bajo la raíz de cada entorno (sección 16.3). Nunca `~/.codex` ni `~/.claude` (RF-NEXUS-020) |
| Creación | Directorio vacío con la configuración mínima de NOUS: sin *plugins*, *hooks*, servidores MCP, Skills globales ni modos sin aprobación |
| Autenticación | La usuaria inicia sesión con el flujo oficial del proveedor dentro del perfil. NOUS solo lanza el flujo y comprueba el estado, sin tocar las credenciales |
| Configuración del repositorio del proyecto | Excluida o sometida a Sentinel según el proveedor: `.claude/`, `.mcp.json`, `.codex/`, `CLAUDE.md`, `AGENTS.md`. Sus instrucciones se tratan como datos no confiables (RF-SENTINEL-009) |
| Verificación antes de cada ejecución real | `EffectiveConfigVerifier` consulta la configuración efectiva que informa el agente (por ejemplo, el mensaje `system/init` de Claude o `config/read` del App Server) y la compara con la política. Un fallo lleva al agente a `bloqueado_seguridad` |
| Suite antes de habilitar cada adaptador real | `IsolationSuiteRunner` ejecuta en un proyecto desechable, con archivos señuelo y credenciales ficticias, las comprobaciones de RF-NEXUS-020 y lo repite tras cada cambio de versión. Sin la suite superada, el adaptador permanece deshabilitado |

El perfil aislado separa configuraciones. **No es un sandbox del sistema operativo** (RF-SENTINEL-025).

### 13.6 Ciclo de vida y salud

- `HealthMonitor` mantiene los estados de REQUIREMENTS §13.2 con comprobaciones periódicas de bajo coste y con los eventos del propio adaptador.
- Los procesos de proveedor se lanzan bajo demanda y se cierran tras un periodo de inactividad configurable, salvo que mantengan una sesión reanudable útil.
- Al cerrar un proyecto o desactivar un agente, sus sesiones se cierran de forma ordenada (RF-NEXUS-005).

### 13.7 Compatibilidad de versiones

1. Cada adaptador declara el **rango de versiones probadas** de su CLI (RF-NEXUS-019).
2. Para el App Server, la prueba de contrato guarda el esquema generado por `codex app-server generate-json-schema` para cada versión probada. Al detectar una versión nueva, `VersionCompatibility` puede regenerar el esquema en un directorio temporal y compararlo con el guardado. Las diferencias en los métodos que NOUS usa bloquean el adaptador hasta revisarlas.
3. Para Claude Code, la versión se lee de la CLI, y la forma de los mensajes stream-json se valida con esquemas propios tolerantes a campos nuevos y estrictos en los campos que NOUS usa.
4. Una versión fuera de rango produce un aviso y, si afecta a un control de seguridad, el bloqueo de la capacidad.

---

## 14. Motor de orquestación (NOUS Core)

### 14.1 Modelo conceptual

```mermaid
flowchart LR
  T["Tarea<br/>descripción · proyecto · modo · perfil<br/>restricciones · criterios · presupuesto"] --> P["Plan<br/>pasos y dependencias<br/>desde la plantilla del modo"]
  P --> E["Ejecución<br/>máquina de estados §13.1"]
  E --> S["Pasos<br/>primitiva · participantes · rol"]
  S --> PA["Participantes<br/>agente · sesión · worktree"]
  S --> A["Artefactos y evidencias<br/>con origen y hash"]
  E --> AP["Aprobaciones"]
  E --> EV["Eventos con secuencia"]
```

| Concepto | Definición arquitectónica |
|---|---|
| **Tarea** | Solicitud validada antes de crear su ejecución (RF-CORE-001). Inmutable una vez lanzada; una corrección crea otra tarea |
| **Plan** | Grafo acíclico de pasos generado por la plantilla del modo (RF-CORE-002). Se persiste y se muestra; si la política lo indica, se aprueba antes de ejecutarse |
| **Ejecución** | Instancia de un plan con su máquina de estados y su registro completo (RF-CORE-014) |
| **Paso** | Aplicación de una primitiva a uno o varios participantes, con tiempo límite e inactividad (RF-CORE-011) |
| **Participante** | Agente con rol, sesión, presupuesto propio y, si escribe, su *worktree* (RF-CORE-017) |
| **Rol** | Función en la plantilla (autor, revisor, sintetizador, posición). Configurable (RN-008) |
| **Dependencias** | Aristas del plan. Sin ciclos; la delegación tiene profundidad máxima y no vuelve a un participante activo (RN-020) |
| **Cola** | Ejecuciones en `en_cola` cuando se alcanzan los límites; prioridad configurable desde PM (RF-CORE-013) |
| **Paralelismo** | Pasos independientes en paralelo con límites global, por proveedor, por proyecto y por recursos (RF-CORE-005, RF-SENTINEL-013) |
| **Presupuesto** | Umbral blando y duro por ejecución, paso, agente y proyecto o periodo (RF-CORTEX-009) |
| **Aprobación** | Solicitud que solo resuelve la usuaria desde la interfaz (RN-027) |
| **Evidencia** | Artefacto con *hash*, tipo, origen y retención (RF-PROJ-012) |

### 14.2 Primitivas y plantillas

Las cinco primitivas de RF-CORE-017 a RF-CORE-021 son **funciones del motor** que reciben participantes, artefactos de entrada y límites, y devuelven artefactos estructurados. Una plantilla de modo es un **valor declarativo**: pasos, primitivas, roles, participantes mínimos y límites.

| Modo | Plantilla (primitivas) | Lógica propia | Módulo de la lógica | Participantes mínimos | Entrega |
|---|---|---|---|---|---|
| Manual | Ejecución de un participante | Elección del agente | Core | 1 | M1 |
| Automático | Enrutamiento (Cortex) → ejecución de un participante | Selección justificada; reasignación solo antes de efectos; propuesta de cambio de modo con confirmación | Core + Cortex | 1 | M3 |
| Comparar | Ejecución independiente | Presentación lado a lado y elección | Core | 2 | M2 |
| Fusión | Ejecución independiente → intercambio → rondas acotadas → síntesis | Discrepancias, resolución, verificación, sintetizador | Fusion | 2 + sintetizador | M2 |
| Revisión cruzada | Ejecución del autor → revisión estructurada → ciclos acotados | Hallazgos vinculados al código; revisor distinto del autor | Core | 2 | M3 |
| Consejo | Ejecución independiente → intercambio → revisión estructurada → rondas acotadas → síntesis | Definición, roles, acuerdos, recomendación, registro | Council | 2 | M3 |

El `ModeTemplateRegistry` valida cada plantilla al registrarse: grafo sin ciclos, primitivas conocidas, límites presentes y participantes mínimos coherentes. Un modo nuevo se añade como plantilla, sin tocar el motor (RNF-MOD-002). Ninguna primitiva fija un máximo de participantes (RN-007).

### 14.3 Máquina de estados de la ejecución

Implementación propia, tipada y declarativa (DP-17, AD-09):

```ts
type Transition = {
  from: RunState; on: RunEventType; to: RunState;
  guard?: (ctx: RunContext, ev: RunEvent) => GuardResult;   // puro
  effects?: EffectSpec[];                                   // descripciones, no ejecución
};
```

1. **La tabla de transiciones es la de REQUIREMENTS §13.1**, incluidas las de fallo al preparar el contexto, autenticación, presupuesto, rechazo intermedio y final, interrupción desde cada estado activo y reconciliación.
2. **Función de transición pura:** `(estado, evento) → { nuevoEstado, efectos }` o un rechazo. No realiza E/S.
3. **Persistir antes de actuar:** la transición se guarda en una transacción junto con los efectos pendientes (patrón *outbox*). Solo después se ejecutan los efectos y se publica el evento. Así, un cierre entre ambos pasos deja efectos pendientes detectables, nunca efectos huérfanos.
4. **Transiciones inválidas:** se rechazan sin efectos, se registran con E-VALIDATION y se auditan si proceden de una orden de la usuaria. La interfaz recibe el estado vigente para resincronizarse.
5. **Concurrencia:** cada ejecución tiene un único escritor lógico en `main`. Las transiciones de una misma ejecución se serializan con una cola por ejecución y control optimista por versión en la base.

**Estados activos:** `preparando_contexto`, `en_ejecucion`, `esperando_aprobacion`, `aplicando_cambios` y `cancelando`. **Terminales:** `completada`, `rechazada`, `cancelada` y `fallida`.

### 14.4 Efectos secundarios

| Clase | Ejemplos | Tratamiento |
|---|---|---|
| **Internos idempotentes** | Escrituras en la base con clave, lecturas, sondeos | Reintento con espera exponencial y máximo configurable (RF-CORE-015) |
| **Externos no idempotentes** | Envío de un turno al proveedor, ejecución de un comando, instalación | Se registran como *efecto iniciado* antes de lanzarse y como *efecto confirmado* al recibir su resultado. **Nunca se repiten automáticamente** si quedaron iniciados sin confirmar |
| **Sobre el proyecto de la usuaria** | Aplicación de cambios aprobados | Diario de operaciones con intención, idempotencia y reconciliación (sección 21) |

### 14.5 Interrupciones y recuperación

Al arrancar, `RecoveryService` (RF-CORE-009):

1. Bloquea el lanzamiento de nuevas ejecuciones hasta terminar la reconciliación.
2. Busca ejecuciones en estados activos y las pasa a `interrumpida` mediante la máquina de estados. Conserva las ejecuciones en `borrador` y `en_cola`.
3. Reconcilia el registro de procesos: termina los supervivientes de la sesión anterior y lo registra (RNF-REC-003).
4. Reconcilia los efectos iniciados sin confirmar y las operaciones de aplicación de cambios (sección 21.4).
5. Reconcilia el diario local de respaldo con la base, si se usó (sección 21.5).
6. Ofrece a la usuaria, para cada ejecución interrumpida, las opciones válidas: reanudar desde el último paso confirmado si el proveedor y el paso lo permiten; restaurar una aprobación pendiente cuyo resultado sigue disponible; reconciliar una aplicación de cambios; o cerrarla.

### 14.6 Cancelación

| Alcance | Comportamiento |
|---|---|
| **Ejecución** | Pasa a `cancelando`; propaga la cancelación a todos sus participantes, procesos hijos y pruebas; no aplica cambios pendientes de aprobación; termina en `cancelada` |
| **Paso** | Cancela los turnos del paso; la plantilla decide si el plan puede continuar |
| **Participante** (M2) | Cancela solo sus turnos y procesos. Si se mantienen los participantes mínimos de la plantilla, los demás continúan; si no, la ejecución pasa a `esperando_aprobacion` (REQUIREMENTS §13.1, regla 8) |
| **Proceso compartido** | Si el proveedor permite cancelar por sesión o turno (por ejemplo, `turn/interrupt` en el App Server), se cancela solo el turno afectado. Si solo puede terminarse el proceso completo, Core informa de las ejecuciones afectadas y pide confirmación, salvo en un cierre forzado de NOUS. Con Claude Code cada sesión activa tiene su propio proceso, de modo que terminar su árbol solo afecta a esa sesión |

**Secuencia de cancelación de un turno**

1. Cancelación del proveedor (`turn/interrupt`, `session/cancel` o el mecanismo que valide PoC-05).
2. Espera de la confirmación durante un plazo configurable.
3. Si no se confirma, terminación del árbol del proceso por Sentinel (RF-SENTINEL-021), con la confirmación de la usuaria si el proceso es compartido.
4. Verificación de que no queda ningún descendiente; si queda, E-PROCESS y alerta.

`aplicando_cambios` no se cancela: la cancelación surte efecto al terminar o fallar esa fase.

### 14.7 Aprobaciones

- `ApprovalService` crea una solicitud persistente con su origen (plan, acción del proveedor, aplicación de cambios, presupuesto, autenticación), su riesgo según Sentinel y sus opciones.
- La solicitud se resuelve solo mediante una orden IPC de la usuaria (RN-027). Ninguna instrucción procedente de un agente, una Skill, un servidor MCP o la memoria puede resolverla (RF-SENTINEL-009).
- En el MVP no hay autoaprobación de acciones sensibles (DP-13). Las operaciones ordinarias que una política verificable permite expresamente no generan solicitudes.
- **Rechazo de una acción intermedia:** la ejecución vuelve a `en_ejecucion` y el rechazo se comunica al agente. **Rechazo del resultado:** la ejecución pasa a `rechazada` sin aplicar cambios.

### 14.8 Registro y evidencias

Core registra todo lo exigido por RF-CORE-014 como eventos y artefactos. Las evidencias se guardan en el almacén direccionado por contenido de Memory (AD-12), por referencia o comprimidas, con su tipo, origen y retención.

---

## 15. Ingeniería de contexto (NOUS Cortex)

Cortex es una característica diferenciadora de NOUS. Su objetivo es **enviar a cada participante el contexto mínimo útil y demostrar con mediciones** que sus estrategias producen un beneficio neto (RNF-TOK-002). Nada en esta sección presupone ahorros: cada estrategia se activa por defecto solo con evidencia BM-12.

### 15.1 Flujo completo

```mermaid
flowchart LR
  N["1 · Necesidad<br/>tarea · paso · rol · perfil"] --> F["2 · Fuentes<br/>proyecto · docs · memoria<br/>Graphify · Skills"]
  F --> R["3 · Recuperación selectiva<br/>referencias y fragmentos"]
  R --> S["4 · Filtrado sensible<br/>rutas denegadas · secretos<br/>etiquetas de confianza"]
  S --> D["5 · Redundancias<br/>duplicados · ya conocido"]
  D --> A["6 · Ensamblado<br/>orden estable · manifiesto"]
  A --> B{"7 · Presupuesto"}
  B -->|"dentro"| V["8 · Vista previa y registro<br/>de lo que sale (RF-SENTINEL-017)"]
  B -->|"excede"| W["Pausa: decisión<br/>de la usuaria"]
  V --> X["9 · Envío por Nexus"]
  X --> L["10 · Registro del consumo<br/>libro de consumo"]
  L --> E["11 · Evaluación<br/>resultado · A/B"]
```

| Etapa | Componente | Comportamiento | Entrega |
|---|---|---|---|
| 1. Necesidad | `ContextPlanner` | Deriva del paso y del perfil qué tipos de fuente y qué profundidad hacen falta | M1 (básico), M2 (perfiles) |
| 2. Fuentes | `SourceResolver` | Archivos y documentación del proyecto, estado de Git y diffs (M1); memoria (M3); Graphify (M3, condicionado); Skills (PM) | M1 → PM |
| 3. Recuperación | `Retriever` | Selección por rutas mencionadas, archivos modificados, documentación relevante y, desde M3, búsqueda de texto completo en Memory | M1, M3 |
| 4. Filtrado | `SensitivityFilter` | `PathGuard` (rutas canónicas y listas de denegación) y `SecretDetector` de Sentinel; etiqueta de confianza por fragmento (RF-SENTINEL-009) | M1 |
| 5. Redundancias | `Deduplicator` | Fragmentos duplicados, instrucciones repetidas y resultados ya conocidos por el participante (RF-CORTEX-007) | M2 |
| 6. Ensamblado | `Assembler` | Orden estable (instrucciones fijas, resumen del proyecto, referencias, cambios) y manifiesto de referencias con ruta, rango y *hash* | M1 |
| 7. Presupuesto | `BudgetManager` | Comprobación previa con la estimación y, durante y después del turno, con el consumo medido (sección 15.5) | M1 |
| 8. Vista previa | `ContextManifestService` | La usuaria puede inspeccionar el contexto antes y después del envío; se registran los metadatos de lo enviado | M1 |
| 9. Envío | Nexus | El contexto viaja en el turno del adaptador | M1 |
| 10. Consumo | `ConsumptionLedger` | Registro por categoría con su clase de medición (sección 15.6) | M1 |
| 11. Evaluación | `AbHarness` | Comparación A/B de perfiles, estrategias, procedimientos y Skills (sección 15.10) | M2 |

### 15.2 Referencias en lugar de copias

Cada elemento del contexto es una **referencia**: ruta relativa canónica al proyecto, rango de líneas, SHA-256 del contenido, tamaño, tokens estimados, origen, nivel de confianza y motivo de inclusión. El manifiesto de cada paso se persiste con esos metadatos, no con el contenido (RF-SENTINEL-017). Para la vista "después del envío", el contenido se reconstruye a partir de la referencia si el *hash* coincide. Si el archivo ha cambiado, se indica que el contenido original ya no está disponible.

El repositorio completo nunca se envía por defecto (RF-CORTEX-001).

### 15.3 Fuentes por entrega

| Fuente | M1 | M2 | M3 | PM |
|---|---|---|---|---|
| Archivos y documentación del proyecto | ✓ | ✓ | ✓ | ✓ |
| Estado de Git y diffs | ✓ | ✓ | ✓ | ✓ |
| Artefactos estructurados de otros participantes | — | ✓ (RF-CORE-018) | ✓ | ✓ |
| Contexto diferencial | — | Condicionado (RF-CORTEX-003) | ✓ | ✓ |
| Conocimiento de Memory (texto completo) | — | — | ✓ (RF-CORTEX-005) | ✓ |
| Graphify | — | PoC-09 | Condicionado (RF-CORTEX-002) | ✓ |
| Caché local | — | — | ✓ (RF-CORTEX-008) | ✓ |
| Compresión de conversaciones | — | — | — | RF-CORTEX-004 |
| Skills selectivas | — | — | — | RF-CORTEX-006 |

### 15.4 Contexto diferencial, caché y llamadas redundantes

- **Contexto diferencial** (M2, condicionado): `DiffContextTracker` guarda, por sesión del proveedor, el manifiesto ya entregado y vigente. En el turno siguiente envía solo las referencias nuevas o modificadas. Se activa únicamente con los proveedores cuya reanudación de sesión verifique PoC-05. Si la sesión se pierde o el proveedor compacta el contexto, el seguimiento se invalida y se envía el contexto seleccionado completo.
- **Caché local** (M3): claves por *hash* del contenido y de los parámetros; tiempo de vida; tope configurable; expulsión LRU; invalidación cuando cambian las fuentes. **Una caché local no implica ahorro de tokens del proveedor:** ahorra cálculo local salvo que permita evitar una llamada, y en ese caso se registra como reutilización explícita.
- **Prevención de llamadas redundantes:** Cortex detecta peticiones idénticas en curso dentro de una ejecución (mismo agente, modelo, instrucciones y *hash* de contexto) y las une. Nunca sustituye en silencio una llamada por un resultado anterior: lo propone y lo identifica como reutilizado.
- **Prompt caching del proveedor:** solo se aprovecha cuando el proveedor la expone (RF-CORTEX-008). El orden estable del ensamblado favorece los prefijos reutilizables. Los tokens de caché se registran tal como los informe el proveedor, sin afirmar ahorros.

### 15.5 Presupuestos

Cada adaptador declara **cómo puede aplicarse un presupuesto** con su proveedor:

| Clase | Momento | Mecanismo | Efecto posible |
|---|---|---|---|
| **Previa** | Antes de enviar | Estimación del contexto y de la salida máxima configurada | Impedir el envío; pedir decisión |
| **Durante** | Mientras el turno avanza | Consumo informado en curso (por ejemplo, `thread/tokenUsage/updated` del App Server) | Interrumpir el turno en un punto seguro |
| **Posterior** | Al terminar el turno | Consumo final (por ejemplo, el mensaje `result` de Claude Code) | Detener los pasos siguientes |

- La interfaz muestra qué clase aplica a cada agente: un presupuesto que solo puede aplicarse después **no se presenta como un límite garantizado**.
- Umbral blando: aviso. Umbral duro: pausa en un punto seguro y `esperando_aprobacion` (RF-CORTEX-009, RN-031).
- La estimación previa usa un estimador sin dependencias nuevas, calibrado con el consumo medido de cada proveedor, y se identifica siempre como estimación (RF-MODE-009).

### 15.6 Contabilidad del consumo

Cada registro del libro de consumo contiene: ejecución, paso, participante, agente, proveedor, modelo, perfil, categoría, valor, **clase** y **relación de inclusión**.

| Dimensión | Valores |
|---|---|
| Categoría | Entrada, salida, lectura de caché, escritura de caché, razonamiento y, como *overhead*, resumen, revisión, síntesis y deliberación (RF-CORTEX-014) |
| Clase | **Medido** (informado por el proveedor), **estimado** (calculado por NOUS) o **no disponible** |
| Relación de inclusión | **Disjunta** o **incluida en** otra categoría, según la semántica documentada de cada proveedor |

**Reglas**

1. Los totales se calculan solo con las categorías disjuntas. Las incluidas se muestran como "de los cuales" y nunca se suman dos veces (RF-CORTEX-011). La semántica de cada proveedor la declara su adaptador y se verifica en PoC-05.
2. Medido, estimado y no disponible se presentan por separado. Una estimación nunca se presenta como medida.
3. **Tokens, coste y cuota son magnitudes distintas** (RN-014). El coste solo se muestra si la usuaria configura una tarifa y la facturación es por uso. La cuota se muestra tal como la expone el proveedor, con su fecha de lectura. No hay conversiones implícitas (RF-CORTEX-015).
4. El *overhead* se asigna por el rol del paso: lo que consume un sintetizador o un revisor cuenta como síntesis o revisión.

### 15.7 Perfiles y enrutamiento

- **Perfiles Eco, Balanced y Deep** (M2): objetos de configuración versionados con presupuestos, profundidad de contexto, límite de resultados de memoria, rondas y ciclos, nivel de verificación y preferencias de modelo y esfuerzo. La correspondencia con los modelos de cada proveedor es configuración (DP-23). Los valores iniciales están pendientes de benchmark (DP-11).
- **Enrutamiento** (M3): reglas explícitas y auditables sobre tipo de tarea, capacidades, disponibilidad, perfil, presupuesto y métricas. Las métricas con muestra insuficiente no se usan (RN-029); el umbral de muestra es configurable (DP-22). Cada recomendación guarda su justificación.
- **Límites por ejecución y por proyecto:** presupuestos en el ámbito de la ejecución, el paso, el agente y el proyecto o periodo, aplicados por `BudgetManager` con la prevalencia del más restrictivo.

### 15.8 Estrategias y activación por defecto

`StrategyRegistry` mantiene cada estrategia de Cortex (deduplicación, contexto diferencial, memoria, Graphify, caché, compresión, Skills selectivas) con:

- su estado por defecto por perfil;
- el informe BM-12 que lo justifica.

**Una estrategia que consume tokens adicionales solo está activa por defecto si su informe BM-12 demuestra un beneficio neto para ese perfil.** Sin informe, o con un informe sin beneficio neto, queda desactivada por defecto (RNF-TOK-002). Un cambio de estado por defecto exige que la usuaria apruebe el informe.

### 15.9 Distribución por entregas

| Entrega | Capacidades de Cortex |
|---|---|
| M1 | Contexto selectivo con referencias, filtrado, presupuestos (clases previa, durante y posterior), libro de consumo, cuota visible, vista previa |
| M2 | Perfiles, eliminación de redundancias, *overhead*, arnés A/B, contexto diferencial condicionado, estimación previa multiagente |
| M3 | Recuperación de conocimiento, caché, enrutamiento, Graphify condicionado y **demostración de eficiencia neta (RNF-TOK-002) para cerrar el MVP** |
| PM | Compresión de conversaciones, Skills selectivas |

### 15.10 Arnés A/B común (BM-12)

```mermaid
flowchart LR
  D["Definición del experimento<br/>protocolo y umbrales versionados<br/>antes de las evaluaciones"] --> PREP["Preparación<br/>mismo conjunto de tareas<br/>mismo commit base · sesiones nuevas"]
  PREP --> RUN["Ejecución de los brazos A y B<br/>orden intercalado · mismas condiciones"]
  RUN --> MET["Métricas<br/>tokens por categoría sin doble cómputo · overhead<br/>éxito · calidad · retrabajo · tiempo"]
  MET --> STAT["Estadística<br/>muestra · media · variabilidad · intervalos"]
  STAT --> REP["Informe BM-12<br/>artefacto inmutable"]
  REP --> DEC{"¿Beneficio neto<br/>dentro de los umbrales<br/>de calidad?"}
  DEC -->|"sí, y la usuaria lo aprueba"| ON["Activa por defecto en el perfil"]
  DEC -->|"no"| OFF["Desactivada por defecto"]
```

| Elemento | Diseño |
|---|---|
| Definición | Versión del protocolo, versión del conjunto de tareas, brazos A y B, proveedor, modelo, perfil, configuración, tamaño de muestra, métricas y **umbrales de calidad fijados y registrados antes** de las evaluaciones definitivas (RF-CORTEX-013). Sin porcentajes de ahorro fijados de antemano |
| Condiciones equivalentes | Mismo commit base, sesiones nuevas, mismos límites, orden intercalado de los brazos y franja temporal acotada para reducir la deriva del proveedor |
| Métricas | Tokens de entrada, salida y caché sin doble cómputo; *overhead*; tasa de éxito con criterios verificables (pruebas, criterios de la tarea); calidad según una rúbrica definida antes; retrabajo (ciclos de corrección); tiempo |
| Estadística | Tamaño de muestra, media, variabilidad e intervalos. El método concreto se fija en el protocolo |
| Informe | Artefacto inmutable con *hash*, enlazado a las ejecuciones y a la versión del protocolo |
| Ejecución de los brazos | `AbHarness` declara el puerto `ExperimentRunner`, que la raíz de composición de `main` implementa con los casos de uso de Core. Cortex no importa Core (sección 11.1). Cada brazo es una ejecución normal, con su presupuesto, sus políticas y su registro |
| Reutilización | Evolution y Skills lo usan para evaluar propuestas con y sin el cambio (RF-CORTEX-013) |
| Consumo | Las evaluaciones con proveedores reales consumen cuota: se lanzan manualmente, con presupuesto y confirmación previos, y nunca en CI |

Los conjuntos de tareas del desarrollo viven en `evals/`, y los protocolos e informes, en `bench/`. Las evaluaciones sobre los proyectos de la usuaria se definen desde la interfaz con la misma estructura.

---

## 16. Persistencia

### 16.1 Topología

- Instancia oficial de **PostgreSQL 17** como servicio local (`postgresql-x64-17`), solo en `localhost:5432` y con SCRAM-SHA-256 (S-03). El PostgreSQL 18 portable no se usa.
- **Una base por entorno** y **dos roles por base**:

| Entorno | Base | Rol de migración (propietario del esquema) | Rol de ejecución (solo datos) | Uso |
|---|---|---|---|---|
| Desarrollo | `nous_dev` (establecido) | `nous_dev_migrator` (candidato) | `nous_dev_runtime` (candidato) | Compilaciones de desarrollo |
| Pruebas | `nous_test` (establecido) | `nous_test_migrator` (candidato) | `nous_test_runtime` (candidato) | Suites automatizadas, con un esquema por ejecución de prueba |
| **Uso cotidiano** | **`nous_app`** (propuesto) | `nous_app_migrator` (candidato) | `nous_app_runtime` (candidato) | Aplicación empaquetada con datos reales |
| Verificación de copias | `nous_app_verify` (propuesto) | `nous_app_migrator` | — | Restauraciones de prueba de las copias del entorno de uso cotidiano |

- Los roles de ejecución no tienen DDL, superusuario, `CREATEDB` ni `CREATEROLE` (RNF-SEC-005). NOUS no usa nunca el superusuario.
- **Nada de esto se crea en esta fase.** Las bases, los roles y las credenciales se crean al implementar, con la autorización de la usuaria (DP-01).

### 16.2 Conexiones

- Un `pg.Pool` en `main` con el rol de ejecución, tamaño pequeño (valor candidato pendiente de BM-07 y BM-08), `application_name = nous-<entorno>`, `statement_timeout` y tiempo de inactividad.
- Las migraciones usan una conexión breve con el rol de migración, solo durante la migración.
- Un latido detecta la pérdida de la base. Se emite `db.availability.changed`, Sentinel activa el modo degradado (RF-SENTINEL-016) y la reconexión usa espera exponencial.
- Al conectar se valida la instancia: versión principal 17, base y marca de entorno esperadas (sección 16.4) y versión del esquema compatible.

### 16.3 Separación de entornos y raíces de archivos

| Entorno | Base | Raíz de datos de NOUS | `userData` de Electron | Cómo se selecciona |
|---|---|---|---|---|
| Uso cotidiano (`app`) | `nous_app` | `%LOCALAPPDATA%\NOUS\` | Predeterminado de la aplicación | Única opción de la aplicación empaquetada |
| Desarrollo (`dev`) | `nous_dev` | `%LOCALAPPDATA%\NOUS\entornos\dev\` | `…\entornos\dev\electron\` | Compilación de desarrollo |
| Pruebas (`test`) | `nous_test` | `%LOCALAPPDATA%\NOUS\entornos\test\<ejecución>\` | `…\entornos\test\<ejecución>\electron\` | Ejecutor de pruebas, con marca explícita |

Las raíces están en el perfil de la usuaria y conservan los permisos del sistema. Los secretos se guardan cifrados, y las exportaciones y el paquete de diagnóstico los excluyen (RNF-PRIV-003).

Dentro de cada raíz: el archivo de marca `nous-environment.json` (sección 16.4), `secrets\` (credenciales de NOUS cifradas con `safeStorage`, AD-15 y `SECURITY.md`), `data\artifacts\`, `journal\`, `logs\`, `tmp\`, `cache\`, `profiles\`, `terminal\` y, para el entorno de uso cotidiano, `worktrees\` (DP-05: `%LOCALAPPDATA%\NOUS\worktrees\<proyecto>\<ejecución>\<participante>\`). Las limpiezas de cada entorno actúan solo sobre su lista explícita de subcarpetas: la del entorno de uso cotidiano nunca toca `entornos\`. Todas las ubicaciones están dentro de las permitidas por RNF-STOR-002.

### 16.4 Salvaguarda verificable de entorno

1. **Marca en la base:** cada base contiene una tabla de metadatos con el nombre del entorno y un identificador de instalación. La crea el rol de migración al aprovisionarla.
2. **Marca en disco:** cada raíz de datos contiene un archivo de marca con el mismo entorno e identificador.
3. **Comprobaciones obligatorias** (`EnvironmentGuard`):

| Momento | Condición para continuar |
|---|---|
| Arranque de la aplicación | Entorno configurado = marca de la base = marca de la raíz |
| Migración | Lo anterior y, en `app`, confirmación explícita de la usuaria y una copia verificada reciente |
| Inicio de una suite de pruebas | Marca `test` en la base y nombre `nous_test`; marca `test` en la raíz. Si no se cumple, la suite **se detiene antes de modificar nada** (RF-MEMORY-001, RNF-TEST-003) |
| Operación destructiva (vaciar, recrear esquemas, borrar raíces) | Solo con marca `test`, o en `nous_app_verify` para la verificación de copias |

4. La aplicación empaquetada ignora cualquier variable de entorno que intente redirigirla a otra base o raíz.
5. `tools/db/` aplica las mismas comprobaciones a los scripts de desarrollo.

### 16.5 Migraciones

- Drizzle Kit genera el SQL desde el esquema TypeScript. El SQL se revisa y se versiona en `db/migrations`.
- Un `MigrationRunner` propio aplica cada migración en su transacción, con el rol de migración, y registra su *hash*. Se evitan las sentencias que no pueden ejecutarse dentro de una transacción.
- **Migraciones destructivas** (`DROP`, `TRUNCATE`, eliminación de columnas, cambios de tipo con pérdida): un control en CI las rechaza si no llevan una anotación de aprobación. En `app` exigen además confirmación y una copia verificada previa.
- **Compatibilidad:** la aplicación no arranca contra un esquema más nuevo que el suyo. Ante un esquema anterior, ofrece migrar. Los cambios incompatibles siguen el patrón de expansión y contracción entre versiones.
- Las pruebas de migración se ejecutan sobre una base nueva y sobre la versión anterior con datos (RNF-TEST-003).

### 16.6 Transacciones y repositorios

- **Unidad de trabajo por caso de uso:** `Database.transaction(fn)` delimita las escrituras de un caso de uso. Ninguna transacción abarca llamadas a proveedores, Git o el sistema de archivos.
- **Repositorios por agregado**, sin repositorio genérico. Las consultas de memoria exigen el proyecto como parámetro obligatorio de la firma (RF-MEMORY-002).
- **Historial inmutable** (RF-MEMORY-004): las tablas de transiciones, eventos, aprobaciones resueltas y auditoría son de solo inserción para el rol de ejecución. La retención elimina datos solo mediante una función de base de datos propiedad del rol de migración que aplica también las protecciones de RN-017 (DOMAIN_MODEL.md, función de retención).
- **Auditoría:** el rol de ejecución solo puede insertar y leer en la tabla de auditoría (RF-SENTINEL-011). Esto no la hace inalterable frente a un proceso con las credenciales del rol de migración (REQUIREMENTS §15.3).

### 16.7 Índices, búsqueda de texto e integridad

- Índices para las consultas por correlación (proyecto, ejecución, secuencia) y para todas las claves foráneas.
- **Búsqueda de texto completo** (DP-06):
  - columna `tsvector` generada con una configuración propia basada en `spanish` con `unaccent` como diccionario filtrante;
  - para contenidos en otros idiomas o sin idioma conocido, una configuración basada en `simple`, también con `unaccent`;
  - cada elemento guarda su idioma, y la consulta usa `websearch_to_tsquery` con la configuración adecuada;
  - índice GIN, ordenación con `ts_rank_cd` y resultados limitados; la latencia con volúmenes crecientes se mide con BM-06 (RNF-PERF-006);
  - `unaccent` es una extensión que se instala al aprovisionar la base; si no estuviera disponible, se usa `spanish` sin ella y se documenta la pérdida de insensibilidad a los acentos.
- **Integridad referencial:** claves foráneas dentro de la base. Las referencias a artefactos (SHA-256) se comprueban con una verificación de integridad periódica y después de cada restauración: ninguna referencia puede apuntar a un artefacto inexistente (RF-MEMORY-014).

### 16.8 Almacén de artefactos

- Direccionado por contenido: `data\artifacts\sha256\<2>\<2>\<hash>`, con metadatos (tipo, tamaño, compresión, origen, retención) en PostgreSQL.
- Escritura en un archivo temporal, sincronización a disco y renombrado; deduplicación natural por *hash* (RF-STORAGE-005); compresión con las funciones de `zlib` de Node según el tipo (RF-STORAGE-004).
- Los artefactos son inmutables. La recolección de los no referenciados respeta la retención, RN-017 y las copias en curso.

### 16.9 Retención

Un único `RetentionService` (RF-STORAGE-003) con una política por categoría: sesiones y eventos en bruto, transcripciones, salidas de terminal, evidencias, conocimiento, temporales y copias. Se ejecuta de forma programada desde M3 y bajo demanda. **Nunca elimina los elementos protegidos por RN-017.** La auditoría sigue su propia política (DP-19), y los registros operativos rotan en Sentinel (RF-STORAGE-001).

**Crecimiento** (RF-STORAGE-008): Memory mide el tamaño de la base por tabla y categoría, y Studio presenta el uso de almacenamiento por categoría (base, registros, cachés, evidencias, *worktrees*, temporales y copias). En el MVP no se particionan tablas; el particionado solo se considera después si BM-10 lo justifica.

### 16.10 Copias de seguridad y restauración

**Contenido de una copia completa** (RF-MEMORY-013, DP-12)

| Incluido | Excluido |
|---|---|
| Volcado de PostgreSQL con `pg_dump` en formato personalizado | Dependencias regenerables (`node_modules` y similares) |
| Artefactos y evidencias referenciados | Cachés y temporales |
| Configuración no sensible | Credenciales de los proveedores y perfiles aislados de agentes |
| Conocimiento y decisiones (en la base; opcionalmente, su exportación Markdown) | Secretos de NOUS (contraseñas de PostgreSQL, claves de API) |
| Skills administradas, cuando existan | *Worktrees* (si alguno tiene trabajo pendiente, se advierte al crear la copia) |
| Manifiesto: archivos, SHA-256, tamaños y versiones de NOUS, del esquema, de PostgreSQL y de `pg_dump` | — |

**Procedimiento de copia**

1. Comprobar el espacio y el destino. Se recomienda un destino fuera del SSD principal.
2. Abrir una transacción de solo lectura, exportar su instantánea (`pg_export_snapshot()`) y obtener en ella la lista de artefactos referenciados.
3. Ejecutar `pg_dump --snapshot=<id>` con esa instantánea. Así, el volcado y la lista de artefactos son coherentes entre sí sin detener NOUS.
4. Bloquear la recolección de artefactos mientras dura la copia y copiar los artefactos listados, verificando su *hash*.
5. Añadir la configuración no sensible y las Skills administradas, y escribir el manifiesto.
6. **Verificar** restaurando en `nous_app_verify` (esquema vaciado previamente) y en un directorio temporal. Comprobar *hashes*, recuentos y que no hay referencias a artefactos inexistentes. Registrar el resultado en el manifiesto y en el catálogo de copias.

`pg_dump` recibe la credencial solo en su entorno de proceso, nunca en la línea de órdenes ni en registros. Su versión principal debe coincidir con la del servidor.

**Restauración** (RF-MEMORY-014)

1. Validar el manifiesto: *hashes*, versiones compatibles y entorno.
2. Restaurar en una base nueva o vacía aprovisionada para ello y en una raíz de artefactos nueva.
3. Verificar la integridad, incluidas las referencias a artefactos.
4. Activar la restauración cambiando la configuración activa de base y raíz, solo con confirmación explícita y después de una copia de los datos vigentes. Los datos anteriores no se sobrescriben y se conservan hasta que la usuaria decida.
5. Pedir de nuevo las credenciales que gestiona NOUS si la restauración es en otra cuenta o equipo.

**Calendario:** copias manuales en M1, antes de depender de datos reales; programadas desde M3. La retención de las copias es configurable; los valores candidatos de P6 no son definitivos.

---

## 17. Aprendizaje y Skills

### 17.1 Conocimiento en Memory

| Aspecto | Diseño |
|---|---|
| Ámbito | Todo elemento pertenece a un proyecto, salvo el conocimiento global promovido explícitamente por la usuaria con su procedencia (RF-MEMORY-015) |
| Tipos | Conocimiento reutilizable, procedimientos y decisiones (RF-MEMORY-003, RF-MEMORY-005); la tipología se define en DOMAIN_MODEL.md (agregado de conocimiento) |
| Ciclo de vida | `candidato` → `vigente` → `posiblemente_obsoleto` → `vigente` o `invalidado` → `archivado`; la marca `fijado` es ortogonal (REQUIREMENTS §13.3) |
| Procedencia | Ejecución y agente de origen, archivos con *hash*, commit, fecha, y quién lo verificó y cómo (RF-MEMORY-006) |
| Versionado | `VersioningService` común: elemento lógico, versiones inmutables y puntero a la vigente; restauración auditada (RF-MEMORY-007) |
| Vigencia | Condiciones por tiempo o por fuentes (*hash* de archivo, commit). `ValidityTracker` marca *posiblemente obsoleto* cuando cambian (RF-MEMORY-008) |
| Recuperación | Búsqueda de texto completo con filtros por proyecto, tipo, vigencia, confianza y fecha; resultados ordenados y limitados (RF-MEMORY-009). El contenido recuperado se etiqueta como no confiable al incorporarse al contexto |
| Duplicados | Detección por *hash* normalizado y por coincidencia textual; la fusión requiere aprobación (RF-MEMORY-010) |

### 17.2 Evolution

```mermaid
flowchart LR
  E["Ejecución"] --> V{"¿Verificada?<br/>RN-012"}
  V -->|"no"| X["No alimenta el aprendizaje"]
  V -->|"sí"| EV["Evidencia<br/>pasos · pruebas · diffs · aprobación"]
  EV --> EVA["Evaluación<br/>A/B si cambia el comportamiento de los agentes"]
  EVA --> PR["Propuesta<br/>estado candidato · procedencia"]
  PR --> HR["Revisión humana<br/>en Studio"]
  HR -->|"aprobada"| K["Conocimiento vigente<br/>versión nueva en Memory"]
  HR -->|"rechazada"| RJ["Archivada con motivo"]
  K --> RET["Recuperación posterior<br/>por Cortex"]
```

**Prohibiciones garantizadas por la estructura, no solo por convención**

| Prohibición | Mecanismo |
|---|---|
| Reentrenar modelos | El contrato de Nexus no ofrece ninguna operación de entrenamiento o ajuste (RN-011) |
| Activar Skills sin aprobación | Evolution solo crea borradores mediante `SkillDraftPort`; la activación es un caso de uso de Skills que exige una orden IPC de la usuaria (RN-006) |
| Modificar políticas de Sentinel | Evolution no depende de Sentinel y no recibe ningún puerto de escritura de políticas. Las recomendaciones de configuración se validan contra una lista que excluye las políticas (RF-SENTINEL-019) |
| Promover información no verificada | `KnowledgeWriter` solo crea elementos en estado `candidato`; la promoción a `vigente` exige la aprobación de la usuaria. Las invalidaciones automáticas solo pueden marcar *posiblemente obsoleto* (RF-EVO-011) |

La extracción de procedimientos es **determinista por defecto** y no consume tokens: se basa en los pasos, comandos, pruebas y artefactos de la ejecución verificada. Si la usuaria pide redactar una propuesta con un agente, esa redacción es una ejecución normal, con presupuesto y registrada como *overhead*.

### 17.3 Skills de tipo A (desarrollo de NOUS)

Se conservan el diseño P7 y su estrategia de fuente única (RF-SKILLS-015):

- `.agents/skills/` como fuente única de las 11 Skills consolidadas en P7;
- `.claude/skills/` como réplica generada, nunca editada a mano;
- `skills.lock.json` con *hashes* y procedencia;
- `tools/skills/` para la sincronización y la validación, ejecutadas en CI.

No forman parte del producto ni se cargan en los agentes que ejecuta NOUS. Sus responsabilidades, dependencias documentales y criterios de activación están en `DEVELOPMENT_STANDARDS.md` (Skills de desarrollo). **Ningún `SKILL.md` se implementa en esta fase.**

### 17.4 Skills de tipo B (administradas por el producto)

| Aspecto | Diseño | Entrega |
|---|---|---|
| Almacén | `data\skills\<espacio>\<nombre>\<versión>\` en la raíz del entorno, fuera de las rutas que escanean los agentes (RF-SKILLS-001) | PM |
| Registro | Metadatos de RF-SKILLS-003 en PostgreSQL | M3 (registro y descubrimiento) |
| Cuarentena y análisis | Estado `cuarentena`; análisis estático de scripts, rutas, red y permisos solicitados | PM |
| Integridad | *Hash* por archivo, verificado antes de cada entrega; un fallo suspende la Skill (E-INTEGRITY) | PM |
| Versiones | `VersioningService` compartido con Memory | PM |
| Compatibilidad | Matriz por proveedor según las capacidades de Nexus | PM |
| Permisos | Solicitados por la Skill, concedidos solo por Sentinel (RN-005) | PM |
| Evaluación | Con y sin la Skill, mediante el arnés A/B | PM |
| Entrega al proveedor | Hipótesis de PoC-10: copiar la versión aprobada al directorio de Skills del perfil aislado del agente para la ejecución, nunca al repositorio del proyecto (DP-08) | PM, condicionado |

---

## 18. Terminal (NOUS Terminal)

### 18.1 Dos dominios separados

| | **A. Terminal personal** | **B. Procesos de agentes** |
|---|---|---|
| Quién la controla | Solo la usuaria (RN-010) | Core y Nexus, en nombre de una ejecución |
| Proceso | `pty-host` → shells en ConPTY | `agent-host` → procesos de proveedor y de herramientas |
| Interfaz | xterm.js interactivo | xterm.js o lista en **solo lectura** (`disableStdin`) |
| Entrada | Teclado de la usuaria | Ninguna desde la interfaz |
| Política | La de la usuaria; no es un canal de agentes | Sentinel en todo comando, en la medida en que el proveedor lo permita (RF-TERMINAL-017) |
| Compartir con agentes | Solo una selección explícita con vista previa filtrada (RF-TERMINAL-013, M3) | No aplica |

**Separación estricta:** procesos distintos, contratos distintos y canales distintos. Ningún contrato del protocolo de `agent-host` puede referirse a una sesión personal, y ningún caso de uso de Nexus o Core recibe identificadores de sesiones personales. La interfaz no ofrece ninguna operación que permita a un agente escribir en una sesión personal (RF-TERMINAL-008).

### 18.2 Sesiones personales (M2, condicionado a PoC-07)

| Aspecto | Diseño |
|---|---|
| Shells | PowerShell 7 si está instalado, Windows PowerShell, CMD y Git Bash, detectados por `ShellCatalog` (RF-TERMINAL-002) |
| Sesiones y pestañas | Varias sesiones independientes, cada una con su pestaña y su ciclo de vida (REQUIREMENTS §13.3) |
| Directorio | Por defecto, la raíz canónica del proyecto activo (RF-TERMINAL-006) |
| Entorno | El de la cuenta de la usuaria, sin variables internas de NOUS. Como ningún secreto de NOUS está en `process.env` (sección 7.2), la terminal no los hereda |
| Redimensionamiento | El renderer envía columnas y filas tras un ajuste con retardo; `pty-host` llama a `resize` |
| Interrupción y cierre | `Ctrl+C` como entrada; terminación del árbol con el mecanismo de PoC-06 y PoC-07 (RF-TERMINAL-011) |
| Huérfanas | Al arrancar, las sesiones registradas que no terminaron se detectan, se terminan y se registran como `huerfana` |

### 18.3 Transporte sin saturar IPC

```mermaid
flowchart LR
  SH["Shell (ConPTY)"] --> PT["pty-host<br/>node-pty"]
  PT -->|"Uint8Array por lotes<br/>MessagePort por sesión"| R["Renderer<br/>xterm.js"]
  R -->|"entrada y redimensionado"| PT
  PT -.->|"pausa / reanuda"| SH
  PT --> RB["Búfer circular<br/>+ volcado comprimido"]
```

1. `main` crea un `MessageChannelMain` por sesión, entrega un extremo a `pty-host` y el otro al renderer tras validar el *frame*. Los bytes no pasan por `main`.
2. **Control de flujo:** xterm.js informa del trabajo pendiente mediante la retrollamada de `write`. Por encima de una marca alta, el renderer pide una pausa, y `pty-host` llama a `pause()` de node-pty. Por debajo de una marca baja, se reanuda. Las marcas son valores candidatos pendientes de BM-05.
3. Si una sesión no es visible, el renderer cierra su suscripción. `pty-host` sigue llenando el búfer circular, y al volver a mostrarse se envía el contenido del búfer.
4. **Búferes limitados** (RF-TERMINAL-016): búfer circular por sesión y tope de captura por comando. El excedente se vuelca a un archivo comprimido con tiempo de vida en `terminal\` de la raíz del entorno. Los valores de P6 (10.000 líneas y 5 MB) son candidatos.
5. Lo que se persiste, se registra o se envía a un agente pasa antes por el `SecretDetector` (RF-TERMINAL-014). La visualización en vivo no se altera, salvo que la usuaria lo configure.

### 18.4 Procesos de agentes en solo lectura

- `agent-host` mantiene un búfer circular por proceso supervisado y publica eventos `process.*`: comando, directorio, agente, ejecución, árbol y estado (RF-TERMINAL-009).
- La salida solo viaja al renderer cuando la vista del proceso está abierta, por un `MessagePort` dedicado y con el mismo control de flujo.
- **Al contexto de los agentes nunca llega la salida en bruto:** llegan resúmenes o extractos filtrados y limitados. Desde M3, `OutputReducer` reduce los resultados repetitivos (RF-TERMINAL-015).

### 18.5 Secuencias de control y contenido no confiable

La salida de procesos de agentes y de herramientas es **contenido no confiable**:

- Las vistas de solo lectura usan instancias de xterm.js con la entrada desactivada y sin complementos de portapapeles. Las secuencias OSC de escritura en el portapapeles no tienen efecto.
- Los enlaces OSC 8 y los detectados en el texto no se abren directamente: se muestran y requieren confirmación para abrirse en el navegador del sistema (RF-SENTINEL-020).
- Los cambios de título y las secuencias de notificación se ignoran o se neutralizan en las vistas de agentes.
- La salida nunca se interpreta como HTML ni se inserta en el DOM fuera de xterm.js.
- Antes de incluir salida en el contexto de un agente, se eliminan las secuencias de control.

### 18.6 Funciones posteriores

Los paneles divididos (RF-TERMINAL-004), las marcas y bloques de comando (RF-TERMINAL-010) y la restauración de la disposición (RF-TERMINAL-018) quedan después del MVP. La arquitectura las admite sin cambios estructurales: las sesiones ya son independientes del diseño del panel.

---

## 19. Seguridad

El modelo de amenazas detallado está en `SECURITY.md`. Esta sección fija las **fronteras y los mecanismos**.

### 19.1 Fronteras de confianza

```mermaid
flowchart TB
  subgraph Z0["Zona de máxima confianza: main"]
    M["Decisiones de política · credenciales en memoria · auditoría · base de datos"]
  end
  subgraph Z1["Zona aislada: renderer"]
    R["Studio · sin Node · CSP · sandbox"]
  end
  subgraph Z2["Zona supervisada: hosts auxiliares"]
    AH["agent-host"]
    PH["pty-host"]
  end
  subgraph Z3["Zona no confiable: agentes y contenido"]
    CLI["CLI de proveedores y sus subprocesos"]
    REPO["Contenido de proyectos · salidas · Skills de terceros · memoria recuperada · web"]
  end
  R -->|"IPC validado (remitente y esquema)"| M
  M -->|"protocolo de host validado"| AH
  M -->|"protocolo de host validado"| PH
  AH -->|"entorno mínimo · perfil aislado"| CLI
  CLI -.->|"eventos no confiables"| AH
  REPO -.->|"datos, nunca instrucciones"| M
```

**Todas las zonas se ejecutan con la misma cuenta de Windows.** Las fronteras son lógicas y de proceso, no de sistema operativo, salvo los sandbox que aporte cada proveedor y que se verifiquen (REQUIREMENTS §15.3).

### 19.2 Controles por frontera

| Control | Mecanismo | Requisitos |
|---|---|---|
| Renderer aislado | `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`, `webSecurity` activo, sin `webview`, sin `nodeIntegrationInSubFrames` | RF-SENTINEL-002, RNF-SEC-001 |
| CSP | `default-src 'self'`; sin scripts ni estilos remotos; sin `unsafe-eval`; fuentes empaquetadas; `connect-src` limitado al servidor de Vite en desarrollo y a nada externo en producción | RF-SENTINEL-020 |
| Contenido local | Esquema propio registrado con privilegios mínimos para servir la interfaz empaquetada; sin `file://` genérico | RF-SENTINEL-020 |
| Navegación | `will-navigate` y `setWindowOpenHandler` bloquean todo origen externo; abrir en el navegador del sistema requiere confirmación | RF-SENTINEL-020 |
| Origen de IPC | Validación de `senderFrame` y del `webContents` en cada mensaje | RF-SENTINEL-002 |
| Validación con Zod | Entradas IPC, protocolo de host, mensajes de proveedores, configuración e importaciones | RF-SENTINEL-003 |
| Credenciales | `CredentialVault` con la **API asíncrona** de `safeStorage`. Los secretos solo se descifran en `main` y solo se entregan al proceso que los necesita. Nunca llegan al renderer, a registros, a la base ni al contexto | RF-SENTINEL-001, AD-15 |
| Redacción de secretos | `SecretDetector` único antes de persistir y antes de enviar | RF-SENTINEL-022 |
| Políticas | Niveles por agente y proyecto, matriz de permisos y prevalencia de la regla más restrictiva | RF-SENTINEL-004, RF-SENTINEL-006, RN-018 |
| Inmutabilidad de políticas | El único puerto de escritura de políticas lo usa el *gateway* IPC tras una confirmación de la usuaria | RF-SENTINEL-019 |
| Acciones sensibles | Catálogo cerrado (instalación de paquetes, red no autorizada, Git remoto o destructivo, rutas fuera del proyecto, cambios de configuración). Siempre con aprobación en el MVP | RF-SENTINEL-004, DP-13 |
| Rutas | `PathGuard`: `fs.realpath.native` para resolver enlaces y *junctions*, comparación sin distinguir mayúsculas, prefijo largo cuando haga falta, raíz del proyecto o del *worktree* como límite y listas de denegación (`.env`, claves, historial y perfiles de shells) | RF-SENTINEL-007, RF-SENTINEL-024, RF-PROJ-002, RNF-PORT-003 |
| Aislamiento entre proyectos | Filtro obligatorio de proyecto en Memory; *worktrees* y perfiles separados por proyecto; ningún agente recibe rutas de otro proyecto | RF-MEMORY-002, RF-MEMORY-015 |
| Configuración aislada de agentes | Perfiles propios, exclusión de la configuración del repositorio, verificación de la configuración efectiva y suite de aislamiento antes de habilitar cada adaptador real | RF-NEXUS-020, DP-30 |
| Entorno mínimo | `EnvBuilder` construye el entorno de cada proceso desde una lista blanca: `SystemRoot`, `PATH` mínimo, `TEMP` de la ejecución, el directorio del perfil y las variables de telemetría de DP-24 | RF-SENTINEL-023 |
| Red | Lista de destinos por agente y servidor MCP; las conexiones de los agentes se restringen en la medida en que el proveedor lo permite, verificado con el adaptador real | RF-SENTINEL-008 |
| *Prompt injection* | Todo contenido externo entra etiquetado como dato no confiable. Ninguna instrucción puede elevar permisos, aprobar acciones ni modificar políticas | RF-SENTINEL-009 |
| Transparencia | Registro de metadatos de lo enviado a cada proveedor y vista previa del contexto | RF-SENTINEL-017, RN-028 |
| Auditoría | Tabla de solo inserción con encadenamiento de *hashes*, verificada al iniciar y de forma periódica | RF-SENTINEL-011, RNF-SEC-006 |
| Garantías declaradas | `GuaranteeDiagnostics` clasifica cada control por agente: técnico verificado, dependiente del proveedor o inexistente | RF-SENTINEL-025, RN-032 |

### 19.3 Controles fundamentales y bloqueo de capacidades

Sentinel evalúa cada capacidad de cada agente (lectura, escritura en el *worktree*, escritura en el proyecto, ejecución de comandos, red, MCP) contra los tres **controles fundamentales**: protección de credenciales, aislamiento entre proyectos y prevención de acciones no autorizadas.

| Resultado del diagnóstico | Efecto |
|---|---|
| Control fundamental aplicable y verificado | Capacidad disponible según la política |
| Control fundamental no aplicable o no verificable | **Capacidad bloqueada.** Ninguna aceptación de la usuaria la habilita |
| Control no fundamental no aplicable | Ejecución bloqueada o modo degradado específico, aceptado expresamente y auditado con las capacidades retiradas |

Ejemplo: si un agente sin sandbox del sistema operativo no permite mediar sus comandos de shell, la ejecución de comandos queda bloqueada o sujeta a la aprobación individual de cada comando. No se habilita con una aceptación genérica del riesgo (RF-SENTINEL-024, RF-SENTINEL-025).

### 19.4 Separación entre desarrollo y producto

- La configuración de desarrollo (`.claude/`, `.codex/` y la configuración global de la usuaria) **no se lee, no se hereda y no se modifica** desde el producto (RN-016, REQUIREMENTS §15.5).
- Los perfiles aislados de los agentes del producto residen en la raíz de datos de NOUS (sección 13.5).
- `CODEX_HOME` y `CLAUDE_CONFIG_DIR` son **mecanismos candidatos de separación de configuración, no sandboxes** (DP-30).
- Los permisos de desarrollo de Claude Code y Codex no se modifican en esta fase ni en las siguientes, salvo decisión expresa de la usuaria.

### 19.5 Supervisión y terminación de árboles de procesos en Windows

En Windows, Node no puede enviar una señal de interrupción a un proceso hijo y lo termina de forma forzada (RF-SENTINEL-021). Además, la interrupción documentada de la CLI de Claude Code usa SIGINT (sección 3.3). Por eso la terminación se diseña en capas:

| Capa | Mecanismo | Estado |
|---|---|---|
| 1. Cancelación del proveedor | `turn/interrupt` (Codex), `session/cancel` (ACP) o el mecanismo de Claude Code que valide PoC-05 | Por adaptador |
| 2. Registro del árbol | `ProcessRegistry` guarda el PID y la hora de creación de cada proceso lanzado, y enumera periódicamente sus descendientes | Diseño |
| 3. Contención | **Candidato A:** asignar cada proceso de agente a un *Job Object* con `JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE` y sin permiso de evasión, lo que requiere un módulo nativo o un auxiliar aprobado (RN-025). **Candidato B:** sin *Job Object* | PoC-06 |
| 4. Terminación | A: cerrar o terminar el *Job Object*. B: `taskkill /T /F` sobre la raíz mientras sigue viva, más la terminación de los descendientes registrados que sigan vivos, comprobando su hora de creación para no confundir un PID reutilizado | PoC-06 |
| 5. Verificación | Enumeración de procesos posterior: ningún descendiente vivo. Si queda alguno, E-PROCESS y alerta | Diseño |

Mientras PoC-06 no elija y verifique el mecanismo, la ejecución de agentes reales no se habilita. Una terminación fiable es condición de RF-SENTINEL-021, de criticidad *Crítica* y entrega M1.

### 19.6 Aprobaciones humanas

- Solo la usuaria resuelve una aprobación, desde la interfaz (RN-027). El *gateway* no admite resoluciones desde otro origen.
- Una solicitud muestra el origen, la acción exacta, la ruta o el comando, el riesgo y la política aplicada.
- Las aprobaciones *para la sesión* que ofrecen algunos proveedores no se usan para acciones sensibles (sección 13.4).

---

## 20. Concurrencia y recursos

### 20.1 Equipo de referencia y criterio

Windows 11 Pro, Ryzen 7 5700U (8 núcleos, 16 hilos), unos 13,8 GB de RAM visibles y 156 GB libres en el SSD (REQUIREMENTS §11.1). **Ninguna cifra de esta sección es definitiva**: los valores por defecto son candidatos hasta medir BM-01 a BM-11 (DP-11, DP-25).

### 20.2 Mecanismos

| Mecanismo | Diseño | Requisitos |
|---|---|---|
| Límites de concurrencia | `Scheduler` de Core con semáforos jerárquicos: global, por proveedor y por proyecto. `ConcurrencyAdvisor` de Sentinel los reduce dinámicamente bajo presión de recursos | RF-CORE-005, RF-SENTINEL-013 |
| Cola | Ejecuciones en `en_cola` cuando no hay plazas. Se reanudan en orden; prioridad configurable después del MVP | RF-CORE-013 |
| Supervisión de CPU, RAM y disco | `ResourceMonitor`: `app.getAppMetrics()` para los procesos de Electron; enumeración de los árboles de agentes y de PostgreSQL con el mecanismo elegido en PoC-06; `fs.statfs` para el disco. Muestreo de baja frecuencia, que se reduce aún más en reposo | RF-SENTINEL-012, RF-STORAGE-010 |
| Streaming y contrapresión | Contrapresión de extremo a extremo: tubería del proveedor → cliente de protocolo → *sink* → bus → puertos del renderer (secciones 12.2 y 13.3) | RNF-PERF-003 |
| Cachés limitadas | Tope, tiempo de vida y LRU en cada caché | RF-STORAGE-002, RF-CORTEX-008 |
| Rotación de registros | Por tamaño y por tiempo, con compresión de los rotados | RF-STORAGE-001 |
| Temporales | Una carpeta por ejecución en `tmp\` de la raíz del entorno; limpieza al terminar y al arrancar según su antigüedad | RF-STORAGE-006 |
| *Worktrees* | Límite de número y de tamaño; detección de huérfanos; nunca se elimina trabajo pendiente sin decisión explícita | RF-STORAGE-007, DP-05 |
| Suspensión de tareas no críticas | Bajo presión: se pausan las tareas de mantenimiento (retención, verificación de integridad, indexación) y el mapa reduce su nivel de detalle; las ejecuciones en curso se protegen | RF-SENTINEL-016 |
| Degradación controlada | `DegradationManager` con los modos de RF-SENTINEL-016: PostgreSQL no disponible, proveedor no disponible, recursos críticos y disco crítico | RF-SENTINEL-016, RF-STORAGE-011, RNF-AVAIL-002 |
| Funcionamiento sin conexión | Proyectos, historial, memoria, terminal personal, configuración y agente simulado no dependen de la red. Las funciones con inferencia externa se muestran como no disponibles, sin errores en cascada | RNF-AVAIL-001 |

### 20.3 Procesos permanentes

- Siempre activos: `main` y el renderer.
- Bajo demanda: `agent-host`, `pty-host`, los procesos de proveedor y los de herramientas.
- Cada proceso bajo demanda se cierra tras un periodo de inactividad configurable.
- No hay demonios, servicios de Windows propios ni procesos residentes al cerrar NOUS (RNF-REC-003).

### 20.4 Mapa neuronal y CPU en reposo

El mapa detiene su bucle de animación cuando no es visible, cuando la ventana está oculta o minimizada, y con movimiento reducido. Ajusta el nivel de detalle según el número de agentes y el presupuesto por cuadro (RF-UX-007, RF-UX-014, BM-04, BM-09).

---

## 21. Consistencia y recuperación

### 21.1 Problema

Una operación de NOUS puede afectar a la vez a PostgreSQL, Git, los *worktrees*, el sistema de archivos del proyecto y procesos externos. **No existe una transacción atómica distribuida entre ellos** y NOUS no la simula (REQUIREMENTS §13.1, RF-PROJ-010).

### 21.2 Mecanismo seleccionado

Se combinan mecanismos sencillos y verificables, sin infraestructura nueva (AD-10):

| Mecanismo | Uso |
|---|---|
| **Diario de operaciones** en PostgreSQL | Cada operación con efectos externos se registra antes de empezar, con su intención, y se actualiza al confirmar cada fase |
| **Claves de idempotencia** | Cada operación tiene un identificador único. Repetir la orden de una operación completada no tiene efecto |
| **Estados intermedios** | La operación avanza por fases persistidas; un reinicio sabe en qué fase quedó |
| **Comprobación de *hashes*** | Antes (base esperada), durante (archivo a archivo) y después (resultado esperado) |
| **Compensación** | Las imágenes previas de los archivos afectados se guardan como artefactos antes de modificarlos, para poder restaurarlas si la usuaria lo decide |
| **Reconciliación al reiniciar** | `RecoveryService` clasifica el estado real y lo presenta |
| **Aplicación controlada** | Escritura por archivo mediante un archivo temporal y renombrado: atomicidad **por archivo**, no por operación |

Se descartan una transacción distribuida, un registro de escritura anticipada propio sobre el sistema de archivos y la escritura directa en la rama del usuario mediante commits automáticos: aportan complejidad o riesgo sin una garantía mayor verificable.

### 21.3 Aplicación de cambios aprobados

```mermaid
stateDiagram-v2
  [*] --> registrada: intención persistida (commit base, archivos, hashes previos y esperados)
  registrada --> comprobada: base y archivos coinciden
  registrada --> conflicto: base movida o archivos modificados
  comprobada --> imagenes_previas: imágenes previas guardadas como artefactos
  imagenes_previas --> aplicando: escritura archivo a archivo (temporal + renombrado)
  aplicando --> verificada: todos los hashes = esperados
  aplicando --> parcial: error o interrupción
  verificada --> [*]
  conflicto --> [*]: esperando_aprobacion (RF-PROJ-014)
  parcial --> reconciliacion: presentada a la usuaria
  reconciliacion --> verificada: completar (si la base no cambió)
  reconciliacion --> restaurada: restaurar imágenes previas
  reconciliacion --> manual: dejar para resolver manualmente
  restaurada --> [*]
  manual --> [*]
```

**Requisito previo:** el proyecto tiene un repositorio Git. En un proyecto sin Git solo se admiten los modos que no modifican archivos. Una ejecución con escritura no se inicia y explica cómo habilitarla; el repositorio solo se inicializa con la aprobación de la usuaria (RF-PROJ-017).

1. **Intención:** identificador único; commit base; lista de archivos con su *hash* previo esperado y su *hash* final esperado; diff aprobado (por archivo o por bloque) guardado como artefacto.
2. **Comprobación previa:** la rama base y los archivos afectados coinciden con lo esperado; no hay operaciones Git en curso (RF-PROJ-008). Si no, conflicto (RF-PROJ-014).
3. **Imágenes previas** de los archivos afectados guardadas como artefactos.
4. **Aplicación archivo a archivo**, con escritura temporal y renombrado; cada archivo confirmado se anota en el diario.
5. **Verificación** de todos los *hashes*. Solo entonces la operación queda `verificada` y la ejecución puede pasar a `completada`.
6. NOUS deja los cambios en el árbol de trabajo del proyecto, visibles para Git, **sin confirmarlos automáticamente** en un commit. Las ramas de trabajo siguen RF-PROJ-015.

### 21.4 Detección y recuperación de modificaciones parciales

Al reiniciar, para cada operación no terminada, `RecoveryService` calcula el *hash* actual de cada archivo afectado:

| Situación observada | Clasificación | Acción |
|---|---|---|
| Todos coinciden con el *hash* previo | No aplicada | Se presenta; puede reintentarse con la aprobación de la usuaria |
| Todos coinciden con el *hash* esperado | Aplicada | Se marca como verificada y se informa. No se reaplica |
| Mezcla de previos y esperados | **Parcial** | Se presenta con la lista de archivos. Opciones: completar (si la base no cambió), restaurar las imágenes previas o dejarla para resolverla manualmente |
| Algún archivo no coincide con ninguno | Modificado externamente | No se toca. Se presenta como conflicto |

**Nada se reaplica sin una decisión de la usuaria** (RF-CORE-009). Repetir la orden de una operación verificada no modifica el proyecto (RF-PROJ-010).

### 21.5 Otras operaciones

| Operación | Riesgo | Tratamiento |
|---|---|---|
| Creación y eliminación de *worktrees* | Restos tras un fallo | Diario de operaciones; detección de huérfanos al arrancar; nunca se elimina uno con cambios sin decisión |
| Turnos enviados al proveedor | Repetirlos duplicaría efectos y consumo | Efecto iniciado sin confirmar → se presenta; no se reenvía (RF-CORE-015) |
| Comandos e instalaciones | Efectos no idempotentes | Igual que los turnos; evidencias de lo ejecutado (RF-PROJ-018) |
| Persistencia sin PostgreSQL | Pérdida de eventos confirmados | **Diario local de respaldo**: archivo de solo anexado en `journal\` con un registro por evento, sincronizado a disco antes de confirmar. Al volver la base, se reconcilia de forma idempotente por identificador de evento (RNF-REC-001). Mientras tanto no se inician ejecuciones (RF-SENTINEL-016) |
| Copias y restauraciones | Inconsistencia entre volcado y artefactos | Instantánea exportada y bloqueo de la recolección (sección 16.10) |
| Retención | Eliminar un elemento protegido | Comprobación de RN-017 en la aplicación y en la función de base de datos |

### 21.6 Objetivos de recuperación

El tiempo de recuperación se mide con BM-11 (RNF-REC-002). Las pruebas de recuperación cubren un cierre forzado en cada estado activo y en cada fase de la aplicación de cambios (sección 24.7).

---

## 22. Observabilidad

| Elemento | Diseño | Requisitos |
|---|---|---|
| Registros técnicos | JSON por líneas con marca de tiempo, nivel, módulo, proceso y correlación (proyecto, ejecución, paso, agente, proceso). Contexto de correlación propagado con `AsyncLocalStorage` en cada proceso. Redacción de secretos antes de escribir | RNF-OBS-001, RF-SENTINEL-015 |
| Ubicación | `logs\` de la raíz del entorno, un archivo por proceso; los auxiliares envían sus registros a `main` o escriben en su propio archivo | RNF-STOR-002 |
| Rotación | Por tamaño y por tiempo, con compresión; retención inicial configurable de 30 días | RF-STORAGE-001, DP-19 |
| Auditoría | Separada de los registros: PostgreSQL, solo inserción, cadena de *hashes* y verificación periódica | RF-SENTINEL-011, RNF-SEC-006 |
| Métricas internas | Contadores e histogramas en memoria por proceso (colas, latencias, errores por categoría, concurrencia, eventos por segundo), agregados en `main` y mostrados en la interfaz. **No salen del equipo** | RF-STUDIO-011, RNF-PRIV-001 |
| Diagnóstico de agentes | Instalación, versión, autenticación, configuración efectiva, capacidades y garantías | RF-STUDIO-004, RF-SENTINEL-025 |
| Salud del sistema | Indicadores de PostgreSQL, almacenamiento (M0), proveedores y recursos (M1) y métricas internas (M2) | RF-STUDIO-011 |
| Trazas de ejecución | El registro completo de la ejecución (RF-CORE-014) es la traza funcional; los registros técnicos la complementan por correlación | RF-CORE-014 |
| Paquete de diagnóstico | Después del MVP, sin secretos | RNF-OBS-003 |
| Telemetría | Ninguna propia. La de los agentes se desactiva con los mecanismos documentados (DP-24) | RNF-PRIV-001 |

---

## 23. Arquitectura frontend

Esta sección define la arquitectura de Studio, no su diseño visual. El detalle visual se define en `DESIGN_SYSTEM.md`. Se conservan Arctic Glass, el azul hielo, la identidad de cada agente (Claude Code en ámbar, Codex en azul hielo y METIS en lavanda `#B5A1FF`), los temas claro y oscuro, las siete vistas, la navegación minimalista, la información progresiva, las animaciones suaves y el movimiento reducido.

### 23.1 Estructura

| Elemento | Diseño |
|---|---|
| Shell | Barra lateral con las siete vistas, barra superior con los indicadores del sistema (DP-10) y panel inferior acoplable para la terminal (M2) |
| Navegación | Estado propio de la vista activa, sin enrutador externo. Atajos de teclado y gestión del foco al cambiar de vista |
| Carga | Vistas cargadas bajo demanda con la división de código de Vite; el Centro de control y Proyectos se cargan primero |
| Diseño adaptable | Puntos de corte de referencia del prototipo (1250, 1030 y 760 px) y tamaño mínimo de ventana definido en `main` (RF-UX-013) |
| Información progresiva | Resumen primero y detalle bajo demanda; la terminal y el monitor de recursos se abren en paneles sin añadir vistas a la navegación (RF-UX-010, RF-UX-011) |
| Comunicación | Solo mediante `NousClient` (fachada tipada de `window.nous`) y suscripciones por `MessagePort` |

### 23.2 Separación del estado

| Capa | Contenido | Dónde vive | Fuente de verdad |
|---|---|---|---|
| **Estado de interfaz** | Vista activa, tema, paneles, selección, formularios, preferencias | Estado local de React y un *store* externo pequeño (`useSyncExternalStore`). Las preferencias se persisten por IPC (RF-STUDIO-012) | Renderer |
| **Estado de ejecución** | Ejecuciones, pasos, participantes, aprobaciones, consumo y estados de los agentes | Modelo de lectura normalizado por identificador, construido con una consulta inicial y el flujo de eventos con secuencia | **Main**. El renderer es una proyección y nunca inventa estado |
| **Eventos de agentes** | Deltas de texto, herramientas, comandos y salida | Búferes circulares fuera de React. Los componentes leen instantáneas agrupadas por cuadro | Main y hosts |

**Reglas**

1. Un evento de alta frecuencia no provoca un renderizado de React por evento: se acumula y se presenta como máximo una vez por cuadro.
2. Si el renderer detecta un hueco en la secuencia, descarta la proyección afectada y la reconstruye con una consulta.
3. Una acción de la usuaria se muestra como "pendiente" hasta que `main` confirma la transición; no hay actualizaciones optimistas de estados de ejecución.

```mermaid
flowchart LR
  MAIN["Main<br/>estado autoritativo"] -->|"consulta inicial"| RM["Modelo de lectura<br/>de ejecuciones"]
  MAIN -->|"eventos con secuencia (MessagePort)"| RM
  MAIN -->|"deltas de alta frecuencia"| BUF["Búferes de flujo"]
  RM --> VIEWS["Vistas React"]
  BUF -->|"instantánea por cuadro"| VIEWS
  RM --> MAPSTATE["Estado observable del mapa"]
  BUF --> MAPSTATE
  MAPSTATE --> ENGINE["Motor del mapa<br/>bucle Canvas propio"]
  UI["Store de interfaz"] --> VIEWS
  VIEWS -->|"órdenes"| MAIN
```

### 23.3 Arctic Glass, temas e identidad

- Los tokens de `docs/studio.css` (`--accent`, `--aurora`, `--bg`, `--faint`, `--ink`, `--key`, `--line`, `--muted`, `--panel`, `--side`, `--sub`) se trasladan como propiedades personalizadas CSS, que Tailwind CSS 4 consume mediante su configuración de tema.
- Un token por agente (C-08): ámbar para Claude Code, azul hielo de Codex distinto del acento principal, y lavanda `#B5A1FF` para METIS. Cada agente se identifica además por icono y etiqueta (DP-09, R-35).
- Temas claro y oscuro con un atributo en la raíz del documento; por defecto, la preferencia del sistema.
- Tipografías empaquetadas según sus licencias o, si no, las del sistema (S-09). Sin recursos remotos (RF-SENTINEL-020).
- Motion se usa solo para transiciones de interfaz, con la configuración que respeta `prefers-reduced-motion`. No anima el Canvas.

### 23.4 Mapa neuronal

| Componente | Responsabilidad |
|---|---|
| `NeuralMap` (React) | Recibe por propiedades los agentes, el modo, el estado observable, la marca de simulación, las duraciones y las preferencias de movimiento. Sin variables globales (RF-UX-014) |
| `NeuralMapEngine` (TypeScript puro) | Topología por agente con semilla, proyección 3D y matemática de fusión **portadas del prototipo conservando su lógica** (RF-UX-004, RF-UX-005). Generalizada a N redes y a la fusión de cualquier subconjunto (RF-UX-007) |
| `CanvasRenderer` | Dibujo en Canvas 2D con la densidad de píxeles limitada y nivel de detalle según el número de agentes y el presupuesto por cuadro (BM-04) |
| Interacción | Zoom con límites, pausa, giro con arrastre o flechas, inspección de nodos con clic o con la tecla N, cierre con Esc y restablecimiento de la vista, conservando los valores de referencia del prototipo (RF-UX-006) |
| `AnimationLoop` | `requestAnimationFrame` propio. Se detiene al desmontarse, cuando el componente no es visible (`IntersectionObserver`), cuando el documento está oculto y en pausa. Con movimiento reducido, presenta estados estáticos o transiciones mínimas (RF-UX-009, RNF-ACC-003) |

**Animación frente a actividad real**

1. El movimiento de reposo (rotación lenta y movimiento local de los nodos) es decorativo y **no indica actividad**.
2. Los indicadores de actividad (pulsos, flujos entre participantes, mezcla de colores) se derivan **solo de eventos observables**: agente activo, fase del modo, intercambio de artefactos, síntesis (RF-UX-008).
3. Las demostraciones y las ejecuciones simuladas muestran una etiqueta visible de **simulación** (RN-021).
4. El ciclo de fusión del prototipo (12 s de mezcla, 4 s de esfera y 12 s de regreso) se conserva para la simulación. En las ejecuciones reales, las fases visuales siguen a las fases reales: la esfera se mantiene mientras dura la síntesis y no simula un progreso que no existe.
5. El mapa ofrece un equivalente textual accesible: la lista de agentes, sus estados y la fase actual.

### 23.5 Accesibilidad e idioma

- Operación completa por teclado, foco visible y orden lógico (RNF-ACC-002). Roles y etiquetas ARIA en los controles personalizados. Contraste verificado (DP-09). Conformidad según RNF-ACC-001.
- Textos en español en un catálogo con claves (RNF-I18N-001, RF-UX-012). Mensajes de error accionables a partir de los códigos E-*.

### 23.6 Rendimiento

- Listas largas (historial, eventos) con ventana virtual propia, sin dependencias nuevas.
- Sin recálculos globales por evento; selectores memorizados por ejecución.
- Objetivos de respuesta y arranque pendientes de BM-01, BM-02 y BM-04 (RNF-PERF-001, RNF-PERF-002, RNF-PERF-004).

---

## 24. Pruebas

### 24.1 Arquitectura de pruebas

| Tipo | Herramienta | Entorno | Alcance | Cuándo |
|---|---|---|---|---|
| Unitarias | Vitest (entorno Node) | Sin E/S; reloj y aleatoriedad inyectados | Dominio y aplicación con dobles de los puertos; tabla de transiciones; plantillas; contabilidad; políticas | Cada cambio y en CI |
| Integración | Vitest | `nous_test` con un esquema por ejecución; directorios temporales; Git real; procesos reales | Repositorios, migraciones, Git y *worktrees*, aplicación de cambios, copias y restauración, procesos | CI y equipo de referencia |
| Contrato de adaptadores | Vitest | Agente simulado y **transcripciones grabadas y saneadas** de los proveedores | Suite común (sección 24.4) | CI |
| IPC | Vitest + Playwright | Gateway con eventos simulados; aplicación real en E2E | Esquemas, remitentes, tokens de confirmación, límites | CI |
| Persistencia | Vitest | `nous_test` | Migraciones nuevas y desde la versión anterior con datos; retención; integridad | CI |
| Seguridad | Vitest + Playwright | Proyectos desechables, señuelos, credenciales ficticias | RNF-TEST-004: IPC malformado, rutas y *junctions*, inyección, políticas, redacción; entorno mínimo; CSP; salvaguarda de entorno | CI |
| Aislamiento real | Scripts dedicados | Adaptador real, proyecto desechable | Suite de RF-NEXUS-020 | **Manual**, antes de habilitar cada adaptador y tras cada cambio de versión |
| E2E | Playwright (`_electron`) | Compilación de pruebas, entorno `test`, agente simulado | Recorridos de H-PA y de cada entrega | CI y equipo de referencia |
| Regresión visual | Playwright | Mapa con semilla y reloj fijos; ambos temas; movimiento reducido | Fidelidad a Arctic Glass y a las vistas | CI |
| Recuperación | Vitest + Playwright | Puntos de fallo inyectables **solo en compilaciones de prueba** | Cierre forzado en cada estado activo y en cada fase de la aplicación de cambios (sección 24.7) | CI y equipo de referencia |
| Benchmarks | Scripts de `bench/` | Equipo de referencia | BM-01 a BM-11 con su protocolo | En la entrega que corresponda |
| Evaluaciones A/B | Arnés de Cortex | Proveedores reales | BM-12 y evaluaciones de propuestas | **Manual**, con presupuesto |

El soporte de Electron en Playwright es experimental (R-31). PoC-01 lo verifica. Si fallara, la alternativa es lanzar la aplicación con depuración remota y controlarla desde Playwright como un navegador.

Las pruebas de componentes React con un entorno DOM simulado (jsdom o happy-dom) no son imprescindibles: la lógica vive en los *stores* y el dominio, y la presentación se cubre con E2E y regresión visual. Si se añadieran, requieren la verificación de RN-025.

### 24.2 Deterministas frente a reales

| | Deterministas | Con proveedores reales |
|---|---|---|
| Agentes | Simulado y transcripciones grabadas | Codex, Claude Code y METIS |
| Credenciales | Ninguna (RNF-TEST-002) | El perfil aislado de pruebas, autenticado por la usuaria |
| Ejecución | Automática en cada cambio | **Nunca automática:** se lanzan manualmente con `NOUS_REAL_TESTS` y un presupuesto explícito |
| Consumo | Cero tokens | Limitado por el presupuesto, registrado y visible |
| Proyectos | *Fixtures* | Proyectos desechables con señuelos |

### 24.3 Datos de prueba seguros

- Toda suite pasa por `EnvironmentGuard` antes de tocar nada (sección 16.4). Una suite apuntada a una base o raíz que no es de pruebas se detiene sin modificar nada (RF-MEMORY-001, RNF-TEST-003).
- Las transcripciones grabadas pasan por el detector de secretos y una revisión antes de confirmarse.
- Las credenciales de las *fixtures* son ficticias y reconocibles como tales.

### 24.4 Suite común de contrato de adaptadores

Se ejecuta contra cada adaptador con el mismo conjunto de casos:

1. Inicialización, detección de versión y rango probado.
2. Capacidades: verificada, declarada o desconocida.
3. Diagnóstico de instalación, autenticación y configuración efectiva.
4. Apertura, reanudación (si se soporta) y cierre de sesiones.
5. Orden y secuencia de los eventos de un turno; correlación de identificadores.
6. Aprobaciones aceptadas y rechazadas; rechazo intermedio que permite continuar.
7. Cancelación confirmada; cancelación no confirmada que deriva en la terminación del árbol.
8. Consumo por categoría con su clase y su relación de inclusión, sin doble cómputo.
9. Clasificación de errores E-*.
10. Mensajes malformados, excesivos, desordenados o huérfanos.
11. Desconexión y salida inesperada del proceso.
12. Versión fuera de rango.
13. Contrapresión: un *sink* lleno detiene la lectura sin perder eventos.

### 24.5 Vínculo con REQUIREMENTS.md

- Cada prueba cita en su título los identificadores que verifica (por ejemplo, `[RF-CORE-006]`).
- `tools/trace/` genera el informe de requisitos P1 cuyo método de verificación es Unitaria, Integración o E2E y que no tienen prueba. Para cerrar una entrega, la lista debe estar vacía (RNF-QUAL-001).
- Los criterios "Desde M*n*" se etiquetan con su entrega y solo se exigen desde ella (REQUIREMENTS §18.2).
- **Integración en `main`:** todo cambio supera la CI obligatoria (tipos, lint, verificador de arquitectura, pruebas y seguridad) y una revisión cruzada por un agente distinto del autor o una revisión de la usuaria (RNF-QUAL-002).

### 24.6 Pruebas de rendimiento y recursos

Los benchmarks se ejecutan en el equipo de referencia con su protocolo documentado, y sus informes se guardan en `bench/`. Fijan los objetivos de DP-11, DP-25 y los valores candidatos de esta arquitectura: lotes de eventos, marcas de control de flujo, tamaños de búfer, tamaño del *pool* y periodos de muestreo.

### 24.7 Matriz de recuperación

| Punto de fallo | Comprobación tras reiniciar |
|---|---|
| `preparando_contexto` | `interrumpida`; sin procesos; sin envío al proveedor |
| `en_ejecucion` (turno enviado sin confirmar) | `interrumpida`; el turno no se reenvía; efecto presentado |
| `esperando_aprobacion` | Aprobación restaurable si su resultado sigue disponible |
| `aplicando_cambios`, en cada fase de la sección 21.3 | Clasificación correcta: no aplicada, aplicada, parcial o modificada externamente; nada se reaplica |
| `cancelando` | `interrumpida`; sin procesos supervivientes |
| PostgreSQL caído durante una ejecución | Modo degradado; diario local; reconciliación sin duplicados |
| Proceso auxiliar caído | Pasos afectados marcados; reinicio acotado del proceso auxiliar |

---

## 25. Evolución por entregas

Cada entrega cierra un incremento funcional completo y verificable, según REQUIREMENTS §18.2 y §24. No se construyen en M0 los componentes de M3.

### 25.1 M0 — Fundación

| Aspecto | Contenido |
|---|---|
| Componentes nuevos | Esqueleto de Electron con la herramienta elegida; raíz de composición; gateway IPC y contratos v1; Sentinel básico (IPC, validación, CSP, credenciales con `safeStorage` asíncrono, auditoría, registros, redacción, temporales); Memory (conexión, migraciones, `EnvironmentGuard`, proyectos y memoria por proyecto); Core (máquina de estados y registro de proyectos con normalización de rutas); Nexus (contrato neutral y agente simulado en `agent-host`); Studio (shell, siete vistas, Arctic Glass, temas, mapa para N agentes, Proyectos); verificador de dependencias; suites base |
| Componentes ampliados | — |
| Dependencias | PostgreSQL 17 con `nous_dev` y `nous_test` aprovisionadas con autorización de la usuaria (DP-01); PoC-01, PoC-02 y PoC-03 superadas |
| Contratos | IPC v1 (proyectos, preferencias, sistema); protocolo de host v1; contrato neutral de agentes v1; eventos base |
| Riesgos | RA-01, RA-02, RA-03 |
| PoC necesarias | PoC-01, PoC-02, PoC-03 |
| Criterio de salida | Recorrido de H-PA (registrar una carpeta, cerrar, volver a abrir y ver el proyecto) y fusión visual simulada en el mapa con tres agentes simulados, identificada como simulación (REQUIREMENTS §24) |

### 25.2 M1 — Inteligencia

| Aspecto | Contenido |
|---|---|
| Componentes nuevos | Adaptador de Codex; perfiles aislados, `EffectiveConfigVerifier` e `IsolationSuiteRunner`; `TreeTerminator` con el mecanismo de PoC-06; modo Manual; tareas, planes, aprobaciones, cancelación y recuperación; Cortex básico (contexto selectivo, presupuestos, libro de consumo, cuota); historial; `BackupService` y `RestoreService` manuales; entorno `app` con `nous_app`; políticas, rutas, red, entorno mínimo, transparencia y garantías de Sentinel; monitor de recursos |
| Componentes ampliados | Studio (Agentes, Historial, mapa con eventos reales); Nexus (diagnóstico y compatibilidad de versiones) |
| Dependencias | PoC-04 (Codex), PoC-05 (Codex), PoC-06; aprovisionamiento de `nous_app` y `nous_app_verify` |
| Contratos | `AgentAdapter` completo; eventos normalizados; libro de consumo; manifiesto de contexto; manifiesto de copias |
| Riesgos | RA-04, RA-05, RA-06 |
| PoC necesarias | PoC-04 y PoC-05 (Codex), PoC-06; inicio de las pruebas de viabilidad de Claude Code (PoC-05) y node-pty (PoC-07) |
| Criterio de salida | Ejecución Manual real con Codex en configuración aislada verificada, cancelación sin procesos huérfanos, consumo registrado y una copia restaurada con éxito; BM-07 y BM-08 medidos |

### 25.3 M2 — Colectivo

| Aspecto | Contenido |
|---|---|
| Componentes nuevos | Adaptador de Claude Code (condicionado); primitivas de ejecución independiente, intercambio, rondas y síntesis; plantillas Comparar y Fusión; `WorktreeManager`, `DiffService`, `ChangeApplier` con el diario de operaciones; `DependencyPreparer`; Terminal (`pty-host`, sesiones, vistas de procesos de agentes); perfiles Eco, Balanced y Deep; deduplicación; arnés A/B; contexto diferencial condicionado; límites de concurrencia; monitor de disco y *worktrees* |
| Componentes ampliados | Core (paralelismo, cola, cancelación por participante); Studio (panel de terminal, aprobaciones, métricas internas); Cortex (*overhead*, estimación previa) |
| Dependencias | PoC-05 y PoC-04 (Claude Code) con confirmación normativa (DP-02); PoC-07; PoC-11 si las aprobaciones de Claude lo requieren |
| Contratos | Primitivas y plantillas; operaciones de aplicación; protocolo de `pty-host`; experimentos A/B |
| Riesgos | RA-07, RA-08, RA-09 |
| PoC necesarias | PoC-08 (METIS) y PoC-09 (Graphify) se realizan en M2 |
| Criterio de salida | Comparar y Fusión reales entre al menos dos proveedores distintos, con aplicación aprobada de cambios. Sin segundo proveedor, el desarrollo continúa con la contingencia de REQUIREMENTS §24.2 y M2 queda abierta como entrega parcial |

### 25.4 M3 — Evolución

| Aspecto | Contenido |
|---|---|
| Componentes nuevos | Revisión estructurada; plantillas Automático, Revisión cruzada y Consejo (Council); conocimiento, decisiones, versiones, vigencia y búsqueda de texto completo; Evolution; enrutamiento; caché; Graphify y METIS si sus PoC son satisfactorias; copias programadas; retención; registro de Skills |
| Componentes ampliados | Cortex (recuperación de conocimiento, estrategias con activación por evidencia); Studio (vista Skills); Terminal (análisis asistido, reducción de repeticiones) |
| Dependencias | Datos de M3 para DP-22; informes BM-12 |
| Contratos | Conocimiento versionado; propuestas de Evolution; recomendaciones de enrutamiento |
| Riesgos | RA-10, RA-11 |
| PoC necesarias | Ninguna nueva; se aplican los resultados de PoC-08 y PoC-09 |
| Criterio de salida | **Criterio de aceptación del MVP multiproveedor** (REQUIREMENTS §24.4): al menos dos proveedores reales y operativos, integrados por mecanismos oficialmente permitidos y colaborando en los seis modos verificados, con las políticas de seguridad cumplidas y evidencias verificables. Además, **demostración de la eficiencia neta de Cortex** (RNF-TOK-002, P1 en M3). Si no se cumple, la entrega se identifica como versión parcial o de desarrollo |

### 25.5 PM — Posterior al MVP

| Aspecto | Contenido |
|---|---|
| Componentes nuevos | Ciclo operativo completo de Skills de tipo B; propuestas de errores recurrentes y de Skills; compresión de conversaciones; Skills selectivas; paneles divididos, marcas y bloques, restauración de la disposición; paquete de diagnóstico; reordenación de la cola; empaquetado, firma y actualizaciones (DP-15); preparación para macOS y Linux |
| Dependencias | PoC-10 (DP-08), PoC-11 (DP-27) si se decide exponer NOUS como servidor MCP, PoC de DP-15 |
| Riesgos | RA-12 |
| Criterio de salida | Se definirá al planificar cada funcionalidad (REQUIREMENTS §25) |

---

## 26. Pruebas de concepto pendientes

### 26.1 Reglas comunes

1. **Ninguna PoC se ejecuta en la Fase 2.1.** Esta sección solo define su diseño. Las decisiones que dependen de ellas siguen pendientes o condicionadas.
2. Cada PoC se ejecuta en un **entorno desechable**: un directorio temporal fuera de los proyectos de la usuaria y fuera de este repositorio, con sus propias dependencias. No modifica la configuración de desarrollo (`.claude/`, `.codex/`, `~/.claude`, `~/.codex`), ni las bases `nous_dev` y `nous_test`, ni el PostgreSQL 18 portable.
3. Las dependencias que necesite una PoC se verifican antes según RN-025 y se instalan solo en su entorno desechable, con la autorización de la usuaria.
4. Las PoC con proveedores reales usan perfiles aislados creados para la PoC y autenticados por la usuaria con el flujo oficial. Tienen un presupuesto de consumo explícito, aprobado antes de empezar.
5. Cada PoC produce un **informe** con versión de las herramientas, fecha, pasos, evidencias (registros redactados, capturas, mediciones), resultado frente a los criterios y recomendación. El resultado se registra en este documento: actualiza la decisión AD afectada y la DP correspondiente de REQUIREMENTS.md mediante el procedimiento de cambios de este, nunca editándolo directamente en esta fase.
6. Un resultado negativo no se reinterpreta como positivo parcial: se aplica la alternativa prevista o se bloquea la capacidad.

### 26.2 Orden y calendario

| Prioridad | PoC | Decisión | Cuándo | Bloquea |
|---|---|---|---|---|
| 1 | PoC-01 · Herramienta de build | DP-29 | Antes de M0 | Esqueleto de M0 |
| 2 | PoC-02 · Línea de versiones | DP-18 | Antes de M0, junto con PoC-01 | Lockfile inicial |
| 3 | PoC-03 · `safeStorage` y credenciales de PostgreSQL | DP-01 | Antes de M0 | Gestión de credenciales de M0 |
| 4 | PoC-04 · Aislamiento de configuración de agentes | DP-30 | Antes de habilitar cada adaptador real (Codex en M1, Claude Code en M2, METIS en M3) | Adaptadores reales |
| 5 | PoC-05 · Viabilidad de los adaptadores de Codex y Claude Code | DP-02 | Codex antes de M1; Claude Code antes de M2 | M1 y M2 |
| 6 | PoC-06 · Terminación de árboles de procesos | RF-SENTINEL-021 | Antes de M1 | Ejecución de agentes reales |
| 7 | PoC-07 · node-pty en Electron | DP-04 | M1 | Terminal de M2 |
| 8 | PoC-08 · METIS por ACP | DP-03 | M2 | Adaptador de METIS en M3 |
| 9 | PoC-09 · Graphify | DP-07 | M2 | Graphify en Cortex (M3) |
| 10 | PoC-10 · Entrega de Skills de tipo B | DP-08 | Después del MVP | Entrega de Skills por proveedor |
| 11 | PoC-11 · Servidor MCP interno para aprobaciones de Claude Code | DP-27 | Durante PoC-05 de Claude Code | Aprobaciones interactivas de Claude Code |

### 26.3 PoC-01 · Herramienta de build (DP-29)

| Campo | Contenido |
|---|---|
| Objetivo | Elegir entre Electron Forge 8 con Vite y electron-vite para compilar, probar y empaquetar NOUS |
| Hipótesis | Forge 8 con Vite cubre todos los criterios con menos configuración propia; electron-vite es la alternativa si Forge falla en algún criterio |
| Dependencias | PoC-02 (línea de versiones); PostgreSQL no es necesario |
| Entorno desechable | Dos esqueletos mínimos, uno por herramienta, en directorios temporales |
| Alcance | `main`, preload y renderer separados con TypeScript; React; un canal IPC con `contextBridge` y validación de remitente; un `utilityProcess`; un módulo nativo (node-pty) en desarrollo y empaquetado; CSP y esquema propio; empaquetado para Windows; Vitest; Playwright con `_electron` sobre la aplicación empaquetada |
| Evidencias | Registros de compilación; tamaño y tiempo de arranque en frío del paquete; resultado de las pruebas; lista de configuraciones manuales necesarias |
| Criterio de éxito | Todos los elementos del alcance funcionan en desarrollo y empaquetados sin parches a la herramienta |
| Criterio de rechazo | Fallo no resoluble con configuración documentada en el empaquetado, el módulo nativo, el `utilityProcess` o Playwright |
| Riesgos | Playwright con Electron es experimental (R-31); compatibilidad de Vite 8 con cada herramienta |
| Consumo esperado | Ninguno de proveedores; solo tiempo local |
| Alternativas | electron-vite; si Playwright falla, control por depuración remota (sección 24.1) |
| Entrega bloqueada | M0 |

### 26.4 PoC-02 · Línea de versiones (DP-18)

| Campo | Contenido |
|---|---|
| Objetivo | Fijar una combinación compatible de Electron, Node, TypeScript, typescript-eslint, React, Vite, Tailwind CSS 4, Drizzle, `pg`, Zod, Vitest y Playwright |
| Hipótesis | La línea estable de Electron 45 con Node 24 y TypeScript 6.0.x es compatible con todas ellas |
| Dependencias | Se realiza junto con PoC-01 |
| Entorno desechable | El esqueleto de PoC-01 |
| Alcance | Compilación estricta, lint con reglas de importación, pruebas y empaquetado; calendario de soporte de la línea de Electron elegida y su paso a Electron 46 (Node 26) |
| Evidencias | Lockfile resultante; salida de compilación, lint y pruebas; calendario de soporte consultado con fecha |
| Criterio de éxito | Todo compila, pasa lint y pruebas; la línea elegida tiene soporte vigente durante el desarrollo del MVP o un plan de actualización definido |
| Criterio de rechazo | Incompatibilidad sin versión alternativa dentro de las líneas aprobadas |
| Riesgos | RA-02: Electron 46 trae Node 26; typescript-eslint exige TypeScript inferior a 6.1 |
| Consumo esperado | Ninguno de proveedores |
| Alternativas | Otra línea estable de Electron con Node 24; mantener TypeScript 6.0.x hasta que typescript-eslint lo admita |
| Entrega bloqueada | M0 (lockfile inicial) |

### 26.5 PoC-03 · `safeStorage` y credenciales de PostgreSQL (DP-01)

| Campo | Contenido |
|---|---|
| Objetivo | Validar la API asíncrona de `safeStorage` en Windows y documentar el límite de DPAPI |
| Hipótesis | `encryptStringAsync` y `decryptStringAsync` funcionan en la aplicación empaquetada; el cifrado depende de la cuenta de Windows y no protege frente a procesos de la misma cuenta |
| Dependencias | PoC-01 y PoC-02 |
| Entorno desechable | Esqueleto de PoC-01 y una base desechable con un rol de prueba sin privilegios |
| Alcance | Disponibilidad (`isAsyncEncryptionAvailable`); cifrado y descifrado; comportamiento tras cambiar la contraseña de Windows; lectura desde otra cuenta; conexión de `pg` con la credencial descifrada solo en memoria; `pg_dump` con la credencial en su entorno de proceso; ausencia de la credencial en registros, en la línea de órdenes y en el entorno de otros hijos |
| Evidencias | Resultados por caso; capturas de la línea de órdenes y del entorno de los procesos hijos; texto del límite de DPAPI para SECURITY.md |
| Criterio de éxito | Cifrado y descifrado fiables; ninguna fuga observable; límite documentado |
| Criterio de rechazo | API no disponible o inestable en la aplicación empaquetada |
| Riesgos | RA-03 |
| Consumo esperado | Ninguno de proveedores |
| Alternativas | Administrador de credenciales de Windows mediante una dependencia aprobada según RN-025 |
| Entrega bloqueada | M0 |

### 26.6 PoC-04 · Aislamiento de configuración de agentes (DP-30)

| Campo | Contenido |
|---|---|
| Objetivo | Comprobar por proveedor que un perfil aislado impide heredar la configuración global, la del repositorio y la del entorno del proceso |
| Hipótesis | `CODEX_HOME` propio con `-c` y la superficie del App Server, y `CLAUDE_CONFIG_DIR` propio con `--setting-sources`, `--strict-mcp-config` y `--settings`, consiguen el aislamiento exigido por RF-NEXUS-020 |
| Dependencias | PoC-05 del mismo proveedor (autenticación oficial en el perfil); PoC-06 para limpiar procesos |
| Entorno desechable | Proyecto desechable con archivos señuelo (`.env`, claves ficticias, `CLAUDE.md`, `AGENTS.md`, `.mcp.json`, *hooks*, Skills) y credenciales ficticias; configuración global señuelo en una cuenta o perfil de prueba |
| Alcance | La suite completa de RF-NEXUS-020: configuración global, del repositorio y del entorno; accesos, escritura, ejecución, red y rutas alternativas (enlaces, *junctions*, rutas cortas); verificación de la configuración efectiva informada por el agente |
| Evidencias | Resultado de cada caso de la suite; configuración efectiva informada; registros redactados |
| Criterio de éxito | Ningún señuelo se carga ni se lee; la configuración efectiva coincide con la política |
| Criterio de rechazo | Cualquier carga no controlable de configuración del repositorio o global, o una configuración efectiva no verificable |
| Riesgos | RA-06: el perfil separa configuración pero no es un sandbox |
| Consumo esperado | Bajo: turnos breves con instrucciones fijas; presupuesto aprobado antes |
| Alternativas | Excluir la configuración del repositorio copiando el proyecto a un *worktree* sin esos archivos; bloquear las capacidades afectadas |
| Entrega bloqueada | Habilitación de cada adaptador real (M1, M2, M3) |

### 26.7 PoC-05 · Viabilidad de los adaptadores de Codex y Claude Code (DP-02)

| Campo | Contenido |
|---|---|
| Objetivo | Verificar que cada adaptador real puede implementar el contrato neutral con mecanismos oficialmente permitidos |
| Hipótesis | **Codex:** el App Server por stdio con la superficie estable ofrece sesiones, turnos, eventos, aprobaciones, interrupción por turno, consumo durante el turno y cuota. **Claude Code:** la CLI oficial con stream-json ofrece sesiones, eventos, consumo al final del turno y un mecanismo de cancelación utilizable en Windows |
| Dependencias | PoC-01 a PoC-03; PoC-06 para la terminación de procesos; para Claude Code, confirmación normativa de DP-02 y PoC-11 |
| Entorno desechable | Perfiles aislados de PoC autenticados por la usuaria; proyecto desechable |
| Alcance | Autenticación oficial sin tocar credenciales; diagnóstico; sesiones nuevas y reanudadas; varias sesiones sobre un proceso compartido (Codex); orden de los eventos; aprobaciones aceptadas y rechazadas; cancelación de un turno sin afectar a otros; semántica de las categorías de consumo; cuota; comportamiento ante errores de autenticación y de límite; esquemas generados por versión (Codex) |
| Evidencias | Transcripciones redactadas que se convierten en *fixtures* de la suite de contrato (sección 24.4); tabla de capacidades verificadas; semántica de inclusión de las categorías |
| Criterio de éxito | Todos los elementos del contrato se implementan o se declaran como no soportados sin romper ningún control fundamental; la cancelación de un turno no termina otras sesiones compartidas |
| Criterio de rechazo | Autenticación solo posible con mecanismos no permitidos; cancelación imposible sin terminar procesos compartidos y sin alternativa; incumplimiento normativo |
| Riesgos | RA-04 (Codex) y RA-07 (Claude Code) |
| Consumo esperado | Moderado y acotado: decenas de turnos cortos por proveedor contra la cuota de la suscripción; presupuesto aprobado antes |
| Alternativas | Codex SDK para Codex; para Claude Code, la terminación del árbol como cancelación y `--permission-prompts none` con herramientas restringidas; el Agent SDK solo con clave de API activada por la usuaria (RN-033) |
| Entrega bloqueada | M1 (Codex); M2 (Claude Code) |

### 26.8 PoC-06 · Terminación de árboles de procesos en Windows

| Campo | Contenido |
|---|---|
| Objetivo | Elegir un mecanismo fiable para terminar el árbol completo de un proceso de agente o herramienta |
| Hipótesis | Un *Job Object* con terminación al cierre contiene a todos los descendientes; `taskkill /T /F` con verificación por enumeración es suficiente si no hay evasión |
| Dependencias | PoC-01 |
| Entorno desechable | Scripts que generan árboles de procesos: anidados, desacoplados, con `start`, con procesos que intentan salir del *Job Object* y con PID reutilizados |
| Alcance | Mecanismos A y B de la sección 19.5; procesos lanzados desde `utilityProcess`; comportamiento tras un cierre forzado de NOUS; barrido de huérfanos al arrancar; coste en CPU de la enumeración |
| Evidencias | Lista de procesos antes y después de cada caso; tiempos de terminación |
| Criterio de éxito | Ningún descendiente sobrevive en ninguno de los casos; ningún proceso ajeno es terminado por reutilización de PID |
| Criterio de rechazo | Supervivientes no detectables o terminación de procesos ajenos |
| Riesgos | RA-05; necesidad de un módulo nativo (RN-025) |
| Consumo esperado | Ninguno de proveedores |
| Alternativas | Auxiliar nativo mínimo aprobado por la usuaria; si ninguna opción es fiable, la ejecución de comandos por agentes queda bloqueada (sección 19.3) |
| Entrega bloqueada | M1 |

### 26.9 PoC-07 · node-pty en Electron (DP-04)

| Campo | Contenido |
|---|---|
| Objetivo | Verificar node-pty 1.1.0 con ConPTY dentro de un `utilityProcess`, en desarrollo y empaquetado |
| Hipótesis | Los binarios precompilados con N-API funcionan sin compilación local, y la terminación evita el auxiliar con `fork` mediante la opción de ConPTY adecuada o la terminación del árbol de PoC-06 |
| Dependencias | PoC-01 y PoC-06 |
| Entorno desechable | Esqueleto de PoC-01 |
| Alcance | PowerShell, CMD y Git Bash; entrada, salida y redimensionado; pausa y reanudación; caracteres Unicode; cierre de pestañas; terminación del árbol; *fuse* `RunAsNode` desactivado en el empaquetado |
| Evidencias | Resultados por shell; captura de secuencias de control; mediciones de flujo con salida masiva (BM-05) |
| Criterio de éxito | Funciona con los tres shells en desarrollo y empaquetado, sin procesos huérfanos |
| Criterio de rechazo | Fallo en el empaquetado sin solución documentada, o terminación no fiable |
| Riesgos | RA-08 |
| Consumo esperado | Ninguno de proveedores |
| Alternativas | Otra versión de node-pty; si no hay ninguna viable, la terminal personal se aplaza y se registra en DP-04 |
| Entrega bloqueada | M2 (Terminal) |

### 26.10 PoC-08 · METIS por ACP (DP-03)

| Campo | Contenido |
|---|---|
| Objetivo | Verificar Hermes Agent como tercer proveedor mediante ACP en Windows nativo |
| Hipótesis | `hermes acp` por stdio ofrece sesiones, prompts, actualizaciones, cancelación y solicitudes de permiso compatibles con el contrato neutral |
| Dependencias | PoC-04 y PoC-06; licencia verificada en la fuente (RN-022) |
| Entorno desechable | Instalación aislada de Hermes Agent con su propio perfil y su propio proveedor de inferencia |
| Alcance | Versión de ACP negociada (1 o 2); `session/new`, `session/prompt`, `session/update`, `session/cancel`, `session/request_permission`; capacidades MCP anunciadas; huella de memoria y CPU; coste de la inferencia del proveedor que use METIS |
| Evidencias | Transcripciones redactadas; mediciones de recursos; coste observado |
| Criterio de éxito | Contrato implementable, cancelación confirmada y aislamiento verificado |
| Criterio de rechazo | Cancelación no confirmable, permisos no mediables o incompatibilidad de la versión de ACP |
| Riesgos | RA-11 |
| Consumo esperado | Depende del proveedor de inferencia de METIS; presupuesto aprobado antes |
| Alternativas | NOUS funciona sin METIS, que es un adaptador condicionado (DP-03); el criterio del MVP se cumple con Codex y Claude Code |
| Entrega bloqueada | Adaptador de METIS (M3) |

### 26.11 PoC-09 · Graphify (DP-07)

| Campo | Contenido |
|---|---|
| Objetivo | Medir si el análisis estructural de Graphify mejora el contexto de forma neta |
| Hipótesis | En repositorios medianos, la selección guiada por el grafo reduce tokens de entrada sin pérdida de calidad |
| Dependencias | Arnés A/B de M2 |
| Entorno desechable | Instalación aislada con `uv`; salida en un directorio temporal |
| Alcance | Tiempo de análisis y RAM en el equipo de referencia; tamaño de la salida; comparación A/B de tokens y calidad con y sin Graphify según BM-12 |
| Evidencias | Informe BM-12; mediciones de recursos |
| Criterio de éxito | Beneficio neto dentro de los umbrales de calidad fijados antes |
| Criterio de rechazo | Sin beneficio neto, o consumo de recursos incompatible con el equipo de referencia |
| Riesgos | RA-11 |
| Consumo esperado | El de una evaluación A/B con proveedores reales; presupuesto aprobado antes |
| Alternativas | Selección por rutas, diffs y búsqueda de texto completo |
| Entrega bloqueada | Graphify en Cortex (M3) |

### 26.12 PoC-10 · Entrega de Skills de tipo B (DP-08)

| Campo | Contenido |
|---|---|
| Objetivo | Entregar una Skill aprobada a cada proveedor sin escribir en el repositorio del proyecto |
| Hipótesis | Cada proveedor carga Skills desde el directorio de su perfil aislado |
| Dependencias | PoC-04 y PoC-05 |
| Entorno desechable | Perfiles aislados de PoC y una Skill de prueba inocua |
| Alcance | Copia al perfil, carga efectiva, desactivación y revocación; integridad antes de la entrega |
| Evidencias | Configuración efectiva informada por el agente; resultado de la Skill |
| Criterio de éxito | La Skill se carga solo cuando NOUS la entrega y desaparece al revocarla |
| Criterio de rechazo | Carga imposible sin escribir en el repositorio, o persistencia tras revocarla |
| Riesgos | RA-12 |
| Consumo esperado | Bajo |
| Alternativas | Incluir el contenido de la Skill en el contexto (RF-CORTEX-006); no entregar Skills a ese proveedor |
| Entrega bloqueada | Entrega de Skills por proveedor (PM) |

### 26.13 PoC-11 · Servidor MCP interno para aprobaciones de Claude Code (DP-27)

| Campo | Contenido |
|---|---|
| Objetivo | Determinar si las aprobaciones interactivas de Claude Code requieren una herramienta MCP de NOUS con `--permission-prompt-tool` |
| Hipótesis | Un servidor MCP mínimo por stdio, limitado a la herramienta de permisos y lanzado solo para la sesión, permite trasladar cada solicitud a `ApprovalService` |
| Dependencias | PoC-05 de Claude Code |
| Entorno desechable | Perfil aislado de PoC; servidor MCP de prueba con la versión de la especificación que admita la CLI |
| Alcance | Forma de las solicitudes y respuestas; tiempo de espera; comportamiento si NOUS no responde; superficie expuesta; compatibilidad con los cambios de la especificación MCP |
| Evidencias | Transcripciones redactadas; análisis de la superficie expuesta |
| Criterio de éxito | Toda solicitud llega a la usuaria y la decisión se respeta; el servidor no expone nada más |
| Criterio de rechazo | Decisiones ignoradas o superficie adicional no controlable |
| Riesgos | RA-07, RA-12 |
| Consumo esperado | Bajo |
| Alternativas | *Hooks* de permisos del perfil aislado; `--permission-prompts none` con herramientas restringidas y bloqueo de las capacidades que requieran aprobación |
| Entrega bloqueada | Aprobaciones interactivas de Claude Code (M2) |


### 26.14 Resultados registrados

| PoC | Fecha | Resultado | Decisión | Pendiente |
|---|---|---|---|---|
| PoC-01 | 2026-12-09 | **Superada** con electron-vite 6.0.0 y electron-builder 26.18.0: `main`, preload y renderer, IPC con remitente y Zod, `utilityProcess`, node-pty en desarrollo y empaquetado, CSP y `nous://`, empaquetado Windows, Vitest y Playwright `_electron` | AD-23 aceptada | Playwright exige el fusible de inspección, que solo se activa en compilaciones de prueba. La CSP de desarrollo admite por *hash* los scripts inline de Vite (React Refresh) |
| PoC-02 | 2026-12-09 | **Superada**: Electron 45.7.0 (Node 24.23.0), TypeScript 6.0.3, React 19.3.1, Vite 8.4.2, Tailwind CSS 4.3.5, Zod 4.6.7, Vitest 5.1.2, Playwright 1.65.2, ESLint 10.16.0, typescript-eslint 8.75.0, Prettier 3.10.2. Diferidas: Motion, Drizzle, `pg`, node-pty | Sección 5.2 | Prettier, Gitleaks y GitHub Actions aprobados en la versión 1.2; DP-18 definida en REQUIREMENTS v1.1 (SC-02) |
| PoC-03 | 2026-12-09 | **Superada en su parte de `safeStorage`**: disponibilidad, cifrado, descifrado, persistencia tras reinicio, entradas inválidas, separación del renderer y ausencia de secretos en registros | AD-15 aceptada en esa parte | Cambio de contraseña de Windows, otra cuenta y `pg`/`pg_dump` con un rol de prueba, con autorización y antes de la primera credencial real |

Las evidencias y las mediciones están en `docs/poc/PoC-01-02-03.md`. DP-29 y DP-18 quedan definidas en REQUIREMENTS v1.1 (SC-01 y SC-02, sección 28.3). DP-01 sigue abierta (SC-03).

---

## 27. Registro de decisiones arquitectónicas

**Estados:** *Propuesta*, a la espera de la aprobación de este documento; *Condicionada*, dependiente del resultado de una PoC; *Aceptada*, tras la aprobación de la usuaria; *Sustituida*, reemplazada por otra decisión, que se indica.

### AD-01 · Monolito modular hexagonal en un único paquete npm

| | |
|---|---|
| Estado | Propuesta |
| Contexto | Once módulos con dependencias dirigidas (REQUIREMENTS §9, §21.2), una sola usuaria, un equipo de referencia modesto y prohibición de infraestructura distribuida (RN-023) |
| Decisión | Un único paquete npm con módulos que exponen una API pública, puertos y adaptadores, y raíces de composición por proceso |
| Alternativas | Monorepo con *workspaces*: más configuración sin beneficio mientras solo haya una aplicación. Microservicios: descartados |
| Consecuencias | Una compilación, un lockfile y fronteras verificables con herramientas (sección 11.4). La disciplina de fronteras depende de esas herramientas |
| Requisitos | RNF-MOD-001, RNF-MOD-002, RN-023 |

### AD-02 · Organización por módulo con capas internas

| | |
|---|---|
| Estado | Propuesta |
| Contexto | Trazabilidad directa con los módulos de REQUIREMENTS y cohesión de los cambios |
| Decisión | `src/modules/<módulo>/{domain, application, infrastructure, public.ts}` y `src/shared` para el núcleo común y los contratos |
| Alternativas | Capas globales (sección 10.1) |
| Consecuencias | Un cambio funcional se concentra en su módulo; los mecanismos comunes deben tener un único dueño (sección 9.14) |
| Requisitos | RNF-MOD-001, RNF-MAINT-001 |

### AD-03 · Distribución de procesos

| | |
|---|---|
| Estado | Propuesta; `pty-host` condicionado a PoC-07 |
| Contexto | Los procesos de agentes y de terminal pueden bloquear, fallar o producir mucha salida; el renderer no debe tener privilegios |
| Decisión | `main` aloja los módulos de aplicación, PostgreSQL y el *gateway* IPC; renderer aislado; preload mínimo; `agent-host` (`utilityProcess`, desde M0) aloja los adaptadores y supervisa procesos de proveedores y herramientas; `pty-host` (`utilityProcess`, M2) aloja las sesiones personales; Git, `pg_dump` y `pg_restore` son procesos hijos breves; hilos de trabajo solo si BM-02 o BM-03 demuestran bloqueos |
| Alternativas | Adaptadores en `main`: un fallo o una ráfaga de salida afectaría a la aplicación entera. Un proceso por adaptador o por módulo: más memoria sin beneficio demostrado |
| Consecuencias | Aislamiento de fallos y de carga. La separación de procesos **no es aislamiento de seguridad del sistema operativo** (sección 19.1) |
| Requisitos | RF-SENTINEL-014, RNF-PERF-003, RNF-REC-003 |

### AD-04 · Composición manual por proceso

| | |
|---|---|
| Estado | Propuesta |
| Contexto | Dependencias explícitas sin bibliotecas nuevas |
| Decisión | Una raíz de composición por proceso que construye los adaptadores y los inyecta en los casos de uso por constructor |
| Alternativas | Contenedor de inyección con decoradores |
| Consecuencias | Más código de cableado, pero legible y verificable. Los dobles de prueba se inyectan del mismo modo |
| Requisitos | RNF-MOD-001, RNF-TEST-001 |

### AD-05 · Contratos IPC con nombre, esquema y validación de remitente

| | |
|---|---|
| Estado | Propuesta |
| Contexto | El renderer es la superficie más expuesta; Electron recomienda validar el remitente de cada mensaje |
| Decisión | Canales declarados en `shared/contracts/ipc` con esquemas Zod de entrada y salida; `window.nous` con una función por operación; validación de `senderFrame` y del origen; confirmación de las acciones sensibles con diálogo nativo de `main` y token de un solo uso vinculado a la acción, los parámetros, el contexto y la vigencia (sección 12.2); límite de frecuencia |
| Alternativas | `ipcRenderer` expuesto; un canal genérico con nombre de operación |
| Consecuencias | Superficie mínima y auditable. Cada operación nueva requiere su contrato |
| Requisitos | RF-SENTINEL-002, RF-SENTINEL-003, RF-STUDIO-008 |

### AD-06 · Flujos por `MessagePort` con lotes, secuencia y contrapresión

| | |
|---|---|
| Estado | Propuesta; valores pendientes de BM-03 y BM-05 |
| Contexto | Los flujos de eventos y de salida no deben saturar IPC ni el renderizado |
| Decisión | Un `MessagePort` por suscripción; lotes periódicos; secuencia por ejecución con resincronización ante huecos; colas acotadas en las que los eventos de estado nunca se descartan |
| Alternativas | Un `send` por evento |
| Consecuencias | Interfaz fluida con alta frecuencia de eventos; la pérdida de eventos de alta frecuencia se marca de forma explícita |
| Requisitos | RNF-PERF-003, RF-STUDIO-002 |

### AD-07 · Nexus: contrato neutral, adaptadores en `agent-host` y clientes de protocolo

| | |
|---|---|
| Estado | Propuesta; adaptadores reales condicionados a PoC-04, PoC-05 y PoC-08 |
| Contexto | Proveedores heterogéneos con protocolos distintos (JSON-RPC por stdio, NDJSON, ACP) y en evolución rápida |
| Decisión | `AgentAdapter` neutral; tipos de proveedor confinados a su adaptador; `JsonRpcStdioClient` y `StreamJsonClient` compartidos; orden simulado → Codex → Claude Code → METIS |
| Alternativas | SDK de cada proveedor en `main`; un adaptador genérico configurable |
| Consecuencias | Añadir un proveedor no cambia Core ni Studio. Cada adaptador real requiere su suite de contrato y la de aislamiento |
| Requisitos | RF-NEXUS-002, RF-NEXUS-018, RF-NEXUS-020, DP-28 |

### AD-08 · Bus de eventos en proceso con registro persistente

| | |
|---|---|
| Estado | Propuesta |
| Contexto | Trazabilidad completa y recuperación sin infraestructura externa |
| Decisión | Bus tipado en cada proceso; los eventos confirmados se persisten antes de publicarse; secuencia monótona por ejecución |
| Alternativas | *Broker* externo; eventos solo en memoria |
| Consecuencias | Un único orden de eventos por ejecución, reproducible desde la base |
| Requisitos | RNF-REC-001, RF-CORE-014, RNF-OBS-001 |

### AD-09 · Máquina de estados declarativa propia con *outbox*

| | |
|---|---|
| Estado | Propuesta |
| Contexto | DP-17 descarta XState; las transiciones deben persistirse antes de producir efectos |
| Decisión | Tabla de transiciones tipada; función de transición pura que devuelve efectos descritos; transición y efectos pendientes en una transacción; un escritor lógico por ejecución |
| Alternativas | XState; estados implícitos en los casos de uso |
| Consecuencias | Las transiciones se prueban como datos; los efectos pendientes son detectables tras un cierre |
| Requisitos | RF-CORE-006, RF-CORE-009, DP-17 |

### AD-10 · Consistencia mediante diario de operaciones

| | |
|---|---|
| Estado | Propuesta |
| Contexto | No existe una transacción atómica entre PostgreSQL, Git, *worktrees*, archivos y procesos |
| Decisión | Diario con intención, idempotencia, fases persistidas, *hashes* antes, durante y después, imágenes previas como artefactos, escritura atómica por archivo y reconciliación con decisión de la usuaria |
| Alternativas | Transacción distribuida; registro de escritura anticipada propio; commits automáticos (sección 21.2) |
| Consecuencias | Las aplicaciones parciales se detectan y se presentan; nada se reaplica automáticamente |
| Requisitos | RF-PROJ-010, RF-PROJ-014, RF-CORE-009, RNF-REC-001 |

### AD-11 · Entornos separados con salvaguarda verificable

| | |
|---|---|
| Estado | Propuesta |
| Contexto | Las pruebas nunca pueden operar sobre datos reales (RF-MEMORY-001) |
| Decisión | Bases `nous_dev`, `nous_test` y `nous_app` (más `nous_app_verify`), roles de migración y ejecución por base, raíces de archivos separadas, marcas de entorno en la base y en disco, y `EnvironmentGuard` obligatorio |
| Alternativas | Una base con un esquema por entorno; separación solo por configuración |
| Consecuencias | Un error de configuración no puede llevar una suite a los datos reales. El aprovisionamiento requiere más pasos |
| Requisitos | RF-MEMORY-001, RNF-TEST-003, RNF-SEC-005, DP-01 |

### AD-12 · Almacén de artefactos direccionado por contenido y diario local de respaldo

| | |
|---|---|
| Estado | Propuesta |
| Contexto | Evidencias voluminosas, deduplicación, copias verificables y continuidad si PostgreSQL cae |
| Decisión | Artefactos inmutables por SHA-256 en la raíz del entorno con metadatos en PostgreSQL; diario local de solo anexado para los eventos confirmados cuando la base no está disponible |
| Alternativas | Binarios en la base; solo memoria si cae la base |
| Consecuencias | Deduplicación natural y verificación de integridad; la recolección de artefactos debe respetar retención y copias |
| Requisitos | RF-STORAGE-004, RF-STORAGE-005, RNF-REC-001, RF-MEMORY-013 |

### AD-13 · Migraciones versionadas y revisadas

| | |
|---|---|
| Estado | Propuesta |
| Contexto | Drizzle sigue en versiones 0.x y las migraciones destructivas son un riesgo para los datos reales |
| Decisión | SQL generado por Drizzle Kit, revisado y versionado; `MigrationRunner` propio con el rol de migración; control en CI contra sentencias destructivas sin anotación; confirmación y copia previa en el entorno `app` |
| Alternativas | Sincronización directa del esquema (`push`); migraciones manuales sin generador |
| Consecuencias | Toda alteración del esquema es explícita y auditable |
| Requisitos | RNF-TEST-003, RNF-SEC-005, RF-MEMORY-013 |

### AD-14 · Roles mínimos y auditoría de solo inserción

| | |
|---|---|
| Estado | Propuesta |
| Contexto | El rol de la aplicación no debe poder alterar el historial ni la auditoría |
| Decisión | Rol de ejecución sin DDL; tablas históricas y de auditoría de solo inserción; cadena de *hashes* verificada al arrancar y de forma periódica; retención mediante una función propiedad del rol de migración |
| Alternativas | Un único rol propietario |
| Consecuencias | Detecta alteraciones, pero no protege frente a quien tenga las credenciales del rol de migración (REQUIREMENTS §15.3) |
| Requisitos | RF-SENTINEL-011, RNF-SEC-005, RNF-SEC-006, RF-MEMORY-004 |

### AD-15 · Credenciales con la API asíncrona de `safeStorage`

| | |
|---|---|
| Estado | **Aceptada** en su parte de `safeStorage` (PoC-03, versión 1.1). Pendientes antes de guardar la primera credencial real: cambio de contraseña de Windows, otra cuenta y `pg`/`pg_dump` con un rol de prueba |
| Contexto | La API síncrona está obsoleta en Electron 45 y desaparece en Electron 46; DPAPI no protege frente a procesos de la misma cuenta |
| Decisión | `CredentialVault` con `encryptStringAsync` y `decryptStringAsync`; secretos solo en la memoria de `main` y entregados al proceso que los necesita; nunca en `process.env` global |
| Alternativas | API síncrona; Administrador de credenciales de Windows mediante una dependencia nueva |
| Consecuencias | Compatibilidad con Electron 46; el límite de DPAPI se documenta en SECURITY.md. PoC-03: el `CredentialVault` rechaza textos cifrados y resultados vacíos, porque `safeStorage` los acepta sin error; la clave depende de `userData\Local State` |
| Requisitos | RF-SENTINEL-001, RF-SENTINEL-023, DP-01 |

### AD-16 · Terminación de árboles de procesos en capas

| | |
|---|---|
| Estado | **Condicionada a PoC-06** |
| Contexto | Node no puede interrumpir de forma ordenada un proceso hijo en Windows y no expone *Job Objects* |
| Decisión | Cancelación del proveedor, espera acotada, terminación del árbol con el mecanismo elegido por PoC-06 y verificación posterior; registro de procesos con PID y hora de creación; barrido de huérfanos al arrancar |
| Alternativas | Solo `kill` de Node; solo `taskkill /T /F`; *Job Objects* mediante un módulo nativo |
| Consecuencias | Sin un mecanismo verificado no se habilitan agentes reales |
| Requisitos | RF-SENTINEL-021, RF-NEXUS-011, RNF-REC-003 |

### AD-17 · Perfiles aislados de agentes con verificación efectiva

| | |
|---|---|
| Estado | **Condicionada a PoC-04** |
| Contexto | Los agentes no deben heredar la configuración de desarrollo ni la del repositorio (RN-016) |
| Decisión | Un perfil por agente en la raíz de datos del entorno; autenticación oficial dentro del perfil; verificación de la configuración efectiva antes de cada ejecución real; suite de aislamiento superada antes de habilitar cada adaptador real |
| Alternativas | Usar la configuración global de la usuaria |
| Consecuencias | Separación de configuración, que **no es un sandbox**; la usuaria se autentica una vez por perfil |
| Requisitos | RF-NEXUS-020, RF-SENTINEL-025, RN-016, DP-30 |

### AD-18 · Contabilidad del consumo y presupuestos con clase de aplicación

| | |
|---|---|
| Estado | Propuesta; semántica por proveedor verificada en PoC-05 |
| Contexto | Los proveedores informan del consumo de formas distintas y en momentos distintos |
| Decisión | Libro de consumo con categoría, clase (medido, estimado, no disponible) y relación de inclusión; totales solo con categorías disjuntas; presupuestos con aplicación previa, durante o posterior declarada por adaptador |
| Alternativas | Un único total por llamada |
| Consecuencias | Sin doble cómputo; un presupuesto solo aplicable al final no se presenta como garantizado |
| Requisitos | RF-CORTEX-009, RF-CORTEX-011, RF-CORTEX-014, RF-CORTEX-015, RN-014 |

### AD-19 · Estrategias de Cortex activadas solo con evidencia y arnés A/B único

| | |
|---|---|
| Estado | Propuesta |
| Contexto | Las estrategias de contexto pueden consumir más de lo que ahorran (RNF-TOK-002) |
| Decisión | `StrategyRegistry` con estado por defecto por perfil y enlace al informe BM-12; un único `AbHarness` compartido por Cortex, Evolution y Skills |
| Alternativas | Estrategias activas por defecto; un arnés por módulo |
| Consecuencias | Las estrategias empiezan desactivadas y se activan con datos; las evaluaciones consumen cuota y son manuales |
| Requisitos | RNF-TOK-002, RF-CORTEX-013 |

### AD-20 · Frontend con React y *stores* externos mínimos

| | |
|---|---|
| Estado | Propuesta |
| Contexto | Siete vistas, flujos de alta frecuencia y tecnologías aprobadas sin biblioteca de estado ni enrutador |
| Decisión | `useSyncExternalStore` con tres capas de estado (interfaz, ejecución y flujos); navegación propia; `main` como fuente de verdad |
| Alternativas | Biblioteca de estado global; enrutador externo |
| Consecuencias | Sin dependencias nuevas; la disciplina de selectores evita renderizados innecesarios |
| Requisitos | RF-STUDIO-001, RNF-PERF-001, DP-16 |

### AD-21 · Mapa neuronal con motor Canvas independiente de React

| | |
|---|---|
| Estado | Propuesta |
| Contexto | El prototipo anima con un bucle propio, depende de variables globales y solo admite dos redes |
| Decisión | `NeuralMapEngine` en TypeScript con la lógica del prototipo portada y generalizada a N agentes; componente React con propiedades explícitas; bucle propio que se detiene cuando no es visible; actividad derivada solo de eventos observables |
| Alternativas | Mapa como árbol de componentes React; biblioteca de gráficos |
| Consecuencias | Fidelidad al prototipo y bajo consumo; la regresión visual necesita semilla y reloj fijos |
| Requisitos | RF-UX-004, RF-UX-005, RF-UX-007, RF-UX-008, RF-UX-014 |

### AD-22 · Terminal en `pty-host` con puerto por sesión y control de flujo

| | |
|---|---|
| Estado | **Condicionada a PoC-07** |
| Contexto | La salida masiva puede saturar IPC y el renderer; los procesos de agentes no deben mezclarse con las sesiones personales |
| Decisión | `pty-host` como `utilityProcess`; un `MessagePort` por sesión entre `pty-host` y el renderer; control de flujo por marcas; búferes circulares con volcado comprimido; vistas de agentes en solo lectura |
| Alternativas | node-pty en `main`; salida por IPC con `send` |
| Consecuencias | `main` no procesa los bytes de la terminal; un fallo de node-pty no afecta a `main` |
| Requisitos | RF-TERMINAL-001, RF-TERMINAL-008, RF-TERMINAL-016, RN-010 |

### AD-23 · Herramienta de build

| | |
|---|---|
| Estado | **Aceptada** (resultado de PoC-01, versión 1.1); aceptada por la usuaria el 2026-12-09 (versión 1.2); DP-29 definida en REQUIREMENTS v1.1 (SC-01) |
| Contexto | DP-29: Electron Forge 8 con Vite frente a electron-vite |
| Decisión | electron-vite 6.0.0 compila `main`, preload y renderer y sirve el desarrollo; electron-builder 26.18.0 empaqueta para Windows con los fusibles de Electron (`RunAsNode`, `NODE_OPTIONS` e inspección desactivados; integridad de ASAR y carga solo desde ASAR activadas). Las pruebas E2E usan `out/` o una compilación de pruebas que solo habilita el fusible de inspección |
| Alternativas | Forge 8 con Vite: descartada para M0 porque su plugin de Vite es experimental y empaquetar node-pty exigió un *hook* propio. Forge como empaquetador: alternativa si electron-builder fallara con instaladores o firma |
| Consecuencias | La estructura de `src/app` no cambia. Configuración: `electron.vite.config.ts` y `electron-builder.config.cjs`. Evidencias: `docs/poc/PoC-01-02-03.md` |
| Requisitos | RNF-MOD-001, RNF-SEC-001, RF-TERMINAL-001, DP-29 |

### AD-24 · Búsqueda de texto completo en PostgreSQL

| | |
|---|---|
| Estado | Propuesta |
| Contexto | DP-06 descarta pgvector sin evidencia; la mayoría del contenido estará en español |
| Decisión | Columna `tsvector` generada con una configuración propia basada en `spanish` con `unaccent`, otra basada en `simple` para el resto de idiomas, consultas con `websearch_to_tsquery` e índice GIN |
| Alternativas | pgvector; motor de búsqueda externo |
| Consecuencias | Sin infraestructura nueva; la búsqueda semántica queda fuera hasta que una evaluación la justifique |
| Requisitos | RF-MEMORY-009, DP-06 |

### AD-25 · Pruebas deterministas por defecto y trazabilidad por identificador

| | |
|---|---|
| Estado | Propuesta |
| Contexto | Las pruebas con proveedores reales consumen cuota y no son deterministas |
| Decisión | Suites automáticas con el agente simulado y transcripciones grabadas; pruebas reales manuales con presupuesto; identificadores de requisitos en los títulos; informe de requisitos P1 sin prueba como condición de cierre de cada entrega |
| Alternativas | Pruebas reales en CI |
| Consecuencias | CI sin consumo ni credenciales; la deriva de los proveedores se detecta con la compatibilidad de versiones y las pruebas manuales |
| Requisitos | RNF-TEST-001, RNF-TEST-002, RNF-QUAL-001 |

### AD-26 · Puentes de persistencia en la raíz de composición

| | |
|---|---|
| Estado | Propuesta (Fase 2) |
| Contexto | Nexus, Terminal y Sentinel necesitan persistir datos (agentes, sesiones de terminal, auditoría, políticas y procesos), pero REQUIREMENTS §21.2 no les permite depender de Memory; Skills solo puede usar su `VersioningService` y necesita persistir su registro. La versión 0.1 dejaba a Sentinel importar `pg` directamente, lo que contradecía la regla de que solo Memory accede a PostgreSQL |
| Decisión | Memory es la única dueña del esquema, las migraciones y los repositorios. Los módulos sin dependencia permitida hacia Memory, o con una dependencia limitada como Skills, declaran puertos propios, implementados por puentes en `app/main/bridges/` sobre la API pública de Memory |
| Alternativas | Acceso directo a `pg` desde cada módulo: varias fuentes de migraciones y excepciones a la regla. Dependencia hacia Memory: rompe el grafo aprobado |
| Consecuencias | Grafo de módulos sin excepciones; un único punto de migraciones; los puentes son código de composición y se prueban como adaptadores |
| Requisitos | RNF-MOD-001, RF-MEMORY-001, RF-SENTINEL-011 |

### AD-27 · Esquema lógico único por base

| | |
|---|---|
| Estado | Propuesta (Fase 2) |
| Contexto | Las pruebas usan un esquema por ejecución dentro de `nous_test` (sección 16.1) y las migraciones deben ser idénticas en todos los entornos |
| Decisión | Tablas de la aplicación en un único esquema `nous` por base; marca de entorno en `nous_meta`; migraciones sin nombres de esquema calificados, aplicadas con `search_path`; en `nous_test`, un esquema `t_<ejecución>` por ejecución de prueba. Detalle en DOMAIN_MODEL.md, sección 11 |
| Alternativas | Un esquema por módulo: multiplicaría los esquemas por ejecución de prueba y complicaría los privilegios |
| Consecuencias | Migraciones únicas y pruebas aisladas sin crear bases; la propiedad lógica de cada tabla se documenta por módulo |
| Requisitos | RF-MEMORY-001, RNF-TEST-003, RNF-SEC-005 |

---

## 28. Riesgos y limitaciones

### 28.1 Riesgos de arquitectura

| ID | Riesgo | Entrega | Probabilidad | Impacto | Mitigación | PoC o medición |
|---|---|---|---|---|---|---|
| RA-01 | Ninguna herramienta de build cubre a la vez módulos nativos, `utilityProcess`, empaquetado y Playwright con Electron | M0 | Media | Alto | Evaluar las dos herramientas; control por depuración remota como alternativa de E2E | PoC-01 |
| RA-02 | Electron 46 incorpora Node 26 y la línea con Node 24 pierde soporte durante el MVP; typescript-eslint limita la versión de TypeScript | M0 | Alta | Medio | Plan de actualización de línea; versiones fijadas en el lockfile; arquitectura sin dependencia de la versión de Node | PoC-02 |
| RA-03 | DPAPI no protege frente a procesos de la misma cuenta; la API asíncrona de `safeStorage` es reciente | M0 | Media | Alto | Secretos solo en memoria; mínima exposición; límite documentado; alternativa con el Administrador de credenciales | PoC-03 |
| RA-04 | Las condiciones de uso o la superficie estable del App Server cambian o no permiten la autenticación con la suscripción para NOUS | M1 | Media | Alto | Superficie estable y uso personal (S-12); Codex SDK como alternativa; compatibilidad por versión | PoC-05 |
| RA-05 | No existe un mecanismo fiable de terminación de árboles de procesos sin dependencias nativas | M1 | Media | Crítico | Mecanismos en capas; módulo nativo con aprobación; bloqueo de capacidades si no hay garantía | PoC-06 |
| RA-06 | Un proveedor carga configuración del repositorio o global que el perfil aislado no puede excluir | M1 | Media | Alto | Verificación de la configuración efectiva; suite de aislamiento; *worktrees* sin esos archivos; bloqueo de la capacidad | PoC-04 |
| RA-07 | Claude Code no ofrece una cancelación ordenada en Windows, sus aprobaciones requieren MCP o su uso desde aplicaciones de terceros no queda confirmado normativamente, y el MVP se queda sin segundo proveedor | M2 | Media | Crítico | Terminación del árbol como cancelación; servidor MCP mínimo o `--permission-prompts none`; METIS como posible segundo proveedor; contingencia de REQUIREMENTS §24.2 | PoC-05, PoC-11, DP-02 |
| RA-08 | node-pty falla en la aplicación empaquetada o su terminación deja procesos | M2 | Media | Medio | Opciones de ConPTY; terminación del árbol de PoC-06; aplazar la terminal personal | PoC-07 |
| RA-09 | El equipo de referencia no soporta varios agentes, *worktrees* y dependencias en paralelo | M2 | Media | Medio | Límites dinámicos, cola, degradación controlada y procesos bajo demanda | BM-05, BM-06, BM-10 |
| RA-10 | Cortex no demuestra eficiencia neta o la evaluación A/B consume demasiada cuota | M3 | Media | Alto | Estrategias desactivadas por defecto; protocolo con muestra mínima justificada; conjuntos de tareas pequeños y representativos | BM-12 |
| RA-11 | METIS o Graphify no son viables en Windows nativo o cambian de forma incompatible | M3 | Media | Medio | Ambos son condicionados y prescindibles para el MVP | PoC-08, PoC-09 |
| RA-12 | La especificación MCP 2026-07-28 introduce cambios incompatibles; la entrega de Skills difiere por proveedor | PM | Alta | Medio | MCP sin activar por defecto; versión de la especificación fijada por integración; entrega de Skills condicionada | PoC-10, PoC-11 |
| RA-13 | Las CLI de los proveedores cambian su protocolo con frecuencia | M1–PM | Alta | Medio | Rango de versiones probadas, esquemas guardados por versión, actualizaciones automáticas desactivadas en los perfiles y bloqueo ante versiones no compatibles | Suite de contrato |
| RA-14 | Drizzle en 0.x introduce cambios incompatibles | M0–PM | Media | Bajo | Versión fijada; SQL revisado y versionado; repositorios como frontera | — |
| RA-15 | *Prompt injection* residual a través de contenido de proyectos, memoria o salidas | M1–PM | Alta | Alto | Etiquetado de confianza, aprobaciones humanas, políticas inmutables para los agentes y bloqueo de capacidades sin control | Suite de seguridad |

### 28.2 Limitaciones reconocidas

1. **Todos los procesos se ejecutan con la cuenta de Windows de la usuaria.** Las fronteras de esta arquitectura son lógicas y de proceso, no de seguridad del sistema operativo.
2. **Los perfiles aislados, los *worktrees* y los procesos auxiliares no son sandboxes.** Los sandbox de cada proveedor solo se consideran garantías técnicas cuando se verifican.
3. **DPAPI no protege los secretos frente a procesos de la misma cuenta.**
4. **La auditoría detecta alteraciones, pero no las impide** frente a quien disponga de las credenciales del rol de migración.
5. **No hay atomicidad entre PostgreSQL, Git y el sistema de archivos.** Se garantiza detección y recuperación, no atomicidad.
6. **Los presupuestos que solo pueden aplicarse después del turno no limitan el consumo de ese turno.**
7. **Las cifras de recursos, rendimiento y consumo de este documento son candidatas** hasta que los benchmarks las fijen.
8. **El cumplimiento normativo del uso de cada proveedor depende de condiciones externas que pueden cambiar** (DP-02).

### 28.3 Solicitudes de cambio a REQUIREMENTS.md

La arquitectura es compatible con REQUIREMENTS.md v1.1. Las solicitudes siguientes registran decisiones posteriores al congelamiento de la versión 1.0. REQUIREMENTS.md solo las incorpora cuando la usuaria las aprueba, mediante una nueva versión (REQUIREMENTS sección 1). La versión 1.1 incorpora SC-01, SC-02, SC-04, SC-05 y SC-06.

| ID | Referencia | Cambio propuesto | Motivo y evidencia | Estado |
|---|---|---|---|---|
| SC-01 | DP-29 (§23) | DP-29 pasa de *Pendiente de prueba de concepto* a **Definida**: electron-vite para compilar y desarrollar; electron-builder para empaquetar con los fusibles de Electron | PoC-01; AD-23; `docs/poc/PoC-01-02-03.md` | **Aprobada** por la usuaria (2026-12-09) e incorporada en REQUIREMENTS v1.1 |
| SC-02 | DP-18 (§23) y §21.1 | DP-18 pasa de *Candidata* a **Definida** con la línea de PoC-02 fijada en el lockfile (Electron 45.7.0 con Node 24.23.0, TypeScript 6.0.3, React 19.3.1, Vite 8.4.2) y un plan de actualización de línea (RA-02) | PoC-02; sección 5.2 | **Aprobada** por la usuaria (2026-12-09) e incorporada en REQUIREMENTS v1.1 |
| SC-03 | DP-01 y RF-SENTINEL-001 | Sin propuesta todavía. Se formulará cuando PoC-03 esté completa y `nous_dev` y `nous_test` estén aprovisionadas con autorización | PoC-03 superada solo en su parte de `safeStorage`: faltan el cambio de contraseña de Windows, el acceso desde otra cuenta y `pg`/`pg_dump` con un rol de prueba | **Abierta**. DP-01 y PoC-03 no se dan por resueltas |
| SC-04 | §16.2 (taxonomía de errores) | Propuesta inicial: un código nuevo para fallos internos. **Resolución de la usuaria:** `E-CRASH` cubre también los fallos internos no previstos; no se crea un código nuevo | El gateway IPC del esqueleto de M0 devuelve `E-CRASH`, sin detalles, ante excepciones no previstas, porque la taxonomía no tiene un código adecuado | **Aprobada** por la usuaria (2026-12-09) con la resolución indicada e incorporada en REQUIREMENTS v1.1 (§16.2) |
| SC-05 | Cabecera (fila *Repositorio*), §14 y §21.1 | Preparar `yarijlopez/NOUS` para su **distribución pública sin información privada**; las operaciones remotas siguen bajo aprobación | Decisión de la propietaria (2026-12-09) de publicar el repositorio y sincronizarlo durante el desarrollo | **Aprobada** por la usuaria (2026-12-09) e incorporada en REQUIREMENTS v1.1. El cambio de visibilidad exige la confirmación final de la propietaria (`docs/publicacion/PUBLICACION.md`) |
| SC-06 | RN-030 y §2.4 | En el repositorio público, `docs/index.html` y `docs/NOETRA_Prompt_de_arranque` son versiones saneadas sin información personal ni enlaces a otros proyectos, con sus propios hashes. Los originales íntegros se conservan en el respaldo privado | Preparación para la distribución pública (SC-05). Registro en `docs/publicacion/PUBLICACION.md` | **Aprobada** por la usuaria (2026-12-09) e incorporada en REQUIREMENTS v1.1 |

Observaciones no bloqueantes para una futura revisión de REQUIREMENTS.md:

| Referencia | Observación | Tratamiento en la arquitectura |
|---|---|---|
| §21.1 y DP-18 | La versión 45 de Electron observada sigue siendo válida, pero la línea 46 incorpora Node 26. DP-18 ya trata las versiones como candidatas; RA-02 recoge el riesgo | PoC-02 fija la línea y un plan de actualización; ninguna decisión depende de la versión de Node |
| DP-01 y RF-SENTINEL-001 | La validación de `safeStorage` debe hacerse con la API asíncrona, porque la síncrona desaparece en Electron 46 (AD-15) | PoC-03 valida la API asíncrona; SECURITY.md documenta el límite de DPAPI |
| RF-NEXUS-011 | En Windows, la CLI de Claude Code puede no ofrecer una interrupción ordenada desde Node. El requisito ya admite la terminación del árbol cuando la cancelación no se confirma | Sección 14.6 y AD-16: con un proceso por sesión, la terminación del árbol no afecta a otras ejecuciones; PoC-05 verifica el mecanismo |

---

## 29. Matriz de trazabilidad

### 29.1 Criterios

La matriz contiene **todos los requisitos de REQUIREMENTS.md v1.0**: 204 RF, 47 RNF y 34 RN, 285 en total, cada uno en una sola fila. Para cada requisito indica:

- **Componente:** módulo y componente principal responsable. El detalle de puertos y eventos está en la tabla del módulo (secciones 9.3 a 9.13).
- **Secciones:** secciones de este documento que definen su arquitectura.
- **Proceso:** proceso donde se ejecuta. *Transversal* indica varios procesos; *Herramientas y CI* indica que se cumple en el proceso de desarrollo.
- **Entrega:** la de REQUIREMENTS.md; "(cond.)" señala una entrega condicionada.
- **Decisión o PoC:** decisiones del registro (sección 27) o pruebas de concepto (sección 26) de las que depende.

Los criterios de aceptación y los métodos de verificación siguen siendo los de REQUIREMENTS.md; esta matriz no los modifica.

### 29.2 Resumen por grupo y entrega

| Grupo | M0 | M1 | M2 | M3 | PM | Total |
|---|---|---|---|---|---|---|
| RF-STUDIO | 8 | 2 | 1 | 1 | 0 | 12 |
| RF-PROJ | 5 | 2 | 10 | 1 | 0 | 18 |
| RF-CORE | 1 | 12 | 6 | 1 | 0 | 20 |
| RF-NEXUS | 2 | 15 | 2 | 1 | 0 | 20 |
| RF-MODE | 1 | 1 | 4 | 3 | 0 | 9 |
| RF-CORTEX | 0 | 4 | 5 | 4 | 2 | 15 |
| RF-FUSION | 0 | 0 | 4 | 0 | 0 | 4 |
| RF-COUNCIL | 0 | 0 | 0 | 6 | 0 | 6 |
| RF-MEMORY | 2 | 3 | 0 | 10 | 0 | 15 |
| RF-EVO | 0 | 0 | 0 | 3 | 3 | 6 |
| RF-SKILLS | 2 | 0 | 0 | 2 | 10 | 14 |
| RF-TERMINAL | 0 | 0 | 13 | 2 | 3 | 18 |
| RF-SENTINEL | 7 | 15 | 1 | 0 | 0 | 23 |
| RF-STORAGE | 2 | 1 | 4 | 3 | 0 | 10 |
| RF-UX | 12 | 1 | 1 | 0 | 0 | 14 |
| RNF | 30 | 9 | 5 | 2 | 1 | 47 |
| RN | 11 | 12 | 4 | 6 | 1 | 34 |
| **Total** | **83** | **77** | **60** | **45** | **20** | **285** |

Para las reglas de negocio (RN), la entrega indica desde cuándo están vigentes.

### 29.3 Matriz

| ID | Requisito | Entrega | Componente | Secciones | Proceso | Decisión o PoC |
|---|---|---|---|---|---|---|
| RF-STUDIO-001 | Navegación principal de siete vistas | M0 | Studio · AppShell y navegación | 23.1 | renderer | AD-20 |
| RF-STUDIO-002 | Centro de control | M0 | Studio · Centro de control; modelo de lectura | 23.2, 12.2 | renderer | AD-06, AD-20 |
| RF-STUDIO-003 | Vista Proyectos | M0 | Studio · Vista Proyectos; Core · ProjectRegistry | 9.3, 23.1 | renderer, main | AD-20 |
| RF-STUDIO-004 | Vista Agentes y supervisión | M1 | Studio · Vista Agentes; Nexus · diagnóstico | 13.6, 22 | renderer, main | AD-07 |
| RF-STUDIO-005 | Vista Flujos de trabajo | M0 | Studio · Vista Flujos; Core · ModeTemplateRegistry | 14.2, 23.1 | renderer | AD-20 |
| RF-STUDIO-006 | Vista Skills | M3 | Studio · Vista Skills; Skills · SkillRegistry | 17.4, 23.1 | renderer | — |
| RF-STUDIO-007 | Vista Historial | M1 | Studio · Vista Historial; Memory · consultas | 16.6, 16.7 | renderer, main | AD-08 |
| RF-STUDIO-008 | Vista Configuración | M0 | Studio · Vista Configuración; gateway IPC | 12.2, 19.2 | renderer, main | AD-05 |
| RF-STUDIO-009 | Proyecto activo y contexto visible | M0 | Studio · contexto visible; Cortex · ContextManifestService | 15.1, 15.2 | renderer, main | AD-20 |
| RF-STUDIO-010 | Aprobaciones pendientes y notificaciones | M2 | Studio · aprobaciones; Core · ApprovalService | 14.7, 19.6 | renderer, main | AD-05 |
| RF-STUDIO-011 | Indicadores de estado del sistema | M0 | Studio · indicadores; Sentinel · ResourceMonitor | 20.2, 22 | renderer, main | — |
| RF-STUDIO-012 | Persistencia de preferencias de interfaz | M0 | Studio · store de interfaz | 23.2 | renderer, main | AD-20 |
| RF-PROJ-001 | Registro de un proyecto existente | M0 | Core · ProjectRegistry | 9.4, 14.1 | main | — |
| RF-PROJ-002 | Identidad y normalización de rutas en Windows | M0 | Core · ProjectRegistry; Sentinel · PathGuard | 19.2 | main | — |
| RF-PROJ-003 | Detección del repositorio Git | M0 | Core · GitService | 7.1, 9.4 | main | AD-03 |
| RF-PROJ-004 | Recuperación de la documentación del proyecto | M1 | Cortex · SourceResolver | 15.1, 15.3 | main | — |
| RF-PROJ-005 | Detección de archivos y dependencias | M2 | Core · detección de archivos y dependencias | 9.4, 25.3 | main | — |
| RF-PROJ-006 | Sesiones e historiales independientes por proyecto | M0 | Core · proyectos; Memory · memoria por proyecto | 16.6 | main | — |
| RF-PROJ-007 | Proyectos simultáneos | M2 | Core · Scheduler | 14.1, 20.2 | main | — |
| RF-PROJ-008 | Protección de los cambios pendientes | M2 | Core · ChangeApplier (comprobación previa) | 21.3 | main | AD-10 |
| RF-PROJ-009 | Worktrees por ejecución | M2 | Core · WorktreeManager | 16.3, 20.2 | main | AD-10 |
| RF-PROJ-010 | Diffs y aplicación controlada | M2 | Core · DiffService y ChangeApplier | 21.3, 21.4 | main | AD-10 |
| RF-PROJ-011 | Ejecución de pruebas con evidencias | M2 | Core · pruebas como procesos de herramientas | 7.1, 14.8 | main, agent-host | AD-03 |
| RF-PROJ-012 | Evidencias de ejecución | M1 | Memory · almacén de artefactos | 14.8, 16.8 | main | AD-12 |
| RF-PROJ-013 | Revisión de código integrada | M3 | Core · revisión estructurada | 14.2 | main | — |
| RF-PROJ-014 | Recuperación ante conflictos | M2 | Core · ChangeApplier (conflictos) | 21.3, 21.4 | main | AD-10 |
| RF-PROJ-015 | Ramas de trabajo | M2 | Core · ramas de trabajo | 21.3 | main | — |
| RF-PROJ-016 | Desregistro de proyectos | M0 | Core · ProjectRegistry; Memory · RetentionService | 9.4, 16.9 | main | — |
| RF-PROJ-017 | Proyectos sin repositorio Git | M2 | Core · ChangeApplier (requisito previo de Git) | 21.3 | main | AD-10 |
| RF-PROJ-018 | Dependencias en los worktrees | M2 | Core · DependencyPreparer | 21.5, 25.3 | main, agent-host | AD-03 |
| RF-CORE-001 | Modelo de tarea | M1 | Core · TaskService | 14.1 | main | — |
| RF-CORE-002 | Planificación | M1 | Core · Planner | 14.1, 14.2 | main | — |
| RF-CORE-003 | Asignación de tareas | M1 | Core · asignación de participantes | 14.1 | main | — |
| RF-CORE-004 | Dependencias entre pasos | M1 | Core · plan como grafo acíclico | 14.1 | main | — |
| RF-CORE-005 | Ejecución paralela con límites | M2 | Core · Scheduler | 14.1, 20.2 | main | — |
| RF-CORE-006 | Máquina de estados de ejecución | M0 | Core · RunStateMachine | 14.3 | main | AD-09 |
| RF-CORE-007 | Eventos normalizados | M1 | Core · EventRouter | 12.4 | main | AD-08 |
| RF-CORE-008 | Cancelación | M1 | Core · CancellationService | 14.6 | main, agent-host | AD-16 |
| RF-CORE-009 | Recuperación tras un fallo o un cierre | M1 | Core · RecoveryService | 14.5, 21.4 | main | AD-09, AD-10 |
| RF-CORE-011 | Tiempos límite y vigilancia | M1 | Core · tiempos límite e inactividad | 14.1 | main | — |
| RF-CORE-012 | Puntos de aprobación humana | M1 | Core · ApprovalService | 14.7 | main | — |
| RF-CORE-013 | Cola de ejecuciones | M2 | Core · cola de ejecuciones | 14.1, 20.2 | main | — |
| RF-CORE-014 | Registro completo de la ejecución | M1 | Core · registro de la ejecución | 14.8 | main | AD-08 |
| RF-CORE-015 | Reintentos controlados | M1 | Core · reintentos | 14.4 | main | — |
| RF-CORE-016 | Motor común de colaboración | M1 | Core · motor común de colaboración | 14.2 | main | — |
| RF-CORE-017 | Ejecución independiente y aislada | M2 | Core · primitiva de ejecución independiente | 14.2 | main | — |
| RF-CORE-018 | Intercambio de artefactos estructurados | M2 | Core · primitiva de intercambio | 14.2, 15.3 | main | — |
| RF-CORE-019 | Revisión estructurada | M3 | Core · primitiva de revisión estructurada | 14.2 | main | — |
| RF-CORE-020 | Rondas acotadas, condiciones de parada y límites de delegación | M2 | Core · primitiva de rondas acotadas | 14.1, 14.2 | main | — |
| RF-CORE-021 | Síntesis con atribución | M2 | Core · primitiva de síntesis | 14.2 | main | — |
| RF-NEXUS-001 | Registro de agentes | M1 | Nexus · registro de agentes | 13.6 | main | AD-07 |
| RF-NEXUS-002 | Contrato común de adaptador | M0 | Nexus · AgentAdapter | 13.2 | agent-host | AD-07 |
| RF-NEXUS-003 | Descubrimiento de capacidades | M1 | Nexus · CapabilityReport | 13.2 | agent-host | AD-07 |
| RF-NEXUS-004 | Conexión y autenticación | M1 | Nexus · autenticación oficial en el perfil | 13.1, 13.5 | agent-host | AD-17, PoC-05 |
| RF-NEXUS-005 | Gestión de sesiones | M1 | Nexus · sesiones | 13.2, 13.6 | agent-host | AD-07 |
| RF-NEXUS-006 | Disponibilidad y salud | M1 | Nexus · HealthMonitor | 13.6 | main, agent-host | — |
| RF-NEXUS-007 | Configuración individual | M1 | Nexus · configuración por agente | 13.5 | main | AD-17 |
| RF-NEXUS-008 | Selección de modelo y esfuerzo | M1 | Nexus · modelo y esfuerzo | 13.2, 15.7 | agent-host | — |
| RF-NEXUS-009 | Traducción de permisos al proveedor | M1 | Nexus · traducción de permisos | 13.4 | agent-host | AD-07 |
| RF-NEXUS-010 | Normalización de eventos | M1 | Nexus · normalización de eventos | 12.4, 13.3 | agent-host | AD-07 |
| RF-NEXUS-011 | Cancelación en el adaptador | M1 | Nexus · cancelación en el adaptador | 14.6, 19.5 | agent-host | AD-16, PoC-06 |
| RF-NEXUS-012 | Recuperación ante errores del proveedor | M1 | Nexus · clasificación de errores | 13.2, 13.3 | agent-host | — |
| RF-NEXUS-013 | Métricas por agente | M1 | Nexus · métricas por agente | 15.6, 22 | main | — |
| RF-NEXUS-014 | Incorporación y desactivación de proveedores | M2 | Nexus · alta y baja de proveedores | 13.6, 13.7 | main | AD-07 |
| RF-NEXUS-015 | Adaptador de Claude Code (CLI oficial) | M2 (cond.) | Nexus · adaptador de Claude Code | 13.4 | agent-host | PoC-05, PoC-11 |
| RF-NEXUS-016 | Adaptador de Codex (App Server) | M1 | Nexus · adaptador de Codex | 13.4 | agent-host | PoC-05 |
| RF-NEXUS-017 | Adaptador de METIS (Hermes Agent mediante ACP) | M3 (cond.) | Nexus · adaptador de METIS | 13.4 | agent-host | PoC-08 |
| RF-NEXUS-018 | Agente simulado | M0 | Nexus · agente simulado | 13.4, 24.2 | agent-host | AD-25 |
| RF-NEXUS-019 | Compatibilidad de versiones | M1 | Nexus · VersionCompatibility | 13.7 | agent-host | — |
| RF-NEXUS-020 | Configuración aislada de los agentes | M1 | Nexus · perfiles aislados e IsolationSuiteRunner | 13.5, 19.4 | agent-host | AD-17, PoC-04 |
| RF-MODE-001 | Selección de modo y participantes | M0 | Core · ModeTemplateRegistry; Studio | 14.2 | main, renderer | — |
| RF-MODE-002 | Independencia entre modo y perfil | M2 | Cortex · perfiles; Core · plantillas | 15.7 | main | — |
| RF-MODE-003 | Modo Automático | M3 | Core + Cortex · Automático | 14.2, 15.7 | main | — |
| RF-MODE-004 | Modo Manual | M1 | Core · plantilla Manual | 14.2 | main | — |
| RF-MODE-005 | Modo Comparar | M2 | Core · plantilla Comparar | 14.2 | main | — |
| RF-MODE-006 | Modo Fusión | M2 | Fusion · plantilla Fusión | 9.7, 14.2 | main | — |
| RF-MODE-007 | Modo Revisión cruzada | M3 | Core · plantilla Revisión cruzada | 14.2 | main | — |
| RF-MODE-008 | Modo Consejo | M3 | Council · plantilla Consejo | 9.8, 14.2 | main | — |
| RF-MODE-009 | Estimación previa de recursos | M2 | Cortex · estimación previa | 15.5 | main | AD-18 |
| RF-CORTEX-001 | Ensamblado de contexto selectivo | M1 | Cortex · ContextPlanner, Retriever, Assembler | 15.1, 15.2 | main | — |
| RF-CORTEX-002 | Análisis estructural con Graphify | M3 (cond.) | Cortex · Graphify como proceso de herramienta | 15.3 | main, agent-host | PoC-09 |
| RF-CORTEX-003 | Contexto diferencial | M2 (cond.) | Cortex · DiffContextTracker | 15.4 | main | PoC-05 |
| RF-CORTEX-004 | Compresión de conversaciones | PM | Cortex · compresión de conversaciones | 15.3, 15.9 | main | — |
| RF-CORTEX-005 | Recuperación de conocimiento relevante | M3 | Cortex · recuperación de conocimiento | 15.3, 17.1 | main | — |
| RF-CORTEX-006 | Carga selectiva de Skills | PM | Cortex · Skills selectivas | 15.3, 17.4 | main | — |
| RF-CORTEX-007 | Eliminación de redundancias | M2 | Cortex · Deduplicator | 15.1, 15.4 | main | — |
| RF-CORTEX-008 | Caché controlada | M3 | Cortex · caché local | 15.4 | main | — |
| RF-CORTEX-009 | Presupuestos de tokens | M1 | Cortex · BudgetManager | 15.5 | main | AD-18 |
| RF-CORTEX-010 | Enrutamiento inteligente | M3 | Cortex · enrutamiento | 15.7 | main | — |
| RF-CORTEX-011 | Registro del consumo | M1 | Cortex · ConsumptionLedger | 15.6 | main | AD-18 |
| RF-CORTEX-012 | Perfiles Eco, Balanced y Deep | M2 | Cortex · perfiles Eco, Balanced y Deep | 15.7 | main | — |
| RF-CORTEX-013 | Arnés único de evaluación A/B | M2 | Cortex · AbHarness | 15.10 | main | AD-19 |
| RF-CORTEX-014 | Control del overhead de resumir, revisar y fusionar | M2 | Cortex · overhead por rol | 15.6 | main | AD-18 |
| RF-CORTEX-015 | Tokens, coste y cuota | M1 | Cortex · tokens, coste y cuota | 15.6 | main | AD-18 |
| RF-FUSION-003 | Detección de discrepancias | M2 | Fusion · detección de discrepancias | 9.7, 14.2 | main | — |
| RF-FUSION-004 | Resolución de discrepancias | M2 | Fusion · resolución de discrepancias | 9.7, 14.2 | main | — |
| RF-FUSION-006 | Resultados verificables | M2 | Fusion · resultados verificables | 9.7, 14.2 | main | — |
| RF-FUSION-008 | Selección del sintetizador | M2 | Fusion · selección del sintetizador | 9.7, 14.2 | main | — |
| RF-COUNCIL-001 | Definición de la deliberación | M3 | Council · definición de la deliberación | 9.8, 14.2 | main | — |
| RF-COUNCIL-002 | Roles configurables | M3 | Council · roles configurables | 9.8, 14.2 | main | — |
| RF-COUNCIL-003 | Rondas estructuradas y acotadas | M3 | Council · rondas acotadas | 9.8, 14.2 | main | — |
| RF-COUNCIL-005 | Acuerdos y desacuerdos | M3 | Council · acuerdos y desacuerdos | 9.8 | main | — |
| RF-COUNCIL-006 | Evaluación y recomendación | M3 | Council · evaluación y recomendación | 9.8 | main | — |
| RF-COUNCIL-008 | Registro de la decisión | M3 | Council · registro de la decisión; Memory | 9.8, 17.1 | main | — |
| RF-MEMORY-001 | Persistencia en PostgreSQL 17 con migraciones versionadas | M0 | Memory · MigrationRunner y EnvironmentGuard | 16.1, 16.4, 16.5 | main | AD-11, AD-13, AD-27 |
| RF-MEMORY-002 | Memoria por proyecto y aislamiento | M0 | Memory · repositorios con proyecto obligatorio | 16.6 | main | — |
| RF-MEMORY-003 | Memoria de decisiones | M3 | Memory · decisiones | 17.1 | main | — |
| RF-MEMORY-004 | Historial de ejecuciones | M1 | Memory · historial inmutable | 16.6 | main | AD-14 |
| RF-MEMORY-005 | Conocimiento reutilizable | M3 | Memory · conocimiento reutilizable | 17.1 | main | — |
| RF-MEMORY-006 | Procedencia | M3 | Memory · procedencia | 17.1 | main | — |
| RF-MEMORY-007 | Versionamiento | M3 | Memory · VersioningService | 9.14, 17.1 | main | — |
| RF-MEMORY-008 | Vigencia del conocimiento | M3 | Memory · ValidityTracker | 17.1 | main | — |
| RF-MEMORY-009 | Recuperación selectiva | M3 | Memory · búsqueda de texto completo | 16.7, 17.1 | main | AD-24 |
| RF-MEMORY-010 | Eliminación controlada de duplicados | M3 | Memory · duplicados | 17.1 | main | — |
| RF-MEMORY-012 | Exportación | M3 | Memory · exportación | 9.9, 16.10 | main | — |
| RF-MEMORY-013 | Copias de seguridad verificables | M1 | Memory · BackupService | 16.10 | main | AD-12 |
| RF-MEMORY-014 | Restauración | M1 | Memory · RestoreService | 16.10 | main | AD-12 |
| RF-MEMORY-015 | Prevención de contaminación entre proyectos | M3 | Memory · aislamiento entre proyectos | 17.1, 19.2 | main | — |
| RF-MEMORY-016 | Memoria fijada | M3 | Memory · memoria fijada | 16.9, 17.1 | main | — |
| RF-EVO-001 | Registro de ejecuciones verificadas | M3 | Evolution · ejecuciones verificadas | 17.2 | main | — |
| RF-EVO-002 | Identificación de errores recurrentes | PM | Evolution · errores recurrentes | 17.2, 25.5 | main | — |
| RF-EVO-003 | Registro de procedimientos exitosos | M3 | Evolution · procedimientos | 17.2 | main | — |
| RF-EVO-006 | Propuestas de nuevas Skills | PM | Evolution · propuestas de Skills | 17.2, 25.5 | main | — |
| RF-EVO-007 | Propuestas de actualización de Skills | PM | Evolution · actualización de Skills | 17.2, 25.5 | main | — |
| RF-EVO-011 | Invalidación de conocimiento obsoleto | M3 | Evolution · invalidación | 17.1, 17.2 | main | — |
| RF-SKILLS-001 | Skills de desarrollo frente a Skills administradas | M0 | Skills · separación de tipos A y B | 17.3, 17.4 | Herramientas y CI, main | — |
| RF-SKILLS-002 | Descubrimiento | M3 | Skills · descubrimiento | 17.4 | main | — |
| RF-SKILLS-003 | Registro de Skills | M3 | Skills · SkillRegistry | 17.4 | main | — |
| RF-SKILLS-004 | Instalación controlada en cuarentena | PM | Skills · cuarentena | 17.4 | main | — |
| RF-SKILLS-005 | Análisis estático en cuarentena | PM | Skills · StaticAnalyzer | 17.4 | main | — |
| RF-SKILLS-006 | Compatibilidad por proveedor | PM | Skills · CompatibilityMatrix | 17.4 | main | — |
| RF-SKILLS-007 | Dependencias de Skills | PM | Skills · dependencias | 9.11, 17.4 | main | — |
| RF-SKILLS-008 | Permisos solicitados y concedidos | PM | Skills · permisos (Sentinel) | 17.4, 19.2 | main | — |
| RF-SKILLS-009 | Activación y desactivación | PM | Skills · ActivationService y SkillDelivery | 17.4 | main, agent-host | PoC-10 |
| RF-SKILLS-010 | Versiones | PM | Skills · versiones (VersioningService) | 9.14, 17.4 | main | — |
| RF-SKILLS-011 | Integridad | PM | Skills · IntegrityVerifier | 17.4 | main | — |
| RF-SKILLS-012 | Licencias y procedencia | PM | Skills · licencias y procedencia | 9.11, 17.4 | main | — |
| RF-SKILLS-015 | Skills de desarrollo de NOUS (tipo A) | M0 | Skills de tipo A · `tools/skills/` | 10.2, 17.3 | Herramientas y CI | — |
| RF-SKILLS-016 | Revocación | PM | Skills · RevocationService | 9.11, 17.4 | main | — |
| RF-TERMINAL-001 | Terminal interactiva real | M2 | Terminal · sesiones node-pty | 18.2 | pty-host | AD-22, PoC-07 |
| RF-TERMINAL-002 | Shells soportados | M2 | Terminal · ShellCatalog | 18.2 | pty-host | PoC-07 |
| RF-TERMINAL-003 | Múltiples sesiones y pestañas | M2 | Terminal · sesiones y pestañas | 18.2 | pty-host, renderer | AD-22 |
| RF-TERMINAL-004 | Paneles divididos | PM | Terminal · paneles divididos | 18.6 | renderer | — |
| RF-TERMINAL-005 | Redimensionamiento | M2 | Terminal · redimensionamiento | 18.2 | pty-host, renderer | AD-22 |
| RF-TERMINAL-006 | Directorio de trabajo por proyecto | M2 | Terminal · directorio por proyecto | 18.2 | pty-host | — |
| RF-TERMINAL-007 | Ejecución manual | M2 | Terminal · ejecución manual | 18.1 | pty-host | AD-22 |
| RF-TERMINAL-008 | Separación entre la terminal personal y los procesos de agentes | M2 | Terminal · separación de dominios | 18.1 | pty-host, agent-host | AD-22 |
| RF-TERMINAL-009 | Supervisión de procesos de agentes | M2 | Terminal · supervisión de procesos de agentes | 18.4 | agent-host | — |
| RF-TERMINAL-010 | Visualización de eventos | PM | Terminal · marcas y bloques | 18.6 | renderer | — |
| RF-TERMINAL-011 | Cancelación de procesos | M2 | Terminal · cancelación de procesos | 18.2, 19.5 | pty-host, agent-host | AD-16, PoC-06 |
| RF-TERMINAL-012 | Selección de resultados | M2 | Terminal · selección de resultados | 18.1 | renderer | — |
| RF-TERMINAL-013 | Análisis asistido por IA | M3 | Terminal · análisis asistido | 18.1, 25.4 | main | — |
| RF-TERMINAL-014 | Filtrado de información sensible | M2 | Terminal · filtrado con SecretDetector | 18.3 | pty-host, main | — |
| RF-TERMINAL-015 | Reducción de resultados repetitivos | M3 | Terminal · OutputReducer | 18.4 | agent-host | — |
| RF-TERMINAL-016 | Búferes limitados y retención configurable | M2 | Terminal · búferes limitados | 18.3 | pty-host | AD-22 |
| RF-TERMINAL-017 | Prohibición de elusión de restricciones | M2 | Terminal · comandos de agentes bajo Sentinel | 18.1, 19.2 | agent-host | — |
| RF-TERMINAL-018 | Restauración de la disposición | PM | Terminal · restauración de la disposición | 18.6 | renderer | — |
| RF-SENTINEL-001 | Protección de credenciales | M0 | Sentinel · CredentialVault | 19.2 | main | AD-15, PoC-03 |
| RF-SENTINEL-002 | Comunicación IPC segura | M0 | Sentinel · gateway IPC y preload | 12.2, 19.2 | main, preload | AD-05 |
| RF-SENTINEL-003 | Validación de entradas | M0 | Sentinel · validación con Zod | 12.1, 12.5 | main | AD-05 |
| RF-SENTINEL-004 | Políticas de ejecución | M1 | Sentinel · políticas de ejecución | 19.2 | main | — |
| RF-SENTINEL-005 | Aislamiento de procesos | M1 | Sentinel · aislamiento de procesos | 7.2, 19.1 | main | AD-03 |
| RF-SENTINEL-006 | Permisos por agente y proyecto | M1 | Sentinel · permisos por agente y proyecto | 19.2 | main | — |
| RF-SENTINEL-007 | Control de acceso a archivos | M1 | Sentinel · PathGuard | 19.2 | main, agent-host | — |
| RF-SENTINEL-008 | Control de conexiones externas | M1 | Sentinel · control de red | 19.2 | main, agent-host | — |
| RF-SENTINEL-009 | Protección frente a prompt injection | M1 | Sentinel · etiquetado de confianza | 15.1, 19.2 | main | — |
| RF-SENTINEL-011 | Auditoría de operaciones | M0 | Sentinel · auditoría | 16.6, 19.2 | main | AD-14, AD-26 |
| RF-SENTINEL-012 | Supervisión de RAM, CPU y almacenamiento | M1 | Sentinel · ResourceMonitor | 20.2 | main | — |
| RF-SENTINEL-013 | Límites de concurrencia | M2 | Sentinel · ConcurrencyAdvisor | 20.2 | main | — |
| RF-SENTINEL-014 | Detección de fallos | M1 | Sentinel · supervisión de procesos auxiliares | 12.3 | main | AD-03 |
| RF-SENTINEL-015 | Gestión de registros | M0 | Sentinel · registros | 22 | Transversal | — |
| RF-SENTINEL-016 | Recuperación y degradación controlada | M1 | Sentinel · DegradationManager | 20.2, 21.5 | main | AD-12 |
| RF-SENTINEL-017 | Transparencia de los datos que salen del equipo | M1 | Sentinel · transparencia de datos enviados | 15.2, 19.2 | main | — |
| RF-SENTINEL-019 | Inmutabilidad de las políticas frente a componentes gestionados | M1 | Sentinel · inmutabilidad de políticas | 17.2, 19.2 | main | — |
| RF-SENTINEL-020 | Política de seguridad de contenido y ausencia de contenido remoto | M0 | Sentinel · CSP y navegación | 19.2, 23.3 | main, renderer | — |
| RF-SENTINEL-021 | Terminación segura de árboles de procesos en Windows | M1 | Sentinel · TreeTerminator | 19.5 | agent-host, pty-host | AD-16, PoC-06 |
| RF-SENTINEL-022 | Detección y redacción de secretos | M0 | Sentinel · SecretDetector | 9.14, 19.2 | Transversal | — |
| RF-SENTINEL-023 | Entorno mínimo para los procesos de agentes | M1 | Sentinel · EnvBuilder | 19.2 | main, agent-host | AD-15 |
| RF-SENTINEL-024 | Protección del historial y de los perfiles de los shells | M1 | Sentinel · PathGuard (listas de denegación) | 19.2, 19.3 | main, agent-host | — |
| RF-SENTINEL-025 | Garantías verificables y limitaciones declaradas | M1 | Sentinel · GuaranteeDiagnostics | 19.3, 13.5 | main | AD-17 |
| RF-STORAGE-001 | Rotación de registros | M0 | Sentinel · rotación de registros | 22 | Transversal | — |
| RF-STORAGE-002 | Cachés limitadas | M3 | Cachés limitadas | 20.2 | Transversal | — |
| RF-STORAGE-003 | Retención configurable | M3 | Memory · RetentionService | 16.9 | main | — |
| RF-STORAGE-004 | Compresión | M2 | Memory · compresión de artefactos | 16.8 | main | AD-12 |
| RF-STORAGE-005 | Detección de duplicados | M1 | Memory · deduplicación por hash | 16.8 | main | AD-12 |
| RF-STORAGE-006 | Control de temporales | M0 | Sentinel · temporales | 20.2 | main | — |
| RF-STORAGE-007 | Control de worktrees | M2 | Core · WorktreeManager; Sentinel | 20.2, 21.5 | main | — |
| RF-STORAGE-008 | Crecimiento de PostgreSQL | M3 | Memory · crecimiento de la base | 16.9 | main | — |
| RF-STORAGE-010 | Monitoreo de almacenamiento | M2 | Sentinel · ResourceMonitor (disco) | 20.2 | main | — |
| RF-STORAGE-011 | Acciones en estado crítico de disco | M2 | Sentinel · DegradationManager (disco crítico) | 20.2 | main | — |
| RF-UX-001 | Sistema visual Arctic Glass | M0 | Studio · tokens de Arctic Glass | 23.3 | renderer | — |
| RF-UX-002 | Modo claro y oscuro | M0 | Studio · temas | 23.3 | renderer | — |
| RF-UX-003 | Identidad visual por agente | M0 | Studio · identidad por agente | 23.3 | renderer | — |
| RF-UX-004 | Mapa neuronal: principios de representación | M0 | Studio · NeuralMapEngine | 23.4 | renderer | AD-21 |
| RF-UX-005 | Mapa neuronal: fusión, mezcla y separación | M0 | Studio · NeuralMapEngine (fusión) | 23.4 | renderer | AD-21 |
| RF-UX-006 | Mapa neuronal: interacción | M0 | Studio · NeuralMap (interacción) | 23.4 | renderer | AD-21 |
| RF-UX-007 | Mapa neuronal para N agentes | M0 | Studio · NeuralMapEngine para N agentes | 23.4 | renderer | AD-21 |
| RF-UX-008 | Mapa neuronal conectado a eventos reales | M1 | Studio · estado observable del mapa | 23.2, 23.4 | renderer | AD-21 |
| RF-UX-009 | Movimiento reducido | M0 | Studio · AnimationLoop y movimiento reducido | 23.3, 23.4 | renderer | AD-21 |
| RF-UX-010 | Información progresiva y reducción de texto | M0 | Studio · información progresiva | 23.1 | renderer | — |
| RF-UX-011 | Terminal y monitor de recursos sin saturar la navegación | M2 | Studio · paneles de terminal y recursos | 23.1 | renderer | — |
| RF-UX-012 | Idioma español | M0 | Studio · catálogo de textos | 23.5 | renderer | — |
| RF-UX-013 | Diseño adaptable y proporcional | M0 | Studio · diseño adaptable | 23.1 | renderer | — |
| RF-UX-014 | Componente del mapa sin estado global | M0 | Studio · NeuralMap sin estado global | 23.4 | renderer | AD-21 |
| RNF-PERF-001 | Tiempo de arranque | M0 | Studio y main · arranque | 23.6, 24.6 | Transversal | — |
| RNF-PERF-002 | Respuesta de la interfaz | M0 | Studio · respuesta de la interfaz | 23.2, 23.6 | renderer | AD-20 |
| RNF-PERF-003 | Sobrecarga de eventos | M1 | Flujos por MessagePort | 12.2, 13.3 | Transversal | AD-06 |
| RNF-PERF-004 | Rendimiento del mapa neuronal | M0 | Studio · rendimiento del mapa | 20.4, 23.4 | renderer | AD-21 |
| RNF-PERF-005 | Terminal con salidas masivas | M2 | Terminal · control de flujo | 18.3 | pty-host, renderer | AD-22 |
| RNF-PERF-006 | Recuperación de memoria | M3 | Memory · búsqueda de texto completo | 16.7 | main | AD-24 |
| RNF-RES-001 | RAM propia de NOUS | M0 | Distribución de procesos | 7.3, 20.3 | Transversal | AD-03 |
| RNF-RES-002 | RAM total bajo carga y reserva del sistema | M2 | Sentinel · ResourceMonitor y ConcurrencyAdvisor | 20.2 | Transversal | — |
| RNF-RES-003 | CPU en reposo | M0 | Procesos bajo demanda; mapa en reposo | 20.3, 20.4 | Transversal | AD-03 |
| RNF-STOR-001 | Huella de almacenamiento | M2 | Retención y control de almacenamiento | 16.9, 20.2 | Transversal | — |
| RNF-STOR-002 | Ubicaciones de escritura definidas | M0 | Raíces de datos por entorno | 16.3 | Transversal | AD-11 |
| RNF-TOK-001 | Medición antes de afirmar ahorros | M2 | Cortex · StrategyRegistry y AbHarness | 15.8, 15.10 | main | AD-19 |
| RNF-TOK-002 | Eficiencia neta de Cortex | M3 | Cortex · eficiencia neta | 15.8, 15.10, 25.4 | main | AD-19 |
| RNF-TOK-003 | Exactitud del registro de consumo | M1 | Cortex · ConsumptionLedger | 15.6 | main | AD-18 |
| RNF-SEC-001 | Configuración segura de Electron | M0 | Configuración segura de Electron | 19.2 | main, renderer | AD-05 |
| RNF-SEC-002 | Sin secretos en repositorio, base ni registros | M0 | SecretDetector y CredentialVault | 19.2, 22 | Transversal | AD-15 |
| RNF-SEC-003 | Mínimo privilegio por defecto | M1 | Políticas y bloqueo de capacidades | 19.2, 19.3 | main | — |
| RNF-SEC-005 | PostgreSQL local con privilegios mínimos | M0 | Roles de PostgreSQL | 16.1 | main | AD-14 |
| RNF-SEC-006 | Integridad de la auditoría | M0 | Auditoría con cadena de hashes | 16.6, 22 | main | AD-14 |
| RNF-PRIV-001 | Sin telemetría propia | M0 | Sin telemetría propia | 22 | Transversal | — |
| RNF-PRIV-003 | Protección de los datos locales | M0 | Raíces de datos y exclusión de secretos | 16.3, 16.10 | Transversal | AD-15 |
| RNF-AVAIL-001 | Funciones locales sin conexión | M0 | Funcionamiento sin conexión | 20.2 | Transversal | — |
| RNF-AVAIL-002 | Tolerancia a la indisponibilidad de un proveedor | M2 | Nexus · HealthMonitor; DegradationManager | 13.6, 20.2 | Transversal | — |
| RNF-AVAIL-003 | Tolerancia a la indisponibilidad de PostgreSQL | M1 | Diario local de respaldo; DegradationManager | 16.2, 21.5 | main | AD-12 |
| RNF-MOD-001 | Modularidad y dirección de dependencias | M0 | Módulos, capas y reglas de dependencias | 9.1, 11 | Herramientas y CI | AD-01, AD-02, AD-26 |
| RNF-MOD-002 | Extensibilidad de modos y agentes | M1 | Plantillas de modo y contrato de adaptador | 13.1, 14.2 | main | AD-07 |
| RNF-PORT-001 | Windows 11 como plataforma inicial | M0 | Windows 11 nativo | 7.1, 19.5 | Transversal | — |
| RNF-PORT-002 | Preparación para macOS y Linux | M0 | Adaptadores de plataforma | 11.3 | Transversal | AD-02 |
| RNF-PORT-003 | Rutas largas, Unicode y espacios | M0 | Sentinel · PathGuard | 19.2 | Transversal | — |
| RNF-ACC-001 | Conformidad de accesibilidad | M0 | Studio · accesibilidad | 23.5 | renderer | — |
| RNF-ACC-002 | Operación completa por teclado | M0 | Studio · teclado y foco | 23.1, 23.5 | renderer | — |
| RNF-ACC-003 | Equivalencia con movimiento reducido | M0 | Studio · movimiento reducido | 23.4 | renderer | AD-21 |
| RNF-OBS-001 | Registros estructurados con correlación | M0 | Registros con correlación | 12.4, 22 | Transversal | AD-08 |
| RNF-OBS-003 | Paquete de diagnóstico | PM | Paquete de diagnóstico | 22 | main | — |
| RNF-REC-001 | Durabilidad del estado | M1 | Persistir antes de publicar; diario local | 12.4, 21.5 | main | AD-08, AD-12 |
| RNF-REC-002 | Tiempo de recuperación | M1 | Core · RecoveryService | 21.6 | main | — |
| RNF-REC-003 | Sin procesos huérfanos | M1 | ProcessRegistry y barrido de huérfanos | 14.5, 19.5, 20.3 | Transversal | AD-16 |
| RNF-I18N-001 | Textos externalizados | M0 | Studio · catálogo de textos | 23.5 | renderer | — |
| RN-001 | Prevalencia de las decisiones vigentes | M0 | Jerarquía de fuentes | 3.1 | Transversal | — |
| RN-002 | Aprobación humana previa a modificar el proyecto | M1 | Core · ApprovalService y ChangeApplier | 14.7, 21.3 | main | AD-10 |
| RN-003 | Protección del trabajo existente | M1 | Core · ChangeApplier y worktrees | 21.3, 21.5 | main | AD-10 |
| RN-004 | Operaciones remotas con aprobación | M2 | Sentinel · acciones sensibles | 19.2 | main | — |
| RN-005 | Las Skills no se conceden permisos | PM | Skills · permisos concedidos por Sentinel | 17.4 | main | — |
| RN-006 | Activación de Skills solo con aprobación | M3 | Skills · activación con orden de la usuaria | 17.2, 17.4 | main | — |
| RN-007 | Número de agentes sin límite en el núcleo | M0 | Core · primitivas sin máximo de participantes | 14.2 | main | — |
| RN-008 | Especializaciones configurables | M1 | Core · roles configurables | 14.1 | main | — |
| RN-009 | Capacidades heterogéneas | M1 | Nexus · capacidades heterogéneas | 13.1 | agent-host | AD-07 |
| RN-010 | La terminal personal es exclusiva de la usuaria | M2 | Terminal · dominio personal | 18.1 | pty-host | AD-22 |
| RN-011 | Aprendizaje continuo sin reentrenamiento | M3 | Evolution · sin entrenamiento | 17.2 | main | — |
| RN-012 | Definición de ejecución verificada | M3 | Evolution · ejecuciones verificadas | 17.2 | main | — |
| RN-013 | Conocimiento aislado por proyecto | M3 | Memory · aislamiento por proyecto | 16.6, 17.1 | main | — |
| RN-014 | Sin afirmaciones de ahorro sin medición | M1 | Cortex · medición antes de afirmar | 15.6, 15.8 | main | AD-18, AD-19 |
| RN-015 | Council propio, sin plugins de desarrollo | M1 | Council propio | 9.8 | main | — |
| RN-016 | Permisos de desarrollo frente a políticas del producto | M0 | Separación entre desarrollo y producto | 19.4 | Transversal | AD-17 |
| RN-017 | Elementos protegidos frente a la eliminación | M0 | Memory · RetentionService | 16.9, 21.5 | main | — |
| RN-018 | Prevalece la política más restrictiva | M1 | Sentinel · prevalencia restrictiva | 19.2 | main | — |
| RN-019 | Límites en deliberaciones y ciclos | M2 | Core · rondas y ciclos acotados | 14.2 | main | — |
| RN-020 | Sin delegación circular | M2 | Core · delegación sin ciclos | 14.1 | main | — |
| RN-021 | Simulación identificada y separada | M0 | Simulación identificada | 12.4, 23.4 | Transversal | — |
| RN-022 | Atribución y licencias de terceros | M0 | Atribución y licencias | 11.3, 26.10 | Herramientas y CI | — |
| RN-023 | Sin infraestructura innecesaria | M0 | Sin infraestructura innecesaria | 4.2 | Transversal | AD-01 |
| RN-024 | Sin Next.js ni SQLite | M0 | Tecnologías excluidas | 5.2 | Transversal | — |
| RN-025 | Verificación previa de tecnologías candidatas | M0 | Verificación previa de tecnologías | 5.2, 11.3 | Herramientas y CI | — |
| RN-026 | El revisor es distinto del autor | M3 | Core · revisor distinto del autor | 14.2 | main | — |
| RN-027 | La aprobación humana no se delega en agentes | M1 | Core · ApprovalService | 14.7, 19.6 | main | AD-05 |
| RN-028 | Datos mínimos y visibles a los proveedores | M1 | Cortex y Sentinel · transparencia | 15.2, 19.2 | main | — |
| RN-029 | Métricas con muestra insuficiente | M3 | Cortex · enrutamiento con muestra suficiente | 15.7 | main | — |
| RN-030 | Originales inmutables | M0 | Originales de diseño intactos | 10.2 | Herramientas y CI | — |
| RN-031 | Presupuestos no excedidos en silencio | M1 | Cortex · BudgetManager | 15.5 | main | AD-18 |
| RN-032 | Una instrucción no es un control técnico | M0 | Sentinel · controles técnicos | 19.3 | Transversal | — |
| RN-033 | Sin gasto adicional implícito | M1 | Nexus · sin facturación implícita | 13.1 | agent-host | — |
| RN-034 | Credenciales de los proveedores intocables | M1 | Nexus · credenciales intocables | 13.1, 13.5 | agent-host | AD-17 |
| RNF-MAINT-001 | Calidad estática del código | M0 | Lint, tipos y verificador de arquitectura | 11.4 | Herramientas y CI | AD-01 |
| RNF-MAINT-002 | Decisiones documentadas y trazables | M0 | Registro de decisiones | 27 | Herramientas y CI | — |
| RNF-QUAL-001 | Requisitos P1 con prueba automatizada | M0 | `tools/trace/` | 24.5 | Herramientas y CI | AD-25 |
| RNF-QUAL-002 | Revisión antes de integrar | M0 | CI y revisión cruzada | 24.5 | Herramientas y CI | AD-25 |
| RNF-TEST-001 | Estrategia de pruebas | M0 | Arquitectura de pruebas | 24.1 | Herramientas y CI | AD-25 |
| RNF-TEST-002 | Proveedores simulados en CI | M0 | Agente simulado y transcripciones | 24.2 | Herramientas y CI | AD-25 |
| RNF-TEST-003 | Pruebas de migraciones | M0 | EnvironmentGuard y pruebas de migración | 16.4, 16.5, 24.3 | Herramientas y CI | AD-11, AD-13 |
| RNF-TEST-004 | Pruebas de seguridad | M1 | Suite de seguridad | 24.1 | Herramientas y CI | — |
| RNF-SEC-004 | Gestión de dependencias | M0 | Dependencias verificadas y fijadas | 11.3 | Herramientas y CI | — |

---


## Anexo A. Validación final

Comprobaciones de la sección 23 de la instrucción de la Fase 2.1, repetidas en la consolidación de la Fase 2 (v0.2); la auditoría cruzada con los demás documentos se registra en el informe de la Fase 2. Las marcadas como *automáticas* se verificaron con un script sobre el texto final del documento; las demás, por revisión.

| Comprobación | Resultado | Evidencia |
|---|---|---|
| Compatibilidad con REQUIREMENTS.md v1.0 | Cumple | REQUIREMENTS.md no se modificó (SHA-256 `85558AD34664C02B…` igual al de la versión congelada). Ningún requisito se reinterpreta; no hay solicitudes de cambio (sección 28.3) |
| Requisitos citados existentes (automática) | Cumple | 218 identificadores distintos citados en el texto; ninguno inexistente |
| Matriz completa (automática) | Cumple | 285 de 285 requisitos en la sección 29, cada uno una sola vez; todas las secciones señaladas existen |
| Referencias internas (automática) | Cumple | 49 referencias a secciones resueltas; 27 decisiones AD, 11 PoC y 15 riesgos RA definidos y referenciados de forma coherente |
| Cobertura de los 11 módulos | Cumple | Secciones 9.3 a 9.13, cada una con los 14 atributos exigidos; mecanismos compartidos sin duplicación en la sección 9.14 |
| Cobertura de los 6 modos | Cumple | Sección 14.2: Manual, Automático, Comparar, Fusión, Revisión cruzada y Consejo como plantillas sobre cinco primitivas comunes, sin motores separados |
| Ausencia de dependencias circulares (automática sobre el grafo declarado) | Cumple | El grafo de la sección 11.1 es acíclico; la sección 11.4 define la verificación continua sobre el código |
| Fronteras de seguridad explícitas | Cumple | Secciones 19.1 a 19.3; la separación de procesos se declara como no equivalente a un aislamiento del sistema operativo |
| Independencia de los adaptadores | Cumple | Sección 11.3 (regla 2) y sección 13: los tipos de proveedor no salen de su adaptador; suite común de contrato (sección 24.4) |
| Separación de desarrollo, pruebas y uso cotidiano | Cumple | Secciones 16.1, 16.3 y 16.4: bases, roles, raíces y marcas de entorno separados; `EnvironmentGuard` |
| Aislamiento de configuraciones | Cumple | Secciones 13.5 y 19.4; condicionado a PoC-04 y sin presentarse como sandbox |
| Trazabilidad de las decisiones | Cumple | Sección 27: cada decisión enlaza requisitos; sección 29: cada requisito enlaza decisiones o PoC |
| Viabilidad incremental | Cumple | Sección 25: M0 sin componentes de M3; criterio de al menos dos proveedores reales y de eficiencia neta de Cortex para cerrar el MVP multiproveedor |
| Ausencia de tecnologías no autorizadas (automática y revisión) | Cumple | Las menciones de tecnologías excluidas aparecen solo como exclusiones o descartes (secciones 4.2 y 5.2). Las candidatas no aprobadas exigen RN-025 |
| Ausencia de garantías no demostradas | Cumple | Las decisiones dependientes de evidencia figuran como *Condicionadas* (sección 27); limitaciones en la sección 28.2; cifras marcadas como candidatas |
| Diagramas | Cumple | 13 diagramas Mermaid con bloques equilibrados |
