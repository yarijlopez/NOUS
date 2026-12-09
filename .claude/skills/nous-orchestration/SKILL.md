---
name: nous-orchestration
description: "Orquestación de NOUS: motor de Core, máquina de estados de la ejecución, primitivas y plantillas de los seis modos (Automático, Manual, Comparar, Fusión, Revisión cruzada, Consejo), aprobaciones humanas, efectos con idempotencia, cancelación y recuperación, y el contrato neutral de Nexus con los adaptadores de Codex y Claude Code y el agente simulado. Úsala siempre que trabajes en ejecuciones, pasos, modos, Fusion, Council, aprobaciones, recuperación o en cualquier adaptador o cliente de protocolo de agentes."
metadata:
  version: "1.0.0"
  tipo: "A"
  proyecto: "NOUS"
---

# nous-orchestration

Core coordina; Nexus traduce. El estado autoritativo vive en `main`, se persiste antes de publicarse y nunca depende de lo que un agente afirme.

## Carga progresiva

1. Estados: busca la sección 13.1 de `docs/REQUIREMENTS.md` (ejecución) o la 13.2 (agente); no leas el documento entero.
2. Motor: `docs/ARCHITECTURE.md` sección 14 (14.1 a 14.8). Agentes: sección 13 (13.1 a 13.7).
3. Dominio: `docs/DOMAIN_MODEL.md` secciones 5.4 a 5.10 y sección 8.
4. Solo para adaptadores reales: `docs/SECURITY.md` secciones 5, 9 y 10.

## Procedimiento

1. Modela las transiciones con la tabla declarativa del motor; persiste la transición y después publica el evento.
2. Registra cada efecto externo antes de lanzarlo, con clave de idempotencia; nunca reintentes automáticamente uno no idempotente.
3. Las aprobaciones pasan por el puerto de aprobaciones y la confirmación nativa de `main` para las acciones sensibles.
4. Los adaptadores implementan el contrato neutral; Core consulta capacidades, no nombres de proveedor.
5. Desarrolla y prueba primero con el agente simulado y transcripciones saneadas (ARCHITECTURE sección 24.4).
6. Un adaptador real solo se habilita con PoC-04, PoC-05 y PoC-06 superadas y la suite de aislamiento aprobada para su versión (INV-07).

## Restricciones

- No inicies sesiones reales con proveedores ni consumas cuota sin autorización expresa.
- No leas ni copies credenciales de los proveedores.
- No hereden los agentes del producto los permisos ni la configuración de desarrollo (RN-016).
- Sin delegación circular y con rondas acotadas (RN-020).

## Comprobaciones

```text
npm test
npm run arch:check
```

## Criterios de aceptación

- Toda transición pasa por la tabla y queda en el historial.
- Tras un reinicio, ningún efecto confirmado se repite y los no confirmados se reconcilian con la usuaria.
- La suite de contrato pasa con el agente simulado.

## Errores frecuentes

- Actualizar el estado de forma optimista en el renderer.
- Ramas `if (proveedor === ...)` en Core.
- Tomar la afirmación de un agente ("las pruebas pasan") como evidencia.
- Terminar solo el proceso padre al cancelar.
