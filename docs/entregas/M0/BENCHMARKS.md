# M0 · Benchmarks

Mediciones de BM-01, BM-02 y BM-04, y avances de BM-07 (RAM) y BM-09 (CPU en reposo), tomadas el 2026-12-10 en el equipo de referencia (REQUIREMENTS §11.1): Ryzen 7 5700U con 16 hilos, Windows 11 Pro 10.0.26300 y Electron 45.7.0. **Ninguna cifra es una garantía** (PRF-06). El escritorio estaba compartido con otras aplicaciones de la usuaria; por eso se dan rangos entre pasadas y no un único valor.

Los objetivos de RNF-PERF-001, RNF-PERF-002, RNF-RES-001 y RNF-RES-003 se fijan tras esta primera medición (DP-11). Los umbrales del final de este documento son **propuestas pendientes de aprobación**: no se aplican.

## Protocolo

```powershell
npm run build
npm run bench        # tests/bench/app.spec.ts (BM-01, BM-02, RAM y CPU) y tests/bench/bm04.spec.ts (BM-04)
```

- **Aplicación real** (`app.spec.ts`): se lanza con Playwright `_electron` en el entorno `test`, con una raíz y un esquema `t_<ejecución>` propios que se eliminan al terminar (OBS-M0-02). La ventana mide 1440×900 y se mantiene delante durante la medición, porque Windows trata como oculta una ventana tapada y Chromium ralentiza sus temporizadores (OBS-M0-21). Resultado: `out/benchmarks/bm-app.json`, no versionado.
- **Arnés del mapa** (`bm04.spec.ts`, DEC-M0-11): el motor y el renderizador reales en una ventana endurecida de 900×560 px, con 2, 3, 5 y 8 agentes, fusión 0 y 1, y niveles de detalle (LOD) fijos. Resultado: `out/benchmarks/bm-04-harness.json`.
- **CPU:** tiempo de CPU acumulado de todos los procesos de NOUS (`app.getAppMetrics()`), dividido por el tiempo real. Se expresa en **% de un núcleo** y se mide en ventanas de 15 s (12 s en la demostración). El proceso GPU se cuenta como propio.
- **Sobrecarga:** la instrumentación de Playwright y los observadores de la página añaden una sobrecarga pequeña, que no se ha descontado.
- **Pasadas:** tres de la aplicación real y tres del arnés (una antes de optimizar el mapa y dos después). Las cifras se dan como rango entre pasadas.
- **Cuarta pasada, no comparable:** se ejecutó solo para validar el nuevo cierre del arnés (revisión GIT-07, tercera ronda), con el portátil **en batería** (`Win32_Battery.BatteryStatus = 1`). Por eso queda fuera de los rangos. Resultados:
  - BM-01: primer arranque utilizable en 1170 ms y base disponible en 1414 ms; arranques siguientes con una mediana de 985 ms.
  - BM-02: mediana de navegación de 33,3 ms.
  - RAM en reposo con mapa: 509 MB.
  - CPU: mapa animado al 73,8 % (GPU 55,4 %) y demostración al 103 %.

  Una quinta pasada, también en batería, validó el cierre corregido del arnés (revisión GIT-07, cuarta ronda): superada, sin esquemas huérfanos y sin cifras de referencia.

  La alimentación cambia mucho la CPU y la GPU. Las mediciones de referencia (DP-11) deben hacerse con corriente alterna y registrar la fuente de alimentación.

## BM-01 · Arranque (RNF-PERF-001)

Definiciones:

- **Ventana:** el primer `BrowserWindow` existe.
- **Usable:** el título de la vista (`[data-view-title]`) es visible y responde.
- **Base disponible:** el indicador muestra «PostgreSQL disponible».

| Medida | Primer arranque (aplica 3 migraciones en un esquema vacío) | Arranques siguientes (5 por pasada, mediana) |
|---|---|---|
| Ventana | 473–569 ms | 430–611 ms |
| Usable | 737–879 ms | 689–950 ms (máximo 1038 ms) |
| Base disponible | 982–1240 ms | 769–1101 ms |

