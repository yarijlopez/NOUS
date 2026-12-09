# NOUS — Sistema de diseño Arctic Glass

> **Muchas mentes. Una inteligencia en evolución.**

| Campo | Valor |
|---|---|
| Documento | NOUS-DSG · Sistema visual, componentes, mapa neuronal y accesibilidad |
| Versión | 1.1 |
| Estado | **Aprobado y congelado.** Aprobado por la usuaria en el prompt de la Fase 3 (2026-12-09). Solo cambia mediante una solicitud de cambio aprobada. Las decisiones condicionadas a pruebas de concepto **no** quedan resueltas por el congelamiento. |
| Fase | 3 — Aprobación de la documentación rectora |
| Documento rector | `docs/REQUIREMENTS.md` v1.1, congelado |
| Fuente visual | Prototipo aprobado: `docs/index.html`, `docs/studio.css`, `docs/neural-map.js` (solo lectura, RN-030) |
| Ruta | `docs/DESIGN_SYSTEM.md` |

---

## 1. Control de versión

| Versión | Fecha | Autoría | Estado | Cambios |
|---|---|---|---|---|
| 0.1 | 2026-12-09 | Claude Code (Opus 5.5) bajo la dirección de la usuaria | Candidato a aprobación final | Versión inicial de la Fase 2, extraída por inspección directa del prototipo |
| 1.0 | 2026-12-09 | Claude Code (Opus 5.5) | Aprobado y congelado | Aprobación de la usuaria; 10 px reservado a metadatos auxiliares (DSG-03, A11Y-11); confirmación nativa de acciones sensibles (CMP-26) |
| 1.1 | 2026-12-09 | Claude Code (Opus 5.5) | Aprobado y congelado | Referencia actualizada al documento rector REQUIREMENTS v1.1 (SC-01, SC-02, SC-04, SC-05 y SC-06). Sin cambios de contenido |

---

## 2. Propósito, alcance y fuentes

Este documento traduce el prototipo aprobado a un sistema de diseño implementable: identidad, tokens, componentes, vistas, mapa neuronal, accesibilidad y rendimiento. **No rediseña:** cada valor procede del prototipo, salvo los marcados como *derivado*, que se justifican en la sección 12. La arquitectura de la interfaz (estado, comunicación, motor del mapa) es la de ARCHITECTURE sección 23.

**Capas del prototipo.** `index.html` contiene una capa base anterior y, encima, la capa **Arctic Glass** (temas claro y oscuro), que es la referencia. `studio.css` añade la capa **Studio** (tema oscuro afinado, cabecera, panel del mapa) y prevalece en el tema oscuro. Los valores de este documento son los efectivos tras aplicar las capas en ese orden.

**Identificadores:** `DSG` decisiones, `CMP` componentes, `MAP` reglas del mapa, `A11Y` accesibilidad y `PRF` rendimiento.

---

## 3. Identidad

| Principio | Aplicación |
|---|---|
| **NOUS** | Nombre y lema visibles en la marca de la barra lateral; Space Grotesk con espaciado amplio (19 px, `letter-spacing` 1,8 px) |
| **Arctic Glass** | Superficies translúcidas sobre un fondo profundo con una aurora tenue; bordes finos y borde de luz (`--glass-edge`) en lugar de sombras duras |
| **Azul hielo** | Acento único `#94DFFF` (Studio: `#96DEFF`) para selección, foco, acción primaria y la órbita de navegación |
| **Minimalismo** | Pocos elementos por vista, poco texto, información progresiva (RF-UX-010) |
| **Identidad por agente** | Claude Code en ámbar, Codex en azul hielo distinto del acento y METIS en lavanda `#B5A1FF`; siempre con icono y etiqueta además del color (DP-09, RF-UX-003) |
| **Temas** | Claro y oscuro con el atributo `data-theme` en la raíz; por defecto, la preferencia del sistema (ARCHITECTURE sección 23.3) |

---

## 4. Tokens

### 4.1 Estructura

Tres capas, como propiedades personalizadas CSS consumidas por Tailwind CSS 4 mediante su configuración de tema (ARCHITECTURE sección 23.3):

| Capa | Ejemplo | Regla |
|---|---|---|
| **Primitivos** | `--ice-300: #94DFFF` | Valores literales. Solo los usa la capa semántica |
| **Semánticos** | `--color-accent`, `--surface-panel` | Significado. Cambian con el tema. Los usan los componentes |
| **De componente** | `--nav-active-indicator`, `--map-panel-bg` | Solo cuando un componente necesita un valor propio |

Los nombres heredados del prototipo (`--bg`, `--panel`, `--ink`, `--accent`, etc.) se conservan como alias de los semánticos para facilitar la comparación con los originales.

### 4.2 Color: superficies y texto

| Token semántico (alias) | Claro | Oscuro (Arctic) | Oscuro (Studio, prevalece) |
|---|---|---|---|
| `--color-bg` (`--bg`) | `#E8F3FA` | `#060C16` | `#090F1A` |
| `--surface-side` (`--side`) | `rgba(246,251,255,.80)` | `rgba(10,20,33,.78)` | `#0B121F` |
| `--surface-panel` (`--panel`) | `rgba(255,255,255,.74)` | `rgba(16,29,46,.66)` | `#101A29` |
| `--surface-sub` (`--sub`) | `rgba(75,137,176,.085)` | `rgba(148,223,255,.055)` | `#101B2B` |
| `--color-line` (`--line`) | `rgba(63,112,145,.19)` | `rgba(148,223,255,.135)` | `#253346` |
| `--text-ink` (`--ink`) | `#112B40` | `#DCF5FF` | `#EFF6FF` |
| `--text-muted` (`--muted`) | `#526B80` | `#A7BACE` | `#A0B1C5` |
| `--text-faint` (`--faint`) | `#627B8C` (ver A11Y-03) | `#849BB0` | `#899CB3` |
| `--glass-edge` | `rgba(255,255,255,.75)` | `rgba(220,245,255,.07)` | — |
| `--aurora` | `rgba(80,149,188,.18)` | `rgba(80,149,188,.17)` | `rgba(77,144,206,.045)` |

