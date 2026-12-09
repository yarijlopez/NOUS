---
name: nous-arctic-glass
description: "Interfaz de NOUS con el sistema Arctic Glass: tokens de DESIGN_SYSTEM, temas claro y oscuro, componentes, las siete vistas, información progresiva, identidad por agente (Claude Code ámbar, Codex azul hielo, METIS lavanda), mapa neuronal, accesibilidad y regresión visual, fiel al prototipo aprobado de docs/. Úsala siempre que toques el renderer, estilos, Tailwind, componentes React, textos de interfaz, iconos o el mapa neuronal, aunque el cambio parezca solo visual."
metadata:
  version: "1.0.0"
  tipo: "A"
  proyecto: "NOUS"
---

# nous-arctic-glass

La interfaz porta el prototipo aprobado, no lo rediseña. Legibilidad, poco texto e información progresiva.

## Carga progresiva

1. `docs/DESIGN_SYSTEM.md` sección 4 (solo la subsección del token que uses) y sección 5 (el componente concreto).
2. Vistas y disposición: sección 6. Accesibilidad: sección 9 (A11Y-01 a A11Y-11).
3. Solo para el mapa neuronal: secciones 7 y 8, y `docs/ARCHITECTURE.md` sección 23.4.
4. Arquitectura del renderer: ARCHITECTURE secciones 23.1 a 23.3.
5. Para comparar con el prototipo, busca el valor en `docs/index.html` o `docs/studio.css`; no los leas enteros y **nunca** los modifiques.

## Procedimiento

1. Usa solo tokens (`--color-*`, `--surface-*`, `--text-*`, etc.); ningún valor literal en los componentes (COD-38).
2. Textos en español desde el catálogo de `i18n`.
3. Tamaños: texto principal y navegación de 13 px o más, botones de 12 px o más, información esencial de 11 px o más; 10 px solo para metadatos auxiliares (A11Y-11).
4. Cada estado lleva icono y texto además del color (A11Y-04).
5. Teclado, foco visible y movimiento reducido en todo componente interactivo.
6. Lo que todavía no existe aparece deshabilitado, con estado vacío o con la etiqueta de simulación (RN-021). Nunca inventes datos de agentes.
7. Comprueba los dos temas.

## Restricciones

- No modifiques los cuatro originales (RN-030).
- Sin fuentes, iconos ni recursos remotos; sin bibliotecas de interfaz no aprobadas.
- No añadas vistas primarias; la terminal y el monitor van en paneles.
- La animación decorativa del mapa nunca indica actividad real.

## Comprobaciones

```text
npm run typecheck
npm run lint
npm run test:e2e
```

## Criterios de aceptación

- Aspecto coherente con el prototipo en ambos temas.
- Contraste y tamaños dentro de la sección 9.
- Operable solo con teclado y sin animaciones con movimiento reducido.

## Errores frecuentes

- Comunicar un estado solo con color.
- Usar 10 px en botones, pastillas de estado o navegación.
- Aplicar `backdrop-filter` en elementos repetidos de listas.
- Animar el Canvas del mapa con Motion.
