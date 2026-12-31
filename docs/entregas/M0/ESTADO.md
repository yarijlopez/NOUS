# M0 · Fundación: estado de la entrega

**Actualización:** 2026-12-31

**Veredicto:** implementada y validada técnicamente; **no completada**. Faltan cuatro condiciones de la definición de terminado:

- **DOD-16:** la usuaria debe aprobar las demostraciones A y B. Procedimiento al final de este documento.
- **DOD-12:** PoC-03 tiene abiertos sus casos manuales de Windows (W1, W1b y W2).
- **DOD-10:** la CI debe pasar en `main`.
- Hay decisiones de la usuaria pendientes en OBSERVACIONES.

### Validación del incremento de M0 · 2026-12-31

GIT-07 aprobado en revisión independiente tras corregir la carrera entre inicio de una demostración y cambio de proyecto, la recepción tardía de una ejecución y la visualización de la rama anterior. Las vistas comparten una cola de consultas Git que respeta el límite del canal. Se conserva la revisión histórica del 10 de diciembre más abajo.

En Windows 11 pasaron el verificador completo con 231 pruebas unitarias, 16 de integración en `nous_test` y 20 E2E sin omisiones. Las pruebas nuevas cubren RF-STUDIO-009 con tres repositorios y VT-02 con denegación de permisos de sesión. Las demostraciones A y B pasaron en Electron. El visto bueno de la usuaria al diseño de la terminal se refiere exclusivamente a esa interfaz. Los casos W1, W1b y W2 siguen pendientes.


### Revisión visual de escritorio · 2026-12-31

Revisión técnica independiente favorable de 21 capturas a 1440 × 900. Las 16 vistas en ambos temas y las cinco escenas de las demostraciones A y B permiten identificar el proyecto y los estados simulados. Se distingue la revisión de parches de la aprobación de un resultado. Las capturas de la demostración A esperan a que Git responda y la B incorpora una captura adicional tras la aceptación. La prueba de teclado y movimiento reducido se comprueba por separado. Esta revisión no constituye la aprobación personal de DOD-16.

Documentos de la entrega:

- [MATRIZ.md](MATRIZ.md): cobertura.
- [OBSERVACIONES.md](OBSERVACIONES.md): hallazgos y decisiones pendientes.
- [DECISIONES.md](DECISIONES.md): decisiones menores.
- [BENCHMARKS.md](BENCHMARKS.md): BM-01, BM-02, BM-04, RAM y CPU.

PoC-03: [docs/poc/PoC-01-02-03.md](../../poc/PoC-01-02-03.md) §3.5 y §3.6.

## Resultado del cierre (2026-12-10)

| Comprobación | Resultado |
|---|---|
| Entornos | `nous_dev` y `nous_test` aprovisionados por la usuaria, con su marca y 4 roles. Credenciales cifradas con `safeStorage` |
| PoC-03 automática | 19/19. Rol y base desechables eliminados. Los casos manuales de Windows siguen **abiertos** |
| Migraciones | `nous_dev`: de 0 a 3 en el primer arranque. Exactamente 9 tablas: 8 en `nous` y `nous_meta.environment` |
| Privilegios efectivos | El rol de ejecución solo tiene `SELECT`, `INSERT` y `UPDATE` en las tablas donde le corresponde. Sobre `audit_log` y `run_transitions`, solo `SELECT` e `INSERT`. Sin `CREATE` ni `TEMP` en su base. `CREATE TABLE`, alterar la auditoría o la marca y desactivar disparadores dan 42501. Entre entornos, 42501. Ningún rol es superusuario ni tiene `CREATEDB`, `CREATEROLE`, `REPLICATION` ni `BYPASSRLS`. Bases ajenas: OBS-M0-05 |
| `npm run verify` | Formato, lint, tipos, arquitectura (114 archivos, sin ciclos), 229 unitarias, Skills, `secrets:check` y protegidos: todo en verde |
| Integración | 16/16 contra `nous_test`, con Git real y con la herramienta de credenciales, sin omitidas |
| E2E | 18/18, sin omitidas, incluidas las demostraciones A y B |
| Benchmarks | BM-01, BM-02 y BM-04 medidos, junto con la RAM y la CPU en reposo ([BENCHMARKS.md](BENCHMARKS.md)). Umbrales propuestos, pendientes de aprobación (DP-11) |
| Mapa neuronal | CPU del renderer del 19–32 % al 11–15 % de un núcleo, y total con GPU del 59–70 % al 41–53 %, con el mismo dibujo (OBS-M0-12 y OBS-M0-23) |
| i18n | Catálogo completo (OBS-M0-09) |
| Contraste | `warning` en el tema claro, #8A5A0A (5,05:1). Falta la SC para DESIGN_SYSTEM §4 (OBS-M0-11) |
| Limpieza | Tras las suites, `nous_test` solo conserva `nous`, `nous_ext` y `nous_meta`, sin esquemas `t_` huérfanos (OBS-M0-19) |
| Secretos | `secrets:check` en verde. Gitleaks 8.30.1, con su SHA-256 verificado, sin hallazgos en el historial ni en los archivos que se versionarían, tras corregir dos datos sintéticos de prueba. `npm audit --omit=dev`: 0 avisos |
| Revisión independiente | Codex (GIT-07), en varias rondas: ver «Revisión» |