**Decisión DSG-01.** El tema oscuro de producto es la capa Studio, porque `studio.css` es la última capa aprobada. La capa Arctic oscura se conserva como referencia para superficies translúcidas (diálogos sobre la aurora).

### 4.3 Color: acento y estados

| Token | Claro | Oscuro | Uso |
|---|---|---|---|
| `--color-accent` | `#94DFFF` | `#94DFFF` (Studio `#96DEFF`) | Selección, primaria, interruptores, pestaña activa |
| `--color-accent-soft` | `rgba(80,149,188,.16)` | `rgba(148,223,255,.105)` | Fondo de navegación y modo activos |
| `--color-accent-ink` | `#165B82` | `#94DFFF` | Texto sobre fondo de acento suave |
| `--color-orbit` | `#2B7EA8` | `#94DFFF` | Indicador de navegación activa y órbitas |
| `--button-ink` | `#060C16` | `#060C16` | Texto sobre la primaria |
| `--focus-ring` | `#165B82` *derivado* | `#329EDB` | Foco visible (A11Y-02) |
| `--state-success` / `-soft` | `#187653` / `#DEF4E9` | `#6EE7B7` / `rgba(110,231,183,.095)` | Completado, verificado |
| `--state-warning` / `-soft` | `#96620C` / `#F9ECCC` | `#FCD38D` / `rgba(252,211,141,.09)` | Esperando, degradado |
| `--state-approval` | `#96620C` | `#FFC78D` | Aprobación pendiente (punto del mapa) |
| `--state-danger` / `-soft` | `#AD3C57` / `rgba(173,60,87,.10)` *derivado* | `#FF8295` / `rgba(255,130,149,.10)` | Error, fallo, bloqueo de seguridad |
| `--state-neutral` | `#627B8C` | `#74869C` | Inactivo, desconectado |
| `--state-running-glow` | — | `#98E1FF` | Halo del estado en ejecución |

### 4.4 Color: agentes

Cada agente tiene una familia: trazo del mapa, partícula, icono y texto. Los valores del mapa salen de `neural-map.js` y la leyenda de `studio.css`.

| Token | Claude Code | Codex | METIS | Núcleo compartido |
|---|---|---|---|---|
| `--agent-<id>` (leyenda, texto en oscuro) | `#FFB186` | `#7CD5FF` | `#B5A1FF` | `#E8E9FF` |
| `--agent-<id>-map` (RGB del mapa) | `255,164,107` | `89,201,255` | `181,161,255` *derivado* | `215,227,255` |
| `--agent-<id>-icon-bg` (oscuro) | `#31262C` | `#102E36` | `#2A2540` *derivado* | `--color-accent-soft` |
| `--agent-<id>-icon-fg` (oscuro) | `#FFB195` | `#A4F3E5` | `#B5A1FF` | `--color-accent-ink` |
| `--agent-<id>-ink` (texto en claro) | `#946024` | `#0B6F94` *derivado* | `#5B45C2` *derivado* | `#165B82` |
| `--agent-<id>-soft` (claro) | `#F9ECCC` | `rgba(11,111,148,.10)` *derivado* | `rgba(91,69,194,.10)` *derivado* | `--color-accent-soft` |

**Regla para N agentes (DSG-02).** Un agente nuevo recibe una familia con el mismo patrón (color de leyenda, RGB del mapa, icono y texto en claro) cuyo tono se distingue de los existentes y del acento. Se valida con la tabla de contraste de la sección 9.2 antes de usarse. La identidad nunca depende solo del color (A11Y-04).

### 4.5 Tipografía

| Token | Valor | Uso |
|---|---|---|
| `--font-sans` | `Inter, system-ui, sans-serif` | Texto general |
| `--font-display` | `"Space Grotesk", Inter, system-ui, sans-serif` | `h1` a `h3`, marca, títulos visuales |
| `--font-mono` | `"JetBrains Mono", Consolas, monospace` | Identificadores, código, terminal, etiquetas técnicas |

Fuentes **empaquetadas con su licencia o, si no, las del sistema**; nunca desde una CDN (RF-SENTINEL-020, ARCHITECTURE sección 23.3).

| Token | Tamaño | Peso | Uso en el prototipo |
|---|---|---|---|
| `--text-2xs` | 10 px | 600 | **Solo** metadatos auxiliares no esenciales: indicaciones de atajos y etiquetas que repiten información visible en otro lugar |
| `--text-xs` | 11 px | 500–600 | Pastillas de estado (con icono), etiquetas, cabeceras de tabla (mayúsculas, `letter-spacing` 0,45 px), subtítulos, descripciones secundarias y avisos |
| `--text-sm` | 12 px | 500 | Celdas, selectores, pestañas, botones de texto |
| `--text-md` | 13 px | 500–670 | Nombres, texto secundario |
| `--text-base` | 14 px | 400–650 | Texto de Studio, botón de nueva tarea |
| `--text-body` | 16 px | 400 | Cuerpo de Studio |
| `--text-brand` | 19 px | 700 | Marca |
| `--text-title` | 25 px | 650 | Títulos en ventanas estrechas |
| `--text-h1` | `clamp(30px, 2.5vw, 40px)` | 650 | Título de vista (`letter-spacing` −1,5 px, interlineado 1,12) |

