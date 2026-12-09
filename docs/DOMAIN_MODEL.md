# NOUS — Modelo de dominio

> **Muchas mentes. Una inteligencia en evolución.**

| Campo | Valor |
|---|---|
| Documento | NOUS-DOM · Modelo de dominio y esquema lógico de datos |
| Versión | 1.1 |
| Estado | **Aprobado y congelado.** Aprobado por la usuaria en el prompt de la Fase 3 (2026-12-09). Solo cambia mediante una solicitud de cambio aprobada. Las decisiones condicionadas a pruebas de concepto **no** quedan resueltas por el congelamiento. |
| Fase | 3 — Aprobación de la documentación rectora |
| Documento rector | `docs/REQUIREMENTS.md` v1.1, congelado. SHA-256 `70BE41912BD6493AC88073B2875DBEE5C1D87A4203E0B045100EF990B076D51A` |
| Arquitectura | `docs/ARCHITECTURE.md` v0.2 |
| Ruta | `docs/DOMAIN_MODEL.md` |

---

## 1. Control de versión

| Versión | Fecha | Autoría | Estado | Cambios |
|---|---|---|---|---|
| 0.1 | 2026-12-08 | Claude Code (Opus 5.5) bajo la dirección de la usuaria | Candidato a aprobación final | Versión inicial de la Fase 2 |
| 1.0 | 2026-12-09 | Claude Code (Opus 5.5) | Aprobado y congelado | Aprobación de la usuaria; precisión sobre la implantación incremental del esquema (sección 11.8) |
| 1.1 | 2026-12-09 | Claude Code (Opus 5.5) | Aprobado y congelado | Referencia actualizada al documento rector REQUIREMENTS v1.1 (SC-01, SC-02, SC-04, SC-05 y SC-06). Sin cambios de contenido |

---

## 2. Propósito, alcance y convenciones

### 2.1 Propósito

Este documento fija **qué datos y reglas de dominio tiene NOUS**: agregados, entidades, objetos de valor, invariantes, estados, eventos, casos de uso, puertos de repositorio y el **esquema lógico de PostgreSQL**. Detalla ARCHITECTURE.md sin contradecirlo. No reinterpreta REQUIREMENTS.md.

El esquema es **lógico**. El esquema TypeScript de Drizzle y las migraciones se escriben a partir de él al implementar cada entrega (ARCHITECTURE sección 16.5). **En esta fase no se crea ninguna base, rol ni migración y no se ejecuta SQL.**

### 2.2 Alcance

| Incluido | Excluido |
|---|---|
| Modelo conceptual, agregados e invariantes | Código de aplicación y esquema Drizzle |
| Máquinas de estados que REQUIREMENTS no detalla | Las máquinas de REQUIREMENTS §13, que se citan sin copiarlas |
| Esquema lógico: tablas, columnas, tipos, claves, restricciones, índices, privilegios, retención y entrega | SQL ejecutable, nombres definitivos de restricciones y planes de consulta |
| Datos fuera de PostgreSQL y su clasificación | Formato interno de los archivos de cada proveedor |
| Separación de entornos de datos | Aprovisionamiento de bases y roles (lo autoriza la usuaria en M0, DP-01) |

### 2.3 Convenciones

| Elemento | Convención |
|---|---|
| Identificadores propios | `AGG-nn` agregados, `INV-nn` invariantes, `DM-nn` decisiones del modelo. Son estables: no se renumeran |
| Tablas y columnas | Inglés en `snake_case`; tablas en plural. Los nombres que ARCHITECTURE ya usa (`events`, `audit`) se conservan |
| Valores enumerados | Español sin tildes y en `snake_case`, iguales a los estados de REQUIREMENTS (`en_cola`, `posiblemente_obsoleto`) |
| Tipo `sha256` | Dominio sobre `text` con `CHECK (VALUE ~ '^[0-9a-f]{64}$')` |
| Columna "Nulo" | `no` = `NOT NULL`; `sí` = admite nulos |
| "Responsable" | Módulo cuyo dominio es dueño del agregado. La persistencia la implementa siempre Memory (AD-26) |
| Referencias | "sección N" remite a este documento; "ARCHITECTURE sección N" y "REQUIREMENTS §N" a los otros |

---

## 3. Lenguaje y propiedad

El lenguaje es el del glosario de REQUIREMENTS §6. Este documento añade los términos que necesita el modelo:

| Término | Definición |
|---|---|
| **Asignación** | Trabajo de un participante en un paso: uno o varios turnos del proveedor, con sus métricas (RF-CORE-003, RF-NEXUS-013) |
| **Salida de paso** | Artefacto estructurado que produce una asignación o el motor: resultado, propuesta, posición, síntesis o recomendación |
| **Efecto** | Acción declarada por una transición y ejecutada después de persistirla (*outbox*, ARCHITECTURE sección 14.4) |
| **Operación** | Acción con efectos sobre Git, los *worktrees* o el proyecto, registrada en el diario antes de empezar (ARCHITECTURE sección 21) |
| **Referencia de artefacto** | Uso concreto de un artefacto con tipo, origen y categoría de retención. Una **evidencia** es una referencia marcada como tal |
| **Manifiesto de contexto** | Registro de lo que Cortex preparó y envió a un participante en un paso, sin el contenido |
| **Activación** | Habilitación de una versión aprobada de una Skill para un proyecto o un agente |

**Propiedad y acceso a la persistencia**

| Módulo | Agregados de los que es responsable | Acceso a la persistencia |
|---|---|---|
| Core | Proyecto, Tarea, Ejecución, Registro de eventos, Aprobación, Salida de paso, Hallazgo de revisión, *Worktree*, Operación | API de Memory (`ProjectStore`, `RunStore`, `EventStore`, `ApprovalStore`, `WorktreeStore`, `OperationJournal`, `ArtifactStore`) |
| Fusion | Discrepancia | API de primitivas de Core (Fusion solo depende de Core) |
| Council | Deliberación | `DeliberationStore` y `DecisionStore` de Memory |
| Cortex | Presupuesto, Libro de consumo, Manifiesto de contexto, Perfil de recursos, Experimento A/B | `BudgetStore`, `LedgerStore`, `ManifestStore`, `ResourceProfileStore`, `ExperimentStore` de Memory |
| Memory | Artefacto, Elemento de conocimiento, Decisión, Copia de seguridad, Configuración | Propia |
| Evolution | Propuesta de Evolution | `ProposalStore` y `KnowledgeWriter` de Memory |
| Skills | Skill administrada | `SkillRegistryStore` (puente, AD-26) y `VersioningService` |
| Nexus | Agente, Sesión de agente | `AgentStore` (puente, AD-26) |
| Terminal | Sesión de terminal | `TerminalSessionStore` (puente, AD-26) |
| Sentinel | Política, Auditoría, Proceso supervisado | `PolicyStore`, `AuditStore` y `ProcessStore` (puentes, AD-26) |
| Studio | Ninguno | Solo IPC; sus preferencias son Configuración |

---

## 4. Mapa de agregados

Los agregados son **pequeños y se referencian por identificador** (DM-01). Una transacción modifica un solo agregado, salvo los casos de uso que ARCHITECTURE sección 16.6 delimita como unidad de trabajo (por ejemplo, la transición de una ejecución junto con sus efectos y su evento).

```mermaid
flowchart LR
  P["AGG-01 Proyecto"] --> T["AGG-04 Tarea"]
  T --> R["AGG-05 Ejecución"]
  R --> EV["AGG-06 Eventos"]
  R --> AP["AGG-07 Aprobación"]
  R --> SO["AGG-12 Salida de paso"]
  SO --> DI["AGG-13 Discrepancia"]
  SO --> RF["AGG-14 Hallazgo"]
  R --> DL["AGG-15 Deliberación"]
  DL --> DC["AGG-24 Decisión"]
  R --> WT["AGG-16 Worktree"]
  R --> OP["AGG-17 Operación"]
  R --> CM["AGG-10 Manifiesto"]
  R --> CE["AGG-09 Consumo"]
  R --> BU["AGG-08 Presupuesto"]
  A["AGG-02 Agente"] --> S["AGG-03 Sesión"]
  A --> R
  SO --> AR["AGG-11 Artefacto"]
  R -->|"verificada"| EP["AGG-27 Propuesta"]
  EP --> K["AGG-23 Conocimiento"]
  EP --> SK["AGG-28 Skill"]
  PR["AGG-25 Perfil"] --> T
  AB["AGG-29 Experimento A/B"] --> PR
  PO["AGG-20 Política"] -.-> R
  AU["AGG-21 Auditoría"]
  PS["AGG-18 Proceso"] -.-> R
  TS["AGG-19 Terminal"]
  BK["AGG-22 Copia"]
  CF["AGG-26 Configuración"]
```

| ID | Agregado | Raíz | Entidades internas | Responsable | Entrega |
|---|---|---|---|---|---|
| AGG-01 | Proyecto | `projects` | Fuentes del proyecto | Core | M0 |
| AGG-02 | Agente | `agents` | Capacidades, comprobaciones | Nexus | M0 (simulados), M1 |
| AGG-03 | Sesión de agente | `agent_sessions` | — | Nexus | M1 |
| AGG-04 | Tarea | `tasks` | — | Core | M0 (simuladas), M1 |
| AGG-05 | Ejecución | `runs` | Pasos, dependencias, participantes, asignaciones, transiciones, efectos | Core | M0 (simuladas), M1 |
| AGG-06 | Registro de eventos | `events` | — (flujo de solo anexado) | Core | M1 |
| AGG-07 | Aprobación | `approvals` | — | Core | M1 |
| AGG-08 | Presupuesto | `budgets` | — | Cortex | M1 |
| AGG-09 | Libro de consumo | `consumption_entries` | Lecturas de cuota | Cortex | M1 |
| AGG-10 | Manifiesto de contexto | `context_manifests` | Elementos de contexto | Cortex | M1 |
| AGG-11 | Artefacto | `artifacts` | Referencias | Memory | M1 |
| AGG-12 | Salida de paso | `step_outputs` | Fuentes de atribución | Core | M1 |
| AGG-13 | Discrepancia | `discrepancies` | Salidas implicadas | Fusion | M2 |
| AGG-14 | Hallazgo de revisión | `review_findings` | — | Core | M3 |
| AGG-15 | Deliberación | `deliberations` | — | Council | M3 |
| AGG-16 | *Worktree* | `worktrees` | — | Core | M2 |
| AGG-17 | Operación | `operations` | Archivos de la operación | Core | M2 |
| AGG-18 | Proceso supervisado | `processes` | — | Sentinel | M1 |
| AGG-19 | Sesión de terminal | `terminal_sessions` | — | Terminal | M2 |
| AGG-20 | Política | `policies` | — (versiones como filas) | Sentinel | M1 |
| AGG-21 | Auditoría | `audit_log` | — (cadena de solo anexado) | Sentinel | M0 |
| AGG-22 | Copia de seguridad | `backups` | — | Memory | M1 |
| AGG-23 | Elemento de conocimiento | `knowledge_items` | Versiones, fuentes | Memory | M3 |
| AGG-24 | Decisión | `decisions` | Versiones | Memory | M3 |
| AGG-25 | Perfil de recursos | `profiles` | Versiones | Cortex | M2 |
| AGG-26 | Configuración | `settings` | Políticas de retención | Memory | M0 |
| AGG-27 | Propuesta de Evolution | `evolution_proposals` | — | Evolution | M3 |
| AGG-28 | Skill administrada | `skills` | Versiones, activaciones | Skills | M3 (registro), PM |
| AGG-29 | Experimento A/B | `ab_experiments` | Ensayos | Cortex | M2 |

---

## 5. Agregados e invariantes

Cada invariante indica dónde se garantiza: **BD** (restricción del esquema), **Dominio** (función pura o servicio, con prueba unitaria) o **Ambos**. Las invariantes que no puede expresar el esquema se comprueban además en la verificación periódica de integridad (sección 11.6).

### 5.1 Proyecto (AGG-01)

Carpeta registrada con su ruta canónica. Contiene sus fuentes de documentación por referencia. El estado Git (rama, `HEAD`, remotos y estado del árbol) es **derivado**: se detecta en solo lectura al abrir el proyecto (RF-PROJ-003).

| ID | Invariante | Garantía |
|---|---|---|
| INV-01 | Una ruta canónica corresponde a un único proyecto: dos rutas que solo difieren en mayúsculas, separadores o enlaces son la misma (RF-PROJ-002) | Ambos: `path_key` único y `PathGuard` |
| INV-02 | Cancelar el selector no produce cambios; registrar una ruta existente reabre el proyecto (RF-PROJ-001) | Dominio |
| INV-03 | Desregistrar no toca los archivos del proyecto ni borra datos de NOUS en M0 (RF-PROJ-016) | Dominio |
| INV-04 | Toda consulta de datos de un proyecto exige su identificador; nada cruza proyectos sin promoción explícita (RF-MEMORY-002, RF-MEMORY-015) | Dominio: firma obligatoria de los repositorios |

Eventos: `project.registered`, `project.reopened`, `project.unregistered`, `project.sources.detected`. Puerto: `ProjectStore`.

### 5.2 Agente y sesión de agente (AGG-02, AGG-03)

El agente tiene identidad visual, adaptador y estado de habilitación. Su **estado operativo** (REQUIREMENTS §13.2) vive en memoria en el `HealthMonitor` y se publica como evento; solo se persisten la habilitación, las capacidades vigentes y el historial de comprobaciones (DM-09). El proveedor es un atributo declarado por el adaptador, no una tabla (DM-03).

| ID | Invariante | Garantía |
|---|---|---|
| INV-05 | Un agente nunca se elimina: desactivarlo impide nuevas asignaciones y conserva historial y métricas (RF-NEXUS-014) | Ambos: sin eliminación; asignador |
| INV-06 | La identidad combina color, icono y etiqueta; dos agentes reales habilitados no comparten color (RF-UX-003) | Ambos: índice único parcial |
| INV-07 | Un adaptador real solo se habilita con la suite de aislamiento superada para su versión instalada (RF-NEXUS-020) | Dominio: `agent_checks` vigente de tipo `suite_aislamiento` |
| INV-08 | Una capacidad no verificada se presenta como `declarada` o `desconocida`, nunca como `verificada` (RF-NEXUS-003) | Dominio |
| INV-09 | Una sesión pertenece a un solo proyecto y a un solo agente (RF-PROJ-006) | BD |

Eventos: `agent.status.changed`, `agent.diagnostics.completed`, `agent.enabled`, `agent.disabled`, `agent.session.opened`, `agent.session.closed`. Puerto: `AgentStore` (puente).

### 5.3 Tarea (AGG-04)

Solicitud validada con proyecto, modo, perfil, participantes pedidos, restricciones, criterios de éxito y presupuesto efectivo (RF-CORE-001).

| ID | Invariante | Garantía |
|---|---|---|
| INV-10 | Una tarea es inmutable desde que se lanza su ejecución; una corrección crea otra tarea | Ambos: el rol de ejecución no puede actualizarla |
| INV-11 | El número de participantes pedidos alcanza el mínimo del modo; no hay máximo en el núcleo (RN-007, RF-MODE-001) | Dominio: `ModeTemplateRegistry` |
| INV-12 | Una combinación de modo y perfil solo se rechaza si el presupuesto del perfil no alcanza el mínimo del modo, explicando por qué (RF-MODE-002) | Dominio |

Eventos: `task.created`. Puerto: `RunStore`.

### 5.4 Ejecución (AGG-05)

Raíz de consistencia de una ejecución: estado, plan (pasos y dependencias), participantes, asignaciones, transiciones y efectos. Un único escritor lógico por ejecución en `main` y control optimista por `row_version` (ARCHITECTURE sección 14.3).

| ID | Invariante | Garantía |
|---|---|---|
| INV-13 | Solo hay transiciones de la tabla de REQUIREMENTS §13.1; cada una se persiste con marca de tiempo, causa y actor antes de ejecutar sus efectos (RF-CORE-006) | Ambos |
| INV-14 | Un estado terminal no tiene transiciones de salida y fija `ended_at` | Ambos |
| INV-15 | El plan es un grafo acíclico de pasos de la misma ejecución; un paso empieza cuando sus dependencias terminan con éxito o con el resultado alternativo definido (RF-CORE-004) | Dominio: `Planner` |
| INV-16 | Un efecto externo no idempotente iniciado sin confirmar nunca se repite automáticamente (RF-CORE-015) | Ambos |
| INV-17 | `aplicando_cambios` no se cancela; la cancelación surte efecto al terminar esa fase (REQUIREMENTS §13.1) | Dominio |
| INV-18 | Si la cancelación de un participante deja menos participantes que el mínimo, la ejecución pasa a `esperando_aprobacion` (REQUIREMENTS §13.1, regla 8) | Dominio |
| INV-19 | Una ejecución es **verificada** solo si está `completada`, superó las verificaciones aplicables, la usuaria aprobó su resultado y no es simulada (RN-012, RN-021) | Ambos: `CHECK` sobre `verified_at` |
| INV-20 | La delegación tiene profundidad máxima y no vuelve a un participante activo (RN-020) | Dominio |
| INV-21 | Las ejecuciones simuladas usan la misma máquina de estados y nunca se mezclan con las reales en métricas, historial ni aprendizaje (RN-021) | Ambos: columna `simulated` y consultas filtradas |

Eventos: `run.state.changed`, `run.completed`, `run.verified`, `run.cancel.requested`, `step.state.changed`, `participant.cancelled`. Puerto: `RunStore`.

### 5.5 Registro de eventos (AGG-06)

Flujo de solo anexado de eventos normalizados por ejecución, con secuencia monótona asignada por `EventRouter`.

| ID | Invariante | Garantía |
|---|---|---|
| INV-22 | La secuencia es única y creciente por ejecución (RF-CORE-007) | BD: `UNIQUE (run_id, seq)` |
| INV-23 | Un evento confirmado se persiste antes de publicarse; un reenvío del host o del diario de respaldo no lo duplica (RNF-REC-001) | Ambos: `id` y `origin_key` únicos |
| INV-24 | El contenido persistido ya está redactado; el evento original solo se guarda si la retención lo permite (RF-NEXUS-010, RF-SENTINEL-022) | Dominio |

Puerto: `EventStore`.

### 5.6 Aprobación (AGG-07)

Solicitud persistente con origen, riesgo calculado por Sentinel, acción exacta y opciones.

| ID | Invariante | Garantía |
|---|---|---|
| INV-25 | Solo la usuaria, mediante una orden IPC, aprueba o rechaza; ningún agente, Skill, servidor MCP ni memoria puede hacerlo (RN-027, RF-SENTINEL-009) | Ambos: `resolved_via` y *gateway* |
| INV-26 | Una aprobación resuelta es inmutable | Ambos: disparador de protección |
| INV-27 | En el MVP ninguna acción sensible se autoaprueba (DP-13, RN-002) | Dominio |
| INV-28 | Una aprobación pendiente nunca se elimina (RN-017) | Ambos: función de retención |

Eventos: `approval.requested`, `approval.resolved`, `approval.expired`. Puerto: `ApprovalStore`.

### 5.7 Presupuesto, consumo y contexto (AGG-08, AGG-09, AGG-10)

El presupuesto fija límites; el consumo acumulado se **deriva** del libro de consumo. El manifiesto registra lo enviado a cada proveedor.

| ID | Invariante | Garantía |
|---|---|---|
| INV-29 | Umbral blando ≤ umbral duro; el duro pausa en un punto seguro y pide decisión (RF-CORTEX-009, RN-031) | Ambos |
| INV-30 | Los totales solo suman categorías disjuntas; las incluidas se muestran como "de los cuales" (RF-CORTEX-011) | Ambos: `inclusion` e `included_in` |
| INV-31 | Medido, estimado y no disponible nunca se mezclan; una estimación no se presenta como medida (RN-014) | Ambos: `measure_class` |
| INV-32 | Tokens, coste y cuota son magnitudes distintas sin conversión implícita (RF-CORTEX-015) | Dominio |
| INV-33 | El manifiesto guarda metadatos, no contenido; el contenido completo solo como artefacto si la retención lo permite (RF-SENTINEL-017) | Dominio |
| INV-34 | Todo contenido externo entra marcado como no confiable (RF-SENTINEL-009) | Ambos: `untrusted` por defecto |

Eventos: `budget.warning`, `budget.exhausted`, `usage.recorded`, `agent.quota.read`, `context.prepared`, `context.sent`. Puertos: `BudgetStore`, `LedgerStore`, `ManifestStore`.

### 5.8 Artefacto (AGG-11)

Contenido inmutable direccionado por SHA-256 y sus referencias de uso.

| ID | Invariante | Garantía |
|---|---|---|
| INV-35 | El contenido de un artefacto coincide con su *hash*; un fallo es E-INTEGRITY | Ambos: verificación al leer y periódica |
| INV-36 | Ninguna referencia apunta a un artefacto inexistente, tampoco tras una restauración (RF-MEMORY-014) | Ambos: FK y verificación |
| INV-37 | Un artefacto solo se recolecta sin referencias, fuera de copias en curso y tras su retención; nunca si está fijado (RN-017) | Ambos |

Eventos: `artifact.stored`, `artifact.integrity.failed`. Puerto: `ArtifactStore`.

### 5.9 Colaboración (AGG-12 a AGG-15)

