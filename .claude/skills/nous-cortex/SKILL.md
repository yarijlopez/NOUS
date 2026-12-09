---
name: nous-cortex
description: "Cortex de NOUS: preparación de contexto selectivo, manifiestos de contexto, referencias en lugar de copias, contexto diferencial y caché, presupuestos con umbral duro, libro de consumo, cuota y coste, perfiles y enrutamiento, y arnés A/B común (BM-12). Úsala siempre que trabajes en qué contexto recibe un agente, en tokens, coste, cuota o presupuestos, en perfiles de ejecución o en evaluaciones comparativas."
metadata:
  version: "1.0.0"
  tipo: "A"
  proyecto: "NOUS"
---

# nous-cortex

Cada agente recibe el contexto mínimo útil, la usuaria ve qué sale del equipo y el gasto nunca sorprende.

## Carga progresiva

1. `docs/ARCHITECTURE.md` sección 15: 15.1 (flujo) y la subsección del tema (15.2 a 15.10).
2. Dominio: `docs/DOMAIN_MODEL.md` secciones 5.7 y 5.12.
3. Seguridad del contexto: `docs/SECURITY.md` CT-I-01, CT-I-04 y CT-I-10 (sección 7).
4. Requisitos concretos: busca el identificador `RF-CORTEX-` correspondiente en `docs/REQUIREMENTS.md`.

## Procedimiento

1. Construye el manifiesto de contexto con referencias (ruta, *hash*, fragmento) en lugar de copias completas.
2. Marca como no confiable todo contenido externo.
3. Pasa el contexto por `SecretDetector` antes de enviarlo y registra los metadatos del envío.
4. Estima el consumo antes de ejecutar y aplica el presupuesto con su clase de aplicación visible.
5. Registra el consumo real distinguiendo lo informado por el proveedor de lo estimado.
6. Para cambiar un valor por defecto, usa el arnés A/B con un conjunto versionado en `evals/`.

## Restricciones

- Nunca cambies automáticamente a una API de pago ni actives facturación (RN-033).
- Las cifras candidatas no se presentan como garantías.
- Sin llamadas reales a proveedores en pruebas automáticas.

## Comprobaciones

```text
npm test
```

## Criterios de aceptación

- El manifiesto explica qué se envió y por qué.
- Un presupuesto con umbral duro detiene la ejecución antes de superarlo.
- El consumo estimado y el informado se distinguen en datos y en la interfaz.

## Errores frecuentes

- Copiar archivos enteros al contexto.
- Mezclar la cuota del proveedor con estimaciones sin etiquetarlas.
- Enviar al proveedor salidas de terminal sin redactar.