Pesos: 400, 500, 600, 650 y 700. **DSG-03:** 10 px es el mínimo absoluto y queda reservado a metadatos auxiliares; **nunca** se usa en textos principales, botones, navegación ni información esencial (A11Y-11). Los usos de 8 y 9 px del prototipo se sustituyen.

### 4.6 Espaciado, radios, bordes y capas

**Espaciado.** Los componentes heredados conservan las medidas del prototipo. Para componentes nuevos se usa la escala `--space-1` a `--space-8` = 4, 6, 8, 10, 12, 16, 20 y 26 px, que cubre los valores más frecuentes del prototipo (separaciones de 8, 7, 10 y 12 px; rellenos de 9–13 px; márgenes de vista de 26 px).

| Token | Valor | Uso |
|---|---|---|
| `--radius-xs` | 5 px | Etiquetas |
| `--radius-sm` | 7 px | Selectores, pastillas |
| `--radius-md` | 8 px | Navegación, botones de Studio, barra de progreso |
| `--radius-control` | 9–11 px | Botones de icono (9), secundarios (9), primaria (11), icono de agente (11), interruptor (11) |
| `--radius-composer` | 14 px | Compositor de tareas |
| `--radius-map` | 15 px | Panel del mapa |
| `--radius-dialog` | 16 px | Diálogos |
| `--radius-panel` (`--radius`) | 19 px | Paneles y tarjetas |
| `--radius-round` | 50 % | Puntos de estado, nodos |
| `--border-width` | 1 px | Todos los bordes; 2 px en pestaña activa, indicador de navegación y foco |

| Capa (`z-index`) | Valor |
|---|---|
| Contenido elevado del Centro de control | 1–2 |
| Barra superior | 8 |
| Superposición del menú en ventanas estrechas | 9 |
| Barra lateral | 10 |
| Notificaciones | 50 |
| Diálogos y su fondo | 60 |

### 4.7 Sombras y desenfoques

| Token | Valor |
|---|---|
| `--shadow-panel` | Claro `0 12px 36px rgba(40,88,119,.08)`; oscuro `0 12px 44px rgba(0,0,0,.17)` |
| `--shadow-toast` | `0 8px 36px #0002` |
| `--shadow-dialog` | `0 20px 60px #0003` |
| `--shadow-primary` | `0 4px 20px #94dfff20, inset 0 1px 0 #fff8`; al pasar el puntero `0 5px 25px #94dfff38` |
| `--glow-orbit` | `0 0 10px var(--color-orbit)` |
| `--blur-surface` | 20 px |
| `--blur-side` | 26 px (barra lateral) |
| `--blur-top` | 24 px (barra superior) |
| `--blur-backdrop` | 9 px (fondo de diálogos) |
| `--blur-enter` | 3 px → 0 (entrada de vistas) |

**DSG-04.** El desenfoque solo se aplica a superficies fijas (barra lateral, barra superior, diálogos). Nunca a elementos que se repiten en listas, por coste de composición (PRF-03).

### 4.8 Movimiento

| Token | Valor | Uso |
|---|---|---|
| `--ease-standard` | `cubic-bezier(.22,1,.36,1)` | Transiciones de interfaz |
| `--ease-linear` | `linear` | Rotaciones continuas |
| `--dur-instant` | 150 ms | Color y fondo al pasar el puntero |
| `--dur-fast` | 180–200 ms | Desplazamientos de botones, interruptores, modos |
| `--dur-panel` | 220 ms | Apertura de la barra lateral en ventanas estrechas |
| `--dur-fade` | 250 ms | Aparición de contenido |
| `--dur-enter` | 400–420 ms | Entrada de vista (`arctic-enter`: opacidad, desplazamiento y desenfoque) |
| `--dur-slow` | 550 ms | Máximo de una transición de interfaz |
| `--dur-arrive` | 800 ms | Llegada de un orbe |
| `--dur-logo` | 1,1 s | Trazado del logotipo al iniciar |
| `--dur-pulse` | 1,3–1,8 s | Pulsos de señal y de nodos (solo con actividad real, sección 8) |
| `--dur-orbit` | 7 s y 11 s | Órbitas decorativas |
| `--dur-fusion` | 12 s | Mezcla de la simulación de fusión |

Con `prefers-reduced-motion: reduce` o la preferencia de NOUS equivalente (clase `no-motion` del prototipo), **todas** las animaciones y transiciones se desactivan o se sustituyen por un cambio inmediato (RF-UX-009, RNF-ACC-003).

### 4.9 Iconografía

- Trazo lineal sin relleno, `stroke-width` 1,65 y extremos redondeados; tamaño por defecto de 18 px y variantes de 15, 20, 23 y 34 px según el contexto.
- Catálogo del prototipo: `arrow`, `book`, `branch`, `check`, `checkcircle`, `chevron`, `claude`, `clock`, `close`, `code`, `codex`, `compare`, `copy`, `database`, `down`, `file`, `folder`, `grid`, `info`, `layers`, `list`, `lock`, `logo`, `menu`, `merge`, `monitor`, `moon`, `more`, `panel`, `play`, `plus`, `refresh`, `review`, `route`, `search`, `settings`, `shield`, `spark`, `stop`, `sun`, `terminal`, `users` y `zap`. METIS necesita un icono propio, que se diseña con el mismo trazo.
- Iconos propios en SVG dentro del paquete; sin bibliotecas de iconos remotas. Una biblioteca de iconos nueva requiere RN-025.
- Todo botón con solo icono tiene nombre accesible y descripción emergente.

---

## 5. Componentes