| ID | Invariante | Garantía |
|---|---|---|
| INV-38 | Cada salida conserva su origen; cada elemento de una síntesis enlaza sus salidas de origen y, si aplica, la discrepancia resuelta (RF-CORE-018, RF-CORE-021) | Ambos: `output_sources` |
| INV-39 | En Comparar no hay síntesis automática; la usuaria elige un resultado o ninguno (RF-MODE-005) | Dominio: plantilla |
| INV-40 | Las discrepancias se resuelven por evidencia, después por una ronda acotada y por último por la usuaria; las no resueltas se presentan (RF-FUSION-004) | Dominio: `DiscrepancyResolver` |
| INV-41 | El revisor nunca es el autor del artefacto revisado; si comparten proveedor o modelo, se advierte (RN-026) | Ambos: `CHECK` por participante y servicio por agente |
| INV-42 | Una deliberación no omite los desacuerdos de su recomendación y la decisión final es de la usuaria (RF-COUNCIL-005, RF-MODE-008) | Dominio |
| INV-43 | Las rondas y ciclos se detienen por consenso, máximo, presupuesto, tiempo o cancelación (RF-CORE-020) | Dominio |

Eventos: `step.output.created`, `fusion.discrepancy.detected`, `fusion.discrepancy.resolved`, `fusion.synthesis.created`, `review.finding.created`, `review.finding.changed`, `council.position.created`, `council.recommendation.ready`. Puertos: `RunStore` y `DeliberationStore`.

### 5.10 *Worktree* y operación (AGG-16, AGG-17)

| ID | Invariante | Garantía |
|---|---|---|
| INV-44 | Cada participante que escribe en paralelo tiene su propio *worktree* creado desde un commit base registrado (RF-PROJ-009) | Ambos |
| INV-45 | Un *worktree* con cambios pendientes nunca se elimina sin una decisión explícita (RN-017, RF-STORAGE-007) | Ambos: operación verificada y función de retención |
| INV-46 | Toda operación se registra con su intención y su clave de idempotencia antes de empezar; repetir una operación verificada no modifica el proyecto (RF-PROJ-010) | Ambos |
| INV-47 | Nada se reaplica sin decisión de la usuaria tras una interrupción (RF-CORE-009) | Dominio: `RecoveryService` |
| INV-48 | La aplicación de cambios exige diff aprobado, commit base y aprobación; las operaciones Git remotas, una aprobación por operación (RF-PROJ-015) | Ambos |
| INV-49 | En un proyecto sin Git no se inicia una ejecución con escritura; el repositorio solo se inicializa con aprobación (RF-PROJ-017) | Dominio |

Eventos: `worktree.created`, `worktree.removed`, `worktree.orphan.detected`, `operation.state.changed`, `operation.reconciliation.required`. Puertos: `WorktreeStore`, `OperationJournal`.

### 5.11 Conocimiento y decisiones (AGG-23, AGG-24)

Tipos de conocimiento: hecho, convención, procedimiento, solución y error conocido (RF-MEMORY-005). Las decisiones son un agregado propio porque su ciclo de vida es distinto (DM-11). Ambos se versionan con el `VersioningService` común (DM-05).

| ID | Invariante | Garantía |
|---|---|---|
| INV-50 | Solo las ejecuciones verificadas alimentan el conocimiento reutilizable (RN-012) | Dominio: `KnowledgeWriter` exige `verified_at` |
| INV-51 | Un elemento nuevo nace `candidato`; pasar a `vigente` exige aprobación de la usuaria; lo automático solo marca `posiblemente_obsoleto` (RF-EVO-011) | Dominio |
| INV-52 | Cada cambio crea una versión inmutable; restaurar crea otra versión y se audita (RF-MEMORY-007) | Ambos |
| INV-53 | Un elemento global conserva la procedencia y el proyecto de origen; solo existe por promoción aprobada (RF-MEMORY-015) | Ambos |
| INV-54 | Fusionar duplicados conserva todas las procedencias; lo fijado no se fusiona ni se elimina (RF-MEMORY-010, RF-MEMORY-016) | Dominio |
| INV-55 | Una decisión `sustituida` apunta a la que la sustituye (RF-MEMORY-003) | BD |

Eventos: `knowledge.changed`, `knowledge.validity.changed`, `decision.recorded`, `decision.changed`. Puertos: `KnowledgeQuery`, `KnowledgeWriter`, `DecisionStore`.

### 5.12 Aprendizaje y evaluación (AGG-25, AGG-27, AGG-29)

| ID | Invariante | Garantía |
|---|---|---|
| INV-56 | Una propuesta de Evolution no modifica nada hasta su aprobación; nunca propone cambiar políticas de Sentinel ni reentrenar modelos (RN-011, RF-SENTINEL-019) | Ambos |
| INV-57 | Un perfil o una estrategia solo cambia su valor por defecto con la evidencia de un experimento completado (RF-CORTEX-013, AD-19) | Ambos: `profile_versions.experiment_id` |
| INV-58 | Las comparaciones A/B usan el mismo conjunto de tareas y condiciones equivalentes; un ensayo inválido se registra con su motivo (RF-CORTEX-013) | Ambos |

Eventos: `evolution.proposal.created`, `evolution.proposal.approved`, `evolution.proposal.rejected`, `experiment.completed`. Puertos: `ProposalStore`, `ResourceProfileStore`, `ExperimentStore`.

### 5.13 Skill administrada (AGG-28)

| ID | Invariante | Garantía |
|---|---|---|
| INV-59 | Una Skill nunca se activa automáticamente; toda activación tiene una aprobación (RN-006) | Ambos: `approval_id` obligatorio |
| INV-60 | Solo se activa una versión `aprobada`, con licencia identificada, procedencia verificable y *hashes* íntegros; un fallo de integridad la suspende (RF-SKILLS-012, RF-SKILLS-008) | Dominio |
| INV-61 | Los permisos de una Skill los concede Sentinel, nunca la propia Skill (RN-005) | Dominio |

Eventos: `skill.version.created`, `skill.state.changed`, `skill.activated`, `skill.deactivated`. Puertos: `SkillRegistryStore`, `VersioningService`.

### 5.14 Seguridad, procesos, terminal y copias (AGG-18 a AGG-22)

| ID | Invariante | Garantía |
|---|---|---|
| INV-62 | Prevalece siempre la regla más restrictiva entre global, agente, proyecto y agente en proyecto (RN-018) | Dominio: `PolicyEngine` |
| INV-63 | Solo hay una política activa por ámbito; cada cambio crea una versión, lo confirma la usuaria y se audita (RF-SENTINEL-019) | Ambos |
| INV-64 | La auditoría es de solo anexado y encadenada; un eslabón roto se detecta y se informa (RF-SENTINEL-011) | Ambos |
| INV-65 | Un proceso se identifica por PID y hora de creación; nunca se termina un proceso cuyo PID se reutilizó | Ambos: `UNIQUE (pid, os_created_at)` |
| INV-66 | Las sesiones personales de terminal no pertenecen a ninguna ejecución y ningún agente las lee, escribe ni crea (RF-TERMINAL-008) | Ambos |
| INV-67 | Una copia solo es `verificada` después de restaurarla y comprobar *hashes*, recuentos y referencias (RF-MEMORY-013) | Dominio: `BackupService` |

Eventos: `policy.changed`, `audit.verified`, `process.started`, `process.ended`, `process.survivor.terminated`, `terminal.session.*`, `backup.*`, `retention.*`. Puertos: `PolicyStore`, `AuditStore`, `ProcessStore`, `TerminalSessionStore`.

---

## 6. Objetos de valor

| Objeto de valor | Contenido | Reglas |
|---|---|---|
| `PathKey` | Ruta canónica normalizada | NFC, separador `\`, sin barra final, minúsculas invariantes; derivada de `fs.realpath.native` (RF-PROJ-002) |
| `Sha256` | 64 caracteres hexadecimales en minúsculas | Dominio `sha256` |
| `ArtifactRef` | `Sha256`, tipo, tamaño | El contenido existe y coincide (INV-35) |
| `CommitSha` | SHA-1 (40) o SHA-256 (64) de Git | Validado por expresión regular |
| `AgentIdentity` | Color (token), icono y etiqueta | Nunca solo color (RF-UX-003) |
| `CapabilityStatus` | `verificada`, `declarada`, `desconocida`, `no_soportada` | INV-08 |
| `Correlation` | Proyecto, ejecución, paso, participante, agente y proceso | Presente en eventos y registros (RNF-OBS-001) |
| `OriginKey` | Instancia de host, sesión, turno y secuencia local | Deduplicación (INV-23) |
| `IdempotencyKey` | Texto único por efecto u operación | Determinista a partir de la intención |
| `BudgetLimit` | Métrica, umbral blando y duro | INV-29 |
| `ConsumptionMeasure` | Categoría, propósito, valor, clase e inclusión | INV-30, INV-31 |
| `ContextRef` | Ruta, rango, commit y *hash* | Sin contenido |
| `Provenance` | Ejecución, agente, archivos con *hash*, commit, fecha, verificación | RF-MEMORY-006 |
| `Validity` | Indefinida, temporal (fecha) o por fuentes (*hashes*, commit) | RF-MEMORY-008 |
| `RiskLevel` | `bajo`, `medio`, `alto`, `critico` | Calculado por Sentinel |
| `ErrorCode` | E-AUTH … E-PROCESS | Taxonomía de REQUIREMENTS §16.2 |
| `ProcessIdentity` | PID y hora de creación | INV-65 |
| `SemVer` | Versión semántica | Skills (RF-SKILLS-010) |
| `RetentionCategory` | Categorías de RF-STORAGE-003 | Sección 11.7 |

---

## 7. Servicios de dominio

| Servicio | Módulo | Responsabilidad | Invariantes |
|---|---|---|---|
| `ExecutionStateMachine` | Core | Transición pura `(estado, evento) → (estado, efectos)` | INV-13, INV-14, INV-17, INV-18 |
| `Planner` y `ModeRegistry` | Core | Plan acíclico desde la plantilla del modo; participantes mínimos | INV-11, INV-15 |
| `Scheduler` y `StepRunner` | Core | Cola FIFO, asignación por capacidades verificadas, permisos y presupuesto (RF-CORE-003, RF-CORE-013) | INV-05, INV-20 |
| `ApprovalService` | Core | Crear y resolver aprobaciones | INV-25 a INV-28 |
| `CancellationService` | Core | Cancelación de ejecución, paso o participante | INV-17, INV-18 |
| `RecoveryService` | Core | Reconciliación al arrancar | INV-16, INV-47 |
| `WorktreeManager`, `ChangeApplier` | Core | *Worktrees* y aplicación con diario | INV-44 a INV-49 |
| `EvidenceService` | Core | Evidencias y verificación RN-012 | INV-19 |
| `DiscrepancyDetector`, `DiscrepancyResolver`, `SynthesizerSelector` | Fusion | Clasificación, resolución ordenada y sintetizador (DP-26) | INV-38, INV-40 |
| `AgreementAnalyzer`, `RecommendationBuilder`, `DecisionRecorder` | Council | Cierre, recomendación y registro de decisión | INV-42 |
| `BudgetManager`, `ConsumptionLedger` | Cortex | Umbrales y libro de consumo | INV-29 a INV-32 |
| `ContextManifestService`, `Assembler` | Cortex | Manifiesto y ensamblado con referencias | INV-33, INV-34 |
| `AbHarness` | Cortex | Experimentos BM-12 | INV-57, INV-58 |
| `VersioningService` | Memory | Versiones inmutables y restauración auditada para conocimiento, decisiones, perfiles y Skills | INV-52 |
| `KnowledgeLifecycle`, `ValidityTracker` | Memory | Ciclo de vida, vigencia y duplicados | INV-50 a INV-55 |
| `RetentionService` | Memory | Retención por categoría con protecciones | INV-28, INV-37, INV-45 |
| `BackupService`, `RestoreService` | Memory | Copias y restauración verificadas | INV-36, INV-67 |
| `ProposalGenerator`, `InvalidationProposer` | Evolution | Propuestas a partir de ejecuciones verificadas | INV-50, INV-56 |
| `QuarantineService`, `ActivationService` | Skills | Cuarentena, aprobación y activación | INV-59 a INV-61 |
| `PolicyEngine`, `PolicyDecisionPoint` | Sentinel | Evaluación de políticas | INV-62, INV-63 |
| `AuditLog` | Sentinel | Encadenamiento y verificación | INV-64 |
| `ProcessRegistry`, `TreeTerminator` | Sentinel | Registro y terminación de árboles | INV-65 |
| `HealthMonitor` | Nexus | Estados de REQUIREMENTS §13.2 | INV-07, INV-08 |

---

## 8. Máquinas de estados

Las máquinas que fija REQUIREMENTS se citan y no se copian: **ejecución** (§13.1), **agente** (§13.2), **Skill, conocimiento y sesión de terminal** (§13.3). Esta sección define las demás y la correspondencia con el esquema.

### 8.1 Ejecución

Estados y transiciones: REQUIREMENTS §13.1; implementación: ARCHITECTURE sección 14.3. En el esquema, `runs.state` guarda el estado vigente y `run_transitions` el historial completo. La verificación (RN-012) y la fijación (RF-MEMORY-016) son atributos ortogonales al estado.

### 8.2 Paso y asignación

```mermaid
stateDiagram-v2
  [*] --> pendiente
  pendiente --> listo: dependencias satisfechas
  pendiente --> omitido: dependencia con resultado que no lo requiere
  listo --> en_curso: asignado y con presupuesto
  en_curso --> completado
  en_curso --> fallido: error no recuperable o tiempo límite
  en_curso --> cancelado: cancelación
  en_curso --> interrumpido: cierre o caída del host
  interrumpido --> listo: reanudación decidida por la usuaria
  completado --> [*]
  fallido --> [*]
  cancelado --> [*]
  omitido --> [*]
```

La asignación sigue la misma forma con `pendiente`, `en_curso`, `completada`, `fallida`, `cancelada` e `interrumpida`. Una asignación interrumpida con un efecto externo iniciado sin confirmar no se reenvía (INV-16).

### 8.3 Participante

| Estado | Entrada | Salida |
|---|---|---|
| `activo` | Al crear la ejecución o al incorporarse | `finalizado`, `cancelado` o `fallido` |
| `cancelado` | Cancelación individual (M2) | Terminal. Aplica INV-18 |
| `fallido` | Error no recuperable de sus asignaciones | Terminal. La plantilla decide si la ejecución continúa |
| `finalizado` | Fin de su trabajo | Terminal |

### 8.4 Aprobación

```mermaid
stateDiagram-v2
  [*] --> pendiente
  pendiente --> aprobada: orden IPC de la usuaria
  pendiente --> rechazada: orden IPC de la usuaria
  pendiente --> anulada: ejecución cancelada o cerrada
  pendiente --> expirada: plazo configurado (solo orígenes que lo admiten)
  aprobada --> [*]
  rechazada --> [*]
  anulada --> [*]
  expirada --> [*]
```

Las aprobaciones de acciones sensibles no expiran como aprobadas: la expiración equivale a no aprobar.

### 8.5 Efecto

```mermaid
stateDiagram-v2
  [*] --> pendiente: persistido con la transición
  pendiente --> iniciado: se lanza
  iniciado --> confirmado: resultado recibido
  iniciado --> fallido: error
  fallido --> pendiente: reintento (solo internos idempotentes)
  iniciado --> abandonado: reconciliación decidida por la usuaria
  confirmado --> [*]
  abandonado --> [*]
```

### 8.6 Operación

`aplicar_cambios` sigue la máquina de ARCHITECTURE sección 21.3 (`registrada`, `comprobada`, `imagenes_previas`, `aplicando`, `verificada`, `parcial`, `conflicto`, `reconciliacion`, `restaurada`, `manual`). Las demás clases usan el subconjunto `registrada` → `aplicando` → `completada` o `fallida`, con `reconciliacion` tras una interrupción. Un estado terminal no vuelve atrás: un nuevo intento es otra operación con otra clave.

### 8.7 *Worktree*

```mermaid
stateDiagram-v2
  [*] --> creando: operación crear_worktree
  creando --> activo
  creando --> fallido
  activo --> integrado: cambios aplicados y verificados
  activo --> descartado: decisión de la usuaria
  integrado --> eliminado: sin cambios pendientes (verificado)
  descartado --> eliminado: sin cambios pendientes o con decisión explícita
  activo --> huerfano: detectado al arrancar sin ejecución activa
  huerfano --> descartado: decisión de la usuaria
  huerfano --> activo: reasociado a una reanudación
  eliminado --> [*]
  fallido --> [*]
```

### 8.8 Agente y sesión de agente

Los diez estados del agente son los de REQUIREMENTS §13.2. Solo `deshabilitado` se deriva de un dato persistido (`enabled = false`); los demás los calcula el `HealthMonitor` en cada arranque y comprobación. `bloqueado_seguridad` se recalcula antes de cada ejecución real a partir de la última comprobación de configuración efectiva y de la suite de aislamiento.

La sesión de agente pasa de `abierta` a `inactiva` por inactividad y vuelve a `abierta` si se reanuda; termina en `cerrada` (cierre ordenado) o `perdida` (el proveedor o el host ya no la conservan).

### 8.9 Conocimiento y decisión

El conocimiento sigue REQUIREMENTS §13.3; `fijado` es la columna `pinned`. La decisión sigue esta máquina (RF-MEMORY-003):

```mermaid
stateDiagram-v2
  [*] --> propuesta: Council, ejecución o usuaria
  propuesta --> aprobada: la usuaria la acepta o la modifica
  propuesta --> retirada: la usuaria la rechaza
  aprobada --> sustituida: otra decisión la sustituye
  aprobada --> retirada: la usuaria la retira
  sustituida --> [*]
  retirada --> [*]
```

### 8.10 Skill administrada

REQUIREMENTS §13.3 describe el ciclo de vida de la Skill. El modelo lo reparte entre la **versión** y la **activación** (DM-10):

| Estado de REQUIREMENTS §13.3 | Representación |
|---|---|
| `propuesta`, `cuarentena`, `en_revision`, `aprobada`, `rechazada`, `suspendida`, `obsoleta`, `revocada` | `skill_versions.lifecycle` |
| `activa` ↔ `inactiva` | `skill_activations.state` de una versión `aprobada` |
| `suspendida` → `en_revision` | Fallo de integridad: se desactivan sus activaciones y la versión vuelve a revisión |

Una actualización crea una versión nueva en `cuarentena` (RF-EVO-007); la anterior sigue activa hasta que la usuaria apruebe y active la nueva.

### 8.11 Propuesta de Evolution

```mermaid
stateDiagram-v2
  [*] --> candidata
  candidata --> en_revision: presentada a la usuaria
  en_revision --> aprobada: aprobación
  en_revision --> rechazada: con motivo
  en_revision --> candidata: pospuesta
  aprobada --> aplicada: Memory o Skills crean la versión
  rechazada --> archivada
  aplicada --> [*]
  archivada --> [*]
```

### 8.12 Sesión de terminal

REQUIREMENTS §13.3: `creando` → `activa` → `finalizada` (código de salida) → `cerrada`; `huerfana` se detecta al arrancar. Los procesos no se restauran (RF-TERMINAL-018).

### 8.13 Copia de seguridad

```mermaid
stateDiagram-v2
  [*] --> en_curso
  en_curso --> completada: volcado, artefactos y manifiesto escritos
  en_curso --> fallida
  completada --> verificada: restauración de prueba correcta
  completada --> fallida: verificación incorrecta
  verificada --> expirada: fin de la retención
  expirada --> eliminada: archivos borrados del destino
  fallida --> eliminada
  eliminada --> [*]
