# Publicación del repositorio de NOUS

| Campo | Valor |
|---|---|
| Versión | 1.0 |
| Fecha | 2026-12-09 |
| Autoría | Claude Code (Opus 5.5), por encargo de la propietaria |
| Estado | Preparado. La sustitución del repositorio principal y el cambio de visibilidad requieren la confirmación final de la propietaria |
| Decisiones | SC-05 y SC-06 (ARCHITECTURE sección 28.3; REQUIREMENTS v1.1) |

Este documento registra cómo se preparó la versión pública de NOUS: qué se saneó y por qué, qué avisos de seguridad de dependencias quedan pendientes y cómo sustituir el repositorio principal conservando el original como respaldo privado.

---

## 1. Origen y alcance

1. **El repositorio público parte de un historial nuevo.** Su contenido procede del commit `c84647f` del repositorio original, exportado sin archivos no versionados.
2. **Se conserva el repositorio original íntegro, como respaldo privado.** Guarda el historial completo y los cuatro originales de `docs/` sin modificar.
3. **Por qué un historial nuevo.** Los metadatos de los commits anteriores incluían un correo personal, y dos referencias históricas contenían datos personales. Retirarlos del historial existente habría exigido reescribirlo.

## 2. Registro de saneamiento

### 2.1 Archivos saneados

| Archivo | Cambio | Motivo | SHA-256 del original (respaldo privado) | SHA-256 de la versión pública |
|---|---|---|---|---|
| `docs/index.html` | En el pie de la barra lateral del prototipo, el nombre personal y su inicial se sustituyen por «Usuaria» y «U» | Identificador personal innecesario para la referencia de diseño | `66F31477F2BF12A7A0B3DC8DDA35AC7F3E91910AB752C7A509DA31CA6590005D` | `37DD2E3C054BD92F94747E215E7B17B81B5BE1559DF5EA3170C32B250845C1DB` |
| `docs/NOETRA_Prompt_de_arranque` | La URL del prototipo, alojado en un servicio externo, se sustituye por «el prototipo publicado (enlace retirado en la versión pública)» | La URL contenía un identificador de cuenta vinculado a otro proyecto privado | `A80EC324F25827BD85C74E01369DDAD1ABD0A6E32097F3DA057C21B8CD1C9316` | `2336DD87E018CCC44E1343E6DD78A47A8E75E7C6D5B8CB32520C920135994748` |

No cambia nada más en esos archivos. `docs/neural-map.js` y `docs/studio.css` se revisaron y se publican sin cambios.

### 2.2 Documentos y verificadores actualizados

| Documento | Cambio |
|---|---|
| `docs/REQUIREMENTS.md` v1.1 | RN-030 y sección 2.4: hashes de las versiones públicas y referencia al respaldo privado (SC-06). Incorpora además SC-01, SC-02, SC-04 y SC-05 |
| `docs/ARCHITECTURE.md` v1.3 | Estado de las solicitudes de cambio, SC-06 y hashes de las fuentes |
| `DOMAIN_MODEL`, `SECURITY`, `DESIGN_SYSTEM` y `DEVELOPMENT_STANDARDS` v1.1 | Referencia al documento rector REQUIREMENTS v1.1, sin cambios de contenido |
| `tools/docs/check-docs.mjs` | Hashes de REQUIREMENTS v1.1 y de las dos versiones públicas |
| `AGENTS.md` y `README.md` | Versiones vigentes, identidad de los commits y revisión de datos personales antes de cada *push* |

### 2.3 Otras medidas

- **Identidad de los commits.**
  - Nombre `yarijlopez` y correo `320626286+yarijlopez@users.noreply.github.com`, fijados en la configuración Git local, nunca en la global.
  - Se verificó con mecanismos oficiales: la API de GitHub da el identificador numérico de la cuenta, y la documentación de GitHub fija el formato `ID+USUARIO@users.noreply.github.com` para las cuentas creadas después del 18 de julio de 2017.
- **Exclusiones (`.gitignore`).**
  - Configuración personal de Claude Code y Codex: `.claude/settings*.json` y `.codex/`.
  - Archivos `.env`, credenciales y claves.
  - `node_modules/`, `out/` y `dist/`.
  - Registros privados, copias de seguridad y exportaciones de bases de datos.
  - `.claude/skills/` sí se versiona.
- **Revisado y conservado:**
  - los nombres históricos del producto (NOETRA y POLYCORE), ya documentados en REQUIREMENTS C-01;
  - las cifras generales del equipo de referencia en REQUIREMENTS, que justifican requisitos de recursos y no identifican a nadie.
- **Riesgo residual.** Las fechas de los commits incluyen la zona horaria local, como en cualquier repositorio Git.

## 3. Avisos de seguridad de las dependencias