Cada componente usa solo tokens (COD-38 de DEVELOPMENT_STANDARDS.md), es operable con teclado y tiene foco visible.

| ID | Componente | Especificación del prototipo | Estados |
|---|---|---|---|
| CMP-01 | **Barra lateral** | 228 px (208 px por debajo de 1250 px; 236 px superpuesta por debajo de 760 px); fija a 100 dvh; relleno 25 px 14 px 17 px; fondo `--surface-side` con `--blur-side`; marca, botón de nueva tarea, siete vistas, proyectos y pie | Abierta; superpuesta por debajo de 760 px con `--dur-panel` |
| CMP-02 | **Elemento de navegación** | Icono y etiqueta; relleno 11 px 10 px; radio 8 px; texto `--text-muted` | Activo: fondo `--color-accent-soft`, texto `--color-accent-ink`, peso 650, indicador izquierdo de 2 px con `--glow-orbit` (Studio: `inset 2px 0 #96DEFF`); al pasar el puntero, desplazamiento de 2 px |
| CMP-03 | **Barra superior** | 57 px (Studio); fija; fondo `--surface-side` con `--blur-top`; miga de pan, proyecto activo, indicadores del sistema (DP-10), aprobaciones y tema | — |
| CMP-04 | **Botón primario** | Degradado `120deg #DCF5FF → #94DFFF 60% → #82CDEB`; texto `--button-ink`; borde `#B5E8FF80`; radio 11 px; `--shadow-primary` | Al pasar el puntero: brillo 1,07 y −2 px; deshabilitado: opacidad reducida y sin elevación; ocupado: indicador giratorio y etiqueta |
| CMP-05 | **Botón secundario** | Fondo `--surface-panel`, borde `--color-line`, radio 9 px, relleno 10 px 13 px, peso 650 | Igual que el primario sin degradado |
| CMP-06 | **Botón de texto** | 12 px, `--color-accent-ink`, peso 600 | Subrayado al pasar el puntero |
| CMP-07 | **Botón de icono** | 34 × 34 px (28 × 26 px en las herramientas del mapa); borde `--color-line`; radio 9 px | Fondo `--surface-sub` al pasar el puntero; `aria-pressed` cuando alterna |
| CMP-08 | **Campo y compositor** | Compositor: radio 14 px, fondo `--surface-sub`, borde de luz `inset 0 1px 0 var(--glass-edge)`; pie con atajos (`kbd`, 10 px) | Foco: borde `--color-accent`; error: borde `--state-danger` y mensaje asociado con `aria-describedby` |
| CMP-09 | **Selector** | Borde `--color-line`, radio 7 px, relleno 7 px 9 px, 12 px | Nativo o con rol `listbox` y navegación por flechas |
| CMP-10 | **Selector de modo** | Rejilla de los seis modos con icono y nombre; radio 10 px; 13 px (capa Studio); descripción breve bajo la rejilla | Activo: borde `--color-orbit`, fondo `--color-accent-soft`, halo interior; deshabilitado con motivo si el modo no está disponible en la entrega (RN-021) |
| CMP-11 | **Interruptor** | 35 × 20 px, radio 11 px; pulgar de 14 px | Activado: fondo `--color-accent`, pulgar `#060C16` desplazado 15 px; rol `switch` con `aria-checked` |
| CMP-12 | **Panel y tarjeta** | Fondo `--surface-panel`, borde `--color-line`, radio `--radius-panel`, `--shadow-panel`; cabecera con título y acciones | Seleccionable: borde `--color-accent` |
| CMP-13 | **Tarjeta de agente** | Icono de agente 37 × 37 px con radio 11 px y colores de la familia; nombre 13 px peso 670; descripción 11 px; pastilla de estado | Estados del agente (sección 5.1) |
| CMP-14 | **Pastilla y etiqueta** | Pastilla: 11 px, radio 7 px, relleno 4 px 7 px, punto de 6 px; etiqueta: 11 px, radio 5 px | Variantes `good`, `accent`, `waiting`, `error`, `neutral` |
| CMP-15 | **Pestañas** | 12 px, relleno 11 px 0 10 px, línea inferior de 2 px | Activa: `--color-accent-ink`, línea `--color-accent`, peso 650; rol `tablist` con flechas |
| CMP-16 | **Tabla** | Cabecera 11 px en mayúsculas sobre `--surface-sub`; celdas 12 px con relleno 15 px 16 px y separador `--color-line` | Fila con acción: puntero, fondo `--surface-sub` al pasar el puntero y activable con Intro |
| CMP-17 | **Diálogo** | Ancho `min(100%, 460px)`; radio 16 px; fondo `--color-bg`; `--shadow-dialog`; fondo con `--blur-backdrop` | Foco atrapado, cierre con Esc salvo en confirmaciones sensibles, foco devuelto al origen |
| CMP-18 | **Menú** | Superficie del diálogo sin fondo de bloqueo; elementos con la altura de navegación | Rol `menu`, flechas, Esc |
| CMP-19 | **Notificación emergente** | Esquina inferior derecha a 24 px; radio 10 px; `--shadow-toast`; icono de estado | Entrada con `--dur-fade`; `role="status"`; las de error permanecen hasta cerrarse |
| CMP-20 | **Aviso en línea** | 11 px, interlineado 1,5, fondo `--surface-sub`, radio 8 px, icono de 15 px | Variantes de estado |
| CMP-21 | **Barra de progreso** | 5 px de alto, radio 8 px, fondo `--surface-sub` | Determinada con `aria-valuenow`; indeterminada solo cuando no hay medida real |
| CMP-22 | **Paso de ejecución** | Rejilla `24px 1fr auto`, altura mínima 50 px; icono, nombre, descripción y hora | `pendiente`, `en_curso` (pulso), `completado`, `fallido`, `cancelado`, `omitido`, `interrumpido` |
| CMP-23 | **Estado vacío** | Centrado, relleno 38 px 20 px; icono de 34 px en `--text-faint`; título de 14 px y una frase | Con una acción primaria cuando existe |
| CMP-24 | **Carga** | Esqueletos con `--surface-sub` o indicador giratorio | Con movimiento reducido, sin animación y con texto "Cargando" |
| CMP-25 | **Error** | Aviso en línea `--state-danger` con mensaje accionable desde el código E-* (ARCHITECTURE sección 23.5) | Reintentar, ver detalle, copiar diagnóstico sin secretos |
| CMP-26 | **Solicitud de aprobación** | Panel destacado con borde `--state-approval`: origen (agente y ejecución), acción exacta, ruta o comando en monoespaciada, riesgo, política y consecuencias; botones Aprobar y Rechazar con el mismo peso visual | Pendiente, aprobada, rechazada, expirada, anulada. La confirmación final de una acción sensible es un **diálogo nativo de `main`** con el texto de la acción exacta; el panel del renderer nunca basta por sí solo (CT-E-07 de SECURITY.md) |
| CMP-27 | **Etiqueta de simulación** | Pastilla `neutral` con el texto "Simulación" e icono | Visible siempre que el contenido sea simulado (RN-021) |
| CMP-28 | **Diagnóstico de garantías** | Tabla por control: aplicado y verificado, depende del proveedor, no existe | Nunca presenta como garantizado un control no verificado (RF-SENTINEL-025) |