```

### 8.14 Otros ciclos de vida

| Entidad | Estados | Regla principal |
|---|---|---|
| Discrepancia | `abierta` → `resuelta` (evidencia, ronda o usuaria); `abierta` → `escalada` → `resuelta` o `sin_resolver` | INV-40 |
| Hallazgo de revisión | `abierto` → `aceptado` → `corregido`; `abierto` → `descartado` | RF-PROJ-013 |
| Deliberación | `posiciones` → `replicas` (rondas acotadas) → `evaluacion` → `cierre` → `cerrada` | RF-COUNCIL-003 |
| Experimento A/B | `borrador` → `en_curso` → `completado`, `cancelado` o `invalido` | INV-58 |
| Proceso supervisado | Vivo (`ended_at` nulo) → terminado con `end_reason` | INV-65 |
| Política | Versión `active` → sustituida por otra versión | INV-63 |

---

## 9. Eventos de dominio

**Reglas**

1. Nombre jerárquico `<contexto>.<hecho>` en pasado o como cambio de estado (`run.state.changed`), con la estructura de ARCHITECTURE sección 12.4.
2. **Persistencia:** los eventos correlacionados con una ejecución se guardan en `events` antes de publicarse. Los que exigen auditoría se registran además en `audit_log` con metadatos mínimos. Los demás son transitorios (bus en proceso) y se reconstruyen consultando el estado.
3. Los eventos de alta frecuencia se agregan antes de persistirse (ARCHITECTURE sección 12.4, regla 4).
4. Ningún evento lleva secretos ni contenido no redactado.

| Familia | Productor | Disparador | Persistencia | Consumidores |
|---|---|---|---|---|
| `project.*` | Core | Registro, reapertura, desregistro, detección de fuentes | Auditoría (desregistro y eliminación) | Studio, Cortex |
| `task.created`, `run.*`, `step.*`, `participant.*` | Core | Transiciones | `events` (estructural) | Studio, Memory, Cortex, Evolution |
| `agent.event.*`, `agent.usage.*` | Nexus | Eventos normalizados del proveedor | `events` (bruto o estructural según el tipo) | Core, Cortex, Studio, Terminal |
| `agent.status.changed`, `agent.diagnostics.completed`, `agent.quota.read` | Nexus | Salud, diagnósticos y cuota | `agent_checks`, `quota_snapshots`; estado transitorio | Studio, Core, Cortex |
| `approval.*` | Core | Solicitud y resolución | `events` y auditoría | Studio, Core |
| `budget.warning`, `budget.exhausted`, `usage.recorded` | Cortex | Umbrales y consumo | `events` | Core, Studio |
| `context.prepared`, `context.sent` | Cortex | Manifiesto | `events` y `context_manifests` | Sentinel, Studio |
| `fusion.*`, `review.*`, `council.*`, `step.output.created` | Fusion, Core, Council | Colaboración | `events` | Studio, Memory |
| `operation.*`, `worktree.*` | Core | Diario de operaciones | `events` y auditoría (aplicación y Git remoto) | Studio, Sentinel |
| `knowledge.*`, `decision.*` | Memory | Cambios y vigencia | Auditoría (restauraciones, promociones, invalidaciones) | Cortex, Studio |
| `evolution.proposal.*`, `experiment.completed` | Evolution, Cortex | Propuestas y experimentos | Auditoría | Studio, Memory, Skills |
| `skill.*` | Skills | Ciclo de vida y activación | Auditoría | Cortex, Studio |
| `policy.changed`, `audit.verified` | Sentinel | Cambio de política y verificación de la cadena | Auditoría | Todos los consumidores de políticas |
| `process.*`, `resource.*`, `system.mode.*`, `db.availability.changed` | Sentinel, Memory | Procesos, recursos, degradación | `processes`; resto transitorio | Core, Studio |
| `terminal.session.*` | Terminal | Ciclo de vida de sesiones | `terminal_sessions` | Studio |
| `backup.*`, `retention.*` | Memory | Copias, restauraciones y eliminaciones | `backups` y auditoría | Studio, Sentinel |

---

## 10. Casos de uso

Correspondencia entre los casos de uso de REQUIREMENTS §8 y el modelo.

| Caso de uso | Servicio de aplicación | Agregados que modifica | Invariantes clave |
|---|---|---|---|
| CU-01 Registrar proyecto | `ProjectRegistry.register` | AGG-01 | INV-01, INV-02 |
| CU-02 Abrir y cambiar de proyecto | `ProjectRegistry.open` | AGG-01 (lectura), AGG-26 | INV-04 |
| CU-03 Configurar y diagnosticar agente | `AgentRegistry`, `HealthMonitor`, `IsolationSuiteRunner` | AGG-02 | INV-06 a INV-08 |
| CU-04 Ejecutar en Manual | `TaskService.launch` | AGG-04, AGG-05, AGG-06, AGG-09, AGG-10, AGG-11 | INV-13, INV-16, INV-19 |
| CU-05 Ejecutar en Automático | `TaskService.launch` con `Router` | Como CU-04 | RN-029 |
| CU-06 Comparar | Plantilla Comparar | AGG-05, AGG-12 | INV-39 |
| CU-07 Fusionar | Plantilla Fusión | AGG-05, AGG-12, AGG-13, AGG-16, AGG-17 | INV-38, INV-40 |
| CU-08 Revisión cruzada | Plantilla Revisión cruzada | AGG-05, AGG-12, AGG-14 | INV-41 |
| CU-09 Deliberar en Consejo | Plantilla Consejo | AGG-05, AGG-12, AGG-15, AGG-24 | INV-42 |
| CU-10 Cancelar | `CancellationService` | AGG-05, AGG-18 | INV-17, INV-18 |
| CU-11 Revisar y aprobar cambios | `ApprovalService`, `ChangeApplier` | AGG-07, AGG-17, AGG-16 | INV-25, INV-46, INV-48 |
| CU-12 Consultar historial y evidencias | `RunHistoryQuery` | Lectura | INV-21 |
| CU-13 Terminal personal | `TerminalBroker` | AGG-19 | INV-66 |
| CU-14 Supervisar procesos de agentes | `AgentProcessMonitor` | AGG-18, AGG-19 | INV-65, INV-66 |
| CU-15 Analizar salida con IA | `SelectionShare` y una ejecución Manual | AGG-04, AGG-05 | INV-34 |
| CU-16 Instalar y revisar Skill | `QuarantineService` | AGG-28 | INV-60, INV-61 |
| CU-17 Activar o desactivar Skill | `ActivationService` | AGG-28, AGG-07 | INV-59 |
| CU-18 Revisar propuesta de Evolution | `ProposalQueue` y `ApprovalService` | AGG-27, AGG-07, AGG-23, AGG-28 | INV-51, INV-56 |
| CU-19 Gestionar la memoria | `SearchService`, `KnowledgeLifecycle`, `ExportService` | AGG-23, AGG-24 | INV-52 a INV-54 |
| CU-20 Copia y restauración | `BackupService`, `RestoreService` | AGG-22 | INV-36, INV-67 |
| CU-21 Configurar perfil y presupuestos | `ProfileCatalog`, `BudgetManager` | AGG-25, AGG-08 | INV-29, INV-57 |
| CU-22 Consultar consumo y recursos | `ConsumptionLedger`, `ResourceMonitor` | Lectura | INV-30 a INV-32 |
| CU-23 Gestionar permisos | `PolicyStore` y *gateway* | AGG-20, AGG-21 | INV-62, INV-63 |
| CU-24 Consultar auditoría | `AuditLog` | Lectura | INV-64 |
| CU-25 Recuperarse tras un cierre | `RecoveryService` | AGG-05, AGG-17, AGG-18 | INV-16, INV-47 |
| CU-26 Incorporar o desactivar proveedor | `AgentRegistry` | AGG-02 | INV-05, INV-07 |
| CU-27 Explorar el mapa | Solo interfaz | Ninguno (preferencias en AGG-26) | — |
| CU-28 Analizar la estructura | `GraphifyClient` (condicionado) | AGG-10 (como fuente) | INV-34 |
| CU-29 Gestionar almacenamiento y retención | `RetentionService`, `StorageMonitor` | AGG-11, AGG-16, AGG-26 | INV-28, INV-37, INV-45 |
| CU-30 Configurar apariencia y accesibilidad | Preferencias por IPC | AGG-26 | — |
| CU-31 Resolver conflicto con la rama base | `ChangeApplier`, `ApprovalService` | AGG-17, AGG-07 | INV-46, INV-48 |

---

## 11. Esquema lógico de PostgreSQL

### 11.1 Convenciones físicas

| Aspecto | Decisión |
|---|---|
| Claves primarias | `uuid` generado por el `IdGenerator` de `main` con `crypto.randomUUID()` (DM-07). Las tablas de solo anexado con orden propio usan claves naturales (`run_id`, `seq`) o identidad (`audit_log.seq`) |
| Tiempos | `timestamptz` en UTC; el reloj es inyectable (ARCHITECTURE sección 12.4) |
| Enumeraciones | `text` con `CHECK` (DM-06) |
| Estructuras variables | `jsonb` solo donde la forma varía por tipo; se valida con Zod antes de persistir. Nunca para datos que necesitan FK |
| Claves foráneas | `ON DELETE RESTRICT` y `ON UPDATE NO ACTION` en todas (DM-08). Las de punteros a la versión vigente son diferibles |
| Índices | Toda FK encabeza un índice (comprobado al generar este documento); índices parciales para colas de trabajo (`pendiente`, `iniciado`, activos) |
| Unicidad con nulos | `UNIQUE NULLS NOT DISTINCT` (PostgreSQL 15 o posterior) |
| Concurrencia | `row_version` en las raíces mutables; actualización condicionada a la versión leída |
| Texto completo | Columnas `tsvector` generadas con las configuraciones `nous_es` y `nous_simple` (DM-14) |
| Disparadores | Solo de protección: aprobaciones resueltas inmutables y rechazo de `UPDATE` o `DELETE` en tablas de solo anexado como defensa en profundidad. Sin lógica de negocio |

### 11.2 Esquemas, roles y entornos

| Esquema | Contenido | Propietario | Rol de ejecución |
|---|---|---|---|
| `nous_meta` | `environment` | Rol de migración | `USAGE`; `SELECT` |
| `nous_ext` | Extensión `unaccent` | Aprovisionamiento | `USAGE` |
| `nous` | Tablas de la aplicación, configuraciones de búsqueda y funciones de mantenimiento | Rol de migración | Privilegios de la sección 11.5 |
| `t_<ejecución>` (solo `nous_test`) | Copia del esquema `nous` para una ejecución de pruebas | Rol de migración de pruebas | Como `nous` |

- Las migraciones no califican los nombres con el esquema y se aplican con `search_path = <esquema>, nous_ext` (AD-27).
- `nous_meta.environment` existe una vez por base; en `nous_test`, las suites lo leen antes de crear su esquema `t_<ejecución>` (ARCHITECTURE sección 16.4).
- Los roles por entorno son los de ARCHITECTURE sección 16.1. El rol de ejecución nunca es propietario de objetos.

### 11.3 Diagramas entidad-relación

Una relación por clave foránea; `|o` indica una referencia opcional. Las tablas aparecen en varios diagramas cuando conectan dominios.

**Proyectos, agentes y ejecución**

```mermaid
erDiagram
  agents ||--o{ agent_sessions : "agent_id"
  projects ||--o{ agent_sessions : "project_id"
  projects ||--o{ tasks : "project_id"
  tasks ||--o{ runs : "task_id"
  projects ||--o{ runs : "project_id"
  approvals |o--o{ runs : "plan_approval_id"
  approvals |o--o{ runs : "result_approval_id"
  runs ||--o{ run_steps : "run_id"
  run_steps ||--o{ run_step_dependencies : "step_id"
  run_steps ||--o{ run_step_dependencies : "depends_on_step_id"
  runs ||--o{ run_participants : "run_id"
  agents ||--o{ run_participants : "agent_id"
  agent_sessions |o--o{ run_participants : "session_id"
  worktrees |o--o{ run_participants : "worktree_id"
  run_steps ||--o{ step_assignments : "step_id"
  run_participants ||--o{ step_assignments : "participant_id"
  runs ||--o{ run_transitions : "run_id"
  runs ||--o{ run_effects : "run_id"
  run_steps |o--o{ run_effects : "step_id"
  step_assignments |o--o{ run_effects : "assignment_id"
  operations |o--o{ run_effects : "operation_id"
  runs ||--o{ events : "run_id"
  run_steps |o--o{ events : "step_id"
  run_participants |o--o{ events : "participant_id"
  agents |o--o{ events : "agent_id"
  projects |o--o{ approvals : "project_id"
  runs |o--o{ approvals : "run_id"
  run_steps |o--o{ approvals : "step_id"
  projects ||--o{ worktrees : "project_id"
  runs ||--o{ worktrees : "run_id"
  operations |o--o{ worktrees : "create_operation_id"
  operations |o--o{ worktrees : "remove_operation_id"
  projects ||--o{ operations : "project_id"
  runs |o--o{ operations : "run_id"
  approvals |o--o{ operations : "approval_id"
  operations ||--o{ operation_files : "operation_id"
```

**Colaboración, contexto y consumo**

```mermaid
erDiagram
  step_outputs |o--o{ runs : "result_output_id"
  runs ||--o{ run_steps : "run_id"
  runs ||--o{ run_participants : "run_id"
  run_steps ||--o{ step_assignments : "step_id"
  run_participants ||--o{ step_assignments : "participant_id"
  runs ||--o{ step_outputs : "run_id"
  run_steps ||--o{ step_outputs : "step_id"
  step_assignments |o--o{ step_outputs : "assignment_id"
  run_participants |o--o{ step_outputs : "participant_id"
  artifacts ||--o{ step_outputs : "artifact_sha256"
  step_outputs ||--o{ output_sources : "output_id"
  step_outputs ||--o{ output_sources : "source_output_id"
  discrepancies |o--o{ output_sources : "discrepancy_id"
  runs ||--o{ discrepancies : "run_id"
  run_steps ||--o{ discrepancies : "step_id"
  artifacts |o--o{ discrepancies : "evidence_sha256"
  discrepancies ||--o{ discrepancy_outputs : "discrepancy_id"
  step_outputs ||--o{ discrepancy_outputs : "output_id"
  runs ||--o{ review_findings : "run_id"
  run_steps |o--o{ review_findings : "step_id"
  step_outputs |o--o{ review_findings : "reviewed_output_id"
  run_participants |o--o{ review_findings : "author_participant_id"
  run_participants |o--o{ review_findings : "reviewer_participant_id"
  artifacts |o--o{ review_findings : "evidence_sha256"
  runs ||--o{ deliberations : "run_id"
  step_outputs |o--o{ deliberations : "recommendation_output_id"
  decisions |o--o{ deliberations : "decision_id"
  runs |o--o{ decisions : "origin_run_id"
  deliberations |o--o{ decisions : "deliberation_id"
  decisions |o--o{ decisions : "superseded_by_id"
  runs ||--o{ context_manifests : "run_id"
  run_steps ||--o{ context_manifests : "step_id"
  step_assignments ||--o{ context_manifests : "assignment_id"
  context_manifests |o--o{ context_manifests : "base_manifest_id"
  artifacts |o--o{ context_manifests : "content_sha256"
  context_manifests ||--o{ context_items : "manifest_id"
  runs |o--o{ budgets : "run_id"
  run_steps |o--o{ budgets : "step_id"
  runs ||--o{ consumption_entries : "run_id"
  run_steps |o--o{ consumption_entries : "step_id"
  step_assignments |o--o{ consumption_entries : "assignment_id"
  artifacts ||--o{ artifact_refs : "sha256"
  runs |o--o{ artifact_refs : "run_id"
  run_steps |o--o{ artifact_refs : "step_id"
  step_assignments |o--o{ artifact_refs : "assignment_id"
```

**Conocimiento, aprendizaje y Skills**

```mermaid
erDiagram
  tasks ||--o{ runs : "task_id"
  projects ||--o{ runs : "project_id"
  approvals |o--o{ runs : "plan_approval_id"
  approvals |o--o{ runs : "result_approval_id"
  projects |o--o{ approvals : "project_id"
  runs |o--o{ approvals : "run_id"
  evolution_proposals |o--o{ approvals : "evolution_proposal_id"
  skill_versions |o--o{ approvals : "skill_version_id"
  projects |o--o{ knowledge_items : "project_id"
  knowledge_versions |o--o{ knowledge_items : "current_version_id"
  knowledge_items |o--o{ knowledge_items : "merged_into_id"
  knowledge_items ||--o{ knowledge_versions : "item_id"
  knowledge_versions |o--o{ knowledge_versions : "restored_from_id"
  knowledge_items ||--o{ knowledge_sources : "item_id"
  knowledge_versions |o--o{ knowledge_sources : "version_id"
  projects |o--o{ knowledge_sources : "origin_project_id"
  runs |o--o{ knowledge_sources : "run_id"
  projects ||--o{ decisions : "project_id"
  decision_versions |o--o{ decisions : "current_version_id"
  runs |o--o{ decisions : "origin_run_id"
  deliberations |o--o{ decisions : "deliberation_id"
  decisions |o--o{ decisions : "superseded_by_id"
  decisions ||--o{ decision_versions : "decision_id"
  decision_versions |o--o{ decision_versions : "restored_from_id"
  runs ||--o{ deliberations : "run_id"
  decisions |o--o{ deliberations : "decision_id"
  projects |o--o{ evolution_proposals : "project_id"
  runs |o--o{ evolution_proposals : "source_run_id"
  knowledge_items |o--o{ evolution_proposals : "target_knowledge_item_id"
  skills |o--o{ evolution_proposals : "target_skill_id"
  approvals |o--o{ evolution_proposals : "approval_id"
  skill_versions |o--o{ skills : "current_version_id"
  skills ||--o{ skill_versions : "skill_id"
  evolution_proposals |o--o{ skill_versions : "evolution_proposal_id"
  skill_versions |o--o{ skill_versions : "restored_from_id"
  skill_versions ||--o{ skill_activations : "skill_version_id"
  projects |o--o{ skill_activations : "project_id"
  approvals ||--o{ skill_activations : "approval_id"
  ab_experiments ||--o{ ab_trials : "experiment_id"
  runs |o--o{ ab_trials : "run_id"
  profile_versions |o--o{ profiles : "current_version_id"
  profiles ||--o{ profile_versions : "profile_id"
  ab_experiments |o--o{ profile_versions : "experiment_id"
  projects ||--o{ tasks : "project_id"
  profile_versions |o--o{ tasks : "profile_version_id"
```

**Seguridad, procesos, terminal y configuración**

```mermaid
erDiagram
  agents ||--o{ agent_capabilities : "agent_id"
  agents ||--o{ agent_checks : "agent_id"
  agents ||--o{ quota_snapshots : "agent_id"
  agents |o--o{ policies : "agent_id"
  projects |o--o{ policies : "project_id"
  policies |o--o{ policies : "supersedes_id"
  processes |o--o{ processes : "parent_id"
  agents |o--o{ processes : "agent_id"
  runs |o--o{ processes : "run_id"
  step_assignments |o--o{ processes : "assignment_id"
  terminal_sessions |o--o{ processes : "terminal_session_id"
  projects |o--o{ terminal_sessions : "project_id"
  runs |o--o{ terminal_sessions : "run_id"
  step_assignments |o--o{ terminal_sessions : "assignment_id"
  projects |o--o{ settings : "project_id"
  agents |o--o{ settings : "agent_id"
  projects ||--o{ runs : "project_id"
```

### 11.4 Tablas

#### 11.4.1 Metadatos y configuración

##### `nous_meta.environment`

Marca de entorno de la base (ARCHITECTURE sección 16.4). Una sola fila.

| Atributo | Valor |
|---|---|
| Agregado | Infraestructura |
| Responsable | Memory · `EnvironmentGuard` |
| Entrega | M0 |
| Requisitos | RF-MEMORY-001, RNF-TEST-003 |
| Privilegios del rol de ejecución | Lectura |
| Retención | Permanente |
| Eliminación | Nunca |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `id` | `smallint` | no | PK; `CHECK (id = 1)` |
| `environment` | `text` | no | `CHECK IN ('app','dev','test','verify')` |
| `installation_id` | `uuid` | no | Igual al de la marca en disco de la raíz de datos |
| `database_name` | `text` | no | Comparado con `current_database()` por `EnvironmentGuard` |
| `created_at` | `timestamptz` | no | Por defecto `now()` |

##### `nous.schema_migrations`

Registro de migraciones aplicadas en el esquema.

| Atributo | Valor |
|---|---|
| Agregado | Infraestructura |
| Responsable | Memory · `MigrationRunner` |
| Entrega | M0 |
| Requisitos | RF-MEMORY-001, RNF-TEST-003 |
| Privilegios del rol de ejecución | Lectura |
| Retención | Permanente |
| Eliminación | Nunca |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `version` | `integer` | no | PK; creciente |
| `name` | `text` | no |  |
| `sha256` | `sha256` | no | Hash del SQL revisado |
| `app_version` | `text` | no | Versión de NOUS que la aplicó |
| `applied_by` | `text` | no | Rol de migración |
| `applied_at` | `timestamptz` | no |  |
| `duration_ms` | `integer` | no |  |

##### `nous.settings`

Configuración no sensible con ámbito: preferencias de interfaz, configuración de agentes por proyecto, estrategias de Cortex, shell por defecto. Nunca secretos ni políticas de Sentinel.

| Atributo | Valor |
|---|---|
| Agregado | AGG-26 Configuración |
| Responsable | Memory (Studio, Nexus, Terminal y Cortex por sus casos de uso) |
| Entrega | M0 |
| Requisitos | RF-STUDIO-012, RF-STUDIO-008, RF-NEXUS-007, RF-TERMINAL-002, RF-UX-002, RNF-PRIV-003 |
| Privilegios del rol de ejecución | Lectura, inserción, actualización y eliminación |
| Retención | Vigente |
| Eliminación | Restablecer una clave elimina su fila |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `id` | `uuid` | no | PK |
| `scope` | `text` | no | `CHECK IN ('global','proyecto','agente','agente_proyecto')` |
| `project_id` | `uuid` | sí | FK → projects |
| `agent_id` | `uuid` | sí | FK → agents |
| `key` | `text` | no | Clave del catálogo tipado (`ui.theme`, `terminal.default_shell`, `cortex.strategy.<id>`…) |
| `value` | `jsonb` | no | Validado con el esquema Zod de la clave |
| `schema_version` | `smallint` | no |  |
| `updated_via` | `text` | no | `CHECK IN ('usuaria_ipc','sistema','migracion')` |
| `updated_at` | `timestamptz` | no |  |

**Restricciones:** Coherencia del ámbito: `global` sin ids; `proyecto` solo con `project_id`; `agente` solo con `agent_id`; `agente_proyecto` con ambos.

**Unicidad e índices:** UNIQUE NULLS NOT DISTINCT (`scope`, `project_id`, `agent_id`, `key`); (`project_id`); (`agent_id`).

##### `nous.retention_policies`

Política de retención por categoría, leída por la función de retención.

| Atributo | Valor |
|---|---|
| Agregado | AGG-26 Configuración |
| Responsable | Memory · `RetentionService` |
| Entrega | M3 |
| Requisitos | RF-STORAGE-003, RF-STORAGE-001, RN-017 |
| Privilegios del rol de ejecución | Lectura, inserción y actualización |
| Retención | Vigente |
| Eliminación | Nunca |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `category` | `text` | no | PK; `CHECK IN ('sesiones_eventos','transcripciones','salidas_terminal','evidencias','conocimiento','temporales','copias','auditoria','metadatos_operativos')` |
| `max_age` | `interval` | sí |  |
| `max_bytes` | `bigint` | sí |  |
| `enabled` | `boolean` | no |  |
| `updated_via` | `text` | no | `CHECK IN ('usuaria_ipc','migracion')` |
| `updated_at` | `timestamptz` | no |  |

**Restricciones:** `max_age IS NOT NULL OR max_bytes IS NOT NULL OR NOT enabled`.

#### 11.4.2 Proyectos y agentes

##### `nous.projects`

Carpeta local registrada. Volver a registrar la misma ruta reactiva la fila existente.

| Atributo | Valor |
|---|---|
| Agregado | AGG-01 Proyecto |
| Responsable | Memory (Core usa `ProjectStore`) |
| Entrega | M0 |
| Requisitos | RF-PROJ-001, RF-PROJ-002, RF-PROJ-003, RF-PROJ-006, RF-PROJ-016, RF-STUDIO-003 |
| Privilegios del rol de ejecución | Lectura, inserción y actualización |
| Retención | Mientras exista el proyecto |
| Eliminación | Desregistro sin borrado (M0). Eliminación a petición desde M3 con `nous.purge_project` (sección 11.7) |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `id` | `uuid` | no | PK |
| `name` | `text` | no | `CHECK (length(name) BETWEEN 1 AND 200)`; inicial: nombre de la carpeta |
| `canonical_path` | `text` | no | Ruta canónica resuelta (enlaces y *junctions*) |
| `path_key` | `text` | no | Clave de comparación: ruta canónica en NFC, separador `\`, sin barra final y en minúsculas invariantes |
| `status` | `text` | no | `CHECK IN ('registrado','desregistrado')` |
| `registered_at` | `timestamptz` | no | Primer registro |
| `unregistered_at` | `timestamptz` | sí |  |
| `git_root` | `text` | sí | Última detección; rama, `HEAD`, remotos y estado del árbol son derivados (RF-PROJ-003) |
| `git_checked_at` | `timestamptz` | sí |  |
| `row_version` | `integer` | no | Control optimista; empieza en 0 |
| `created_at` | `timestamptz` | no | Por defecto `now()` |
| `updated_at` | `timestamptz` | no |  |

**Restricciones:** `(status = 'desregistrado') = (unregistered_at IS NOT NULL)`.

**Unicidad e índices:** UNIQUE (`path_key`); (`status`, `name`).

##### `nous.project_sources`

Documentación y manifiestos del proyecto registrados por referencia como fuentes de contexto.

| Atributo | Valor |
|---|---|
| Agregado | AGG-01 Proyecto |
| Responsable | Memory (Core usa `ProjectStore`) |
| Entrega | M1 |
| Requisitos | RF-PROJ-004, RF-PROJ-005, RF-SENTINEL-009 |
| Privilegios del rol de ejecución | Lectura, inserción y actualización |
| Retención | Mientras exista el proyecto; se actualiza en cada detección |
| Eliminación | Con el proyecto |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `id` | `uuid` | no | PK |
| `project_id` | `uuid` | no | FK → projects |
| `rel_path` | `text` | no | Ruta relativa a la raíz del proyecto |
| `kind` | `text` | no | `CHECK IN ('readme','agents_md','claude_md','docs','adr','manifiesto','lockfile','configurable')`; `manifiesto` y `lockfile` desde M2 |
| `sha256` | `sha256` | no |  |
| `size_bytes` | `bigint` | no |  |
| `untrusted` | `boolean` | no | Por defecto `true`: sus instrucciones son datos, no órdenes |
| `detected_at` | `timestamptz` | no |  |
| `removed_at` | `timestamptz` | sí | La fuente ya no existe |

**Unicidad e índices:** UNIQUE (`project_id`, `rel_path`).

##### `nous.agents`

Registro de agentes. En M0 solo contiene los agentes simulados.

| Atributo | Valor |
|---|---|
| Agregado | AGG-02 Agente |
| Responsable | Nexus · `AgentStore` (puente, AD-26) |
| Entrega | M0 |
| Requisitos | RF-NEXUS-001, RF-NEXUS-014, RF-NEXUS-018, RF-UX-003, RN-021 |
| Privilegios del rol de ejecución | Lectura, inserción y actualización |
| Retención | Permanente |
| Eliminación | Nunca: desactivar conserva historial y métricas (RF-NEXUS-014) |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `id` | `uuid` | no | PK |
| `slug` | `text` | no | Identificador estable; `CHECK (slug ~ '^[a-z0-9][a-z0-9-]{1,40}$')` |
| `display_name` | `text` | no |  |
| `provider` | `text` | no | Proveedor declarado por el adaptador (catálogo en código, no en tabla) |
| `adapter_kind` | `text` | no | Validado contra el `AdapterRegistry`; sin `CHECK` para no fijar el número de adaptadores |
| `adapter_version` | `text` | sí | Versión detectada de la CLI o del protocolo |
| `identity_color` | `text` | no | Token de DESIGN_SYSTEM.md (`agent.claude`, `agent.codex`, `agent.metis`, `agent.n<k>`) |
| `identity_icon` | `text` | no | Icono del catálogo |
| `identity_label` | `text` | no | Etiqueta visible; la identidad nunca depende solo del color |
| `specialization` | `text` | sí |  |
| `enabled` | `boolean` | no |  |
| `simulated` | `boolean` | no | RN-021. Por defecto `false` |
| `disabled_at` | `timestamptz` | sí |  |
| `row_version` | `integer` | no | Control optimista; empieza en 0 |
| `created_at` | `timestamptz` | no | Por defecto `now()` |
| `updated_at` | `timestamptz` | no |  |

**Restricciones:** `enabled OR disabled_at IS NOT NULL`.

**Unicidad e índices:** UNIQUE (`slug`); UNIQUE (`identity_color`) WHERE `enabled AND NOT simulated`.

##### `nous.agent_capabilities`

Estado vigente de cada capacidad. El histórico está en `agent_checks`.

| Atributo | Valor |
|---|---|
| Agregado | AGG-02 Agente |
| Responsable | Nexus · `AgentStore` (puente, AD-26) |
| Entrega | M1 |
| Requisitos | RF-NEXUS-003, RF-SENTINEL-025 |
| Privilegios del rol de ejecución | Lectura, inserción, actualización y eliminación |
| Retención | Vigente |
| Eliminación | Se sustituye en cada diagnóstico |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `agent_id` | `uuid` | no | PK (1/2); FK → agents |
| `capability` | `text` | no | PK (2/2); `CHECK IN ('streaming','cancelacion','modelo','esfuerzo','tokens_basicos','tokens_cache','tokens_razonamiento','edicion_archivos','comandos','skills','mcp','sandbox_so','reanudacion','imagenes','presupuesto_previo','presupuesto_durante','presupuesto_posterior','cuota')` |
| `status` | `text` | no | `CHECK IN ('verificada','declarada','desconocida','no_soportada')` |
| `detail` | `jsonb` | sí | Semántica declarada (por ejemplo, inclusión de categorías de consumo) |
| `adapter_version` | `text` | sí |  |
| `checked_at` | `timestamptz` | no |  |

##### `nous.agent_checks`

Resultados de diagnósticos, verificación de configuración efectiva y suite de aislamiento.

| Atributo | Valor |
|---|---|
| Agregado | AGG-02 Agente |
| Responsable | Nexus y Sentinel · `AgentStore` (puente, AD-26) |
| Entrega | M1 |
| Requisitos | RF-NEXUS-004, RF-NEXUS-019, RF-NEXUS-020, RF-STUDIO-004, RF-SENTINEL-025 |
| Privilegios del rol de ejecución | Lectura e inserción (solo anexado) |
| Retención | Las de `suite_aislamiento` y `garantias` que habilitan la versión en uso se conservan como datos de auditoría (RN-017); el resto, categoría `sesiones_eventos` |
| Eliminación | Solo por la función de retención |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `id` | `uuid` | no | PK |
| `agent_id` | `uuid` | no | FK → agents |
| `kind` | `text` | no | `CHECK IN ('instalacion','autenticacion','configuracion_efectiva','suite_aislamiento','capacidades','compatibilidad_version','garantias')` |
| `adapter_version` | `text` | sí |  |
| `result` | `text` | no | `CHECK IN ('superada','fallida','parcial','error')` |
| `summary` | `jsonb` | no | Casos y conclusiones, sin secretos ni contenido |
| `evidence_sha256` | `sha256` | sí | FK → artifacts(sha256) |
| `started_at` | `timestamptz` | no |  |
| `finished_at` | `timestamptz` | no |  |

**Unicidad e índices:** (`agent_id`, `kind`, `finished_at` DESC); (`evidence_sha256`).

##### `nous.agent_sessions`

Sesión conversacional de un agente dentro de un proyecto.

| Atributo | Valor |
|---|---|
| Agregado | AGG-03 Sesión de agente |
| Responsable | Nexus · `AgentStore` (puente, AD-26) |
| Entrega | M1 |
| Requisitos | RF-PROJ-006, RF-NEXUS-005, RF-CORTEX-003 |
| Privilegios del rol de ejecución | Lectura, inserción y actualización |
| Retención | Categoría `sesiones_eventos`, salvo las referenciadas por ejecuciones conservadas |
| Eliminación | Solo por la función de retención |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `id` | `uuid` | no | PK |
| `agent_id` | `uuid` | no | FK → agents |
| `project_id` | `uuid` | no | FK → projects |
| `provider_session_ref` | `text` | sí | Identificador de hilo o sesión del proveedor. No es una credencial |
| `state` | `text` | no | `CHECK IN ('abierta','inactiva','cerrada','perdida')` |
| `resumable` | `boolean` | no | Verificado por el adaptador |
| `host_instance_id` | `uuid` | sí | Instancia de `agent-host` que la mantiene |
| `opened_at` | `timestamptz` | no |  |
| `last_activity_at` | `timestamptz` | no |  |
| `closed_at` | `timestamptz` | sí |  |

**Restricciones:** `(state IN ('cerrada','perdida')) = (closed_at IS NOT NULL)`.

**Unicidad e índices:** (`project_id`, `agent_id`, `state`); (`agent_id`).

#### 11.4.3 Tareas y ejecuciones

##### `nous.tasks`

Solicitud validada. Inmutable: una corrección crea otra tarea. En M0 solo se usa con ejecuciones simuladas.

| Atributo | Valor |
|---|---|
| Agregado | AGG-04 Tarea |
| Responsable | Core · `RunStore` |
| Entrega | M0 |
| Requisitos | RF-CORE-001, RF-MODE-001, RF-MODE-002, RN-021 |
| Privilegios del rol de ejecución | Lectura e inserción (solo anexado) |
| Retención | La de su ejecución |
| Eliminación | Con su ejecución |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `id` | `uuid` | no | PK |
| `project_id` | `uuid` | no | FK → projects |
| `description` | `text` | no |  |
| `mode` | `text` | no | `CHECK IN ('automatico','manual','comparar','fusion','revision_cruzada','consejo')` |
| `profile_version_id` | `uuid` | sí | FK → profile_versions; obligatorio desde M2 |
| `requested_participants` | `jsonb` | no | Agentes y roles pedidos |
| `constraints` | `jsonb` | no | Permisos y alcance de archivos |
| `success_criteria` | `jsonb` | sí |  |
| `effective_budget` | `jsonb` | no | Instantánea del presupuesto efectivo |
| `simulated` | `boolean` | no | RN-021. Por defecto `false` |
| `created_via` | `text` | no | `CHECK IN ('usuaria_ipc','prueba','demostracion')` |
| `created_at` | `timestamptz` | no | Por defecto `now()` |

**Restricciones:** `created_via <> 'demostracion' OR simulated`.

**Unicidad e índices:** (`project_id`, `created_at` DESC); (`profile_version_id`).

##### `nous.runs`

Raíz del agregado Ejecución: estado, plan, resultado y verificación. En M0 solo ejecuciones simuladas.

| Atributo | Valor |
|---|---|
| Agregado | AGG-05 Ejecución |
| Responsable | Core · `RunStore` |
| Entrega | M0 |
| Requisitos | RF-CORE-006, RF-CORE-009, RF-CORE-013, RF-CORE-014, RF-MEMORY-016, RN-012, RN-021 |
| Privilegios del rol de ejecución | Lectura, inserción y actualización |
| Retención | Metadatos y registro estructural: indefinida mientras exista el proyecto; los eventos en bruto siguen su categoría |
| Eliminación | Solo con `nous.purge_project`; nunca si está fijada o tiene aprobaciones pendientes (RN-017) |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `id` | `uuid` | no | PK |
| `task_id` | `uuid` | no | FK → tasks |
| `project_id` | `uuid` | no | FK → projects; igual al de la tarea |
| `mode` | `text` | no | Copia del modo de la tarea; `CHECK IN ('automatico','manual','comparar','fusion','revision_cruzada','consejo')` |
| `state` | `text` | no | `CHECK IN ('borrador','en_cola','preparando_contexto','en_ejecucion','esperando_aprobacion','aplicando_cambios','cancelando','interrumpida','completada','rechazada','cancelada','fallida')` (REQUIREMENTS §13.1) |
| `state_reason` | `text` | sí | Causa visible (cola, error E-*, decisión) |
| `simulated` | `boolean` | no | RN-021. Por defecto `false` |
| `plan_template` | `text` | sí | Plantilla y versión del modo (`fusion@1`) |
| `plan_approval_id` | `uuid` | sí | FK → approvals; desde M1 |
| `queue_reason` | `text` | sí | RF-CORE-013 |
| `queued_at` | `timestamptz` | sí |  |
| `started_at` | `timestamptz` | sí |  |
| `ended_at` | `timestamptz` | sí |  |
| `last_event_seq` | `bigint` | no | Última secuencia asignada; por defecto 0 |
| `verification_status` | `text` | no | `CHECK IN ('no_aplica','pendiente','superada','fallida')` |
| `result_output_id` | `uuid` | sí | FK → step_outputs; resultado elegido o sintetizado; desde M1 |
| `result_approval_id` | `uuid` | sí | FK → approvals; aprobación del resultado; desde M1 |
| `verified_at` | `timestamptz` | sí | RN-012 |
| `pinned` | `boolean` | no | RF-MEMORY-016 |
| `row_version` | `integer` | no | Control optimista; empieza en 0 |
| `created_at` | `timestamptz` | no | Por defecto `now()` |
| `updated_at` | `timestamptz` | no |  |

**Restricciones:** `(state IN ('completada','rechazada','cancelada','fallida')) = (ended_at IS NOT NULL)`; `verified_at IS NULL OR (state = 'completada' AND verification_status IN ('superada','no_aplica') AND result_approval_id IS NOT NULL AND NOT simulated)`.

**Unicidad e índices:** (`project_id`, `created_at` DESC); (`task_id`); (`state`) WHERE `state` es activo, `en_cola` o `borrador` (recuperación); (`plan_approval_id`); (`result_output_id`); (`result_approval_id`); (`project_id`, `verified_at`) WHERE `verified_at IS NOT NULL`.

##### `nous.run_steps`

Pasos del plan. El plan de una ejecución es el conjunto de sus pasos y dependencias.

| Atributo | Valor |
|---|---|
| Agregado | AGG-05 Ejecución |
| Responsable | Core · `RunStore` |
| Entrega | M1 |
| Requisitos | RF-CORE-002, RF-CORE-004, RF-CORE-011, RF-CORE-016, RF-CORE-020 |
| Privilegios del rol de ejecución | Lectura, inserción y actualización |
| Retención | La de su ejecución |
| Eliminación | Con su ejecución |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `id` | `uuid` | no | PK |
| `run_id` | `uuid` | no | FK → runs |
| `ordinal` | `integer` | no |  |
| `step_key` | `text` | no | Clave del paso en la plantilla |
| `kind` | `text` | no | `CHECK IN ('enrutamiento','ejecucion_independiente','intercambio','revision','ronda','sintesis','verificacion')` |
| `round` | `integer` | sí | `CHECK (round >= 1)` |
| `state` | `text` | no | `CHECK IN ('pendiente','listo','en_curso','completado','fallido','cancelado','omitido','interrumpido')` |
| `timeout_ms` | `integer` | no |  |
| `inactivity_ms` | `integer` | no |  |
| `started_at` | `timestamptz` | sí |  |
| `ended_at` | `timestamptz` | sí |  |
| `error_code` | `text` | sí | `CHECK (error_code ~ '^E-[A-Z]+$')` |

**Unicidad e índices:** UNIQUE (`run_id`, `ordinal`); UNIQUE NULLS NOT DISTINCT (`run_id`, `step_key`, `round`).

##### `nous.run_step_dependencies`

Aristas del grafo acíclico del plan.

| Atributo | Valor |
|---|---|
| Agregado | AGG-05 Ejecución |
| Responsable | Core · `RunStore` |
| Entrega | M1 |
| Requisitos | RF-CORE-004 |
| Privilegios del rol de ejecución | Lectura e inserción (solo anexado) |
| Retención | La de su ejecución |
| Eliminación | Con su ejecución |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `step_id` | `uuid` | no | PK (1/2); FK → run_steps |
| `depends_on_step_id` | `uuid` | no | PK (2/2); FK → run_steps |
| `condition` | `text` | no | `CHECK IN ('exito','alternativo')` |

**Restricciones:** `step_id <> depends_on_step_id`; misma ejecución y ausencia de ciclos verificadas por el planificador al persistir el plan.

**Unicidad e índices:** (`depends_on_step_id`).

##### `nous.run_participants`

Agentes que participan con un rol. Sin máximo en el núcleo.

| Atributo | Valor |
|---|---|
| Agregado | AGG-05 Ejecución |
| Responsable | Core · `RunStore` |
| Entrega | M1 |
| Requisitos | RF-CORE-008, RF-CORE-017, RF-MODE-001, RN-007, RN-008, RN-026 |
| Privilegios del rol de ejecución | Lectura, inserción y actualización |
| Retención | La de su ejecución |
| Eliminación | Con su ejecución |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `id` | `uuid` | no | PK |
| `run_id` | `uuid` | no | FK → runs |
| `ordinal` | `integer` | no |  |
| `agent_id` | `uuid` | no | FK → agents |
| `role` | `text` | no | Rol de la plantilla: `autor`, `revisor`, `sintetizador`, `posicion:<rol>`… (RN-008) |
| `session_id` | `uuid` | sí | FK → agent_sessions |
| `worktree_id` | `uuid` | sí | FK → worktrees; solo si escribe; desde M2 |
| `state` | `text` | no | `CHECK IN ('activo','finalizado','cancelado','fallido')` |
| `cancel_reason` | `text` | sí |  |
| `joined_at` | `timestamptz` | no |  |
| `left_at` | `timestamptz` | sí |  |

**Unicidad e índices:** UNIQUE (`run_id`, `ordinal`); (`agent_id`); (`session_id`); (`worktree_id`).

##### `nous.step_assignments`

Trabajo de un participante en un paso (turno o turnos del proveedor) y sus métricas.

| Atributo | Valor |
|---|---|
| Agregado | AGG-05 Ejecución |
| Responsable | Core · `RunStore` |
| Entrega | M1 |
| Requisitos | RF-CORE-003, RF-CORE-011, RF-CORE-015, RF-NEXUS-013 |
| Privilegios del rol de ejecución | Lectura, inserción y actualización |
| Retención | La de su ejecución |
| Eliminación | Con su ejecución |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `id` | `uuid` | no | PK |
| `step_id` | `uuid` | no | FK → run_steps |
| `participant_id` | `uuid` | no | FK → run_participants |
| `state` | `text` | no | `CHECK IN ('pendiente','en_curso','completada','fallida','cancelada','interrumpida')` |
| `provider_turn_ref` | `text` | sí |  |
| `started_at` | `timestamptz` | sí |  |
| `first_event_at` | `timestamptz` | sí | Latencia hasta el primer evento |
| `ended_at` | `timestamptz` | sí |  |
| `result` | `text` | sí | `CHECK IN ('exito','fallo','cancelacion')` |
| `retries` | `integer` | no | Por defecto 0 |
| `error_code` | `text` | sí | `CHECK (error_code ~ '^E-[A-Z]+$')` |

**Unicidad e índices:** UNIQUE (`step_id`, `participant_id`); (`participant_id`).

##### `nous.run_transitions`

Historial inmutable de transiciones de la máquina de estados.

| Atributo | Valor |
|---|---|
| Agregado | AGG-05 Ejecución |
| Responsable | Core · `RunStore` |
| Entrega | M0 |
| Requisitos | RF-CORE-006, RF-CORE-014, RF-MEMORY-004 |
| Privilegios del rol de ejecución | Lectura e inserción (solo anexado) |
| Retención | La de su ejecución |
| Eliminación | Solo con `nous.purge_project` |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `run_id` | `uuid` | no | PK (1/2); FK → runs |
| `seq` | `integer` | no | PK (2/2); número de transición |
| `from_state` | `text` | sí | Nulo en la creación |
| `to_state` | `text` | no | `CHECK IN ('borrador','en_cola','preparando_contexto','en_ejecucion','esperando_aprobacion','aplicando_cambios','cancelando','interrumpida','completada','rechazada','cancelada','fallida')` |
| `event_type` | `text` | no |  |
| `cause` | `text` | no |  |
| `actor` | `text` | no | `CHECK IN ('usuaria','sistema','agente','recuperacion')` |
| `actor_ref` | `text` | sí |  |
| `at` | `timestamptz` | no |  |

##### `nous.run_effects`

Bandeja de salida (*outbox*) de efectos declarados por las transiciones (ARCHITECTURE sección 14.4).

| Atributo | Valor |
|---|---|
| Agregado | AGG-05 Ejecución |
| Responsable | Core · `RunStore` |
| Entrega | M1 |
| Requisitos | RF-CORE-009, RF-CORE-015, RF-PROJ-010 |
| Privilegios del rol de ejecución | Lectura, inserción y actualización |
| Retención | La de su ejecución |
| Eliminación | Con su ejecución |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `id` | `uuid` | no | PK |
| `run_id` | `uuid` | no | FK → runs |
| `step_id` | `uuid` | sí | FK → run_steps |
| `assignment_id` | `uuid` | sí | FK → step_assignments |
| `effect_class` | `text` | no | `CHECK IN ('interno_idempotente','externo_no_idempotente','proyecto')` |
| `effect_type` | `text` | no |  |
| `idempotency_key` | `text` | no |  |
| `state` | `text` | no | `CHECK IN ('pendiente','iniciado','confirmado','fallido','abandonado')` |
| `spec` | `jsonb` | no | Descripción del efecto, sin secretos |
| `attempts` | `integer` | no | Por defecto 0 |
| `last_error_code` | `text` | sí |  |
| `operation_id` | `uuid` | sí | FK → operations; desde M2 |
| `created_at` | `timestamptz` | no | Por defecto `now()` |
| `started_at` | `timestamptz` | sí |  |
| `settled_at` | `timestamptz` | sí |  |

**Restricciones:** `effect_class <> 'proyecto' OR operation_id IS NOT NULL`; `effect_class <> 'externo_no_idempotente' OR attempts <= 1`: nunca se repite automáticamente.

**Unicidad e índices:** UNIQUE (`idempotency_key`); (`state`) WHERE `state IN ('pendiente','iniciado')`; (`run_id`); (`step_id`); (`assignment_id`); (`operation_id`).

##### `nous.events`

Eventos normalizados de cada ejecución con secuencia monótona. Persistir antes de publicar.

| Atributo | Valor |
|---|---|
| Agregado | AGG-06 Registro de eventos |
| Responsable | Core · `EventStore` |
| Entrega | M1 |
| Requisitos | RF-CORE-007, RF-NEXUS-010, RF-MEMORY-004, RNF-REC-001, RN-021 |
| Privilegios del rol de ejecución | Lectura e inserción (solo anexado) |
| Retención | `estructural`: la de la ejecución. `bruto`: categoría `sesiones_eventos` (30 a 90 días, RF-STORAGE-003) |
| Eliminación | Solo por la función de retención |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `id` | `uuid` | no | PK; generado en origen para la idempotencia y la reconciliación del diario de respaldo |
| `run_id` | `uuid` | no | FK → runs |
| `seq` | `bigint` | no | Secuencia por ejecución (`EventRouter`) |
| `type` | `text` | no | Nombre jerárquico (sección 8) |
| `step_id` | `uuid` | sí | FK → run_steps |
| `participant_id` | `uuid` | sí | FK → run_participants |
| `agent_id` | `uuid` | sí | FK → agents |
| `origin_key` | `text` | sí | Clave de origen del host (instancia, sesión, turno y secuencia local; ARCHITECTURE sección 12.3) |
| `retention_class` | `text` | no | `CHECK IN ('estructural','bruto')` |
| `simulated` | `boolean` | no | RN-021. Por defecto `false` |
| `at` | `timestamptz` | no |  |
| `payload` | `jsonb` | no | Validado por el esquema del tipo; secretos ya redactados |
| `raw_sha256` | `sha256` | sí | FK → artifacts(sha256); evento original del proveedor si la retención lo permite |

**Unicidad e índices:** UNIQUE (`run_id`, `seq`); UNIQUE (`origin_key`) WHERE `origin_key IS NOT NULL`; (`step_id`); (`participant_id`); (`agent_id`, `at`); (`raw_sha256`).

##### `nous.approvals`

Solicitudes de aprobación humana de cualquier origen. Solo la usuaria las resuelve.

| Atributo | Valor |
|---|---|
| Agregado | AGG-07 Aprobación |
| Responsable | Core · `ApprovalStore` |
| Entrega | M1 |
| Requisitos | RF-CORE-012, RF-STUDIO-010, RF-SENTINEL-004, RN-002, RN-027, RN-031 |
| Privilegios del rol de ejecución | Lectura, inserción y actualización |
| Retención | Pendientes: nunca se eliminan (RN-017). Resueltas: la de su origen; su resolución queda en la auditoría |
| Eliminación | Solo resueltas y por la función de retención |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `id` | `uuid` | no | PK |
| `project_id` | `uuid` | sí | FK → projects; nulo solo en propuestas globales |
| `run_id` | `uuid` | sí | FK → runs |
| `step_id` | `uuid` | sí | FK → run_steps |
| `origin` | `text` | no | `CHECK IN ('plan','accion_proveedor','accion_sensible','aplicacion_cambios','resultado','presupuesto','autenticacion','participantes_minimos','conflicto','propuesta_evolution','skill','operacion_remota')` |
| `risk` | `text` | no | Calculado por Sentinel; `CHECK IN ('bajo','medio','alto','critico')` |
| `request` | `jsonb` | no | Origen, acción exacta, ruta o comando y política aplicada |
| `options` | `jsonb` | no | Opciones admitidas |
| `state` | `text` | no | `CHECK IN ('pendiente','aprobada','rechazada','expirada','anulada')` |
| `resolution` | `jsonb` | sí | Opción elegida, modificaciones y motivo |
| `resolved_via` | `text` | sí | `CHECK IN ('ipc_usuaria','sistema')` |
| `evolution_proposal_id` | `uuid` | sí | FK → evolution_proposals; desde M3 |
| `skill_version_id` | `uuid` | sí | FK → skill_versions; desde M3 |
| `requested_at` | `timestamptz` | no |  |
| `resolved_at` | `timestamptz` | sí |  |

**Restricciones:** `(state = 'pendiente') = (resolved_at IS NULL)`; `state NOT IN ('aprobada','rechazada') OR resolved_via = 'ipc_usuaria'` (RN-027); `state NOT IN ('expirada','anulada') OR resolved_via = 'sistema'`.

**Unicidad e índices:** (`state`) WHERE `state = 'pendiente'`; (`run_id`); (`step_id`); (`project_id`, `requested_at` DESC); (`evolution_proposal_id`); (`skill_version_id`).

#### 11.4.4 Contexto, presupuestos y consumo

##### `nous.profiles`

Perfiles Eco, Balanced y Deep (y los que añada la usuaria) como elemento lógico versionado.

| Atributo | Valor |
|---|---|
| Agregado | AGG-25 Perfil de recursos |
| Responsable | Cortex · `ResourceProfileStore` |
| Entrega | M2 |
| Requisitos | RF-CORTEX-012, RF-MODE-002 |
| Privilegios del rol de ejecución | Lectura, inserción y actualización |
| Retención | Permanente |
| Eliminación | Nunca para los integrados; los de la usuaria se archivan |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `id` | `uuid` | no | PK |
| `code` | `text` | no | `CHECK (code ~ '^[a-z0-9_]{2,32}$')`; iniciales `eco`, `balanced`, `deep` |
| `name` | `text` | no |  |
| `builtin` | `boolean` | no |  |
| `current_version_id` | `uuid` | sí | FK → profile_versions; diferible |
| `created_at` | `timestamptz` | no | Por defecto `now()` |

**Unicidad e índices:** UNIQUE (`code`); (`current_version_id`).

##### `nous.profile_versions`

Versiones inmutables de los parámetros de un perfil.

| Atributo | Valor |
|---|---|
| Agregado | AGG-25 Perfil de recursos |
| Responsable | Cortex · `ResourceProfileStore` con `VersioningService` |
| Entrega | M2 |
| Requisitos | RF-CORTEX-012, RF-CORTEX-013 |
| Privilegios del rol de ejecución | Lectura e inserción (solo anexado) |
| Retención | Permanente (reproducibilidad de las ejecuciones) |
| Eliminación | Nunca |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `id` | `uuid` | no | PK |
| `profile_id` | `uuid` | no | FK → profiles |
| `version` | `integer` | no |  |
| `params` | `jsonb` | no | Presupuestos, profundidad de contexto, límite de memoria, rondas y ciclos, verificación, modelo y esfuerzo por proveedor (DP-11, DP-23) |
| `params_sha256` | `sha256` | no |  |
| `source` | `text` | no | `CHECK IN ('inicial','usuaria','experimento')` |
| `experiment_id` | `uuid` | sí | FK → ab_experiments; evidencia del cambio |
| `created_at` | `timestamptz` | no | Por defecto `now()` |

**Restricciones:** `(source = 'experimento') = (experiment_id IS NOT NULL)`.

**Unicidad e índices:** UNIQUE (`profile_id`, `version`); (`experiment_id`).

##### `nous.budgets`

Límites con umbral blando y duro. El consumo acumulado es derivado del libro de consumo.

| Atributo | Valor |
|---|---|
| Agregado | AGG-08 Presupuesto |
| Responsable | Cortex · `BudgetStore` |
| Entrega | M1 |
| Requisitos | RF-CORTEX-009, RF-MODE-002, RN-014, RN-031 |
| Privilegios del rol de ejecución | Lectura, inserción y actualización |
| Retención | La de su ámbito |
| Eliminación | Los de ejecución, con la ejecución |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `id` | `uuid` | no | PK |
| `scope` | `text` | no | `CHECK IN ('ejecucion','paso','agente','proyecto','periodo')` |
| `project_id` | `uuid` | sí | FK → projects |
| `run_id` | `uuid` | sí | FK → runs |
| `step_id` | `uuid` | sí | FK → run_steps |
| `agent_id` | `uuid` | sí | FK → agents |
| `period` | `text` | sí | `CHECK IN ('dia','semana','mes')` |
| `metric` | `text` | no | `CHECK IN ('tokens','tiempo_ms','rondas','coste')`; `coste` solo con tarifa configurada |
| `soft_limit` | `numeric(18,4)` | sí |  |
| `hard_limit` | `numeric(18,4)` | sí |  |
| `source` | `text` | no | `CHECK IN ('perfil','usuaria','tarea')` |
| `active` | `boolean` | no |  |
| `created_at` | `timestamptz` | no | Por defecto `now()` |

**Restricciones:** `soft_limit IS NULL OR hard_limit IS NULL OR soft_limit <= hard_limit`; `(scope = 'periodo') = (period IS NOT NULL)`; Coherencia del ámbito con los identificadores (ejecución → `run_id`; paso → `step_id`; agente → `agent_id`; proyecto → `project_id`).

**Unicidad e índices:** (`run_id`); (`step_id`); (`project_id`, `scope`); (`agent_id`).

##### `nous.consumption_entries`

Libro de consumo de solo anexado por categoría, clase y relación de inclusión (ARCHITECTURE sección 15.6).

| Atributo | Valor |
|---|---|
| Agregado | AGG-09 Libro de consumo |
| Responsable | Cortex · `LedgerStore` |
| Entrega | M1 |
| Requisitos | RF-CORTEX-011, RF-CORTEX-014, RF-CORTEX-015, RF-NEXUS-013, RN-014, RNF-TOK-001 |
| Privilegios del rol de ejecución | Lectura e inserción (solo anexado) |
| Retención | Indefinida en forma de registro (cifras pequeñas); necesaria para métricas y A/B |
| Eliminación | Solo con `nous.purge_project` |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `id` | `uuid` | no | PK |
| `project_id` | `uuid` | no | FK → projects |
| `run_id` | `uuid` | no | FK → runs |
| `step_id` | `uuid` | sí | FK → run_steps |
| `assignment_id` | `uuid` | sí | FK → step_assignments |
| `agent_id` | `uuid` | no | FK → agents |
| `provider` | `text` | no |  |
| `model` | `text` | sí |  |
| `profile_code` | `text` | sí |  |
| `category` | `text` | no | `CHECK IN ('entrada','salida','cache_lectura','cache_escritura','razonamiento')` |
| `purpose` | `text` | no | `CHECK IN ('trabajo','resumen','revision','sintesis','deliberacion')`; todo lo que no es `trabajo` es *overhead* |
| `value` | `bigint` | sí | `CHECK (value >= 0)` |
| `measure_class` | `text` | no | `CHECK IN ('medido','estimado','no_disponible')` |
| `inclusion` | `text` | no | `CHECK IN ('disjunta','incluida')` |
| `included_in` | `text` | sí | Categoría que la contiene |
| `simulated` | `boolean` | no | RN-021. Por defecto `false` |
| `recorded_at` | `timestamptz` | no |  |

**Restricciones:** `(measure_class = 'no_disponible') = (value IS NULL)`; `(inclusion = 'incluida') = (included_in IS NOT NULL)`.

**Unicidad e índices:** (`run_id`); (`step_id`); (`assignment_id`); (`project_id`, `recorded_at`); (`agent_id`, `recorded_at`).

##### `nous.quota_snapshots`

Cuota o límites del plan tal como los expone el proveedor, con su fecha de lectura.

| Atributo | Valor |
|---|---|
| Agregado | AGG-09 Libro de consumo |
| Responsable | Cortex · `LedgerStore` |
| Entrega | M1 |
| Requisitos | RF-CORTEX-015 |
| Privilegios del rol de ejecución | Lectura e inserción (solo anexado) |
| Retención | Últimas lecturas; valor candidato 30 días |
| Eliminación | Por la función de retención |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `id` | `uuid` | no | PK |
| `agent_id` | `uuid` | no | FK → agents |
| `source` | `text` | no | Método del proveedor (por ejemplo, `account/rateLimits/read`) |
| `payload` | `jsonb` | no | Sin conversiones ni equivalencias |
| `read_at` | `timestamptz` | no |  |

**Unicidad e índices:** (`agent_id`, `read_at` DESC).

##### `nous.context_manifests`

Qué contexto se preparó y se envió a cada participante en cada paso (metadatos, no contenido).

| Atributo | Valor |
|---|---|
| Agregado | AGG-10 Manifiesto de contexto |
| Responsable | Cortex · `ManifestStore` |
| Entrega | M1 |
| Requisitos | RF-CORTEX-001, RF-CORTEX-003, RF-CORTEX-007, RF-SENTINEL-017, RN-028 |
| Privilegios del rol de ejecución | Lectura, inserción y actualización |
| Retención | Metadatos: la de la ejecución. Contenido: categoría `transcripciones` |
| Eliminación | Con su ejecución |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `id` | `uuid` | no | PK |
| `run_id` | `uuid` | no | FK → runs |
| `step_id` | `uuid` | no | FK → run_steps |
| `assignment_id` | `uuid` | no | FK → step_assignments |
| `agent_id` | `uuid` | no | FK → agents |
| `provider` | `text` | no | Destino de los datos |
| `strategies` | `jsonb` | no | Estrategias de Cortex activas |
| `sources_summary` | `jsonb` | no | Categorías de fuentes, tamaños y Skills incluidas (RF-SENTINEL-017) |
| `estimated_tokens` | `bigint` | no | Siempre estimación |
| `differential` | `boolean` | no | RF-CORTEX-003; por defecto `false` |
| `base_manifest_id` | `uuid` | sí | FK → context_manifests; contexto ya entregado |
| `content_sha256` | `sha256` | sí | FK → artifacts(sha256); contexto completo para inspección si la retención lo permite |
| `prepared_at` | `timestamptz` | no |  |
| `sent_at` | `timestamptz` | sí |  |

**Restricciones:** `differential = (base_manifest_id IS NOT NULL)`.

**Unicidad e índices:** (`run_id`); (`step_id`); (`assignment_id`); (`agent_id`); (`base_manifest_id`); (`content_sha256`).

##### `nous.context_items`

Elementos considerados para un manifiesto, incluidos o excluidos con motivo.

| Atributo | Valor |
|---|---|
| Agregado | AGG-10 Manifiesto de contexto |
| Responsable | Cortex · `ManifestStore` |
| Entrega | M1 |
| Requisitos | RF-CORTEX-001, RF-CORTEX-005, RF-CORTEX-006, RF-CORTEX-007, RF-SENTINEL-009 |
| Privilegios del rol de ejecución | Lectura e inserción (solo anexado) |
| Retención | La de su manifiesto |
| Eliminación | Con su manifiesto |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `manifest_id` | `uuid` | no | PK (1/2); FK → context_manifests |
| `ordinal` | `integer` | no | PK (2/2) |
| `source_kind` | `text` | no | `CHECK IN ('archivo','fragmento','documentacion','memoria','estructura','skill','artefacto','resumen','diff','instruccion')` |
| `ref` | `jsonb` | no | Ruta, rango, commit o identificador; sin contenido |
| `sha256` | `sha256` | sí | Hash del contenido referenciado |
| `estimated_tokens` | `integer` | no |  |
| `included` | `boolean` | no |  |
| `exclusion_reason` | `text` | sí | `CHECK IN ('duplicado','presupuesto','politica','secreto','irrelevante','ya_entregado')` |
| `untrusted` | `boolean` | no | Por defecto `true` |
| `knowledge_version_id` | `uuid` | sí | FK → knowledge_versions; desde M3 |
| `skill_version_id` | `uuid` | sí | FK → skill_versions; desde PM |

**Restricciones:** `included = (exclusion_reason IS NULL)`.

**Unicidad e índices:** (`knowledge_version_id`) WHERE no nulo; (`skill_version_id`) WHERE no nulo.

#### 11.4.5 Artefactos y colaboración

##### `nous.artifacts`

Metadatos del almacén direccionado por contenido. El contenido está en disco (sección 12).

| Atributo | Valor |
|---|---|
| Agregado | AGG-11 Artefacto |
| Responsable | Memory · `ArtifactStore` |
| Entrega | M1 |
| Requisitos | RF-PROJ-012, RF-STORAGE-004, RF-STORAGE-005, RF-MEMORY-014 |
| Privilegios del rol de ejecución | Lectura, inserción y actualización |
| Retención | Mientras exista una referencia |
| Eliminación | Recolección por `nous.collect_artifacts`: solo sin referencias, fuera de copias en curso y tras la retención |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `sha256` | `sha256` | no | PK; hash del contenido sin comprimir |
| `size_bytes` | `bigint` | no |  |
| `stored_size_bytes` | `bigint` | no |  |
| `media_type` | `text` | no |  |
| `compression` | `text` | no | `CHECK IN ('ninguna','gzip','brotli')` |
| `storage_state` | `text` | no | `CHECK IN ('presente','pendiente_recoleccion','ausente')` |
| `created_at` | `timestamptz` | no | Por defecto `now()` |
| `last_verified_at` | `timestamptz` | sí |  |

**Unicidad e índices:** (`storage_state`) WHERE `storage_state <> 'presente'`.

##### `nous.artifact_refs`

Uso de un artefacto con tipo, origen y categoría de retención. Una evidencia es una referencia con `evidence = true`.

| Atributo | Valor |
|---|---|
| Agregado | AGG-11 Artefacto |
| Responsable | Memory · `ArtifactStore` |
| Entrega | M1 |
| Requisitos | RF-PROJ-011, RF-PROJ-012, RF-STORAGE-003, RF-MEMORY-016, RN-017 |
| Privilegios del rol de ejecución | Lectura, inserción y actualización |
| Retención | Según `retention_category` |
| Eliminación | Por la función de retención; nunca las fijadas ni las requeridas por una aprobación pendiente |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `id` | `uuid` | no | PK |
| `sha256` | `sha256` | no | FK → artifacts(sha256) |
| `project_id` | `uuid` | sí | FK → projects |
| `run_id` | `uuid` | sí | FK → runs |
| `step_id` | `uuid` | sí | FK → run_steps |
| `assignment_id` | `uuid` | sí | FK → step_assignments |
| `kind` | `text` | no | `CHECK IN ('diff','registro','salida_pruebas','captura','hallazgos','resultado','transcripcion','salida_terminal','imagen_previa','contexto','evento_original','exportacion','paquete_skill','otro')` |
| `evidence` | `boolean` | no |  |
| `origin` | `jsonb` | no | Agente, proceso, comando u operación de origen |
| `retention_category` | `text` | no | `CHECK IN ('sesiones_eventos','transcripciones','salidas_terminal','evidencias','conocimiento','temporales','copias')` |
| `pinned` | `boolean` | no | RF-MEMORY-016 |
| `created_at` | `timestamptz` | no | Por defecto `now()` |
| `expires_at` | `timestamptz` | sí | Calculado al crear según la política |

**Unicidad e índices:** (`sha256`); (`run_id`); (`step_id`); (`assignment_id`); (`project_id`, `retention_category`, `created_at`).

##### `nous.step_outputs`

Artefactos estructurados producidos en un paso: resultados, propuestas, posiciones, síntesis y recomendaciones.

| Atributo | Valor |
|---|---|
| Agregado | AGG-12 Salida de paso |
| Responsable | Core · `RunStore` (Fusion y Council mediante la API de primitivas de Core) |
| Entrega | M1 |
| Requisitos | RF-CORE-014, RF-CORE-018, RF-CORE-021, RF-MODE-005, RF-FUSION-006 |
| Privilegios del rol de ejecución | Lectura e inserción (solo anexado) |
| Retención | La de su ejecución |
| Eliminación | Con su ejecución |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `id` | `uuid` | no | PK |
| `run_id` | `uuid` | no | FK → runs |
| `step_id` | `uuid` | no | FK → run_steps |
| `assignment_id` | `uuid` | sí | FK → step_assignments |
| `participant_id` | `uuid` | sí | FK → run_participants; nulo en salidas deterministas del motor |
| `kind` | `text` | no | `CHECK IN ('resultado','propuesta','resumen','diff','hallazgos','posicion','replica','supuestos','sintesis','recomendacion')` |
| `artifact_sha256` | `sha256` | no | FK → artifacts(sha256) |
| `structured` | `jsonb` | sí | Vista estructurada pequeña validada por esquema |
| `round` | `integer` | sí |  |
| `simulated` | `boolean` | no | RN-021. Por defecto `false` |
| `created_at` | `timestamptz` | no | Por defecto `now()` |

**Unicidad e índices:** (`run_id`, `step_id`); (`step_id`); (`assignment_id`); (`participant_id`); (`artifact_sha256`).

##### `nous.output_sources`

Atribución: de qué salidas procede una síntesis, recomendación o intercambio.

| Atributo | Valor |
|---|---|
| Agregado | AGG-12 Salida de paso |
| Responsable | Core · `RunStore` |
| Entrega | M2 |
| Requisitos | RF-CORE-018, RF-CORE-021 |
| Privilegios del rol de ejecución | Lectura e inserción (solo anexado) |
| Retención | La de su ejecución |
| Eliminación | Con su ejecución |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `output_id` | `uuid` | no | PK (1/2); FK → step_outputs |
| `source_output_id` | `uuid` | no | PK (2/2); FK → step_outputs |
| `discrepancy_id` | `uuid` | sí | FK → discrepancies; resolución aplicada |

**Restricciones:** `output_id <> source_output_id`.

**Unicidad e índices:** (`source_output_id`); (`discrepancy_id`).

##### `nous.discrepancies`

Diferencias materiales entre propuestas, clasificadas y con su resolución.

| Atributo | Valor |
|---|---|
| Agregado | AGG-13 Discrepancia |
| Responsable | Fusion mediante la API de primitivas de Core |
| Entrega | M2 |
| Requisitos | RF-FUSION-003, RF-FUSION-004 |
| Privilegios del rol de ejecución | Lectura, inserción y actualización |
| Retención | La de su ejecución |
| Eliminación | Con su ejecución |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `id` | `uuid` | no | PK |
| `run_id` | `uuid` | no | FK → runs |
| `step_id` | `uuid` | no | FK → run_steps |
| `class` | `text` | no | `CHECK IN ('decision_diseno','hecho_verificable','alcance','riesgo','estilo')` |
| `description` | `text` | no |  |
| `state` | `text` | no | `CHECK IN ('abierta','escalada','resuelta','sin_resolver')` |
| `resolution_method` | `text` | sí | `CHECK IN ('evidencia','ronda','usuaria')` |
| `resolution` | `text` | sí |  |
| `evidence_sha256` | `sha256` | sí | FK → artifacts(sha256) |
| `resolved_at` | `timestamptz` | sí |  |

**Restricciones:** `(state = 'resuelta') = (resolution_method IS NOT NULL)`.

**Unicidad e índices:** (`run_id`); (`step_id`); (`evidence_sha256`).

##### `nous.discrepancy_outputs`

Propuestas implicadas en una discrepancia.

| Atributo | Valor |
|---|---|
| Agregado | AGG-13 Discrepancia |
| Responsable | Fusion mediante la API de primitivas de Core |
| Entrega | M2 |
| Requisitos | RF-FUSION-003 |
| Privilegios del rol de ejecución | Lectura e inserción (solo anexado) |
| Retención | La de su ejecución |
| Eliminación | Con su ejecución |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `discrepancy_id` | `uuid` | no | PK (1/2); FK → discrepancies |
| `output_id` | `uuid` | no | PK (2/2); FK → step_outputs |
| `stance` | `text` | sí | Posición resumida |

**Unicidad e índices:** (`output_id`).

##### `nous.review_findings`

Hallazgos, evidencias y refutaciones de la revisión estructurada o manual.

| Atributo | Valor |
|---|---|
| Agregado | AGG-14 Hallazgo de revisión |
| Responsable | Core · `RunStore` |
| Entrega | M3 |
| Requisitos | RF-PROJ-013, RF-CORE-019, RF-MODE-007, RN-026 |
| Privilegios del rol de ejecución | Lectura, inserción y actualización |
| Retención | La de su ejecución |
| Eliminación | Con su ejecución |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `id` | `uuid` | no | PK |
| `run_id` | `uuid` | no | FK → runs |
| `step_id` | `uuid` | sí | FK → run_steps |
| `reviewed_output_id` | `uuid` | sí | FK → step_outputs |
| `author_participant_id` | `uuid` | sí | FK → run_participants |
| `reviewer_participant_id` | `uuid` | sí | FK → run_participants; nulo si lo crea la usuaria |
| `reviewer_kind` | `text` | no | `CHECK IN ('agente','usuaria')` |
| `kind` | `text` | no | `CHECK IN ('hallazgo','evidencia','refutacion')` |
| `severity` | `text` | no | `CHECK IN ('critica','alta','media','baja','informativa')` |
| `file_path` | `text` | sí |  |
| `line_start` | `integer` | sí |  |
| `line_end` | `integer` | sí |  |
| `commit_sha` | `text` | sí | `CHECK (commit_sha ~ '^[0-9a-f]{40}([0-9a-f]{24})?$')` |
| `description` | `text` | no |  |
| `evidence_sha256` | `sha256` | sí | FK → artifacts(sha256) |
| `state` | `text` | no | `CHECK IN ('abierto','aceptado','corregido','descartado')` |
| `cycle` | `integer` | no | Por defecto 1 |
| `resolution` | `text` | sí |  |
| `created_at` | `timestamptz` | no | Por defecto `now()` |
| `resolved_at` | `timestamptz` | sí |  |

**Restricciones:** `reviewer_participant_id IS DISTINCT FROM author_participant_id` (RN-026; el servicio comprueba además que el agente sea distinto); `(reviewer_kind = 'agente') = (reviewer_participant_id IS NOT NULL)`; `line_end IS NULL OR line_start IS NULL OR line_end >= line_start`.

**Unicidad e índices:** (`run_id`); (`step_id`); (`reviewed_output_id`); (`author_participant_id`); (`reviewer_participant_id`); (`evidence_sha256`).

##### `nous.deliberations`

Definición, fases y cierre de una deliberación en modo Consejo. Las posiciones son salidas de paso.

| Atributo | Valor |
|---|---|
| Agregado | AGG-15 Deliberación |
| Responsable | Council · `DeliberationStore` |
| Entrega | M3 |
| Requisitos | RF-COUNCIL-001, RF-COUNCIL-002, RF-COUNCIL-003, RF-COUNCIL-005, RF-COUNCIL-006, RF-COUNCIL-008 |
| Privilegios del rol de ejecución | Lectura, inserción y actualización |
| Retención | La de su ejecución |
| Eliminación | Con su ejecución |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `id` | `uuid` | no | PK |
| `run_id` | `uuid` | no | FK → runs |
| `question` | `text` | no |  |
| `options` | `jsonb` | no | Conocidas o por descubrir |
| `criteria` | `jsonb` | no | Con ponderación opcional |
| `limits` | `jsonb` | no | Rondas, tiempo y presupuesto por fase |
| `phase` | `text` | no | `CHECK IN ('posiciones','replicas','evaluacion','cierre','cerrada')` |
| `round` | `integer` | no |  |
| `agreements` | `jsonb` | sí |  |
| `disagreements` | `jsonb` | sí | Nunca se omiten de la recomendación |
| `unverified_assumptions` | `jsonb` | sí |  |
| `scores` | `jsonb` | sí |  |
| `recommendation_output_id` | `uuid` | sí | FK → step_outputs |
| `user_decision` | `text` | sí | `CHECK IN ('aceptada','modificada','rechazada')` |
| `decision_id` | `uuid` | sí | FK → decisions |
| `row_version` | `integer` | no | Control optimista; empieza en 0 |
| `created_at` | `timestamptz` | no | Por defecto `now()` |
| `closed_at` | `timestamptz` | sí |  |

**Restricciones:** `(phase = 'cerrada') = (closed_at IS NOT NULL)`; `user_decision IS NULL OR phase = 'cerrada'`.

**Unicidad e índices:** UNIQUE (`run_id`); (`recommendation_output_id`); (`decision_id`).

#### 11.4.6 Worktrees y operaciones

##### `nous.worktrees`

Copias de trabajo aisladas por proyecto, ejecución y participante (DP-05).

| Atributo | Valor |
|---|---|
| Agregado | AGG-16 Worktree |
| Responsable | Core · `WorktreeStore` |
| Entrega | M2 |
| Requisitos | RF-PROJ-009, RF-STORAGE-007, RN-017 |
| Privilegios del rol de ejecución | Lectura, inserción y actualización |
| Retención | Fila: la de su ejecución. Directorio: hasta integrar o descartar |
| Eliminación | El directorio solo se elimina por operación verificada y nunca con cambios pendientes sin decisión explícita (RN-017) |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `id` | `uuid` | no | PK |
| `project_id` | `uuid` | no | FK → projects |
| `run_id` | `uuid` | no | FK → runs |
| `path` | `text` | no | Ruta canónica bajo `worktrees\` |
| `path_key` | `text` | no | Clave de comparación como en `projects` |
| `base_commit` | `text` | no |  |
| `branch` | `text` | sí |  |
| `state` | `text` | no | `CHECK IN ('creando','activo','integrado','descartado','eliminado','huerfano','fallido')` |
| `pending_changes` | `boolean` | sí | Última comprobación |
| `checked_at` | `timestamptz` | sí |  |
| `size_bytes` | `bigint` | sí |  |
| `create_operation_id` | `uuid` | sí | FK → operations |
| `remove_operation_id` | `uuid` | sí | FK → operations |
| `created_at` | `timestamptz` | no | Por defecto `now()` |
| `removed_at` | `timestamptz` | sí |  |

**Restricciones:** `(state = 'eliminado') = (removed_at IS NOT NULL)`.

**Unicidad e índices:** UNIQUE (`path_key`); (`project_id`, `state`); (`run_id`); (`create_operation_id`); (`remove_operation_id`).

##### `nous.operations`

Diario de operaciones con efectos externos: intención, idempotencia, fases y reconciliación (ARCHITECTURE sección 21).

| Atributo | Valor |
|---|---|
| Agregado | AGG-17 Operación |
| Responsable | Core · `OperationJournal` |
| Entrega | M2 |
| Requisitos | RF-PROJ-008, RF-PROJ-010, RF-PROJ-014, RF-PROJ-015, RF-PROJ-017, RF-CORE-009 |
| Privilegios del rol de ejecución | Lectura, inserción y actualización |
| Retención | Indefinida para `aplicar_cambios` y `git_remota` (auditoría); las demás, la de su ejecución |
| Eliminación | Nunca mientras no sea terminal |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `id` | `uuid` | no | PK |
| `project_id` | `uuid` | no | FK → projects |
| `run_id` | `uuid` | sí | FK → runs |
| `kind` | `text` | no | `CHECK IN ('aplicar_cambios','crear_worktree','eliminar_worktree','crear_rama','git_remota','preparar_dependencias','inicializar_repositorio','eliminar_datos_proyecto')` |
| `idempotency_key` | `text` | no |  |
| `state` | `text` | no | `CHECK IN ('registrada','comprobada','imagenes_previas','aplicando','verificada','parcial','conflicto','reconciliacion','restaurada','manual','completada','fallida')` |
| `base_commit` | `text` | sí |  |
| `intent` | `jsonb` | no | Intención completa antes de empezar |
| `diff_sha256` | `sha256` | sí | FK → artifacts(sha256); diff aprobado |
| `approval_id` | `uuid` | sí | FK → approvals |
| `row_version` | `integer` | no | Control optimista; empieza en 0 |
| `created_at` | `timestamptz` | no | Por defecto `now()` |
| `updated_at` | `timestamptz` | no |  |
| `completed_at` | `timestamptz` | sí |  |

**Restricciones:** `kind <> 'aplicar_cambios' OR (base_commit IS NOT NULL AND diff_sha256 IS NOT NULL AND approval_id IS NOT NULL)`; `kind <> 'git_remota' OR approval_id IS NOT NULL` (aprobación por operación, RF-PROJ-015).

**Unicidad e índices:** UNIQUE (`idempotency_key`); (`state`) WHERE no terminal; (`project_id`, `created_at` DESC); (`run_id`); (`diff_sha256`); (`approval_id`).

##### `nous.operation_files`

Archivos afectados con sus hashes previo y esperado e imagen previa.

| Atributo | Valor |
|---|---|
| Agregado | AGG-17 Operación |
| Responsable | Core · `OperationJournal` |
| Entrega | M2 |
| Requisitos | RF-PROJ-010, RF-CORE-009 |
| Privilegios del rol de ejecución | Lectura, inserción y actualización |
| Retención | La de su operación |
| Eliminación | Con su operación |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `operation_id` | `uuid` | no | PK (1/2); FK → operations |
| `rel_path` | `text` | no | PK (2/2) |
| `expected_before` | `sha256` | sí | Nulo: archivo nuevo |
| `expected_after` | `sha256` | sí | Nulo: eliminación |
| `pre_image_sha256` | `sha256` | sí | FK → artifacts(sha256) |
| `state` | `text` | no | `CHECK IN ('pendiente','aplicado','verificado','conflicto','restaurado','modificado_externamente')` |
| `applied_at` | `timestamptz` | sí |  |

**Restricciones:** `expected_before IS NOT NULL OR expected_after IS NOT NULL`; `expected_before IS NULL OR pre_image_sha256 IS NOT NULL` una vez superada la fase `imagenes_previas`.

**Unicidad e índices:** (`pre_image_sha256`).

#### 11.4.7 Seguridad, procesos y terminal

##### `nous.policies`

Versiones de políticas por ámbito. Cada cambio inserta una versión nueva.

| Atributo | Valor |
|---|---|
| Agregado | AGG-20 Política |
| Responsable | Sentinel · `PolicyStore` (puente, AD-26) |
| Entrega | M1 |
| Requisitos | RF-SENTINEL-004, RF-SENTINEL-006, RF-SENTINEL-008, RF-SENTINEL-019, RN-018 |
| Privilegios del rol de ejecución | Lectura e inserción (solo anexado) |
| Retención | Permanente |
| Eliminación | Nunca; la activación cambia con `nous.activate_policy` |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `id` | `uuid` | no | PK |
| `scope` | `text` | no | `CHECK IN ('global','agente','proyecto','agente_proyecto')` |
| `agent_id` | `uuid` | sí | FK → agents |
| `project_id` | `uuid` | sí | FK → projects |
| `version` | `integer` | no |  |
| `level` | `text` | no | `CHECK IN ('solo_lectura','escritura_worktree','escritura_proyecto_con_aprobacion')` |
| `rules` | `jsonb` | no | Matriz de permisos: rutas, red, comandos, MCP y acciones sensibles adicionales |
| `rules_sha256` | `sha256` | no |  |
| `active` | `boolean` | no |  |
| `created_via` | `text` | no | `CHECK IN ('usuaria_ipc','aprovisionamiento')` |
| `supersedes_id` | `uuid` | sí | FK → policies |
| `created_at` | `timestamptz` | no | Por defecto `now()` |

**Restricciones:** Coherencia del ámbito con `agent_id` y `project_id`, como en `settings`.

**Unicidad e índices:** UNIQUE NULLS NOT DISTINCT (`scope`, `agent_id`, `project_id`) WHERE `active`; UNIQUE NULLS NOT DISTINCT (`scope`, `agent_id`, `project_id`, `version`); (`agent_id`); (`project_id`); (`supersedes_id`).

##### `nous.audit_log`

Auditoría de solo anexado con encadenamiento de hashes. No es inalterable frente al rol de migración.

| Atributo | Valor |
|---|---|
| Agregado | AGG-21 Auditoría |
| Responsable | Sentinel · `AuditStore` (puente, AD-26) |
| Entrega | M0 |
| Requisitos | RF-SENTINEL-011, RNF-SEC-006, RF-PROJ-016, RN-017 |
| Privilegios del rol de ejecución | Lectura e inserción (solo anexado) |
| Retención | Política propia (DP-19); compactación y sellos de corte pendientes de BM-10 |
| Eliminación | Solo por la función de retención de auditoría, que deja un sello de corte |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `seq` | `bigint` | no | PK; identidad |
| `at` | `timestamptz` | no |  |
| `actor` | `text` | no | `CHECK IN ('usuaria','sistema','planificador','agente')` |
| `actor_ref` | `text` | sí |  |
| `action` | `text` | no | Catálogo (`approval.resolved`, `policy.changed`, `retention.deleted`, `audit.seal`…) |
| `project_ref` | `uuid` | sí | Sin FK: sobrevive a la eliminación del proyecto |
| `object_kind` | `text` | sí |  |
| `object_ref` | `text` | sí |  |
| `details` | `jsonb` | no | Metadatos mínimos; sin contenido ni secretos |
| `prev_hash` | `sha256` | sí | Nulo solo en la primera fila |
| `hash` | `sha256` | no | SHA-256 de `prev_hash` y la forma canónica de la fila |

**Restricciones:** `(seq = 1) = (prev_hash IS NULL)`.

**Unicidad e índices:** UNIQUE (`hash`); (`at`); (`project_ref`, `at`); (`action`, `at`).

##### `nous.processes`

Registro de procesos lanzados para supervisarlos, terminarlos y detectar supervivientes.

| Atributo | Valor |
|---|---|
| Agregado | AGG-18 Proceso supervisado |
| Responsable | Sentinel · `ProcessStore` (puente, AD-26) |
| Entrega | M1 |
| Requisitos | RF-SENTINEL-012, RF-SENTINEL-014, RF-SENTINEL-021, RNF-REC-003 |
| Privilegios del rol de ejecución | Lectura, inserción y actualización |
| Retención | Valor candidato 30 días, salvo los ligados a evidencias conservadas |
| Eliminación | Por la función de retención; nunca procesos vivos |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `id` | `uuid` | no | PK |
| `nous_instance_id` | `uuid` | no | Arranque de NOUS que lo lanzó |
| `pid` | `integer` | no |  |
| `os_created_at` | `timestamptz` | no | Hora de creación del proceso; evita confundir PID reutilizados |
| `parent_id` | `uuid` | sí | FK → processes |
| `kind` | `text` | no | `CHECK IN ('host','agente','descendiente','pty','prueba','instalacion','herramienta','postgres_cliente')` |
| `containment` | `text` | no | `CHECK IN ('job_object','registro')` (PoC-06) |
| `agent_id` | `uuid` | sí | FK → agents |
| `run_id` | `uuid` | sí | FK → runs |
| `assignment_id` | `uuid` | sí | FK → step_assignments |
| `terminal_session_id` | `uuid` | sí | FK → terminal_sessions; desde M2 |
| `command_summary` | `text` | no | Redactado; sin secretos |
| `started_at` | `timestamptz` | no |  |
| `ended_at` | `timestamptz` | sí |  |
| `exit_code` | `integer` | sí |  |
| `end_reason` | `text` | sí | `CHECK IN ('normal','cancelado','arbol_terminado','superviviente_terminado','desconocido')` |

**Unicidad e índices:** UNIQUE (`pid`, `os_created_at`); (`nous_instance_id`) WHERE `ended_at IS NULL`; (`parent_id`); (`agent_id`); (`run_id`); (`assignment_id`); (`terminal_session_id`).

##### `nous.terminal_sessions`

Sesiones personales y vistas de procesos de agentes, separadas por dominio.

| Atributo | Valor |
|---|---|
| Agregado | AGG-19 Sesión de terminal |
| Responsable | Terminal · `TerminalSessionStore` (puente, AD-26) |
| Entrega | M2 |
| Requisitos | RF-TERMINAL-001, RF-TERMINAL-002, RF-TERMINAL-008, RF-TERMINAL-016, RF-TERMINAL-018 |
| Privilegios del rol de ejecución | Lectura, inserción y actualización |
| Retención | Categoría `salidas_terminal` por dominio (RF-TERMINAL-016) |
| Eliminación | Por la función de retención |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `id` | `uuid` | no | PK |
| `domain` | `text` | no | `CHECK IN ('personal','agente')` |
| `project_id` | `uuid` | sí | FK → projects |
| `run_id` | `uuid` | sí | FK → runs; solo dominio `agente` |
| `assignment_id` | `uuid` | sí | FK → step_assignments; solo dominio `agente` |
| `shell` | `text` | no | `CHECK IN ('powershell','cmd','git_bash')` |
| `cwd` | `text` | no |  |
| `tab_key` | `text` | sí | Disposición (RF-TERMINAL-018, PM) |
| `pane_key` | `text` | sí |  |
| `state` | `text` | no | `CHECK IN ('creando','activa','finalizada','cerrada','huerfana')` (REQUIREMENTS §13.3) |
| `exit_code` | `integer` | sí |  |
| `overflow_ref` | `text` | sí | Archivo comprimido con tiempo de vida fuera de PostgreSQL |
| `created_at` | `timestamptz` | no | Por defecto `now()` |
| `ended_at` | `timestamptz` | sí |  |
| `closed_at` | `timestamptz` | sí |  |

**Restricciones:** `domain = 'agente' OR (run_id IS NULL AND assignment_id IS NULL)` (RF-TERMINAL-008).

**Unicidad e índices:** (`project_id`, `state`); (`run_id`); (`assignment_id`).

##### `nous.backups`

Catálogo de copias completas y de su verificación.

| Atributo | Valor |
|---|---|
| Agregado | AGG-22 Copia de seguridad |
| Responsable | Memory · `BackupService` |
| Entrega | M1 |
| Requisitos | RF-MEMORY-013, RF-MEMORY-014, RNF-REC-002 |
| Privilegios del rol de ejecución | Lectura, inserción y actualización |
| Retención | Categoría `copias` |
| Eliminación | La fila se conserva como `eliminada`; los archivos se borran en el destino |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `id` | `uuid` | no | PK |
| `kind` | `text` | no | `CHECK IN ('manual','programada','previa_migracion','previa_restauracion')`; `programada` desde M3 |
| `state` | `text` | no | `CHECK IN ('en_curso','completada','verificada','fallida','expirada','eliminada')` |
| `destination` | `text` | no | Ruta del destino configurable |
| `manifest_sha256` | `sha256` | sí | Hash del manifiesto escrito en el destino |
| `versions` | `jsonb` | no | NOUS, esquema, PostgreSQL y `pg_dump` |
| `snapshot_id` | `text` | sí | Instantánea exportada usada |
| `size_bytes` | `bigint` | sí |  |
| `verification` | `jsonb` | sí | Recuentos, hashes y referencias inexistentes (debe ser 0) |
| `started_at` | `timestamptz` | no |  |
| `completed_at` | `timestamptz` | sí |  |
| `verified_at` | `timestamptz` | sí |  |
| `retention_until` | `timestamptz` | sí |  |
| `last_restored_at` | `timestamptz` | sí | Última restauración activada desde esta copia |

**Restricciones:** `(state = 'verificada') = (verified_at IS NOT NULL)` salvo en estados posteriores (`expirada`, `eliminada`).

**Unicidad e índices:** (`state`, `started_at` DESC).

#### 11.4.8 Conocimiento, decisiones y aprendizaje

##### `nous.knowledge_items`

Elemento lógico de conocimiento con ámbito, tipo, ciclo de vida y puntero a su versión vigente.

| Atributo | Valor |
|---|---|
| Agregado | AGG-23 Elemento de conocimiento |
| Responsable | Memory · `KnowledgeRepository` |
| Entrega | M3 |
| Requisitos | RF-MEMORY-002, RF-MEMORY-005, RF-MEMORY-008, RF-MEMORY-010, RF-MEMORY-015, RF-MEMORY-016 |
| Privilegios del rol de ejecución | Lectura, inserción y actualización |
| Retención | Categoría `conocimiento`; los fijados, nunca |
| Eliminación | Solo por la función de retención o `nous.purge_project` |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `id` | `uuid` | no | PK |
| `project_id` | `uuid` | sí | FK → projects; nulo = global promovido |
| `scope` | `text` | no | `CHECK IN ('proyecto','global')` |
| `kind` | `text` | no | `CHECK IN ('hecho','convencion','procedimiento','solucion','error_conocido')` |
| `lifecycle` | `text` | no | `CHECK IN ('candidato','vigente','posiblemente_obsoleto','invalidado','archivado')` |
| `pinned` | `boolean` | no | Ortogonal al ciclo de vida |
| `confidence` | `text` | no | `CHECK IN ('baja','media','alta')` |
| `current_version_id` | `uuid` | sí | FK → knowledge_versions; diferible |
| `validity_kind` | `text` | no | `CHECK IN ('indefinida','temporal','fuentes')` |
| `valid_until` | `timestamptz` | sí |  |
| `merged_into_id` | `uuid` | sí | FK → knowledge_items; duplicado fusionado |
| `row_version` | `integer` | no | Control optimista; empieza en 0 |
| `created_at` | `timestamptz` | no | Por defecto `now()` |
| `updated_at` | `timestamptz` | no |  |

**Restricciones:** `(scope = 'global') = (project_id IS NULL)`; `(validity_kind = 'temporal') = (valid_until IS NOT NULL)`; `merged_into_id IS NULL OR lifecycle = 'archivado'`.

**Unicidad e índices:** (`project_id`, `kind`, `lifecycle`); (`lifecycle`) WHERE `lifecycle = 'posiblemente_obsoleto'`; (`current_version_id`); (`merged_into_id`).

##### `nous.knowledge_versions`

Versiones inmutables del contenido de un elemento de conocimiento.

| Atributo | Valor |
|---|---|
| Agregado | AGG-23 Elemento de conocimiento |
| Responsable | Memory · `VersioningService` |
| Entrega | M3 |
| Requisitos | RF-MEMORY-007, RF-MEMORY-009, RF-MEMORY-010 |
| Privilegios del rol de ejecución | Lectura e inserción (solo anexado) |
| Retención | La de su elemento |
| Eliminación | Con su elemento |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `id` | `uuid` | no | PK |
| `item_id` | `uuid` | no | FK → knowledge_items |
| `version` | `integer` | no |  |
| `title` | `text` | no |  |
| `body` | `text` | no | Sin secretos (`SecretDetector` antes de persistir) |
| `language` | `text` | no | `CHECK IN ('es','otro')` |
| `search_vector` | `tsvector` | no | Generada: `nous_es` (`spanish` + `unaccent`) si `language = 'es'`; `nous_simple` si no |
| `content_hash` | `sha256` | no | Contenido normalizado (duplicados exactos) |
| `change_reason` | `text` | sí |  |
| `created_by` | `text` | no | `CHECK IN ('usuaria','evolution','restauracion')` |
| `restored_from_id` | `uuid` | sí | FK → knowledge_versions |
| `created_at` | `timestamptz` | no | Por defecto `now()` |

**Restricciones:** `(created_by = 'restauracion') = (restored_from_id IS NOT NULL)`.

**Unicidad e índices:** UNIQUE (`item_id`, `version`); GIN (`search_vector`); (`content_hash`); (`restored_from_id`).

##### `nous.knowledge_sources`

Procedencia y fuentes de vigencia. Una fusión de duplicados conserva todas.

| Atributo | Valor |
|---|---|
| Agregado | AGG-23 Elemento de conocimiento |
| Responsable | Memory · `KnowledgeRepository` |
| Entrega | M3 |
| Requisitos | RF-MEMORY-006, RF-MEMORY-008, RF-MEMORY-010, RF-MEMORY-015 |
| Privilegios del rol de ejecución | Lectura e inserción (solo anexado) |
| Retención | La de su elemento |
| Eliminación | Con su elemento |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `id` | `uuid` | no | PK |
| `item_id` | `uuid` | no | FK → knowledge_items |
| `version_id` | `uuid` | sí | FK → knowledge_versions |
| `origin_project_id` | `uuid` | sí | FK → projects; conservado en la promoción global |
| `run_id` | `uuid` | sí | FK → runs; ejecución verificada de origen |
| `agent_id` | `uuid` | sí | FK → agents |
| `file_path` | `text` | sí |  |
| `file_sha256` | `sha256` | sí |  |
| `commit_sha` | `text` | sí |  |
| `verified_by` | `text` | sí | `CHECK IN ('usuaria','pruebas','ejecucion_verificada','documentacion')` |
| `verification_note` | `text` | sí |  |
| `recorded_at` | `timestamptz` | no |  |

**Unicidad e índices:** (`item_id`); (`version_id`); (`run_id`); (`agent_id`); (`origin_project_id`, `file_path`).

##### `nous.decisions`

Registro de decisiones del proyecto con su estado y vínculos.

| Atributo | Valor |
|---|---|
| Agregado | AGG-24 Decisión |
| Responsable | Memory · `DecisionStore` |
| Entrega | M3 |
| Requisitos | RF-MEMORY-003, RF-MEMORY-007, RF-COUNCIL-008 |
| Privilegios del rol de ejecución | Lectura, inserción y actualización |
| Retención | Indefinida mientras exista el proyecto |
| Eliminación | Solo con `nous.purge_project` |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `id` | `uuid` | no | PK |
| `project_id` | `uuid` | no | FK → projects |
| `state` | `text` | no | `CHECK IN ('propuesta','aprobada','sustituida','retirada')` |
| `current_version_id` | `uuid` | sí | FK → decision_versions; diferible |
| `origin_run_id` | `uuid` | sí | FK → runs |
| `deliberation_id` | `uuid` | sí | FK → deliberations |
| `superseded_by_id` | `uuid` | sí | FK → decisions |
| `valid_from` | `timestamptz` | sí |  |
| `valid_until` | `timestamptz` | sí |  |
| `validity_condition` | `jsonb` | sí | Vigencia condicionada (fuentes) |
| `pinned` | `boolean` | no |  |
| `row_version` | `integer` | no | Control optimista; empieza en 0 |
| `created_at` | `timestamptz` | no | Por defecto `now()` |
| `updated_at` | `timestamptz` | no |  |

**Restricciones:** `(state = 'sustituida') = (superseded_by_id IS NOT NULL)`; `superseded_by_id IS DISTINCT FROM id`.

**Unicidad e índices:** (`project_id`, `state`); (`current_version_id`); (`origin_run_id`); (`deliberation_id`); (`superseded_by_id`).

##### `nous.decision_versions`

Versiones inmutables del contenido de una decisión.

| Atributo | Valor |
|---|---|
| Agregado | AGG-24 Decisión |
| Responsable | Memory · `VersioningService` |
| Entrega | M3 |
| Requisitos | RF-MEMORY-003, RF-MEMORY-007, RF-MEMORY-009 |
| Privilegios del rol de ejecución | Lectura e inserción (solo anexado) |
| Retención | La de su decisión |
| Eliminación | Con su decisión |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `id` | `uuid` | no | PK |
| `decision_id` | `uuid` | no | FK → decisions |
| `version` | `integer` | no |  |
| `context` | `text` | no |  |
| `alternatives` | `jsonb` | no |  |
| `decision` | `text` | no |  |
| `reason` | `text` | no |  |
| `language` | `text` | no | `CHECK IN ('es','otro')` |
| `search_vector` | `tsvector` | no | Generada como en `knowledge_versions` |
| `created_by` | `text` | no | `CHECK IN ('usuaria','council','restauracion')` |
| `restored_from_id` | `uuid` | sí | FK → decision_versions |
| `created_at` | `timestamptz` | no | Por defecto `now()` |

**Restricciones:** `(created_by = 'restauracion') = (restored_from_id IS NOT NULL)`.

**Unicidad e índices:** UNIQUE (`decision_id`, `version`); GIN (`search_vector`); (`restored_from_id`).

##### `nous.evolution_proposals`

Propuestas de aprendizaje. Nunca modifican nada sin aprobación.

| Atributo | Valor |
|---|---|
| Agregado | AGG-27 Propuesta de Evolution |
| Responsable | Evolution · `ProposalStore` |
| Entrega | M3 |
| Requisitos | RF-EVO-001, RF-EVO-003, RF-EVO-006, RF-EVO-007, RF-EVO-011, RN-006, RN-012 |
| Privilegios del rol de ejecución | Lectura, inserción y actualización |
| Retención | Aprobadas y aplicadas: indefinida (procedencia). Rechazadas: categoría `conocimiento` |
| Eliminación | Por la función de retención |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `id` | `uuid` | no | PK |
| `project_id` | `uuid` | sí | FK → projects |
| `kind` | `text` | no | `CHECK IN ('conocimiento','procedimiento','invalidacion','fusion_duplicados','promocion_global','error_recurrente','skill_nueva','skill_actualizacion','configuracion')`; las de Skills y errores recurrentes, en PM |
| `state` | `text` | no | `CHECK IN ('candidata','en_revision','aprobada','rechazada','aplicada','archivada')` |
| `payload` | `jsonb` | no | Contenido propuesto |
| `reason` | `text` | no |  |
| `diff_sha256` | `sha256` | sí | FK → artifacts(sha256) |
| `source_run_id` | `uuid` | sí | FK → runs; ejecución verificada (RN-012) |
| `target_knowledge_item_id` | `uuid` | sí | FK → knowledge_items |
| `target_skill_id` | `uuid` | sí | FK → skills |
| `approval_id` | `uuid` | sí | FK → approvals |
| `created_at` | `timestamptz` | no | Por defecto `now()` |
| `decided_at` | `timestamptz` | sí |  |

**Restricciones:** `state NOT IN ('aprobada','aplicada') OR approval_id IS NOT NULL`; `kind <> 'configuracion' OR NOT (payload ? 'policy')`: nunca políticas de Sentinel (RF-SENTINEL-019).

**Unicidad e índices:** (`state`); (`project_id`, `created_at` DESC); (`diff_sha256`); (`source_run_id`); (`target_knowledge_item_id`); (`target_skill_id`); (`approval_id`).

##### `nous.ab_experiments`

Comparación controlada según BM-12.

| Atributo | Valor |
|---|---|
| Agregado | AGG-29 Experimento A/B |
| Responsable | Cortex · `ExperimentStore` |
| Entrega | M2 |
| Requisitos | RF-CORTEX-013, RNF-TOK-002, RNF-TOK-003 |
| Privilegios del rol de ejecución | Lectura, inserción y actualización |
| Retención | Indefinida (evidencia de decisiones de Cortex) |
| Eliminación | Nunca si respalda una decisión vigente |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `id` | `uuid` | no | PK |
| `subject` | `text` | no | `CHECK IN ('perfil','estrategia_contexto','procedimiento','skill')` |
| `hypothesis` | `text` | no |  |
| `task_set` | `jsonb` | no | Conjunto fijo de tareas |
| `variants` | `jsonb` | no | Configuración de A y B |
| `conditions` | `jsonb` | no | Proveedor, modelo, perfil y configuración |
| `state` | `text` | no | `CHECK IN ('borrador','en_curso','completado','cancelado','invalido')` |
| `result` | `jsonb` | sí | Métricas por categoría, calidad y conclusión |
| `created_at` | `timestamptz` | no | Por defecto `now()` |
| `completed_at` | `timestamptz` | sí |  |

**Unicidad e índices:** (`state`).

##### `nous.ab_trials`

Ensayo de una variante sobre una tarea del conjunto.

| Atributo | Valor |
|---|---|
| Agregado | AGG-29 Experimento A/B |
| Responsable | Cortex · `ExperimentStore` |
| Entrega | M2 |
| Requisitos | RF-CORTEX-013 |
| Privilegios del rol de ejecución | Lectura, inserción y actualización |
| Retención | La de su experimento |
| Eliminación | Con su experimento |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `id` | `uuid` | no | PK |
| `experiment_id` | `uuid` | no | FK → ab_experiments |
| `variant` | `text` | no |  |
| `task_key` | `text` | no |  |
| `repetition` | `integer` | no |  |
| `run_id` | `uuid` | sí | FK → runs |
| `valid` | `boolean` | no |  |
| `invalid_reason` | `text` | sí |  |
| `metrics` | `jsonb` | sí |  |

**Restricciones:** `valid OR invalid_reason IS NOT NULL`.

**Unicidad e índices:** UNIQUE (`experiment_id`, `variant`, `task_key`, `repetition`); (`run_id`).

#### 11.4.9 Skills administradas

##### `nous.skills`

Elemento lógico de una Skill de tipo B.

| Atributo | Valor |
|---|---|
| Agregado | AGG-28 Skill administrada |
| Responsable | Skills · `SkillRegistryStore` (puente, AD-26) |
| Entrega | M3 |
| Requisitos | RF-SKILLS-003, RF-SKILLS-012, RN-006 |
| Privilegios del rol de ejecución | Lectura, inserción y actualización |
| Retención | Permanente |
| Eliminación | Nunca: se revoca |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `id` | `uuid` | no | PK |
| `namespace` | `text` | no |  |
| `name` | `text` | no |  |
| `description` | `text` | no |  |
| `origin` | `text` | no | `CHECK IN ('importada','evolution','usuaria')` |
| `license` | `text` | sí | Obligatoria para activar |
| `provenance` | `jsonb` | no | Origen verificable y atribución |
| `current_version_id` | `uuid` | sí | FK → skill_versions; diferible |
| `row_version` | `integer` | no | Control optimista; empieza en 0 |
| `created_at` | `timestamptz` | no | Por defecto `now()` |
| `updated_at` | `timestamptz` | no |  |

**Unicidad e índices:** UNIQUE (`namespace`, `name`); (`current_version_id`).

##### `nous.skill_versions`

Versiones inmutables del paquete con su ciclo de vida (cuarentena, revisión, aprobación).

| Atributo | Valor |
|---|---|
| Agregado | AGG-28 Skill administrada |
| Responsable | Skills con `VersioningService` |
| Entrega | M3 |
| Requisitos | RF-SKILLS-003, RF-SKILLS-005, RF-SKILLS-006, RF-SKILLS-007, RF-SKILLS-008, RF-SKILLS-010, RN-005 |
| Privilegios del rol de ejecución | Lectura, inserción y actualización |
| Retención | Permanente (restauración) |
| Eliminación | Nunca |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `id` | `uuid` | no | PK |
| `skill_id` | `uuid` | no | FK → skills |
| `semver` | `text` | no | `CHECK (semver ~ '^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$')` |
| `package_sha256` | `sha256` | no | FK → artifacts(sha256) |
| `files` | `jsonb` | no | Ruta → SHA-256 por archivo |
| `changelog` | `text` | no |  |
| `lifecycle` | `text` | no | `CHECK IN ('propuesta','cuarentena','en_revision','aprobada','rechazada','suspendida','obsoleta','revocada')` |
| `analysis` | `jsonb` | sí | Análisis estático de la cuarentena |
| `permissions_requested` | `jsonb` | no |  |
| `permissions_granted` | `jsonb` | sí | Concedidos solo por Sentinel |
| `compatibility` | `jsonb` | sí | Por tipo de adaptador |
| `dependencies` | `jsonb` | sí | Verificadas sin instalarlas |
| `evolution_proposal_id` | `uuid` | sí | FK → evolution_proposals |
| `restored_from_id` | `uuid` | sí | FK → skill_versions |
| `created_at` | `timestamptz` | no | Por defecto `now()` |

**Unicidad e índices:** UNIQUE (`skill_id`, `semver`); (`package_sha256`); (`evolution_proposal_id`); (`restored_from_id`); (`lifecycle`).

##### `nous.skill_activations`

Activación de una versión aprobada para un proyecto o agente compatible.

| Atributo | Valor |
|---|---|
| Agregado | AGG-28 Skill administrada |
| Responsable | Skills · `SkillRegistryStore` (puente, AD-26) |
| Entrega | PM |
| Requisitos | RF-SKILLS-009, RF-SKILLS-011, RF-CORTEX-006, RN-006 |
| Privilegios del rol de ejecución | Lectura, inserción y actualización |
| Retención | Permanente |
| Eliminación | Nunca |

| Columna | Tipo | Nulo | Restricciones y notas |
|---|---|---|---|
| `id` | `uuid` | no | PK |
| `skill_version_id` | `uuid` | no | FK → skill_versions |
| `project_id` | `uuid` | sí | FK → projects |
| `agent_id` | `uuid` | sí | FK → agents |
| `state` | `text` | no | `CHECK IN ('activa','inactiva')` |
| `approval_id` | `uuid` | no | FK → approvals |
| `activated_at` | `timestamptz` | no |  |
| `deactivated_at` | `timestamptz` | sí |  |

**Restricciones:** `(state = 'inactiva') = (deactivated_at IS NOT NULL)`.

**Unicidad e índices:** UNIQUE NULLS NOT DISTINCT (`skill_version_id`, `project_id`, `agent_id`); (`project_id`); (`agent_id`); (`approval_id`).

### 11.5 Privilegios del rol de ejecución

| Clase | Privilegios | Tablas |
|---|---|---|
| Lectura | `SELECT` | `environment`, `schema_migrations` |
| Solo anexado | `SELECT`, `INSERT` | `agent_checks`, `profile_versions`, `tasks`, `run_step_dependencies`, `run_transitions`, `events`, `consumption_entries`, `quota_snapshots`, `context_items`, `step_outputs`, `output_sources`, `discrepancy_outputs`, `policies`, `audit_log`, `knowledge_versions`, `knowledge_sources`, `decision_versions` |
| Mutable | `SELECT`, `INSERT`, `UPDATE` | `projects`, `project_sources`, `agents`, `agent_sessions`, `profiles`, `runs`, `run_steps`, `run_participants`, `step_assignments`, `run_effects`, `approvals`, `budgets`, `context_manifests`, `artifacts`, `artifact_refs`, `discrepancies`, `review_findings`, `deliberations`, `worktrees`, `operations`, `operation_files`, `processes`, `terminal_sessions`, `retention_policies`, `backups`, `knowledge_items`, `decisions`, `evolution_proposals`, `skills`, `skill_versions`, `skill_activations`, `ab_experiments`, `ab_trials` |
| Mutable con eliminación | `SELECT`, `INSERT`, `UPDATE`, `DELETE` | `settings`, `agent_capabilities` |

- El rol de ejecución no tiene `DELETE` sobre ninguna tabla con historial. Las eliminaciones las hacen las funciones de la sección 11.7.
- Las tablas de solo anexado tienen además un disparador que rechaza `UPDATE` y `DELETE`, como defensa en profundidad frente a un error de privilegios.
- Estas restricciones protegen frente a errores del código. **No protegen frente a un proceso con las credenciales del rol de migración** (REQUIREMENTS §15.3; SECURITY.md, riesgo residual).

### 11.6 Integridad

**Garantizada por el esquema:** claves primarias y foráneas, `CHECK` de enumeraciones y de coherencia entre columnas, unicidad, privilegios y disparadores de protección.

**Garantizada por el dominio y comprobada periódicamente.** La verificación de integridad de Memory (ARCHITECTURE sección 16.7) se ejecuta de forma programada, al arrancar tras un cierre inesperado y después de cada restauración. Comprueba:

| Comprobación | Regla |
|---|---|
| Ejecución y tarea | `runs.project_id` = proyecto de su tarea |
| Plan | Dependencias dentro de la misma ejecución y sin ciclos (INV-15) |
| Revisión | Agente revisor distinto del agente autor (INV-41) |
| Artefactos | Cada `sha256` referenciado existe en disco y su contenido coincide (INV-35, INV-36) |
| Auditoría | Cadena de *hashes* íntegra (INV-64) |
| *Worktrees* | Directorios sin fila, filas sin directorio y *worktrees* sin ejecución activa (huérfanos) |
| Procesos | Procesos vivos de instancias anteriores de NOUS (RNF-REC-003) |
| Políticas | Una sola versión activa por ámbito (INV-63) |

Un fallo se informa con E-INTEGRITY, se audita y nunca se corrige de forma silenciosa.

### 11.7 Retención, eliminación y funciones de mantenimiento

Las funciones son propiedad del rol de migración, se declaran `SECURITY DEFINER` con `search_path` fijo y el rol de ejecución solo puede invocarlas. Todas admiten un modo de **vista previa** que informa de lo que eliminarían y del espacio a recuperar (RF-STORAGE-011), y todas registran cada eliminación en la auditoría (RN-017).

| Función | Uso | Entrega |
|---|---|---|
| `nous.apply_retention(categoria, vista_previa)` | Elimina por categoría según `retention_policies` | M3 (bajo demanda y programada) |
| `nous.collect_artifacts(vista_previa)` | Marca para recolección los artefactos sin referencias; el borrado de archivos lo hace Memory después | M1 |
| `nous.purge_project(proyecto, vista_previa)` | Elimina los datos de un proyecto a petición, en orden explícito de dependencias | M3 (RF-PROJ-016) |
| `nous.activate_policy(politica)` | Cambia la versión activa de un ámbito de forma atómica | M1 |

**Protecciones comunes (RN-017).** Ninguna función elimina:

1. aprobaciones pendientes, ni los datos que una aprobación pendiente necesita para resolverse;
2. *worktrees* o ramas con cambios sin integrar;
3. elementos fijados (`pinned`) ni sus dependencias;
4. operaciones no terminales;
5. datos requeridos por la auditoría: la propia auditoría (salvo su retención con sello de corte), las operaciones `aplicar_cambios` y `git_remota`, y las comprobaciones que habilitan la versión en uso de un adaptador.

**Categorías y valores candidatos**

| Categoría | Contenido | Valor inicial candidato | Fuente |
|---|---|---|---|
| `sesiones_eventos` | Eventos en bruto, sesiones de agente, comprobaciones antiguas | 30 a 90 días | RF-STORAGE-003 |
| `transcripciones` | Contexto enviado y transcripciones | Pendiente de P6 y BM-10 | RF-STORAGE-003 |
| `salidas_terminal` | Salidas y desbordamientos de terminal | Por tipo de sesión | RF-TERMINAL-016 |
| `evidencias` | Evidencias de ejecuciones | Configurable; las de ejecuciones verificadas, más tiempo | RF-PROJ-012 |
| `conocimiento` | Propuestas rechazadas y elementos archivados | Configurable | RF-STORAGE-003 |
| `temporales` | Artefactos temporales | 24 horas | RF-STORAGE-006 |
| `copias` | Catálogo y archivos de copias | Configurable | DP-12 |
| `auditoria` | Auditoría | Política propia; compactación pendiente de BM-10 | DP-19 |
| `metadatos_operativos` | Procesos y lecturas de cuota | 30 días | Este documento |

Ninguna cifra candidata es una garantía (REQUIREMENTS §11.1).

### 11.8 Entrega por tabla

Las 54 tablas representan el **diseño completo previsto** del producto, no el alcance de M0. Cada entrega crea únicamente las tablas y columnas que necesitan sus funcionalidades, respetando AD-26 y AD-27 y sin dependencias circulares entre módulos; ninguna entrega adelanta tablas de entregas posteriores. Una tabla se crea en la migración de la entrega indicada. Las columnas marcadas "desde M*n*" se añaden en la entrega correspondiente siguiendo el patrón de expansión y contracción (ARCHITECTURE sección 16.5).

| Entrega | Tablas | Número |
|---|---|---|
| M0 | `environment`, `schema_migrations`, `projects`, `settings`, `agents`, `tasks`, `runs`, `run_transitions`, `audit_log` | 9 |
| M1 | `project_sources`, `agent_capabilities`, `agent_checks`, `agent_sessions`, `run_steps`, `run_step_dependencies`, `run_participants`, `step_assignments`, `run_effects`, `events`, `approvals`, `budgets`, `consumption_entries`, `quota_snapshots`, `context_manifests`, `context_items`, `artifacts`, `artifact_refs`, `step_outputs`, `processes`, `policies`, `backups` | 22 |
| M2 | `profiles`, `profile_versions`, `output_sources`, `discrepancies`, `discrepancy_outputs`, `worktrees`, `operations`, `operation_files`, `terminal_sessions`, `ab_experiments`, `ab_trials` | 11 |
| M3 | `review_findings`, `deliberations`, `retention_policies`, `knowledge_items`, `knowledge_versions`, `knowledge_sources`, `decisions`, `decision_versions`, `evolution_proposals`, `skills`, `skill_versions` | 11 |
| PM | `skill_activations` | 1 |
| **Total** | | **54** |

---

## 12. Datos fuera de PostgreSQL

Rutas relativas a la raíz de datos del entorno (ARCHITECTURE sección 16.3).

| Dato | Ubicación | Formato e integridad | En la copia | Retención | Entrega |
|---|---|---|---|---|---|
| Contenido de artefactos | `data\artifacts\sha256\<2>\<2>\<hash>` | Inmutable, comprimido según el tipo; *hash* verificado | Sí, los referenciados | La de sus referencias | M1 |
| Marca de entorno en disco | `nous-environment.json` en la raíz | Entorno e identificador de instalación | No (cada raíz tiene la suya) | Permanente | M0 |
| Credenciales de NOUS | `secrets\` | Cada secreto cifrado con la API asíncrona de `safeStorage` (DPAPI de la cuenta) | **Nunca** | Hasta que la usuaria las elimine | M0 |
| Diario local de respaldo | `journal\` | JSON por líneas, solo anexado, sincronizado a disco antes de confirmar; reconciliado por `events.id` | No | Hasta su reconciliación | M1 |
| Registros técnicos | `logs\` | JSON por líneas, redactados; rotación 10 MB × 10 | No | 30 días (RF-STORAGE-001) | M0 |
| Temporales | `tmp\` | Libre | No | 24 h (RF-STORAGE-006) | M0 |
| Caché de Cortex | `cache\` | Clave por *hash*, TTL, LRU, tope candidato 500 MB | No (regenerable) | Tope y TTL (RF-STORAGE-002) | M3 |
| Desbordamiento de terminal | `terminal\` | Comprimido con tiempo de vida | No | RF-TERMINAL-016 | M2 |
| Perfiles aislados de agentes | `profiles\<agente>\` | Configuración mínima de NOUS y credenciales del proveedor, que NOUS **no lee** | **Nunca** | Mientras exista el agente | M1 |
| *Worktrees* | `%LOCALAPPDATA%\NOUS\worktrees\<proyecto>\<ejecución>\<participante>\` | Repositorio Git | No (se advierte si hay cambios pendientes) | Hasta integrar o descartar | M2 |
| Paquetes de Skills de tipo B | `data\skills\<espacio>\<nombre>\<versión>\` | *Hash* por archivo | Sí | Permanente | PM |
| Salida de Graphify | Pendiente de DP-07 | Derivada | No | Caché | M3 (condicionado) |
| Copias | Destino configurable, preferiblemente fuera del SSD principal | Manifiesto con *hashes* y versiones | — | Categoría `copias` | M1 |
| Exportaciones | Destino elegido por la usuaria | JSON con esquema versionado y Markdown, sin secretos (RF-MEMORY-012) | — | De la usuaria | M3 |
| Archivos del proyecto | Carpeta de la usuaria | Git | — | — | Solo se modifican mediante operaciones aprobadas |

---

## 13. Clasificación de los datos

| Clase | Definición | Ejemplos |
|---|---|---|
| **Persistente** | Fuente de verdad que debe sobrevivir a reinicios y entrar en las copias | Todas las tablas de la sección 11.4; contenido de artefactos; paquetes de Skills |
| **Temporal** | Necesario solo durante una operación o hasta su reconciliación | `tmp\`, diario de respaldo, desbordamiento de terminal, búferes de los hosts, estado efímero de la interfaz |
| **Derivado** | Se recalcula desde datos persistentes o externos; no se persiste o se guarda solo como caché | Estado Git del proyecto; estado operativo del agente; consumo acumulado frente al presupuesto; métricas por agente y tipo de tarea (RF-NEXUS-013, RF-CORTEX-010); grupos de errores recurrentes (RF-EVO-002); métricas de Skills (RF-CORTEX-006); inventario de Skills visibles (RF-SKILLS-002); notificaciones; uso del almacenamiento (RF-STORAGE-008); salida de Graphify |
| **Externo** | Pertenece a otro sistema; NOUS guarda como mucho una referencia | Sesiones y credenciales de los proveedores; archivos y repositorio del proyecto; destinos de copias; cuotas del proveedor (guardadas como lecturas fechadas) |

Las métricas derivadas se calculan con consultas o vistas que **excluyen siempre las ejecuciones simuladas** (INV-21). Una vista materializada solo se introduce si BM-06 o BM-10 la justifican.

---

## 14. Entornos de datos

| Aspecto | `nous_dev` | `nous_test` | `nous_app` | `nous_app_verify` |
|---|---|---|---|---|
| Marca | `dev` | `test` | `app` | `verify` |
| Uso | Compilaciones de desarrollo | Suites automatizadas | Uso cotidiano con datos reales | Restauraciones de prueba de las copias |
| Esquema | `nous` | Un `t_<ejecución>` por ejecución de prueba | `nous` | `nous`, vaciado antes de cada verificación |
| Datos | Sintéticos, simulados o proyectos de prueba | Datos de prueba generados con credenciales ficticias (ARCHITECTURE sección 24.3) | Reales | Copia restaurada, temporal |
| Operaciones destructivas | Solo mediante `tools/db/` con salvaguarda | Permitidas con marca `test` | Nunca sin confirmación y copia verificada previa | Permitidas para la verificación |
| Raíz de datos | `entornos\dev\` | `entornos\test\<ejecución>\` | `%LOCALAPPDATA%\NOUS\` | Directorio temporal de verificación |
| Entrega | M0 | M0 | M1 | M1 |

**Reglas**

1. Las cuatro bases aplican **las mismas migraciones**; ninguna tiene tablas propias, salvo la marca de entorno.
2. Ningún dato real se copia a `nous_dev` ni a `nous_test`. Si la usuaria necesita reproducir un problema, exporta los datos y los revisa antes (RNF-PRIV-003).
3. Las ejecuciones simuladas pueden existir en cualquier entorno, siempre marcadas (RN-021).
4. `EnvironmentGuard` impide cualquier operación cuando la marca de la base, la marca en disco y el entorno configurado no coinciden (ARCHITECTURE sección 16.4).

---

## 15. Decisiones del modelo

| ID | Decisión | Alternativa descartada | Justificación |
|---|---|---|---|
| DM-01 | Agregados pequeños referenciados por identificador | Un agregado por ejecución con todo su contenido | Escrituras concurrentes de módulos distintos (Fusion, Council, Cortex) sin bloquear la ejecución; transacciones cortas |
| DM-02 | El plan no es una tabla: son los pasos, sus dependencias y `runs.plan_template` | Tabla `plans` | El plan no existe sin su ejecución y no tiene ciclo de vida propio |
| DM-03 | El proveedor es un atributo declarado por el adaptador | Tabla `providers` | El catálogo de proveedores lo define el código de los adaptadores; no hay datos propios que gestionar |
| DM-04 | Evidencia = referencia de artefacto con `evidence = true` | Tabla `evidences` | Misma estructura; una sola política de retención y recolección |
| DM-05 | Tablas de versiones por agregado, gestionadas por un único `VersioningService` | Tabla genérica de versiones | Claves foráneas reales y contenidos tipados; un único mecanismo, como exigen RF-MEMORY-007 y RF-SKILLS-010 |
| DM-06 | Enumeraciones como `text` con `CHECK` | Tipos `ENUM` de PostgreSQL | Ampliar un `CHECK` es una migración simple y reversible |
| DM-07 | UUID v4 con `crypto.randomUUID()` | UUID v7 o secuencias globales | Sin dependencias nuevas; el orden lo dan las secuencias por ejecución y las marcas de tiempo |
| DM-08 | Todas las FK con `ON DELETE RESTRICT`; eliminación solo por funciones de mantenimiento | `CASCADE` en las composiciones | Ningún borrado accidental puede alcanzar datos protegidos por RN-017; cada eliminación se audita |
| DM-09 | Estado operativo del agente no persistido | Persistir los diez estados | Se recalcula al arrancar; persistirlo daría estados obsoletos tras un cierre |
| DM-10 | Ciclo de vida de la Skill repartido entre versión y activación | Estado único en `skills` | Una actualización entra en cuarentena mientras la versión anterior sigue activa (RF-EVO-007) |
| DM-11 | Decisiones como agregado propio | Un tipo más de conocimiento | Estados distintos (RF-MEMORY-003) y vínculos con deliberaciones |
| DM-12 | Configuración genérica con catálogo tipado (`settings`); políticas en su propia tabla | Una tabla por tipo de preferencia | Menos tablas; las políticas exigen versiones, auditoría y un único puerto de escritura (RF-SENTINEL-019) |
| DM-13 | Auditoría sin FK al proyecto | FK con `RESTRICT` | La auditoría mínima debe sobrevivir a la eliminación de un proyecto (RF-PROJ-016, DP-19) |
| DM-14 | Extensiones en `nous_ext`; configuraciones de búsqueda `nous_es` (`spanish` + `unaccent`) y `nous_simple` (`simple` + `unaccent`) en el esquema de la aplicación | Extensiones en `public` | Privilegios mínimos y esquemas de prueba autocontenidos (DP-06, ARCHITECTURE sección 16.7) |
| DM-15 | Propósito (*overhead*) separado de la categoría de consumo | Una sola dimensión | Un resumen tiene tokens de entrada y salida; mezclar ambas dimensiones impediría sumar sin duplicar (RF-CORTEX-014) |
| DM-16 | Marca `simulated` en tareas, ejecuciones, eventos, salidas, consumo y agentes | Base separada para simulaciones | Las simulaciones usan la misma máquina de estados (REQUIREMENTS §13.1, regla 10); las consultas las excluyen de métricas y aprendizaje |
| DM-17 | Sin particionado en el MVP | Particionar `events` desde M1 | Solo si BM-10 lo justifica (ARCHITECTURE sección 16.9) |

---

## 16. Trazabilidad y pendientes

### 16.1 Trazabilidad

Requisitos con representación directa en el esquema. El resto de los requisitos (interfaz, rendimiento, proceso) no tiene datos propios o se cubre en ARCHITECTURE sección 29.

| Grupo | Requisitos | Tablas |
|---|---|---|
| RF-CORE | RF-CORE-001, RF-CORE-002, RF-CORE-003, RF-CORE-004, RF-CORE-006, RF-CORE-007, RF-CORE-008, RF-CORE-009, RF-CORE-011, RF-CORE-012, RF-CORE-013, RF-CORE-014, RF-CORE-015, RF-CORE-016, RF-CORE-017, RF-CORE-018, RF-CORE-019, RF-CORE-020, RF-CORE-021 | `approvals`, `events`, `operation_files`, `operations`, `output_sources`, `review_findings`, `run_effects`, `run_participants`, `run_step_dependencies`, `run_steps`, `run_transitions`, `runs`, `step_assignments`, `step_outputs`, `tasks` |
| RF-CORTEX | RF-CORTEX-001, RF-CORTEX-003, RF-CORTEX-005, RF-CORTEX-006, RF-CORTEX-007, RF-CORTEX-009, RF-CORTEX-011, RF-CORTEX-012, RF-CORTEX-013, RF-CORTEX-014, RF-CORTEX-015 | `ab_experiments`, `ab_trials`, `agent_sessions`, `budgets`, `consumption_entries`, `context_items`, `context_manifests`, `profile_versions`, `profiles`, `quota_snapshots`, `skill_activations` |
| RF-COUNCIL | RF-COUNCIL-001, RF-COUNCIL-002, RF-COUNCIL-003, RF-COUNCIL-005, RF-COUNCIL-006, RF-COUNCIL-008 | `decisions`, `deliberations` |
| RF-EVO | RF-EVO-001, RF-EVO-003, RF-EVO-006, RF-EVO-007, RF-EVO-011 | `evolution_proposals` |
| RF-FUSION | RF-FUSION-003, RF-FUSION-004, RF-FUSION-006 | `discrepancies`, `discrepancy_outputs`, `step_outputs` |
| RF-MEMORY | RF-MEMORY-001, RF-MEMORY-002, RF-MEMORY-003, RF-MEMORY-004, RF-MEMORY-005, RF-MEMORY-006, RF-MEMORY-007, RF-MEMORY-008, RF-MEMORY-009, RF-MEMORY-010, RF-MEMORY-013, RF-MEMORY-014, RF-MEMORY-015, RF-MEMORY-016 | `artifact_refs`, `artifacts`, `backups`, `decision_versions`, `decisions`, `environment`, `events`, `knowledge_items`, `knowledge_sources`, `knowledge_versions`, `run_transitions`, `runs`, `schema_migrations` |
| RF-MODE | RF-MODE-001, RF-MODE-002, RF-MODE-005, RF-MODE-007 | `budgets`, `profiles`, `review_findings`, `run_participants`, `step_outputs`, `tasks` |
| RF-NEXUS | RF-NEXUS-001, RF-NEXUS-003, RF-NEXUS-004, RF-NEXUS-005, RF-NEXUS-007, RF-NEXUS-010, RF-NEXUS-013, RF-NEXUS-014, RF-NEXUS-018, RF-NEXUS-019, RF-NEXUS-020 | `agent_capabilities`, `agent_checks`, `agent_sessions`, `agents`, `consumption_entries`, `events`, `settings`, `step_assignments` |
| RF-PROJ | RF-PROJ-001, RF-PROJ-002, RF-PROJ-003, RF-PROJ-004, RF-PROJ-005, RF-PROJ-006, RF-PROJ-008, RF-PROJ-009, RF-PROJ-010, RF-PROJ-011, RF-PROJ-012, RF-PROJ-013, RF-PROJ-014, RF-PROJ-015, RF-PROJ-016, RF-PROJ-017 | `agent_sessions`, `artifact_refs`, `artifacts`, `audit_log`, `operation_files`, `operations`, `project_sources`, `projects`, `review_findings`, `run_effects`, `worktrees` |
| RF-SENTINEL | RF-SENTINEL-004, RF-SENTINEL-006, RF-SENTINEL-008, RF-SENTINEL-009, RF-SENTINEL-011, RF-SENTINEL-012, RF-SENTINEL-014, RF-SENTINEL-017, RF-SENTINEL-019, RF-SENTINEL-021, RF-SENTINEL-025 | `agent_capabilities`, `agent_checks`, `approvals`, `audit_log`, `context_items`, `context_manifests`, `policies`, `processes`, `project_sources` |
| RF-SKILLS | RF-SKILLS-003, RF-SKILLS-005, RF-SKILLS-006, RF-SKILLS-007, RF-SKILLS-008, RF-SKILLS-009, RF-SKILLS-010, RF-SKILLS-011, RF-SKILLS-012 | `skill_activations`, `skill_versions`, `skills` |
| RF-STORAGE | RF-STORAGE-001, RF-STORAGE-003, RF-STORAGE-004, RF-STORAGE-005, RF-STORAGE-007 | `artifact_refs`, `artifacts`, `retention_policies`, `worktrees` |
| RF-STUDIO | RF-STUDIO-003, RF-STUDIO-004, RF-STUDIO-008, RF-STUDIO-010, RF-STUDIO-012 | `agent_checks`, `approvals`, `projects`, `settings` |
| RF-TERMINAL | RF-TERMINAL-001, RF-TERMINAL-002, RF-TERMINAL-008, RF-TERMINAL-016, RF-TERMINAL-018 | `settings`, `terminal_sessions` |
| RF-UX | RF-UX-002, RF-UX-003 | `agents`, `settings` |
| RN-002 | RN-002 | `approvals` |
| RN-005 | RN-005 | `skill_versions` |
| RN-006 | RN-006 | `evolution_proposals`, `skill_activations`, `skills` |
| RN-007 | RN-007 | `run_participants` |
| RN-008 | RN-008 | `run_participants` |
| RN-012 | RN-012 | `evolution_proposals`, `runs` |
| RN-014 | RN-014 | `budgets`, `consumption_entries` |
| RN-017 | RN-017 | `artifact_refs`, `audit_log`, `retention_policies`, `worktrees` |
| RN-018 | RN-018 | `policies` |
| RN-021 | RN-021 | `agents`, `events`, `runs`, `tasks` |
| RN-026 | RN-026 | `review_findings`, `run_participants` |
| RN-027 | RN-027 | `approvals` |
| RN-028 | RN-028 | `context_manifests` |
| RN-031 | RN-031 | `approvals`, `budgets` |
| RNF-PRIV | RNF-PRIV-003 | `settings` |
| RNF-REC | RNF-REC-001, RNF-REC-002, RNF-REC-003 | `backups`, `events`, `processes` |
| RNF-SEC | RNF-SEC-006 | `audit_log` |
| RNF-TEST | RNF-TEST-003 | `environment`, `schema_migrations` |
| RNF-TOK | RNF-TOK-001, RNF-TOK-002, RNF-TOK-003 | `ab_experiments`, `consumption_entries` |

**149 requisitos** citados por **54 tablas**; agregados AGG-01 a AGG-29; invariantes INV-01 a INV-67; decisiones DM-01 a DM-17.

### 16.2 Pendientes que no bloquean este modelo

| Pendiente | Efecto en el modelo | Se resuelve en |
|---|---|---|
| PoC-06 (terminación de árboles) | Valor de `processes.containment` | M1 |
| PoC-05 (reanudación de sesiones) | Uso de `context_manifests.differential` | M2 |
| PoC-10 (entrega de Skills) | Uso de `skill_activations` | PM |
| DP-06 (similitud) | Detección de duplicados por similitud además de la exacta | M3 |
| DP-11, DP-23 | Contenido inicial de `profile_versions.params` | M2 |
| DP-19 y BM-10 | Compactación y sellos de corte de la auditoría; particionado | M3 |
| DP-22 | Umbral de muestra para el enrutamiento | M3 |
| Valores de retención de P6 | Contenido inicial de `retention_policies` | M3 |
