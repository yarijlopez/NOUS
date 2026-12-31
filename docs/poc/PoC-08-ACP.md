# PoC-08 · Preparación del cliente ACP para METIS

**Estado al 31 de diciembre de 2026.** Ensayo de contrato con mensajes sintéticos en Windows. PoC-08 y DP-03 siguen abiertas. METIS sigue deshabilitado. Ningún adaptador real importa el cliente, que solo se instancia en sus pruebas. No se instaló ni ejecutó Hermes Agent, no se abrió ninguna cuenta y no hubo inferencia.

## Alcance comprobado

Los archivos [acp-client.ts](../../src/modules/nexus/infrastructure/adapters/metis/acp-client.ts) y [acp-v1.ts](../../src/modules/nexus/infrastructure/adapters/metis/acp-v1.ts) recogen el intercambio de una conexión y un turno de prueba. Usan una ruta y una pregunta sintéticas fijas. La ruta solo forma parte del mensaje y no se abre en disco. La salida del ensayo contiene capacidades, recuento de fragmentos y estado. Excluye texto del proveedor, datos de herramientas y errores originales.

| Fase | Comportamiento comprobado |
|---|---|
| [Inicialización](https://agentclientprotocol.com/protocol/v1/initialization) | Se propone ACP v1 sin capacidades del cliente. Una versión distinta, incluida la [vista previa de v2](https://agentclientprotocol.com/protocol/v2/initialization), impide abrir la sesión. La negociación se traduce al contrato neutral de Nexus. Ninguna capacidad alcanza el estado `verificada`. |
| [Sesión](https://agentclientprotocol.com/protocol/v1/session-setup) | `session/new` envía `mcpServers: []`. El informe distingue el transporte MCP estándar por stdio y las declaraciones opcionales HTTP y SSE. Solo registra imágenes y reanudación si el agente las declara. Ante [autenticación requerida](https://agentclientprotocol.com/protocol/v1/error), termina con `E-AUTH`. |
| [Turno](https://agentclientprotocol.com/protocol/v1/prompt-turn) | Solo cuenta fragmentos de texto de la sesión abierta. Un turno sin texto, truncado o rechazado no se presenta como completado. Se descartan los fragmentos de razonamiento. El subconjunto admite exclusivamente actualizaciones de texto y razonamiento. Las demás detienen el ensayo. |
| [Herramientas](https://agentclientprotocol.com/protocol/v1/tool-calls) | Una solicitud de permiso válida recibe el resultado `cancelled` y se cancela el turno. Nunca se seleccionan opciones propuestas por el agente. Se rechazan solicitudes de archivos, terminal y métodos desconocidos. Un aviso de ejecución de herramienta también detiene el turno. |
| [Cancelación](https://agentclientprotocol.com/protocol/v1/prompt-turn#cancellation) | `session/cancel` es una notificación. Solo confirma la cancelación una respuesta al identificador original de `session/prompt` con `stopReason: "cancelled"`. Un permiso tardío se deniega sin cambiar la causa inicial. Las respuestas incompatibles y la falta de confirmación se distinguen como `unsupported` y `timeout`. |
| [Transporte](https://agentclientprotocol.com/protocol/v1/transports) | El doble entrega líneas completas JSON-RPC 2.0 en UTF-8. Se rechazan tramas inválidas, respuestas fuera de orden y sesiones ajenas. Cerrar una conexión con una operación pendiente termina el ensayo sin repetir el envío. |

Los límites locales del ensayo son 128 KiB por línea, 1 MiB y 512 tramas de entrada por conexión, 8 000 caracteres por fragmento y 64 000 de respuesta. Cada solicitud dispone de 15 segundos y la confirmación de cancelación de otros 3 segundos. Las pruebas de plazos usan reloj simulado.

Las [pruebas del contrato](../../src/modules/nexus/infrastructure/adapters/metis/acp-client.test.ts) se ejecutan con `npm test -- --pool=threads src/modules/nexus/infrastructure/adapters/metis`. Cubren RF-NEXUS-003, 009, 011, 012 y 017, RF-CORE-015 y RN-034 en el alcance simulado. No requieren PostgreSQL, proveedor ni red.

## Qué falta para decidir DP-03

La [documentación de Hermes sobre ACP](https://hermesagent.com/docs/user-guide/features/acp) distingue los servidores MCP aportados por el cliente y los del propio agente. Aunque NOUS envíe una lista vacía, Hermes puede conservar herramientas, complementos y servidores del perfil. Además, un agente puede informar de una acción cuando ya ha empezado. Denegar los servicios del cliente no acredita la mediación de herramientas ni el aislamiento del sistema operativo.

Antes de integrar METIS se requiere un entorno desechable autorizado, una versión fijada de Hermes y un proveedor de inferencia con presupuesto acordado. Hay que verificar el perfil propio y la configuración efectiva, adaptar la lectura por stdio a líneas acotadas con contrapresión, comprobar el resultado de la cancelación y la terminación del árbol de procesos, y ejecutar ISO-01 a ISO-14 de [SECURITY](../SECURITY.md). Faltan las transcripciones saneadas de ese ensayo, la medición de disco, RAM y CPU, la disponibilidad de cifras de consumo y el coste real. El resultado debe evaluarse con [ARCHITECTURE §26.10](../ARCHITECTURE.md) antes de habilitar el adaptador.

## Atribución y licencia

METIS es la denominación prevista en NOUS para [Hermes Agent, de Nous Research](https://github.com/NousResearch/hermes-agent). La [licencia de la rama principal](https://github.com/NousResearch/hermes-agent/blob/main/LICENSE) consultada es MIT, © 2025 Nous Research. Incluye un aviso específico sobre credenciales OAuth de terceros. Este ensayo no redistribuye software de Hermes ni reutiliza credenciales. RN-022 exige volver a comprobar la licencia de la versión exacta que se integre y conservar los avisos que correspondan.