### 5.1 Estados de dominio y su representación

| Estado | Token | Icono | Texto |
|---|---|---|---|
| Ejecución `borrador`, `en_cola` | `--state-neutral` | `clock` | Sí |
| `preparando_contexto`, `en_ejecucion`, `aplicando_cambios` | `--color-accent` con `--state-running-glow` | `play` o indicador giratorio | Sí |
| `esperando_aprobacion` | `--state-approval` | `shield` | Sí |
| `cancelando`, `interrumpida` | `--state-warning` | `stop` | Sí |
| `completada` (verificada o no, indicado aparte) | `--state-success` | `checkcircle` | Sí |
| `rechazada`, `cancelada` | `--state-neutral` | `stop` | Sí |
| `fallida` | `--state-danger` | Alerta | Sí |
| Agente `disponible` / `ocupado` | `--state-success` / `--color-accent` | Punto | Sí |
| Agente `conectando` | `--color-accent` | Indicador giratorio | Sí |
| Agente `degradado`, `limitado` | `--state-warning` | Punto | Sí, con motivo |
| Agente `error_autenticacion`, `no_disponible` | `--state-danger` | Punto | Sí, con acción |
| Agente `bloqueado_seguridad` | `--state-danger` | `shield` | Sí, con el control que falta |
| Agente `deshabilitado`, `desconectado` | `--state-neutral` | Punto | Sí |

Los nombres de estado son los de REQUIREMENTS §13.1 y §13.2; la interfaz muestra su texto del catálogo en español.

---

## 6. Vistas y disposición

### 6.1 Estructura

- **Rejilla de la aplicación:** `228px minmax(0,1fr)`; contenido con un ancho máximo de 1600 px; márgenes de vista del prototipo (24–26 px, reducidos en los puntos de corte).
- **Cabecera de vista:** subtítulo (`eyebrow`, 11 px con icono de 15 px), `h1` y una frase de 13–15 px; acciones a la derecha.
- **Entrada de vista:** `arctic-enter` con `--dur-enter`.
- **Fondo:** `--color-bg` con la aurora.

### 6.2 Las siete vistas

Orden e iconos del prototipo (RF-STUDIO-001). Ninguna otra vista primaria se añade.

| Vista | Icono | Contenido esencial | Entrega |
|---|---|---|---|
| Centro de control | `grid` | Proyecto activo, compositor de tareas con selector de agente y modo, mapa neuronal, ejecución en curso con sus pasos, resultados por pestañas | M0 (RF-STUDIO-002) |
| Proyectos | `folder` | Lista con estado de Git y acceso al contexto; registro de proyectos | M0 (RF-STUDIO-003) |
| Agentes | `users` | Tarjetas por agente con estado, versión, autenticación, cuota y diagnóstico de garantías | M1 (RF-STUDIO-004) |
| Flujos de trabajo | `route` | Los seis modos y sus plantillas; los no disponibles, deshabilitados con su entrega | M0 (RF-STUDIO-005) |
| Skills | `layers` | Skills administradas, su estado y procedencia | M3 (RF-STUDIO-006) |
| Historial | `clock` | Tabla de ejecuciones con filtros y detalle | M1 (RF-STUDIO-007) |
| Configuración | `settings` | Tema, movimiento, idioma, presupuestos, políticas, copias y diagnóstico | M0 (RF-STUDIO-008) |

**Los seis modos**, con el orden e iconos del prototipo: Automático (`zap`), Manual (`terminal`), Comparar (`compare`), Fusión (`merge`), Revisión cruzada (`review`) y Consejo (`users`).

Antes de su entrega, una vista o un modo aparece deshabilitado o con un estado vacío que indica cuándo estará disponible; nunca con datos inventados (RN-021).

### 6.3 Terminal y monitor de recursos

Cumplen DP-10 y RF-UX-011 sin añadir vistas.