**Lectura:** el objetivo candidato de 5 s en frío se cumple con margen. La tercera pasada fue más lenta en todos los indicadores, con más carga en el escritorio. El «primer arranque» es el primero sobre una base vacía, no un arranque en frío del sistema operativo: la caché de disco ya estaba caliente. El arranque justo después de reiniciar Windows **no se ha medido**.

## BM-02 · Respuesta de la interfaz (RNF-PERF-002)

Latencia desde el clic hasta que la vista nueva muestra su título y pinta dos cuadros. Se recorren las 7 vistas en 6 rondas (42 muestras por pasada).

| Interacción | Resultado |
|---|---|
| Navegación, mediana | 33,4–33,6 ms: dos cuadros a 60 Hz, el mínimo que permite el método |
| Primera visita a una vista cargada de forma diferida (Agentes, Flujos, Skills, Historial, Configuración) | 326–334 ms |
| Primera visita a Centro de control y Proyectos | 54–195 ms |
| Visitas siguientes, mediana | 33,4–33,5 ms |
| Cambio de tema, mediana (máximo) | 33,0–33,3 ms (47 ms) |
| Cambio de modo, mediana (máximo) | 33,1–39,8 ms (56 ms) |

**Tareas largas** (más de 50 ms en el hilo del renderer, medidas con `PerformanceObserver`): 7–8 por pasada, de 53 ms a un máximo de 98–135 ms.

- **Navegación:** 6. Corresponden al primer montaje de vistas; un diagnóstico aparte las sitúa en Proyectos (≈55 ms) y Configuración (≈51 ms).
- **Cambio de modo:** 1.
- **Demostración:** 1.
- **Arranque, cambio de tema y reposo:** ninguna.

**Lectura:** las interacciones repetidas responden en el mínimo que puede medirse. La primera visita a una vista diferida tarda ≈330 ms de forma constante, sin que lo explique la carga del módulo local. Es coherente con el umbral de 300 ms con que React revela un `Suspense` (OBS-M0-22).

## BM-04 · Mapa neuronal (RNF-PERF-004)

### Tiempo de pintado en CPU por cuadro

Media en ms; el presupuesto es de 31 ms (unos 32 fps).

| Agentes | Fusión | LOD | Antes de optimizar | Después (2 pasadas) | p95 después |
|---|---|---|---|---|---|
| 2 | 0 | 0 | 2,84 | 0,75–1,01 | ≤ 1,8 |
| 2 | 1 | 0 | 3,38 | 1,34–2,05 | ≤ 2,9 |
| 3 | 0 | 0 | 4,39 | 1,00–1,27 | ≤ 2,0 |
| 3 | 1 | 0 | 4,59 | 1,79–2,18 | ≤ 3,2 |
| 5 | 0 | 0 | 6,16 | 1,50–2,01 | ≤ 3,3 |
| 5 | 1 | 1 | 8,11 | 3,37–3,69 | ≤ 4,4 |
| 8 | 0 | 0 | 8,99 | 2,43–2,51 | ≤ 3,0 |
| 8 | 0 | 2 | 5,19 | 1,34–1,46 | ≤ 2,3 |
| 8 | 1 | 0 | 12,67 | 5,95–6,37 | ≤ 7,5 |
| 8 | 1 | 2 | 10,61 | 4,88–6,25 | ≤ 8,5 |

### CPU del renderer con el mapa animado

En % de un núcleo, solo el proceso del renderer.

| Agentes | Antes | Después |
|---|---|---|
| 2 | 19,2 | 10,6–11,1 |
| 3 | 22,9 | 12,3–12,5 |
| 5 | 31,8 | 14,1–15,0 |
| 8 | 28,8 | 13,4–13,6 |
| Mapa oculto | 0,7 | 0 |

**Optimización (OBS-M0-12):** el dibujo es el mismo, con el mismo orden y los mismos colores, y la comparación por píxeles da diferencias inapreciables. Lo que cambia es la técnica (DEC-M0-15):

- colores sólidos en caché y la opacidad en `globalAlpha`;
- degradados unitarios en caché por contexto y color, colocados con una transformación;
- las 48 marcas del anillo, en un solo trazo;
- y el orden por profundidad, en una lista reutilizada.