`npm audit`, 2026-12-09, sobre `package-lock.json`: **12 paquetes afectados (11 moderados y 1 alto)**, que se reducen a **3 paquetes raíz** con 25 avisos.

### 3.1 Clasificación

| Categoría | Paquetes | Avisos |
|---|---|---|
| **Ejecución** (aplicación empaquetada) | `zod`, único contenido del ASAR, y Electron 45.7.0 | **0** (`npm audit --omit=dev`) |
| **Desarrollo** (lint, tipos, pruebas y compilación) | ESLint, typescript-eslint, TypeScript, Vite, electron-vite, Vitest, Playwright, React y Tailwind CSS | **0** |
| **Empaquetado** (electron-builder 26.18.0) | `tar` 7.5.24, `glob` 7.2.3 y `minimatch` 9.0.9 y 10.2.6. Los arrastran `app-builder-lib`, `@electron/asar`, `@electron/universal`, `dmg-builder`, `electron-builder-squirrel-windows`, `electron-winstaller`, `rimraf` y `temp` | **25** |

### 3.2 Análisis

Que una dependencia sea de desarrollo no la hace inocua: se ejecuta con la cuenta de la usuaria y en la CI. Por eso se analiza cada paquete raíz.

| Paquete raíz | Avisos | Qué permite | Exposición en NOUS | Riesgo |
|---|---|---|---|---|
| `tar` 7.5.24 (`app-builder-lib`) | 21 altos y 1 moderado: salida del directorio de extracción mediante enlaces simbólicos, cabeceras PAX falsificadas, agotamiento de memoria o CPU y bloqueos | Escribir fuera del destino o colgar el proceso **al extraer un archivo tar malicioso** | Solo durante el empaquetado. Las entradas proceden de dependencias instaladas desde el lockfile, con integridad y firmas del registro verificadas. NOUS no extrae archivos de terceros con esta biblioteca en tiempo de ejecución | Medio-bajo, solo en la compilación |
| `minimatch` 9.0.9 y 10.2.6 | 2 moderados: denegación de servicio por amplificación de patrones; `escape()` inexacto | Bloqueo o coincidencias inesperadas con patrones manipulados | Los patrones salen de la configuración propia (`files: out/**`, `package.json`), no de datos externos | Bajo |
| `glob` 7.2.3 (`@electron/asar`, `rimraf`) | 1 moderado: un patrón `ignore` absoluto se ignora si la ruta raíz contiene llaves | Incluir en el paquete archivos que debían excluirse | Las rutas del repositorio y de la CI no contienen llaves. Tras empaquetar se comprueba que el ASAR solo contiene `zod` | Bajo |

Las cadenas de Squirrel (`electron-winstaller`, `temp` y `rimraf`) y de macOS (`dmg-builder` y `@electron/universal`) no se ejecutan: el destino es `--win dir`, y el script de instalación de `electron-winstaller` no está aprobado en npm.

### 3.3 Correcciones evaluadas

| Opción | Resultado |
|---|---|
| `npm audit fix` sin `--force` | Ningún cambio: no hay versiones compatibles dentro de los rangos declarados |
| electron-builder 26.18.1 | Mantiene `tar ^7.5.7`, `minimatch ^10.2.5` y `@electron/asar 3.4.1`: no corrige nada |
| electron-builder 27.0.0-alpha.17 | Versión preliminar: no se adopta |
| `npm audit fix --force` | Propone **degradar** a electron-builder 25.1.0. Rechazado |
| `overrides` hacia `tar` 8, `minimatch` 11.0.8 o posterior, `glob` 14.0.6 o posterior, o `@electron/asar` 4 | Saltos de versión mayor dentro de las herramientas de empaquetado, sin compatibilidad garantizada. No se aplican sin una verificación específica y la aprobación de la usuaria (RN-025) |

### 3.4 Riesgo pendiente y controles

1. Empaquetar solo en el equipo de desarrollo o en la CI, tras `npm ci`, sin incorporar archivos de terceros no verificados.
2. Después de cada empaquetado, comprobar que el ASAR solo contiene `zod` y que los fusibles son los de AD-23.
3. No distribuir instaladores ni actualizaciones (DP-15) mientras estos avisos sigan abiertos, salvo que la usuaria acepte el riesgo expresamente.
4. Revisar en cada actualización de dependencias y antes de la primera distribución. Se adoptará la versión de electron-builder que pase a `tar` 8, `minimatch` 11.0.8 o posterior y `glob` 14.0.6 o posterior, tras verificar el empaquetado.

## 4. Procedimiento de sustitución y publicación

Requisitos previos:
- confirmación expresa de la propietaria;
- VS Code, Claude Code y Codex cerrados en `C:\dev\NOUS`;
- `gh` autenticado como `yarijlopez`;
- ambos árboles de trabajo limpios.

