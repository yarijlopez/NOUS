---
name: nous-architecture
description: "Arquitectura de NOUS: los 11 módulos, capas domain/application/infrastructure, puertos y adaptadores, raíces de composición, contratos en shared/contracts, reglas de dependencias, puentes de persistencia (AD-26) y decisiones AD. Úsala siempre que crees, muevas o conectes código entre módulos, añadas un puerto, un adaptador, un contrato o una dependencia, toques una raíz de composición, propongas una decisión técnica o dudes de dónde debe vivir un archivo, aunque la tarea no mencione la palabra arquitectura."
metadata:
  version: "1.0.0"
  tipo: "A"
  proyecto: "NOUS"
---

# nous-architecture

Mantiene NOUS como un monolito modular con dependencias dirigidas hacia el dominio. Cada concepto vive en el módulo que lo posee y se conecta por puertos, nunca por atajos.

## Carga progresiva

Lee solo lo necesario, en este orden:

1. `docs/ARCHITECTURE.md` sección 9.1 (capas) y la subsección del módulo afectado (9.3 a 9.13).
2. Sección 10.2 (árbol del repositorio) y sección 11 (reglas de dependencias).
3. Solo si hay comunicación entre procesos: sección 12. Solo si cambia una decisión: la AD correspondiente de la sección 27.
4. Propiedad de los datos: `docs/DOMAIN_MODEL.md` sección 3.

## Procedimiento

1. Identifica el módulo dueño del concepto (ARCHITECTURE sección 9.2; DOMAIN_MODEL sección 3).
2. Coloca el código en su capa: `domain` puro (sin Node ni DOM), `application` con casos de uso que dependen de puertos, `infrastructure` con adaptadores.
3. Expón el módulo solo mediante `public.ts` (COD-13).
4. Conecta las piezas en la raíz de composición por constructor (AD-04, COD-21). Sin contenedores de inyección ni *singletons*.
5. Si cruza un proceso o una frontera, define el contrato en `src/shared/contracts` con esquema Zod y versión (COD-15, COD-16).
6. La persistencia pasa por la API de Memory o por los puentes de AD-26; ningún módulo importa el controlador de PostgreSQL.
7. Crea solo los archivos que el incremento necesita. Nada de carpetas vacías "para más adelante".
8. Si la tarea exige una decisión nueva, regístrala como AD propuesta; si cambia el diseño aprobado, señala que requiere una solicitud de cambio (ARCHITECTURE sección 28.3).

## Restricciones

- Sin ciclos entre módulos, capas ni archivos (COD-30).
- Ningún tipo de proveedor fuera de su adaptador; la lógica consulta capacidades, no nombres de proveedor (COD-22).
- Solo tecnologías aprobadas o verificadas (ARCHITECTURE sección 5.2, RN-025).
- No modificar documentos congelados para "acomodar" el código.

## Comprobaciones

```text
npm run typecheck
npm run lint
npm run arch:check
```

## Criterios de aceptación

- El archivo está en el módulo y la capa correctos y solo se importa a través de `public.ts`.
- `arch:check` no detecta ciclos ni importaciones prohibidas.
- Los contratos nuevos tienen esquema, versión y prueba.
- Las decisiones nuevas están registradas o señaladas.

## Errores frecuentes

- Importar un adaptador (base de datos, Electron, proveedor) desde `domain` o `application`.
- Lógica de negocio en el renderer o en el `preload`.
- Reexportar archivos internos de otro módulo para "ahorrar" un puerto.
- Crear la estructura completa de los 11 módulos antes de necesitarla.
