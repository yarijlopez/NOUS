---
name: nous-metis-acp
description: "Integración de METIS (Hermes Agent) en NOUS mediante el Agent Client Protocol (ACP): cliente de protocolo, adaptador condicionado a PoC-08, perfil aislado, matriz de garantías, atribución y licencia de Hermes (RN-022) e identidad lavanda #B5A1FF. Úsala siempre que se mencione METIS, Hermes, ACP o un tercer agente basado en ACP, incluso para planificar o evaluar su viabilidad."
metadata:
  version: "1.0.0"
  tipo: "A"
  proyecto: "NOUS"
---

# nous-metis-acp

METIS es un agente condicionado: hasta que PoC-08 y la suite de aislamiento lo demuestren, no se presupone ninguna de sus garantías.

## Carga progresiva

1. `docs/ARCHITECTURE.md` secciones 13.3 (clientes de protocolo) y 13.4 (adaptadores); busca "PoC-08" en la sección 26.
2. `docs/SECURITY.md` sección 5.2 (columna METIS) y sección 10.
3. Identidad visual: `docs/DESIGN_SYSTEM.md` sección 4.4.
4. Licencia y atribución: busca `RN-022` en `docs/REQUIREMENTS.md`.

## Procedimiento

1. Implementa ACP como cliente de protocolo genérico, detrás del contrato neutral de Nexus.
2. Traduce las capacidades de ACP a las del contrato; lo que ACP no ofrezca se declara como no disponible.
3. Prepara el perfil aislado de METIS como el de los demás agentes (CT-A-01 a CT-A-07).
4. Ejecuta PoC-08 y la suite de aislamiento antes de habilitar el adaptador.
5. Verifica la licencia y la atribución de Hermes antes de cualquier distribución.

## Restricciones

- No instales METIS sin autorización expresa de la usuaria.
- Adaptador deshabilitado hasta superar PoC-08 y la suite (INV-07).
- No presupongas sandbox ni mediación de herramientas.

## Comprobaciones

```text
npm test
npm run arch:check
```

## Criterios de aceptación

- Core no conoce detalles de ACP.
- La matriz de garantías de METIS refleja solo resultados verificados.

## Errores frecuentes

- Suponer que ACP ofrece las mismas capacidades que Codex o Claude Code.
- Acoplar el motor a mensajes concretos de ACP.
- Instalar METIS de forma global.
