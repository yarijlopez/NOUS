# NOUS

> **Muchas mentes. Una inteligencia en evolución.**

NOUS es una aplicación de escritorio local para Windows 11 que orquesta varios agentes de IA de programación —Claude Code, Codex y METIS— sobre los proyectos de su usuaria. Los agentes trabajan por separado o colaboran en seis modos, bajo supervisión humana, con contexto preparado de forma selectiva y con controles de seguridad verificables.

> **Estado:** en desarrollo temprano. La entrega M0 (Fundación) está implementada, pero **no completada**: faltan el aprovisionamiento de PostgreSQL, las pruebas que dependen de él y la revisión. **Ningún agente real está integrado todavía.** La sección [Estado actual](#estado-actual) detalla qué funciona hoy.

---

## Objetivos

- **Orquestar agentes heterogéneos** con un contrato neutral, de modo que la colaboración no dependa de un proveedor concreto.
- **Colaborar de verdad:** comparar, fusionar, revisar y deliberar entre agentes con resultados trazables.
- **Gastar menos contexto:** enviar a cada agente solo lo necesario, con presupuestos y registro del consumo.
- **Aprender de forma controlada:** conocimiento por proyecto, versionado y con procedencia; las mejoras las aprueba la usuaria.
- **Seguridad primero:** aislamiento de cada agente, aprobaciones humanas para las acciones sensibles y auditoría.
- **Todo en local:** datos, memoria y orquestación en el equipo de la usuaria, con PostgreSQL 17.

## Arquitectura

NOUS es un **monolito modular hexagonal** en un único paquete npm:

- **`main`** (Electron) aloja los módulos y la raíz de composición.
- **Renderer aislado** (React): solo habla con `main` por un IPC validado.
- **Procesos auxiliares:** `agent-host` para los agentes y `pty-host` para la terminal.

Cada módulo tiene capas `domain`, `application` e `infrastructure`, con puertos y adaptadores. Las reglas de dependencia se comprueban automáticamente.

```text
┌──────────────────────────── Renderer (NOUS Studio, React) ────────────────────────────┐
│  Shell Arctic Glass · siete vistas · mapa neuronal   ──  window.nous (IPC validado)   │
└───────────────────────────────────────────┬───────────────────────────────────────────┘
                                            │ contextBridge + Zod + validación de remitente
┌──────────────────────────────────── main (Electron) ──────────────────────────────────┐
│  Gateway IPC · Core · Nexus · Cortex · Fusion · Council · Memory · Evolution · Skills │
│  Terminal · Sentinel (transversal)                                                     │
└───────────────┬───────────────────────────────┬─────────────────────────┬─────────────┘
                │ utilityProcess                │ utilityProcess          │ pg
          agent-host (adaptadores)        pty-host (terminal)       PostgreSQL 17 local
```

### Los 11 módulos

| Módulo | Responsabilidad |
|---|---|
| **Studio** | Interfaz de escritorio: shell, siete vistas, temas y mapa neuronal |
| **Core** | Motor de orquestación: ejecuciones, máquina de estados, modos, aprobaciones y recuperación |
| **Nexus** | Contrato neutral de agentes y adaptadores de Codex, Claude Code, METIS y el agente simulado |
| **Cortex** | Contexto selectivo, presupuestos, consumo, cuota, perfiles y enrutamiento |
| **Fusion** | Modo Fusión: intercambio entre agentes, rondas acotadas y síntesis |
| **Council** | Modo Consejo: roles, deliberación y recomendación registrada |
| **Memory** | Persistencia en PostgreSQL, conocimiento y decisiones por proyecto, copias de seguridad |
| **Evolution** | Propuestas de mejora basadas en evidencia, que la usuaria aprueba |
| **Skills** | Skills administradas para los agentes: procedencia, integridad y versiones |
| **Terminal** | Terminal integrada y vista de los procesos de los agentes |
| **Sentinel** | Seguridad transversal: políticas, IPC, credenciales, auditoría, redacción y supervisión de procesos |

### Los seis modos de colaboración

| Modo | Qué hace | Entrega prevista |
|---|---|---|
| **Manual** | Un agente elegido por la usuaria, con aprobaciones | M1 |
| **Comparar** | Ejecuciones independientes presentadas lado a lado | M2 |
| **Fusión** | Intercambio entre agentes, rondas acotadas y síntesis | M2 |
| **Automático** | Cortex elige el participante y ejecuta | M3 |
| **Revisión cruzada** | Un autor y un revisor distinto, con hallazgos vinculados al código | M3 |
| **Consejo** | Roles, rondas de deliberación y una recomendación registrada | M3 |

## Stack tecnológico

| Área | Tecnología | Versión |
|---|---|---|
| Escritorio | Electron (Node 24 integrado) | 45.7.0 |
| Interfaz | React · Tailwind CSS · sistema visual Arctic Glass | 19.3.1 · 4.3.5 |
| Lenguaje | TypeScript estricto | 6.0.3 |
| Compilación | electron-vite · Vite | 6.0.0 · 8.4.2 |
| Empaquetado | electron-builder con fusibles de Electron | 26.18.0 |
| Validación | Zod | 4.6.7 |
| Pruebas | Vitest · Playwright (`_electron`) | 5.1.2 · 1.65.2 |
| Calidad | ESLint · typescript-eslint · Prettier · Gitleaks | 10.16.0 · 8.75.0 · 3.10.2 · 8.30.1 |
| Persistencia | PostgreSQL 17 local · Drizzle ORM · `pg` · Drizzle Kit | 17.11 · 0.45.4 · 8.23.1 · 0.31.11 |
| Tipografías | Inter, Space Grotesk y JetBrains Mono (`@fontsource-variable`, OFL-1.1) | 5.3.1 |

Las versiones están fijadas en `package-lock.json`. Su justificación está en [`docs/poc/PoC-01-02-03.md`](docs/poc/PoC-01-02-03.md).

## Estructura del repositorio

```text
NOUS/
├── src/
│   ├── shared/            # kernel (Result, errores E-*) y contratos IPC con Zod
│   ├── modules/           # módulos hexagonales: core, memory, nexus y sentinel en M0
│   └── app/
│       ├── main/          # arranque, raíz de composición, gateway IPC, CSP, esquema nous://, servicios
│       ├── hosts/         # procesos auxiliares (agent-host en utilityProcess)
│       ├── preload/       # puente mínimo con contextBridge
│       └── renderer/      # NOUS Studio: shell, siete vistas, tokens Arctic Glass y mapa neuronal
├── db/migrations/         # migraciones SQL versionadas de Memory
├── tests/                 # unit/, integration/ (PostgreSQL en nous_test), e2e/ y bench/ (BM-04)
├── tools/
│   ├── arch/              # verificador de dependencias y ciclos
│   ├── skills/            # sincronización y validación de las Skills de desarrollo
│   ├── secrets/           # escaneo local de secretos
│   ├── docs/              # integridad de los documentos rectores
│   ├── trace/             # trazabilidad de requisitos P1 sin prueba
│   └── db/                # comprobación de PostgreSQL y aprovisionamiento de nous_dev y nous_test
├── docs/                  # requisitos, arquitectura, modelo de dominio, seguridad, diseño, normas, PoC y entregas
├── .agents/skills/        # 11 Skills de desarrollo (fuente única)
├── .claude/skills/        # réplica generada para Claude Code
└── .github/workflows/     # CI manual (workflow_dispatch)
```

## Requisitos del entorno

- Windows 11 x64.
- Node.js 24.19 o posterior dentro de la línea 24, con npm 11.
- Git.
- No hacen falta Visual Studio Build Tools ni herramientas globales.
- PostgreSQL 17 local (`127.0.0.1:5432`). Sin las bases aprovisionadas, NOUS arranca en modo degradado y lo indica en la barra superior. El aprovisionamiento de `nous_dev` y `nous_test` se describe en [`tools/db/provision/README.md`](tools/db/provision/README.md).

## Instalación y ejecución

```powershell
git clone https://github.com/yarijlopez/NOUS.git
cd NOUS
npm ci
npm run build          # compila main, preload y renderer en out/
npm start              # ejecuta la compilación
```

| Orden | Uso |
|---|---|
| `npm run dev` | Desarrollo con el servidor de Vite y recarga en caliente |
| `npm run verify` | Formato, lint, tipos, arquitectura, pruebas unitarias, Skills, secretos e integridad documental |
| `npm run test:integration` | Pruebas de integración; las de PostgreSQL usan `nous_test` y se omiten si no está aprovisionada |
| `npm run test:e2e` | Pruebas E2E con Playwright (requiere `npm run build`) |
| `npm run bench` | Benchmark BM-04 del mapa neuronal |
| `npm run trace` | Requisitos P1 de la entrega sin prueba (RNF-QUAL-001) |
| `npm run package` | Genera la aplicación empaquetada en `dist/packages/win-unpacked/NOUS.exe` |

`npm run dev` y `npm start` usan el entorno de desarrollo, cuyos datos se guardan en `%LOCALAPPDATA%\NOUS\entornos\dev\`. La aplicación empaquetada usa el entorno de uso cotidiano. Electron descarga su binario oficial la primera vez que se ejecuta.

## Estado actual

**Implementado en M0** (detalle y cobertura en [`docs/entregas/M0/`](docs/entregas/M0/ESTADO.md)):

- Las siete vistas con Arctic Glass, temas claro y oscuro, movimiento reducido y tipografías empaquetadas.
- Centro de control con el estado real del sistema, sin métricas inventadas, y una demostración con agentes **simulados** y deterministas en los seis modos.
- Registro de proyectos con el diálogo nativo, proyecto activo, estado de Git de solo lectura y desregistro confirmado que no borra archivos.
- Persistencia en PostgreSQL 17 con entornos separados, `EnvironmentGuard`, migraciones versionadas y 9 tablas de M0. Preferencias persistentes.
- Máquina de estados de las ejecuciones y contrato neutral de agentes, con un `agent-host` aislado en `utilityProcess`.
- Auditoría encadenada de solo anexado, redacción de secretos, registros con rotación, temporales controlados y confirmaciones nativas de un solo uso.
- Mapa neuronal en Canvas para N agentes: fusión, mezcla y separación ligadas a las fases reales.
- 197 pruebas unitarias, 11 de integración, 18 E2E y un benchmark. Las pruebas que necesitan `nous_test` se omiten, con su motivo, mientras no esté aprovisionada.

**Todavía no implementado:**

- Integración con Claude Code, Codex o METIS, y ejecución de tareas reales (desde M1).
- Terminal, aprendizaje continuo y Skills administradas.

Resultados de las pruebas de concepto: [`docs/poc/PoC-01-02-03.md`](docs/poc/PoC-01-02-03.md).

## Hoja de ruta

| Entrega | Nombre | Contenido principal |
|---|---|---|
| **M0** | Fundación *(en curso)* | Esqueleto seguro, Arctic Glass y siete vistas, PostgreSQL con entornos separados, registro de proyectos, contrato neutral de agentes y agente simulado, mapa neuronal para N agentes |
| **M1** | Inteligencia | Adaptador de Codex en configuración aislada y verificada, modo Manual, aprobaciones, cancelación y recuperación, presupuestos y consumo, historial, copias de seguridad |
| **M2** | Colectivo | Adaptador de Claude Code, Comparar y Fusión, *worktrees* y aplicación aprobada de cambios, terminal integrada |
| **M3** | Evolución | Automático, Revisión cruzada y Consejo, conocimiento versionado, Evolution, enrutamiento, METIS y análisis estructural si sus pruebas de concepto son satisfactorias |

Cada integración con un proveedor se habilita solo después de superar sus pruebas de aislamiento y viabilidad.

## Seguridad

- **Renderer aislado:** `contextIsolation`, `sandbox` y `nodeIntegration` desactivado. `window.nous` está congelado y expone una función por operación.
- **IPC validado:** remitente comprobado (ventana, marco principal y origen), entrada y salida con Zod, límite de frecuencia y errores sin detalles internos.
- **CSP de producción sin `unsafe-inline` ni `unsafe-eval`.** El renderer se sirve desde el esquema local `nous://`, protegido contra la salida de su directorio.
- **Navegación, ventanas nuevas, *webviews* y permisos del navegador, denegados.**
- **Fusibles de Electron** en el paquete: `RunAsNode`, `NODE_OPTIONS` e inspección desactivados; integridad de ASAR activada.
- **Confirmaciones sensibles:** diálogo nativo generado por `main` y token de un solo uso vinculado a la acción, sus parámetros, su contexto, su origen y su vigencia. El renderer no puede conceder una confirmación.
- **Credenciales:** NOUS nunca extrae ni reutiliza los tokens de los proveedores. Sus propias credenciales se cifran con `safeStorage` (DPAPI), cuyo límite está documentado.
- **Cadena de suministro:** versiones exactas en el lockfile, acciones de CI fijadas por *hash*, Gitleaks y un escáner local de secretos.

El modelo de amenazas completo está en [`docs/SECURITY.md`](docs/SECURITY.md).

## Limitaciones actuales

- Solo funciona en Windows 11; macOS y Linux quedan para después del MVP.
- Todavía no hay agentes reales: la demostración usa agentes simulados.
- PoC-03 (`safeStorage`) sigue abierta: sus casos automáticos se ejecutan al aprovisionar, y el cambio de contraseña de Windows y el acceso desde otra cuenta son manuales y están pendientes.
- El paquete de Windows se genera como carpeta, sin instalador ni firma.
- La CI solo se ejecuta a mano.
- Las herramientas de empaquetado (electron-builder 26) arrastran avisos de seguridad conocidos sin corrección compatible. No afectan a la aplicación empaquetada; el análisis está en [`docs/publicacion/PUBLICACION.md`](docs/publicacion/PUBLICACION.md).

## Documentación

| Documento | Contenido |
|---|---|
| [`docs/REQUIREMENTS.md`](docs/REQUIREMENTS.md) | Requisitos (v1.1, congelado) |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Arquitectura, decisiones, pruebas de concepto y entregas |
| [`docs/DOMAIN_MODEL.md`](docs/DOMAIN_MODEL.md) | Modelo de dominio y esquema lógico de PostgreSQL |
| [`docs/SECURITY.md`](docs/SECURITY.md) | Amenazas, controles y riesgo residual |
| [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md) | Arctic Glass, componentes, vistas y accesibilidad |
| [`docs/DEVELOPMENT_STANDARDS.md`](docs/DEVELOPMENT_STANDARDS.md) | Normas de código, pruebas, Git y uso de agentes |
| [`AGENTS.md`](AGENTS.md) | Instrucciones para los agentes de desarrollo |
| [`docs/publicacion/PUBLICACION.md`](docs/publicacion/PUBLICACION.md) | Publicación del repositorio: saneamiento, avisos de dependencias y procedimiento |
| `docs/index.html`, `docs/neural-map.js`, `docs/studio.css`, `docs/NOETRA_Prompt_de_arranque` | Referencias de diseño históricas del prototipo previo. Dos de ellas son versiones públicas saneadas |

## Licencia

Este repositorio todavía no tiene licencia de distribución. Las dependencias de terceros conservan sus propias licencias.

---

**Inteligencias independientes. Conocimiento colectivo. Evolución continua.**