Defectos encontrados y corregidos en el cierre:

- OBS-M0-19: esquema `t_` huérfano.
- OBS-M0-20: las preferencias cambiadas durante el arranque se perdían.
- OBS-M0-21: las pruebas dependían de la oclusión de ventanas.
- Datos sintéticos que Gitleaks detectaba.
- Los hallazgos de las rondas de revisión independiente (OBS-M0-24 y OBS-M0-29 a OBS-M0-33), salvo los pendientes aceptados (OBS-M0-25 a OBS-M0-27).

## Revisión histórica del 10 de diciembre

Revisión independiente de Codex (GIT-07) en modo de solo lectura. Siete rondas completadas, ninguna aprobada, y una octava sin ejecutar:

| Ronda | Resultado | Registro |
|---|---|---|
| 1 | 14 hallazgos; 11 corregidos y 3 pendientes aceptados (8, 11 y 13) | OBS-M0-24 a OBS-M0-27 |
| 2 | No aprobado: 4 hallazgos nuevos, 2 de ellos altos (Git y token) | OBS-M0-24 |
| 3 | No aprobado: filtros con «=» o espacios, contexto, auditoría, eventos, limpieza y orquestador | OBS-M0-28 y OBS-M0-29 |
| 4 | No aprobado: filtros con separadores de línea Unicode (alto), entre otros | OBS-M0-30 |
| 5 | No aprobado: filtros con bytes que no son UTF-8 (alto), entre otros | OBS-M0-31 |
| 6 | No aprobado: 2 bloqueantes del *store*, 1 parcial y 1 bajo. Corregidos los bloqueantes y el parcial; el bajo, para M1 | OBS-M0-32 |
| 7 | No aprobado: 1 bloqueante, el contexto durante el arranque. Corregido | OBS-M0-33 |
| 8 | No ejecutada: el espacio de trabajo de Codex se quedó sin créditos. La corrección de la séptima ronda está sin revisar | OBS-M0-33 |

Cada corrección lleva una prueba que falló antes del cambio o que se comprobó por mutación. Los hallazgos se han ido reduciendo a casos cada vez más acotados, pero la revisión **sigue sin aprobarse**.

## Incrementos

| Incremento | Estado |
|---|---|
| M0.1 PostgreSQL | `provision.mjs` ejecutado por la usuaria; `nous_dev` y `nous_test` operativas |
| M0.2 Memory | Pool, configuración, `EnvironmentGuard`, migraciones, repositorios, puentes AD-26, transacciones y cierre. 9 tablas. Unitarias e integración en verde |
| M0.3 PoC-03 y CredentialVault | Bóveda con `safeStorage` asíncrono y 19/19 casos automáticos. Casos manuales de Windows abiertos. DP-01 y SC-03 abiertas |
| M0.4 Proyectos | Diálogo nativo, proyecto activo, Git de solo lectura (también bajo demanda), desregistro confirmado sin borrar archivos y PathGuard. Demostración A en E2E |
| M0.5 Core | Máquina de estados, plantillas de modos, participantes, eventos y errores. *Outbox* anotado para M1 (OBS-M0-04) |
| M0.6 Nexus | Contrato neutral v1, `agent-host` en `utilityProcess` y adaptador simulado determinista para N participantes. Demostración B en E2E |
| M0.7 Sentinel | Auditoría encadenada de solo anexado (sin presentarla como inalterable), redacción, registros con rotación, temporales, confirmaciones de un solo uso y diagnóstico |
| M0.8 Studio y Arctic Glass | Siete vistas, Centro de control con estado real, Proyectos, Configuración persistente, fuentes empaquetadas (OFL-1.1), mapa neuronal para N agentes optimizado y catálogo i18n completo |