| Elemento | Diseño |
|---|---|
| **Panel de terminal** (M2) | Acoplado abajo, a todo el ancho del contenido y redimensionable por arrastre o teclado; altura inicial del 35 % y mínima de 160 px; se abre y cierra con un atajo y desde la barra superior; pestañas por sesión con shell y proyecto; fondo `--color-bg`, texto `--font-mono` 13 px, colores ANSI derivados de los tokens; separación visual entre sesiones personales y procesos de agentes (estos con la familia del agente y la etiqueta "Solo lectura") |
| **Indicadores de recursos** | En la barra superior: RAM, CPU y disco como valores compactos con icono; color de estado solo cuando se supera un umbral, acompañado de texto; al activarlos se abre un panel con el detalle por proceso y por agente (RF-STUDIO-011, RF-SENTINEL-012) |
| **Aprobaciones** | Contador en la barra superior que abre la bandeja; la solicitud se muestra con CMP-26 (RF-STUDIO-010) |

### 6.4 Información progresiva

1. Cada vista muestra primero un resumen con pocas cifras y estados.
2. El detalle se abre en el propio panel, en pestañas o en un panel lateral, nunca en vistas nuevas.
3. Textos breves: una frase por descripción; los detalles técnicos se pliegan.
4. Los identificadores largos (rutas, *hashes*) se acortan y se muestran completos al inspeccionarlos o copiarlos.

### 6.5 Diseño adaptable

| Punto de corte | Comportamiento |
|---|---|
| 1250 px | Barra lateral de 208 px; tarjetas y modos más compactos |
| 1030 px | Columnas del Centro de control apiladas; el mapa ocupa el ancho |
| 760 px | Barra lateral superpuesta con botón de menú; barra superior de 58 px |
| Tamaño mínimo de ventana | Lo define `main` (RF-UX-013); por debajo de él no se garantiza la disposición |

Los puntos de corte de `studio.css` (1050, 850, 600 y 390 px) ajustan el panel del mapa y la cabecera dentro de esos intervalos.

---

## 7. Mapa neuronal: representación

El mapa es el elemento central del Centro de control. Su arquitectura (`NeuralMap`, `NeuralMapEngine`, `CanvasRenderer`, `AnimationLoop`) está en ARCHITECTURE sección 23.4. Aquí se fijan los principios visuales y las constantes de referencia de `neural-map.js`.

### 7.1 Principios

| ID | Principio | Requisitos |
|---|---|---|
| MAP-01 | **Simulación matemática 3D** proyectada en Canvas 2D, no imágenes ni vídeo | RF-UX-004 |
| MAP-02 | **Centros estables:** cada agente tiene una raíz fija y seis *hubs*; los nodos se mueven alrededor de su posición, nunca derivan | RF-UX-004 |
| MAP-03 | **Movimiento individual** de cada nodo con fase y amplitud propias derivadas de la semilla | RF-UX-004 |
| MAP-04 | **Rotación lenta** del conjunto en reposo | RF-UX-004 |
| MAP-05 | **Fusión gradual:** los nodos migran hacia una esfera común con transición suave por nodo, no en bloque | RF-UX-005 |
| MAP-06 | **Mezcla de color** progresiva hacia la plata del núcleo durante la fusión | RF-UX-005 |
| MAP-07 | **Separación:** al terminar, cada nodo vuelve a su red original | RF-UX-005 |
| MAP-08 | **Conservación de la identidad:** cada nodo conserva su agente de origen y su rol; la inspección lo muestra también durante la fusión | RF-UX-005 |
| MAP-09 | **Zoom, giro, pausa e inspección** con ratón y teclado, y restablecimiento de la vista | RF-UX-006 |
| MAP-10 | **Movimiento reducido:** estado estático sin rotación ni pulsos; el botón de pausa se oculta y se muestra el estado | RF-UX-009, RNF-ACC-003 |
| MAP-11 | **N agentes:** sin supuestos de dos redes; disposición conceptual de DP-09; fusión de cualquier subconjunto; nivel de detalle adaptable | RF-UX-007 |
| MAP-12 | **Componente sin estado global:** todo llega por propiedades | RF-UX-014 |

### 7.2 Constantes de referencia

Valores de `neural-map.js`. Se conservan en el motor del producto como valores por defecto configurables por propiedades; los tiempos son de referencia para la simulación (sección 8).

| Parámetro | Valor |
|---|---|
| Semilla de la topología | 73189 |
| Estructura por agente | Raíz (radio 4,3) + 6 *hubs* (radio 2,7) + 24 nodos (radio 0,75–2,0) |
| Separación entre redes | `agentOffset` = 224 |
| Roles de los nodos | Por grupo: Contexto, Arquitectura, Revisión, Planificación, Análisis… / Implementación, Pruebas, Validación, Dependencias, Ejecución… |
| Esfera de fusión | Distribución por ángulo áureo (2,3999 rad), radio 164 con capa interior de 55–135 |
| Núcleo compartido | Etiqueta "Núcleo compartido", 72 puntos |
| Partículas | 105 |
| Transición por nodo | `t = clamp((progress − delay) / 0,48)` con suavizado `t²(3 − 2t)` |
| Ciclo de simulación | 12 s de fusión, 4 s de esfera (`sphereHoldMs` = 4000) y 12 s de regreso; `fusionDurationMs` = 12000 |
| Giro local | `localTurnSeconds` = 60 |
| Vista inicial | `yaw` 0, `pitch` −0,075, `zoom` 1 |
| Zoom | Entre 0,72 y 1,85, en pasos de ×1,18 |
| Teclado | Flechas: `yaw` ±0,13 y `pitch` ±0,11 (límite ±1,15); N: siguiente nodo inspeccionado; Esc: cerrar la inspección |
| Herramientas | Alejar, Acercar, Restablecer vista, Pausar movimiento (botones de 28 × 26 px) |
| Densidad de píxeles | `min(3, max(1,5, devicePixelRatio))` |
| Cadencia | Un cuadro cada más de 31 ms (unos 32 fps) |
| Etiquetas | Centro 600 11 px Consolas; resto 12–14 px `system-ui`; fondo de la inspección `rgba(9,19,31,.90)` |
| Panel | Fondo `#08111C`, borde `#34475B`, radio 15 px, altura `clamp(255px, 24vw, 360px)` |
| Leyenda | Claude Code `#FFB186`, Codex `#7CD5FF`, núcleo `#E8E9FF` (token `--key` del prototipo, equivalente a `--agent-<id>`); punto de 6 px con halo de 5 px |
| Estado del mapa | Aprobación `#FFC78D`; en ejecución con halo `#98E1FF` |

