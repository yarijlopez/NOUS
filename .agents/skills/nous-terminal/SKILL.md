---
name: nous-terminal
description: "Terminal de NOUS: pty-host, node-pty sobre ConPTY, xterm.js en el renderer, transporte con control de flujo por MessagePort, separación entre sesiones personales y procesos de agentes, redacción antes de persistir, filtrado de secuencias de control y supervisión y terminación de árboles de procesos. Úsala siempre que toques la terminal, el pty-host, el panel inferior, la vista de procesos de agentes o la terminación de procesos."
metadata:
  version: "1.0.0"
  tipo: "A"
  proyecto: "NOUS"
---

# nous-terminal

La terminal es de la usuaria. Los agentes nunca escriben en sus sesiones, y los datos de alta frecuencia no saturan el IPC.

## Carga progresiva

1. `docs/ARCHITECTURE.md` sección 18 (18.1 a 18.6) y, para procesos, sección 19.5.
2. `docs/SECURITY.md` sección 11 (CT-T-01 a CT-T-03) y CT-C-06.
3. Presentación: `docs/DESIGN_SYSTEM.md` sección 6.3.
4. Estado de PoC-07 y PoC-06 en ARCHITECTURE sección 26.

## Procedimiento

1. Comprueba la entrega: las sesiones personales son de M2 y están condicionadas a PoC-07; no las implementes antes.
2. El `pty-host` es un proceso auxiliar sin credenciales ni acceso a la base.
3. Transporta los datos por `MessagePort` con control de flujo y agrupación por cuadro, no mensaje a mensaje por `ipcMain`.
4. Filtra las secuencias de control de la salida según ARCHITECTURE sección 18.5.
5. Redacta con `SecretDetector` antes de persistir o compartir; la vista en vivo no se altera salvo configuración.
6. Los procesos de agentes se muestran en solo lectura y separados de las sesiones personales.

## Restricciones

- Ningún agente lee, escribe ni crea sesiones personales (RF-TERMINAL-008).
- Nada de `shell: true` ni líneas de órdenes concatenadas.
- No instales herramientas de compilación nativa sin autorización de la usuaria.

## Comprobaciones

```text
npm test
npm run test:e2e
```

## Criterios de aceptación

- La terminal no bloquea la interfaz con salidas masivas.
- Compartir una selección con un agente exige una acción explícita con vista previa redactada.
- Al cerrar o cancelar no queda ningún proceso descendiente.

## Errores frecuentes

- Enviar cada fragmento del pty como un mensaje IPC.
- Mostrar sin filtrar secuencias que escriben en el portapapeles o abren enlaces.
- Terminar solo el proceso padre.