## Pendiente de la usuaria

1. Aprobar las demostraciones A y B (DOD-16) e inspeccionar las capturas de `out/capturas/`, generadas al ejecutar `npm run test:e2e`:
   - las 8 vistas en los temas claro y oscuro (`vista-{claro,oscuro}-{1..8}.png`), incluida Terminal en tercer lugar y Configuración en octavo,
   - y las demostraciones `demo-a-*` y `demo-b-*`.
2. Ejecutar en un entorno autorizado los casos W1, W1b y W2 de PoC-03 (§3.6). Ningún agente los ejecuta.
3. Decidir:
   - si revoca `CONNECT` y `TEMP` a `PUBLIC` en las bases ajenas (OBS-M0-05);
   - la SC de #8A5A0A (OBS-M0-11);
   - la precarga de vistas (OBS-M0-22);
   - la cadencia del mapa en reposo (OBS-M0-23);
   - y los umbrales de BENCHMARKS (DP-11).
4. Integrar la rama en `main` cuando lo considere, tras la CI (DOD-10).

## Cómo ejecutar NOUS

```powershell
npm ci
npm run build
npm start          # entorno dev, sobre nous_dev
```

Comprobaciones:

```powershell
npm run verify             # estático y unitarias
npm run test:integration   # integración contra nous_test
npm run test:e2e           # E2E y demostraciones contra nous_test; capturas en out/capturas/
npm run bench              # BM-01, BM-02, BM-04, RAM y CPU; resultados en out/benchmarks/
```

Las pruebas usan `nous_test`, cada archivo con su propio esquema `t_<ejecución>`, que se elimina al terminar. Durante las E2E y los benchmarks, las ventanas de NOUS se mantienen delante (OBS-M0-21); conviene no usar el equipo mientras tanto. `out/` no se versiona.

## Procedimiento de aprobación de las demostraciones

Requisito previo: `npm run build`. Las demostraciones automáticas se ejecutan con `npx playwright test tests/e2e/demos.spec.ts` sobre `nous_test`. Las manuales usan `nous_dev` con `npm start`.

**Demostración A · Proyecto y preferencias persistentes**

1. Proyectos → «Registrar proyecto» → elige una carpeta. Queda activa y su nombre aparece en la barra superior. Registrarla otra vez no la duplica.
2. «Actualizar Git» vuelve a leer el estado sin bloquear la vista.
3. Configuración → Tema «Oscuro» y Movimiento «Reducido». No debe aparecer el aviso de cambios solo para esta sesión.
4. Cierra NOUS y ejecuta `npm start`. **Aprobada si** el mismo proyecto sigue activo, con tema oscuro, movimiento reducido y la última vista abierta.

**Demostración B · Tres agentes simulados en Fusión**

1. Configuración → Movimiento «Completo» y Ritmo «Demostración».
2. Centro de control → modo «Fusión», con los tres participantes (Codex, Claude Code y METIS) → «Iniciar demostración». El mapa y los agentes llevan la etiqueta «Simulación».
3. Observa las fases reales: trabajo independiente, intercambio, síntesis (las redes migran a una esfera común) y separación (cada nodo vuelve a su red).
4. **Aprobada si** cada red conserva su color e identidad tras la separación, el estado pasa a «Esperando aprobación» y, tras «Aceptar resultado», la ejecución queda completada con sus tres pasos.
5. Comprueba también: con movimiento reducido no hay animación y la fase se lee en texto; el bucle se detiene al cambiar de vista.

Registra la aprobación, o los defectos, con su fecha en este documento.