### 7.3 Disposición para N agentes

- Hasta tres agentes: disposición del prototipo con separación `agentOffset` en el plano.
- Más de tres: redes distribuidas en un anillo alrededor del núcleo con radio proporcional al número de redes, manteniendo la escala de los nodos.
- **Nivel de detalle** según el número de agentes y el presupuesto por cuadro (BM-04): primero se reduce el número de partículas, después los trazos secundarios y por último los nodos por red, nunca por debajo de raíz y *hubs*.
- La fusión de un subconjunto lleva a la esfera solo a sus participantes; los demás siguen en reposo y atenuados.

---

## 8. Mapa neuronal: estados reales frente a decoración

Desarrolla las reglas 1–5 de ARCHITECTURE sección 23.4.

### 8.1 Correspondencia con estados observables

| Estado observable (de `main`) | Representación |
|---|---|
| Agente sin ejecución | Red en reposo, color de su familia, sin pulsos |
| Agente `ocupado` en un paso | Pulsos en su red (`--dur-pulse`) y halo en la raíz |
| Agente no disponible, bloqueado o deshabilitado | Red atenuada con su estado en la leyenda |
| Intercambio de un artefacto entre participantes | Flujo de partículas entre sus redes (`flow`) |
| Fase de síntesis (Fusión) | Migración a la esfera y mezcla de color; la esfera se mantiene **mientras dure la síntesis real** |
| Resultado de la síntesis | Separación hacia las redes de origen |
| Aprobación pendiente | Punto `--state-approval` en el estado del mapa con texto |
| Ejecución cancelada, fallida o interrumpida | Fin de los pulsos y estado en la leyenda |

### 8.2 Reglas

| ID | Regla |
|---|---|
| MAP-13 | El movimiento de reposo (rotación lenta y oscilación de nodos) es decorativo y nunca se presenta como actividad |
| MAP-14 | Pulsos, flujos, mezcla y esfera solo se activan por eventos reales de la ejecución (RF-UX-008, M1) |
| MAP-15 | Ninguna fase visual simula progreso que no existe: si la fase real dura más, la esfera espera; si dura menos, la transición se acorta |
| MAP-16 | Las demostraciones y simulaciones muestran CMP-27 sobre el mapa (RN-021) y usan el ciclo de 12 + 4 + 12 s |
| MAP-17 | El mapa tiene un equivalente textual accesible: lista de agentes, sus estados y la fase actual, anunciados con `aria-live="polite"` sin repetir cada cuadro |

---

## 9. Accesibilidad

### 9.1 Reglas

| ID | Regla | Requisitos |
|---|---|---|
| A11Y-01 | Objetivo WCAG 2.2 nivel AA en contraste, foco visible, nombres accesibles, estructura y estados anunciados | RNF-ACC-001 |
| A11Y-02 | Foco visible con `:focus-visible`: contorno de 2 px `--focus-ring` con separación de 3 px; contraste mínimo de 3:1 con el fondo | RNF-ACC-001, RNF-ACC-002 |
| A11Y-03 | Texto informativo con contraste de al menos 4,5:1 (3:1 en texto grande). `--text-faint` en el tema claro (3,94:1) solo se usa para texto no esencial o grande; en otro caso se usa `--text-muted` | RNF-ACC-001 |
| A11Y-04 | Ningún estado se comunica solo con color: siempre icono y texto o etiqueta (sección 5.1) | RF-UX-003, DP-09 |
| A11Y-05 | Operación completa por teclado con orden lógico; atajos documentados para la navegación, el compositor, la terminal y el mapa | RNF-ACC-002 |
| A11Y-06 | Roles y propiedades ARIA en los componentes personalizados (pestañas, interruptores, menús, diálogos, mapa) | RNF-ACC-001 |
| A11Y-07 | Movimiento reducido equivalente: misma información sin animaciones | RNF-ACC-003, RF-UX-009 |
| A11Y-08 | Escalado del sistema y zoom de la aplicación hasta el 200 % sin pérdida de contenido ni de función dentro del tamaño mínimo de ventana | RNF-ACC-001, RF-UX-013 |
| A11Y-09 | Resoluciones de escritorio de referencia: 1366 × 768 a 3840 × 2160 con escalados del 100 % al 200 % | RF-UX-013 |
| A11Y-10 | Objetivos interactivos de al menos 24 × 24 px (los botones del mapa de 28 × 26 px cumplen) | RNF-ACC-001 |
| A11Y-11 | Tamaños mínimos: texto principal y navegación 13 px; botones 12 px; información esencial (estados, errores, aprobaciones, avisos) 11 px con icono o texto; 10 px solo para metadatos auxiliares no esenciales | RNF-ACC-001, RF-UX-010 |

### 9.2 Contraste medido

Relaciones calculadas con la fórmula de luminancia relativa de WCAG sobre los valores de los tokens (paneles translúcidos compuestos sobre el fondo). Se repiten con la aplicación real en la verificación de contraste de DP-09.

