---
name: nous-testing
description: "Pruebas y definición de terminado en NOUS: Vitest, Playwright con _electron, identificadores de requisito en los títulos, determinismo, EnvironmentGuard y la base nous_test, suites de seguridad e IPC, regresión visual, trazabilidad de requisitos P1 y DoD por tarea y por entrega. Úsala siempre que escribas o cambies pruebas, corrijas un defecto o vayas a dar por terminada cualquier tarea que incluya código, aunque nadie pida pruebas explícitamente."
metadata:
  version: "1.0.0"
  tipo: "A"
  proyecto: "NOUS"
---

# nous-testing

Una tarea con código no está terminada hasta que sus pruebas se han **ejecutado de verdad** y su resultado se informa tal cual.

## Carga progresiva

1. Normas: `docs/DEVELOPMENT_STANDARDS.md` sección 4 (QA-01 a QA-09) y sección 5 (DoD).
2. Niveles, entornos y herramientas: `docs/ARCHITECTURE.md` sección 24.1. Contrato de adaptadores: sección 24.4.
3. Solo para pruebas de seguridad: `docs/SECURITY.md` sección 13.

## Procedimiento

1. Localiza los identificadores de requisito afectados (busca el identificador en `docs/REQUIREMENTS.md`; no lo leas entero).
2. Elige el nivel: unitaria (dominio y aplicación con dobles), integración (base, Git o procesos reales), contrato, IPC, E2E o visual.
3. Nombra la prueba con sus identificadores: `[RF-CORE-006] rechaza una transición inválida`.
4. Inyecta reloj, identificadores y semillas. Espera condiciones, no tiempos fijos.
5. Las pruebas con datos pasan antes por `EnvironmentGuard` y usan solo `nous_test`.
6. Ejecuta y registra el resultado real. Si algo no pudo ejecutarse, dilo y explica el motivo.
7. Recorre DOD-01 a DOD-09 antes de declarar la tarea terminada.

## Restricciones

- Sin proveedores reales ni credenciales en pruebas automáticas (RNF-TEST-002).
- No se reintenta en CI para ocultar una prueba inestable: se corrige o se retira con motivo.
- No se desactivan pruebas ni reglas de lint para avanzar.
- Las líneas base visuales solo cambian con aprobación de la usuaria.

## Comprobaciones

```text
npm test
npm run test:e2e
npm run verify
```

`test:e2e` necesita la aplicación compilada (`npm run build`).

## Criterios de aceptación

- Cada prueba nueva cita al menos un identificador existente.
- Todas las pruebas afectadas se ejecutaron y pasan, o el informe dice exactamente cuáles no y por qué.
- Cada defecto corregido tiene una prueba que lo reproduce.

## Errores frecuentes

- Afirmar que "las pruebas pasan" sin haberlas ejecutado.
- Probar detalles de implementación en lugar de comportamiento observable.
- Tocar datos reales de `%LOCALAPPDATA%\NOUS` desde una prueba.
- Usar `sleep` para esperar a la interfaz o a un proceso.