Tras el primer cuadro, el renderizador no crea degradados ni cadenas de color nuevas: lo fija `canvas-renderer.test.ts`.

### Coste total incluido el proceso GPU

Medición aparte con el arnés y una densidad de píxeles de 1,25. Total de todos los procesos, en % de un núcleo:

| Agentes | Antes | Después | Proceso GPU después |
|---|---|---|---|
| 3 | 59–60 | 41–45 | 30–33 |
| 8 | 69–70 | 52–53 | 39–40 |

**Lectura:** el renderer bajó entre un 42 y un 56 %, pero ahora domina el proceso GPU. Cada cuadro emite unas 2300 operaciones de dibujo con 3 agentes y unas 5700 con 8; cada una tiene un coste fijo en el proceso GPU. Se probó a dibujar por software (`willReadFrequently`) y fue peor: 62 % en total con 3 agentes y 94 % con 8. **Se descartó.** Seguir bajando exige cambios visibles (menos cuadros por segundo, menor densidad de píxeles u otro dibujo), y la usuaria pidió no sacrificar la calidad visual aprobada (OBS-M0-23).

## RAM propia (RNF-RES-001, avance de BM-07)

Suma de los procesos de NOUS, sin PostgreSQL ni proveedores. La medición formal de BM-07 es del inicio de M1. El conjunto de trabajo cuenta las páginas compartidas en cada proceso, así que la suma sobrestima. La memoria privada del proceso GPU incluye memoria gráfica.

| Situación | Conjunto de trabajo | Privada |
|---|---|---|
| Reposo en el Centro de control, con el mapa | 510–518 MB | 496–506 MB |
| Reposo en otra vista, sin el mapa | 469–481 MB | 384–392 MB |
| Demostración en Fusión (con `agent-host`, ≈111 MB) | 590–600 MB | 525–548 MB |

Desglose típico en reposo con el mapa (conjunto de trabajo):

| Proceso | Memoria |
|---|---|
| `main` | ≈131 MB |
| GPU | ≈174 MB |
| Renderer | ≈152 MB |
| Red | ≈53 MB |

## CPU en reposo (RNF-RES-003, avance de BM-09)

Total de los procesos de NOUS, en % de un núcleo, sin ejecuciones activas:

| Situación | CPU |
|---|---|
| Mapa en pausa | 1,4–1,7 % |
| Otra vista (mapa desmontado) | 1,6 % |
| Ventana minimizada | 0,2–0,3 % |
| Mapa animado en reposo | 49,7–50,9 % (GPU 36,5–37,9 y renderer 12,9–13,2) |
| Demostración en Fusión (en ejecución, no en reposo) | 67–72 % |

**Lectura:** con el mapa oculto o en pausa, el consumo es indistinguible del de cualquier otra vista. Se cumple el criterio 1 de RNF-PERF-004. En cambio, el mapa animado en reposo mantiene un bucle visible de ≈50 % de un núcleo. RNF-RES-003 lo permite («con el mapa oculto o en pausa»), pero es la cifra más alta de la aplicación (OBS-M0-23).

## Umbrales propuestos (pendientes de aprobación, DP-11)

| Requisito | Propuesta | Margen medido |
|---|---|---|
| RNF-PERF-001 | Interfaz usable en ≤ 2 s en caliente y ≤ 5 s en frío | 0,69–1,04 s en caliente; frío sin medir |
| RNF-PERF-002 | Ninguna tarea larga de más de 200 ms en los recorridos E2E, con un objetivo de mejora de 100 ms | Máximo de 135 ms |
| RNF-RES-001 | Conjunto de trabajo ≤ 650 MB en reposo y ≤ 800 MB con una demostración, sin proveedores; se revisa con BM-07 en M1 | 510–518 MB y 590–600 MB |
| RNF-RES-003 | ≤ 3 % de un núcleo con el mapa en pausa u oculto, y ≤ 1 % minimizada | 1,4–1,7 % y 0,2–0,3 % |
| RNF-PERF-004 | Pintado medio ≤ 16 ms con 8 agentes en fusión, y CPU con el mapa oculto igual a la de reposo | ≤ 6,4 ms y 0 % |