| Par | Claro | Oscuro (Arctic) | Studio |
|---|---|---|---|
| `--text-ink` sobre fondo | 12,91 | 17,30 | 17,62 |
| `--text-muted` sobre fondo o panel | 4,94 | 9,85 | 7,98 |
| `--text-faint` sobre fondo / panel | **3,94** / 4,31 | 6,81 / 6,25 | 6,22 |
| `--color-accent-ink` sobre fondo | 6,53 | 13,30 | 12,96 |
| `--state-success` | 4,96 | 12,85 | — |
| `--state-warning` | 4,60 | 13,85 | — |
| `--state-danger` | 5,23 | 8,28 | — |
| Foco `#329EDB` sobre fondo | **2,64** (se usa `#165B82`, 6,53) | — | 6,44 |
| Claude Code `#FFB186` / claro `#946024` | 4,71 | 11,09 | — |
| Codex `#7CD5FF` / claro `#0B6F94` | 5,01 | 11,96 | — |
| METIS `#B5A1FF` / claro `#5B45C2` | 6,06 | 8,87 | — |
| Texto `--button-ink` sobre `#94DFFF` | 13,30 | 13,30 | — |
| Iconos de agente de Studio | — | — | Claude 8,29; Codex 11,27 |

Los colores de agente del tema oscuro (`#7CD5FF`, `#B5A1FF`) no son legibles como texto sobre el fondo claro (1,45 y 1,96): en el tema claro el texto usa la variante `-ink`.

---

## 10. Rendimiento

| ID | Regla | Requisitos |
|---|---|---|
| PRF-01 | El mapa se suspende fuera de pantalla (`IntersectionObserver`), con el documento oculto (`visibilitychange`), en pausa y con movimiento reducido | RNF-PERF-004, RF-UX-009 |
| PRF-02 | Cadencia limitada (unos 32 fps de referencia) y densidad de píxeles limitada a 3; nivel de detalle adaptable (sección 7.3) | RNF-PERF-004, BM-04 |
| PRF-03 | Desenfoques solo en superficies fijas (DSG-04); sin sombras ni desenfoques animados en listas | RNF-PERF-002 |
| PRF-04 | Animaciones de interfaz solo con `transform` y `opacity`; Motion solo para transiciones de interfaz, nunca para el Canvas (ARCHITECTURE sección 23.3) | RNF-PERF-002 |
| PRF-05 | Listas largas con ventana virtual y eventos de alta frecuencia agrupados por cuadro (ARCHITECTURE secciones 23.2 y 23.6) | RNF-PERF-002, RNF-PERF-003 |
| PRF-06 | Las cifras objetivo se fijan con BM-01, BM-02 y BM-04; hasta entonces no se presentan como garantías | RNF-PERF-001, RNF-PERF-002, RNF-PERF-004 |

---

## 11. Fidelidad y regresión visual

- Los cuatro originales de `docs/` son la referencia y **no se modifican** (RN-030). La implementación porta valores y lógica, no copia archivos.
- La regresión visual (ARCHITECTURE sección 24.1) compara capturas de las siete vistas en ambos temas, con y sin movimiento reducido, en los puntos de corte de la sección 6.5. Las líneas base solo cambian con la aprobación de la usuaria (QA-07 de DEVELOPMENT_STANDARDS.md).
- Un cambio visual que se aparte del prototipo requiere una decisión registrada en este documento y la aprobación de la usuaria.

---

## 12. Decisiones

| ID | Decisión | Justificación |
|---|---|---|
| DSG-01 | El tema oscuro de producto es la capa Studio | Es la última capa aprobada del prototipo |
| DSG-02 | Familias de color por agente con un patrón común y validación de contraste para N agentes | RF-UX-007 y DP-09 |
| DSG-03 | 10 px solo para metadatos auxiliares; pastillas, etiquetas y cabeceras de tabla suben a 11 px, el botón de texto a 12 px y los modos usan 13 px | Precisión de la usuaria en la Fase 3: legibilidad e interfaz fácil de usar (RNF-ACC-001) |
| DSG-04 | Desenfoque solo en superficies fijas | Coste de composición en Chromium (RNF-PERF-002) |
| DSG-05 | Valores derivados para METIS en el mapa (`181,161,255`), icono (`#2A2540`) y texto en claro (`#5B45C2`) | El prototipo no incluye METIS; se derivan de `#B5A1FF` (DP-09) con el contraste de la sección 9.2 |
| DSG-06 | Texto de Codex en el tema claro `#0B6F94` | `#7CD5FF` no es legible sobre el fondo claro; se mantiene distinto del `--color-accent-ink` `#165B82` |
| DSG-07 | Foco del tema claro con `#165B82` | `#329EDB` no alcanza 3:1 sobre el fondo claro |
| DSG-08 | El icono de Codex conserva el turquesa de Studio (`#A4F3E5` sobre `#102E36`) y el mapa y la leyenda usan `#7CD5FF` | Fidelidad al prototipo; ambos pertenecen a la familia azul hielo y se distinguen del acento principal |
| DSG-09 | Disposición en anillo a partir de cuatro agentes | Generaliza la disposición del prototipo sin solapar redes (RF-UX-007); se valida con BM-04 |
| DSG-10 | Panel de terminal con altura inicial del 35 % y mínima de 160 px | DP-10 no fija las medidas; valores ajustables en la maqueta navegable previa a M2 |

**Pendientes:** verificación de contraste con la aplicación real (DP-09), BM-04 para el nivel de detalle, maqueta navegable de la terminal y el monitor antes de M2 (DP-10) y licencias de las tipografías empaquetadas.
