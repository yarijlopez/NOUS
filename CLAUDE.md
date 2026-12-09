@AGENTS.md

# CLAUDE.md — Indicaciones específicas para Claude Code

Complementa `AGENTS.md`, importado arriba. Aquí solo figura lo propio de Claude Code; no repitas ni contradigas las reglas comunes.

## Consulta de documentos

- Localiza con `Grep` (identificador o encabezado) y lee con `Read` usando `offset` y `limit`. Nunca leas `docs/REQUIREMENTS.md` completo.
- Lanza en paralelo las búsquedas y lecturas independientes.
- Para dudas sobre Claude Code (configuración, Skills, *hooks*, MCP), consulta su documentación oficial antes de responder; no confíes solo en la memoria del modelo.

## Skills

- `.claude/skills/` es una réplica generada desde `.agents/skills/` con `npm run skills:sync`: **nunca la edites a mano** (RF-SKILLS-015).
- Carga solo la Skill de NOUS pertinente con la herramienta `Skill` (SKL-01 a SKL-03). Las Skills generales instaladas en tu entorno no sustituyen a los documentos de `docs/`.
- No crees Skills nuevas ni cambies las existentes sin que la usuaria lo pida; tras cambiarlas, ejecuta `npm run skills:sync` y `npm run skills:check`.

## Herramientas y contexto

- Prefiere las herramientas dedicadas (`Read`, `Edit`, `Grep`, `Glob`) a sus equivalentes en la terminal.
- Usa subagentes solo si la usuaria lo pide o el volumen lo justifica; dales un encargo acotado y pide conclusiones, no volcados (TOK-07).
- Filtra las salidas largas antes de incorporarlas al contexto (TOK-06).
- Guarda los archivos temporales en el directorio de *scratchpad* de la sesión, nunca en el repositorio.

## Verificación

- No declares nada terminado sin ejecutar las comprobaciones pertinentes (DOD-02, DOD-03). Si no pudiste ejecutarlas, dilo y explica por qué.
- Tras editar, verifica el resultado con una comprobación real (compilación, prueba, *hash*, búsqueda), no releyendo el archivo.

## Trabajo por fases y entregas

- Cuando la usuaria entrega el prompt de una fase o entrega, ejecútalo completo dentro de su alcance, sin detenerte entre pasos salvo bloqueo real.
- Termina con el informe que pida el prompt o, si no lo especifica, con el de IA-09: numerado, en español y breve. Después, detente: no empieces la fase siguiente.
- Toma y registra las decisiones técnicas menores; consulta solo las que corresponden a la usuaria (IA-10). Las DP abiertas y las PoC pendientes (ARCHITECTURE secciones 26 y 27) no se dan por resueltas.

## Comunicación

- Español, conciso y sin repetir el contenido de los documentos: cita identificadores y `ruta:línea`.
- Informa de errores, límites y riesgos con su causa; nunca maquilles un resultado.

## Protección

- **No modifiques** `.claude/settings.json`, `.claude/settings.local.json` ni la configuración global de Claude Code: la configuración de desarrollo es una decisión de la usuaria (REQUIREMENTS §15.5). No actives *plugins*, servidores MCP ni *hooks*; `claude-council` está desactivado en este proyecto.
- No modifiques configuraciones de otros proyectos ni archivos fuera del repositorio.
- **No escribas en la memoria persistente** sin autorización expresa de la usuaria.
- Antes de eliminar o sobrescribir, comprueba el destino; no uses operaciones Git destructivas (GIT-06).