Ningún paso usa *push* forzado ni reescribe historial. Hasta el paso 9, todo es reversible.

1. **Comprobar el estado.**
   ```powershell
   git -C C:\dev\NOUS status --short          # vacío
   git -C C:\dev\NOUS rev-parse HEAD          # c84647f463a08af79bda7d8b5d25cf0fcac4e437
   git -C C:\dev\NOUS-publico status --short  # vacío
   ```
2. **Proteger el correo en la cuenta de GitHub.** En *Settings → Emails*, activar *Keep my email addresses private* y, si está disponible, *Block command line pushes that expose my email*.
3. **Convertir el repositorio actual en respaldo privado** y apuntar a él el clon original. Hay que hacerlo enseguida: GitHub redirige el nombre antiguo hasta que exista un repositorio nuevo con ese nombre.
   ```powershell
   gh repo rename NOUS-respaldo-privado -R yarijlopez/NOUS --yes
   gh repo view yarijlopez/NOUS-respaldo-privado --json visibility   # PRIVATE
   git -C C:\dev\NOUS remote set-url origin https://github.com/yarijlopez/NOUS-respaldo-privado.git
   git -C C:\dev\NOUS fetch origin
   ```
4. **Crear el repositorio principal, privado y vacío.**
   ```powershell
   gh repo create yarijlopez/NOUS --private --disable-wiki --description "Orquestador local de agentes de IA para Windows 11: Claude Code, Codex y METIS colaboran bajo supervisión humana. En desarrollo."
   ```
5. **Restringir GitHub Actions** a las acciones de GitHub fijadas por *hash* y a un token de solo lectura. Si la API rechaza `sha_pinning_required`, actívalo en *Settings → Actions → General*.
   ```powershell
   gh api -X PUT repos/yarijlopez/NOUS/actions/permissions -F enabled=true -f allowed_actions=selected -F sha_pinning_required=true
   gh api -X PUT repos/yarijlopez/NOUS/actions/permissions/selected-actions -F github_owned_allowed=true -F verified_allowed=false
   gh api -X PUT repos/yarijlopez/NOUS/actions/permissions/workflow -f default_workflow_permissions=read -F can_approve_pull_request_reviews=false
   ```
6. **Publicar la copia saneada** con un *push* ordinario al repositorio vacío y comprobar el SHA.
   ```powershell
   git -C C:\dev\NOUS-publico remote add origin https://github.com/yarijlopez/NOUS.git
   git -C C:\dev\NOUS-publico push -u origin main
   git -C C:\dev\NOUS-publico rev-parse HEAD
   gh api repos/yarijlopez/NOUS/commits/main --jq .sha   # debe coincidir
   ```
7. **Ejecutar la CI y revisar su resultado.**
   ```powershell
   gh workflow run ci.yml -R yarijlopez/NOUS --ref main
   gh run list -R yarijlopez/NOUS --limit 1
   gh run watch <id> -R yarijlopez/NOUS --exit-status
   ```
8. **Reorganizar las carpetas locales.** Mantener la ruta `C:\dev\NOUS` conserva la configuración y la memoria de proyecto de los agentes de desarrollo. La configuración personal se copia, pero Git la ignora.
   ```powershell
   Rename-Item C:\dev\NOUS NOUS-respaldo-privado
   Rename-Item C:\dev\NOUS-publico NOUS
   New-Item -ItemType Directory -Force C:\dev\NOUS\.claude, C:\dev\NOUS\.codex | Out-Null
   Copy-Item C:\dev\NOUS-respaldo-privado\.claude\settings.json, C:\dev\NOUS-respaldo-privado\.claude\settings.local.json C:\dev\NOUS\.claude\
   Copy-Item C:\dev\NOUS-respaldo-privado\.codex\config.toml C:\dev\NOUS\.codex\
   git -C C:\dev\NOUS status --short          # vacío
   git -C C:\dev\NOUS config user.email       # 320626286+yarijlopez@users.noreply.github.com
   ```
9. **Cambiar la visibilidad, solo con la confirmación final de la propietaria.**
   ```powershell
   gh repo edit yarijlopez/NOUS --visibility public --accept-visibility-change-consequences
   gh repo view yarijlopez/NOUS --json visibility
   gh repo view yarijlopez/NOUS-respaldo-privado --json visibility   # debe seguir PRIVATE
   ```

**Marcha atrás (antes del paso 9):**
1. Restaurar los nombres de las carpetas locales.
2. Retirar el repositorio nuevo. Borrarlo exige el permiso `delete_repo` de `gh` y la confirmación de la propietaria.
3. Devolver al respaldo su nombre: `gh repo rename NOUS -R yarijlopez/NOUS-respaldo-privado --yes`.
4. Restaurar la URL remota del clon original.

El respaldo privado no se borra ni se hace público.
