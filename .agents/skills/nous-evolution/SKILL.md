---
name: nous-evolution
description: "Aprendizaje de NOUS: conocimiento y decisiones versionados con procedencia y vigencia en Memory, aislamiento y promoción entre proyectos, propuestas de Evolution que la usuaria aprueba, invalidación de conocimiento obsoleto y Skills administradas de tipo B (cuarentena, análisis, integridad, permisos, versiones y revocación). Úsala siempre que trabajes en la memoria del producto, conocimiento, decisiones, propuestas de mejora o Skills que NOUS administra para sus agentes; no para las Skills de desarrollo de .agents/skills."
metadata:
  version: "1.0.0"
  tipo: "A"
  proyecto: "NOUS"
---

# nous-evolution

NOUS aprende sin reentrenar y sin contaminarse: solo lo verificado alimenta el conocimiento, y nada cambia sin la aprobación de la usuaria.

## Carga progresiva

1. `docs/ARCHITECTURE.md` secciones 17.1 (conocimiento), 17.2 (Evolution) y 17.4 (Skills de tipo B).
2. Dominio: `docs/DOMAIN_MODEL.md` secciones 5.11 a 5.13 y 8.9 a 8.11.
3. Seguridad: `docs/SECURITY.md` CT-I-05 a CT-I-07 (sección 7).

## Procedimiento

1. Solo las ejecuciones verificadas (RN-012) generan conocimiento, que entra como candidato y con procedencia.
2. Versiona conocimiento y decisiones con el servicio de versiones compartido.
3. La promoción a conocimiento global y la activación de propuestas requieren la aprobación de la usuaria.
4. El conocimiento recuperado vuelve a entrar en el contexto como no confiable.
5. Las Skills de tipo B pasan por cuarentena, análisis estático, licencia, *hashes* por archivo, permisos concedidos por Sentinel y revocación inmediata.

## Restricciones

- Evolution no accede a las políticas de Sentinel ni las recomienda (RF-SENTINEL-019, RN-011).
- Una Skill nunca se concede permisos a sí misma (RN-005) ni se activa sin aprobación (RN-006).
- No confundas estas Skills de producto con las Skills de desarrollo de este repositorio.

## Comprobaciones

```text
npm test
npm run arch:check
```

## Criterios de aceptación

- Todo conocimiento tiene procedencia, versión y vigencia.
- Ningún dato de un proyecto aparece en otro sin promoción aprobada.
- Una Skill revocada deja de entregarse de inmediato.

## Errores frecuentes

- Guardar conocimiento de ejecuciones no verificadas.
- Activar automáticamente una propuesta.
- Permitir que una propuesta modifique políticas de seguridad.
