---
name: nous-electron-security
description: "Endurecimiento de Electron en NOUS: opciones seguras de BrowserWindow, preload mínimo con contextBridge, IPC con esquemas Zod y validación del remitente, CSP, bloqueo de navegación y ventanas, permisos de sesión, utilityProcess y confirmaciones sensibles con diálogo nativo de main y token de un solo uso vinculado. Úsala siempre que toques app/main, app/preload, el gateway IPC, window.nous, la creación de ventanas, los procesos auxiliares o cualquier canal entre renderer y main."
metadata:
  version: "1.0.0"
  tipo: "A"
  proyecto: "NOUS"
---

# nous-electron-security

El renderer se trata como potencialmente comprometido. Todo lo privilegiado vive en `main`, y cada mensaje que cruza la frontera se valida allí.

## Carga progresiva

1. `docs/SECURITY.md` sección 4 (CT-E-01 a CT-E-12).
2. `docs/ARCHITECTURE.md` sección 12.2 (IPC) y sección 12.5 (puntos de validación).
3. Solo si tocas procesos auxiliares: ARCHITECTURE sección 7 y SECURITY CT-E-11.
4. Pruebas exigidas: SECURITY sección 13 (VT-01, VT-02).

## Procedimiento

**Canal IPC nuevo**

1. Declara el canal en `src/shared/contracts/ipc` con nombre `contexto.accion`, esquema de entrada y de salida y la marca de sensibilidad.
2. Registra el manejador en el *gateway*: valida el remitente (marco principal, origen de la interfaz empaquetada), el tamaño y el esquema; devuelve errores sin pilas ni rutas.
3. Expón una sola función tipada en el `preload` mediante `contextBridge` y en el tipo de `window.nous`.
4. Añade pruebas: entrada malformada, canal desconocido, remitente ajeno y carga excesiva.

**Acción sensible**

1. El renderer pide la confirmación; `main` valida y calcula el *hash* de los parámetros canónicos.
2. `main` muestra su propio diálogo nativo con el texto generado a partir de los parámetros validados.
3. Solo si la usuaria confirma, `main` emite un token de un solo uso vinculado a la acción, el *hash*, el contexto, el origen y una vigencia corta.
4. Al ejecutar, `main` comprueba todos los vínculos y consume el token de forma atómica. Cualquier discrepancia se rechaza y se audita.

## Restricciones

- Nunca `contextIsolation: false`, `sandbox: false`, `nodeIntegration: true` ni `webSecurity: false`.
- Nunca expongas `ipcRenderer`, objetos de Node ni un `invoke(canal)` genérico.
- Sin contenido remoto, `<webview>` ni `file://` genérico. Enlaces externos solo `https:` validado y con confirmación.
- La CSP de producción no admite `unsafe-inline` ni `unsafe-eval`; las excepciones de desarrollo nunca llegan al paquete.
- Una confirmación que procede solo del renderer no autoriza una acción sensible.

## Comprobaciones

```text
npm test
npm run test:e2e
npm run verify
```

## Criterios de aceptación

- Cada canal tiene contrato, validación del remitente y prueba.
- La prueba E2E confirma: sin `require` ni `process` en el renderer, CSP aplicada, navegación y ventanas bloqueadas.
- VT-01 y VT-02 siguen pasando.

## Errores frecuentes

- Validar solo en el renderer.
- Comparar el origen con `startsWith` sobre una URL sin analizar.
- Olvidar validar la respuesta o filtrar mensajes de error con rutas locales.
- Relajar la CSP de producción para arreglar un estilo de desarrollo.
