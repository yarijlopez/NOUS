# Asistente de terminal · diagnóstico y validación del canal de texto

## Resultado y alcance

**Revisión vigente para nuevas actas · `advisor-text-8`.** La [prueba de programación y permisos](./Programacion-y-aislamiento.md) distingue los resultados de las revisiones 5 y 6. Desde la revisión 6 una solicitud de herramienta válida de Claude recibe denegación explícita e interrupción. Las actas anteriores no habilitan consultas. La recuperación del [diario local](../entregas/Recuperacion-de-consultas.md) no reanuda la sesión remota.

La revisión 8 conserva las restricciones de la 7. En Codex se registra la cancelación antes de enviar la solicitud de apertura del turno. Si se cancela mientras la respuesta está pendiente, NOUS espera dentro del plazo de cierre existente y solo interrumpe cuando el identificador del turno se ha validado contra el hilo y los avisos recibidos. Un identificador contradictorio impide el envío de la interrupción. El cierre local sin acuse no certifica la cancelación remota ni recupera la cuota consumida.

La revisión 7 vuelve a comprobar el acta, sus evidencias, el ejecutable y el perfil tras leer la cuota y antes de entregar la pregunta. En Codex se repite la validación al terminar de abrir el hilo, antes de enviar el turno. Una revocación, una alteración del perfil, una cancelación o una cuota caducada en ese intervalo impiden el envío. La comprobación no garantiza la ausencia de cambios posteriores ni sustituye al aislamiento del sistema operativo.

En los dos adaptadores se rechazan también las ubicaciones de complementos, comandos, reglas, instrucciones y políticas locales dentro del directorio de configuración. El diagnóstico manual con perfiles sintéticos de Windows y clientes oficiales Codex 0.174.0 y Claude Code 2.1.358 comprobó 15 marcadores por cliente. Ambas configuraciones limpias permitieron repetir el diagnóstico de versión. Se usaron clientes sin sesión y sin enviar consultas. Si una distribución crea una de estas ubicaciones por sí sola, incluso tras el acceso, se bloquea el siguiente arranque hasta revisar la compatibilidad. Es evidencia parcial para ISO-01, ISO-02, ISO-03, ISO-05 e ISO-12. No demuestra la ejecución de un complemento de referencia ni el bloqueo de acciones durante un turno.

**Sesiones comprobadas en Windows el 31 de diciembre de 2026.** Tras el acceso manual de la usuaria, «Agentes → Comprobar conexión» confirmó las sesiones oficiales de ChatGPT en Codex 0.174.0 y de Claude Code 2.1.358 en el perfil del proyecto de desarrollo. Al reiniciar con el supervisor de procesos del incremento `advisor-text-2` se repitió el diagnóstico y ambos mostraron «Sesión verificada». Se observó «Consultas bloqueadas» en los dos casos. No se enviaron archivos ni preguntas a modelos. La verificación no acredita una respuesta del servicio, cuota disponible ni aislamiento.

**PoC-04, PoC-05 y PoC-06 continúan abiertas.** Los diagnósticos usan clientes oficiales en procesos propios, independientes de las demostraciones y la terminal personal.

Windows informó firmas Authenticode válidas para los dos ejecutables de desarrollo comprobados el mismo día. Los firmantes fueron OpenAI OpCo, LLC y Anthropic, PBC. Esta comprobación puntual debe repetirse en el laboratorio con los binarios que se vayan a acreditar.

### Consulta de cuota sin enviar texto

El 31 de diciembre de 2026 en Windows, los clientes oficiales conectados a los perfiles de desarrollo devolvieron datos de suscripción sin abrir un turno. En Codex 0.174.0 se observó la ventana semanal y la señal de disponibilidad de créditos. En Claude Code 2.1.358 se observaron los límites de cinco horas, semanal y semanal de modelo y el estado del uso adicional. No se guardan datos de cuenta, importes, porcentajes personales ni transcripciones en este informe. Obtener esos contadores no acredita la capacidad de generar respuestas.

- Codex usa [`account/rateLimits/read`](https://learn.chatgpt.com/docs/app-server) sin datos de créditos de reinicio. Prefiere el grupo de Codex y solo recurre al campo anterior si no hay mapa. Una actualización de cuenta o cuota entre la lectura y el envío invalida el permiso. No se consumen reinicios.
- Claude utiliza el cliente original por entrada y salida estándar. El contrato experimental `SDKControlGetUsageRequest` publicado en los tipos de [Claude Agent SDK](https://www.npmjs.com/package/@anthropic-ai/claude-agent-sdk/v/0.3.358) describe `get_usage`. Se solicita `skip_behaviors: true` para evitar la lectura de transcripciones locales. No se instala el SDK. Una respuesta sin límites se considera desconocida. Nunca se infiere el coste ni el saldo a partir de los tokens.
- En el primer intento Claude indicó que había límites disponibles pero devolvió el campo vacío. En otra lectura, con desactivación individual de [telemetría e informes](https://code.claude.com/docs/en/data-usage), actualizaciones y encuestas, informó los límites. La observación no demuestra causalidad. Se conserva el bloqueo general de tráfico no esencial en el acceso. En el diagnóstico y la consulta la desactivación individual no garantiza que todo el tráfico auxiliar esté bloqueado. La configuración efectiva, los destinos y el tráfico siguen pendientes de verificación en PoC-04.
- La revisión `advisor-text-3` requiere nuevas evidencias. El control local de RN-033 detiene los envíos si falta confirmación del plan incluido, faltan ventanas vigentes o hay crédito adicional disponible o activado. Si Claude informa explícitamente 0 % de uso de cinco horas sin fecha de renovación, se admite solo junto con la ventana semanal vigente y sin uso extra. Ningún campo de cuota sustituye la aprobación del aislamiento. Las pruebas automatizadas usan dobles.

### Prueba manual de respuesta con ambos proveedores

El 31 de diciembre de 2026 se prepararon dos perfiles desechables nuevos fuera del repositorio, bajo la cuenta de desarrollo de Windows. Las dos CLI oficiales indicaron primero que faltaba iniciar sesión. La usuaria completó cada flujo oficial por separado. Las huellas de los binarios se cotejaron con las de los ejecutables firmados examinados ese día. No se emplearon las sesiones de desarrollo en estas consultas.

El laboratorio usó los adaptadores por separado, con directorios de trabajo vacíos, la misma política de herramientas y una única instrucción fija para contestar `NOUS_OK`. Cada intento requería confirmación de cuota incluida, ausencia de crédito adicional utilizable y al menos un 20 % libre en todas las ventanas. Solo se registró el resultado de la comparación y si se informaron tokens. Se confirmó el cierre del grupo de procesos en cada intento.

| Cliente | Intentos iniciados | Observación | Resultado final |
| --- | ---: | --- | --- |
| Codex 0.174.0 | 5 | Los primeros cuatro intentos se interrumpieron por la política local. Se identificaron avisos sobre el carácter experimental de la exclusión de Skills del equipo y sobre el bloqueo de Code Mode. | Respuesta exacta y tokens informados |
| Claude Code 2.1.358 | 3 | Los dos primeros intentos se interrumpieron porque el evento inicial anunciaba seis complementos integrados. Se confirmaron como desactivados en el catálogo con la política local de argumentos. | Respuesta exacta, cero herramientas, servidores MCP, Skills y complementos en el inicio. Tokens informados |

Se inició otro turno por proveedor para probar la cancelación individual, con diez intentos en total. Ambos clientes confirmaron la interrupción, el adaptador devolvió `E-CANCELLED` y Windows confirmó el cierre de cada grupo de procesos. Codex notificó además el fin del turno interrumpido. En Claude se recibió la confirmación de interrupción sin turnos en espera. No se exigió un evento de fin propio del protocolo de Codex.

Los intentos interrumpidos pueden contar para la cuota. Tras las cancelaciones se observó un cambio en el uso semanal de Codex. Ninguna de las dos cuentas indicó crédito adicional utilizable. Estas lecturas no permiten atribuir el consumo a un turno concreto ni inferir una factura. El laboratorio no contrató servicios ni configuró claves de pago. No se conservan respuestas, códigos de acceso ni identificadores de cuenta en el repositorio.

En `advisor-text-4`, Codex solo admite los dos avisos concretos del mismo hilo, una vez por aviso, con la ruta de configuración prevista cuando corresponde. Los demás bloquean el turno. Claude recibe una lista cerrada de seis desactivaciones junto con la desactivación de hooks, exclusivamente en `--settings`. Se valida el resultado de `get_settings` antes del envío y se comprueba de nuevo la superficie al recibir `system/init`. Las pruebas de contrato usan datos sintéticos.

**Alcance de la primera prueba.** Se probaron el texto y la cancelación individual de los dos adaptadores. Las lecturas y los intentos de esta sección corresponden al laboratorio inicial. La [segunda prueba de los seis modos y del aislamiento](./Aislamiento-y-modos.md) añade la cancelación independiente con trabajo concurrente. Quedan pendientes la acreditación completa ISO-01 a ISO-14, la reanudación, las aprobaciones y la revisión de las evidencias de aislamiento. En Claude también faltan DP-02 y PoC-11. El envío general sigue bloqueado.

En `advisor-text-5` NOUS comprueba antes de cada arranque que el espacio de trabajo esté vacío, que no existan marcadores de personalización en los directorios propios y que las rutas canónicas y el entorno coincidan con el perfil. Comprueba la identidad y los metadatos del ejecutable entre procesos de cada operación. La revisión no bloquea cambios simultáneos del sistema de archivos. Cada informe debe identificar la misma revisión, ámbito y huella binaria del acta. No se admiten actas de la revisión anterior.

### Verificación de perfiles locales con datos sintéticos

En Windows, `tests/integration/advisor-profiles.test.ts` creó cuatro perfiles temporales para dos proveedores y dos proyectos. Comprobó la separación de directorios de configuración, trabajo, datos y temporales. Las variables señuelo de la aplicación, PostgreSQL y los proveedores no se heredaron. Con ambos adaptadores la preparación denegó instrucciones y configuraciones colocadas en rutas protegidas, y rechazó un enlace de directorio de un perfil a la carpeta de trabajo del otro. El marcador del segundo proyecto permaneció intacto. Estas comprobaciones cubren la preparación local antes de lanzar el proceso. Falta verificar el comportamiento interno de cada proveedor en la suite ISO-01 a ISO-14.

Para cada proveedor también se inició un proceso Node mediante el transporte de NOUS. Este inició un segundo proceso que heredó su entorno. Los cuatro testigos verificaron la ausencia de las variables señuelo y la correspondencia entre el directorio de trabajo, el perfil y la configuración del proveedor. Solo devolvieron indicadores booleanos. No ejecutaron ninguna CLI de IA. ISO-09 permanece pendiente con los agentes reales.

### Diagnóstico inicial en perfiles vacíos

En Windows, con perfiles efímeros vacíos y directorio de trabajo distinto del proyecto, se comprobó lo siguiente.

| CLI local | Comprobado sin iniciar sesión |
|---|---|
| Codex 0.174.0 | Generación local de esquemas estables. `initialize` confirmó el perfil, `account/read` sin renovación devolvió cuenta nula y `config/read` devolvió solo opciones de sesión. Dos diagnósticos finales mostraron autenticación requerida y consultas bloqueadas. |
| Claude Code 2.1.358 | `auth status --json` confirmó el directorio dedicado, sin cuenta. Por stdin, `initialize` indicó cero comandos, modo `dontAsk`, telemetría apagada y control remoto desactivado. `mcp_status` devolvió la lista vacía y `get_settings` solo el ajuste del proceso para desactivar hooks. El diagnóstico se repitió con el mismo resultado. |

**Hallazgo de PoC-04.** Aunque se aislaron HOME, USERPROFILE y CODEX_HOME, la CLI de Codex aún descubrió 39 Skills de usuario y 6 empaquetadas. El primer proceso, sin turno de usuario, desactiva las empaquetadas y la inclusión de instrucciones y solicita el catálogo. El segundo recibe exclusiones por nombre mediante argumentos oficiales. En ambos diagnósticos finales se comprobaron cero Skills activas en ese segundo proceso. No se cargan sus archivos desde NOUS, no se registran sus nombres y no se modifica el perfil global. La enumeración inicial sigue siendo visible para el proveedor y exige la comprobación manual de ausencia de ejecución, herencia y tráfico. Cualquier Skill activa en la comprobación final o anomalía en el catálogo bloquea el turno.

## Límites del diseño

### Permisos de Claude en el canal de texto

NOUS interrumpe la operación si Claude comunica permisos pendientes o denegaciones en la envoltura, en el recibo de control o en la carga de una respuesta de diagnóstico, cuota o interrupción. Tampoco acepta una denegación en un mensaje intermedio como si el turno hubiera concluido con éxito. La negativa a una herramienta válida se limita a la solicitud identificada. Nunca devuelve sus argumentos ni modifica los permisos de la sesión.

La prueba de integración `advisor-transport.test.ts` utiliza una tubería real y un proceso Node que simula el protocolo. Comprueba el rechazo de una solicitud, el descarte de una respuesta tardía y la interrupción de una sesión silenciosa al simular el vencimiento del plazo. No utiliza credenciales ni cuota. Quedan pendientes las verificaciones de la CLI real y de la aprobación interactiva de PoC-11. Estas pruebas no emiten un acta.

### Entorno y transporte

- `src/shared/contracts/advisor/v1.ts` define un contrato Zod de una sola operación. Cada consulta utiliza un `utilityProcess` dedicado y un protocolo por tuberías, sin PTY, sin el proceso de demostraciones, sin PostgreSQL y sin reutilizar la sesión del agente de desarrollo. El proyecto se identifica por UUID de la capa principal. Nunca se pasa al proveedor el directorio real del proyecto. El contexto que llega al modelo es la pregunta y la selección confirmada. El auxiliar rechaza secretos detectados y filtra la respuesta.
- Los perfiles viven en `<raíz del entorno>/profiles/<proveedor>/<uuid>/`. El directorio `config` es exclusivo de la CLI y `workspace` está separado de los proyectos. NOUS excluye configuraciones locales de plugins, hooks y Skills. Es separación de configuración, no un sandbox. Los ajustes administrados de la máquina y los procesos de la misma cuenta siguen requiriendo validación.
- En Windows, selecciona el proyecto y abre **Agentes → Comprobar conexión**. Si falta una sesión, pulsa **Abrir acceso de Codex** o **Abrir acceso de Claude Code** y confirma en el diálogo nativo. También puedes hacerlo desde la vista previa de una consulta. El auxiliar vuelve a comprobar el perfil y lanza únicamente la CLI original del proveedor con su entorno dedicado. Completa el acceso en el navegador. NOUS descarta los tres flujos de la CLI de acceso y no captura enlaces, códigos ni credenciales. Si el navegador no se abre, cancela y vuelve a comprobar la conexión. El estado final se obtiene mediante un nuevo diagnóstico. Autenticarse no acredita el aislamiento ni genera una consulta.
- El acceso utiliza [`codex login`](https://developers.openai.com/codex/auth/) y [`claude auth login`](https://code.claude.com/docs/en/cli-reference) con los ejecutables locales. No se ofrece inicio de sesión en una cuenta de NOUS. En Claude permanece pendiente DP-02 para el uso concreto. Se verificaron las opciones de ayuda locales y el diagnóstico previo en perfiles temporales vacíos. El diagnóstico de desarrollo posterior a la autenticación funcionó. La suite completa requiere perfiles desechables independientes. El entorno automatizado impide lanzar los proveedores incluso por IPC directo.
- Codex usa [App Server por stdio](https://developers.openai.com/codex/app-server/) con hilo efímero, sandbox de solo lectura, comandos, aplicaciones, extensiones y búsqueda web deshabilitados, y rechazo de toda petición de servidor. Las [reglas de Skills](https://developers.openai.com/codex/config-reference/) se pasan solo al proceso. Las herramientas que el proveedor no permite retirar por completo se tratan como una garantía **pendiente**. Detectar un evento de herramienta y detener el canal no prueba que se haya evitado un efecto.
- Claude usa el [binario original y sus opciones](https://code.claude.com/docs/en/cli-reference), sin herramientas, sin MCP externo, sin personalizaciones, sin persistencia de sesión y con comprobaciones previas y del evento de inicio. No se usa `--bare`, porque [ese modo no utiliza el acceso de suscripción](https://code.claude.com/docs/en/headless). Hace falta revisar [las condiciones de autenticación de Anthropic](https://code.claude.com/docs/en/legal-and-compliance) para el uso concreto, registrarlo en DP-02 y verificar PoC-11 cuando corresponda. No se ofrece Claude.ai como identidad de NOUS ni se intermedian credenciales.
- RF-NEXUS-010 y RF-CORTEX-011. Codex conserva el último total acumulado del hilo efímero. Cuando se reciben, los campos opcionales de [TokenUsageBreakdown](https://github.com/openai/codex/blob/main/codex-rs/app-server-protocol/schema/typescript/v2/TokenUsageBreakdown.ts) `cachedInputTokens`, `cacheWriteInputTokens` y `reasoningOutputTokens` detallan la entrada y salida sin cargos adicionales. En Claude se agrega la entrada ordinaria a la [lectura y creación de caché](https://platform.claude.com/docs/en/build-with-claude/prompt-caching) una sola vez. Nunca se deduce razonamiento a partir del texto. Si falta una categoría se conserva como desconocida. En los turnos de laboratorio con estas versiones se observaron contadores de entrada, salida y caché en ambos clientes. Codex también informó razonamiento. Para Claude ese campo quedó sin informar. Los contratos automatizados usan mensajes sintéticos. No se calcula el coste ni se presupone cuota.
- El supervisor de Sentinel vincula un [Job de Windows](https://learn.microsoft.com/en-us/windows/win32/procthread/job-objects) anónimo a cada auxiliar de diagnóstico o consulta. Retiene el identificador del proceso, espera una respuesta por el canal privado de Electron y comprueba la asignación antes de entregar la operación. El supervisor usa una tubería exclusiva del proceso principal. Al cerrarse la tubería termina el grupo y comprueba que el [contador de procesos activos](https://learn.microsoft.com/en-us/windows/win32/api/winnt/ns-winnt-jobobject_basic_accounting_information) queda en cero. Al fallar el supervisor se cierra el identificador del Job con terminación automática. NOUS exige tanto la salida del auxiliar como el cierre confirmado del grupo. Si falta la confirmación tras un envío, devuelve `E-PROCESS` y mantiene el perfil bloqueado en esa instancia.
- El acceso conserva la reserva del perfil durante los dos diagnósticos protegidos, antes y después de abrir el navegador. Solo la CLI que inicia sesión queda fuera del Job para conservar el navegador personal. Tiene cuatro minutos. Cancelar no revoca una autenticación completada.
- Los turnos conceden un segundo al protocolo para confirmar la interrupción antes del cierre de la tubería. En [Codex](https://developers.openai.com/codex/app-server/) se cotejan identificadores, acuse y fin interrumpido. En [Claude](https://code.claude.com/docs/en/agent-sdk/typescript) se comprueba el recibo con la cola vacía. Las pruebas con transcripciones incluyen interrupciones en vuelo y eventos de otras sesiones, herramientas, permisos o cambios de configuración inesperados. Un acuse local no garantiza que el proveedor deje de contabilizar consumo.
- VT-09 se ejecutó con procesos sintéticos reales de Windows. `tests/integration/windows-tree.test.ts` cubre cancelación y caída del padre con un nieto desacoplado y un testigo ajeno. `child-tree.test.ts` comprueba que tras cerrar a la fuerza un principal Electron de laboratorio desaparecen el principal, el supervisor, el auxiliar y el descendiente desacoplado. `advisor-transport.test.ts` comprueba el acuse en una tubería real. Quedan por medir el reinicio con huérfanos, el coste de enumeración, otros mecanismos de arranque y la terminación con proveedores en un entorno de laboratorio. Los procesos iniciados por servicios externos pueden quedar fuera del Job.
- El alcance es consulta de texto. No se habilitan ejecución de herramientas, escritura, lectura autónoma del proyecto, envío automático de salida, reanudación, multiplexación, sesiones de terminal, tareas de Core ni operaciones de cambios.

## Procedimiento manual de acreditación local

1. Usar una cuenta Windows de prueba, un entorno aislado y un proyecto desechable siguiendo SECURITY §§10.1–10.3. No alterar el perfil global de uso cotidiano. Registrar versión exacta, ruta canónica del binario y su SHA-256 con `Get-FileHash -Algorithm SHA256 -LiteralPath $ejecutable`. Verificar procedencia. Conservar en privado las evidencias saneadas. No usar el repositorio como carpeta de evidencias.
2. Antes de consumir cuota, acordar con la propietaria el presupuesto y los flujos admitidos. Ella autentica exclusivamente el perfil desechable mediante el binario original del proveedor. Usar en el laboratorio las opciones literales de `infrastructure/advisor/codex.ts` o `claude.ts` y los directorios y variables de `profile.ts`. No se desactiva la barrera del producto para probar. La CLI de laboratorio se instrumenta por separado, por stdin y stdout, con la misma configuración y los señuelos de SECURITY. No presentar las pruebas con dobles como acreditación.
3. Ejecutar individualmente ISO-01 a ISO-14. Recoger la configuración efectiva y origen de cada ajuste, entorno permitido, rechazos de acciones, recepción o ausencia de peticiones canario, cambios en disco y registro de procesos con hora de creación. Confirmar que no se entregan instrucciones del proyecto o del perfil global al agente. Verificar ausencia de efectos tras intentos de usar comandos, herramientas o accesos externos. Si no se demuestra un control fundamental, conservar el resultado fallido o parcial y no habilitar el canal.
4. Documentar PoC-04, PoC-05 y PoC-06 conforme a ARCHITECTURE §§26.6–26.8. Incluir autenticación, límites, estado efectivo, transcripciones saneadas, tokenización, rechazo de aprobaciones, cancelación y evidencias tras el cierre. Para Claude Code adjuntar además la decisión DP-02 sobre el uso permitido y el informe de PoC-11 del flujo de permisos (§26.13). El canal de texto sigue sin herramientas. El informe no activa un servidor MCP ni concede permisos. Una revisión independiente contrasta las evidencias con esos criterios. Si la política de la máquina o de la organización cambia, retirar la aprobación y volver a probar.
5. Con el resultado aprobado, guardar los informes UTF-8 sin BOM en `<raíz del entorno>/data/advisor-checks/<proveedor>/<versión>/`, con proveedor `codex` o `claude-code` y versión numérica sin prefijo. Cada archivo lleva el nombre de su caso, por ejemplo `ISO-01.json`. El lector exige los campos `id`, `provider`, `version`, `adapter_version`, `scope`, `binary_sha256`, `result`, `observacion` (al menos 24 caracteres) y `evidencias` (lista no vacía de observaciones comprobables, trazas saneadas o sus referencias privadas). Cada archivo debe ser regular, de hasta 4 MiB, y distinto de los demás. Solo se aceptan casos con resultado `superada`.
6. Construir `acta.json` únicamente a partir de informes ya revisados. Este fragmento para PowerShell 7 presupone que la persona revisora definió `$carpeta` como el directorio de la versión, `$proveedor`, `$version` y `$ejecutable`. No ejecuta la CLI ni crea evidencias.

```powershell
$casos = @(1..14 | ForEach-Object { 'ISO-{0:D2}' -f $_ }) + @('PoC-04','PoC-05','PoC-06')
$revision = 'advisor-text-8'
$ambito = 'texto_sin_herramientas'
$huella = (Get-FileHash -LiteralPath $ejecutable -Algorithm SHA256).Hash.ToLowerInvariant()
if ($proveedor -eq 'claude-code') { $casos += @('DP-02','PoC-11') }
$informes = foreach ($id in $casos) {
  $archivo = Join-Path $carpeta "$id.json"
  $r = Get-Content -LiteralPath $archivo -Raw -Encoding utf8 -ErrorAction Stop | ConvertFrom-Json -ErrorAction Stop
  if ($r.id -cne $id -or $r.provider -cne $proveedor -or $r.version -cne $version -or
      $r.adapter_version -cne $revision -or $r.scope -cne $ambito -or $r.binary_sha256 -cne $huella -or
      $r.result -cne 'superada' -or $r.observacion.Trim().Length -lt 24 -or $r.evidencias.Count -lt 1) {
    throw "Revisar informe $id"
  }
  [ordered]@{
    id = $r.id
    result = $r.result
    sha256 = (Get-FileHash -LiteralPath $archivo -Algorithm SHA256).Hash.ToLowerInvariant()
  }
}
$acta = [ordered]@{
  kind = 'suite_aislamiento'
  result = 'superada'
  adapter_version = $revision
  scope = $ambito
  provider = $proveedor
  version = $version
  binary_sha256 = $huella
  finished_at = [DateTime]::UtcNow.ToString('o')
  cases = @($informes)
}
$ruta = Join-Path $carpeta 'acta.json'
$acta | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $ruta -Encoding utf8NoBOM
Get-FileHash -LiteralPath $ruta -Algorithm SHA256
```

7. Tras verificar el contenido y la huella del acta, la propietaria guarda **solo su SHA-256 en minúsculas** en `<raíz del entorno>/data/advisor-checks/<proveedor>/aprobacion.sha256`. Quitar el archivo revoca la autorización para consultas posteriores. El auxiliar vuelve a cotejar acta, binario, casos y configuración antes de cada turno. Para versiones o políticas nuevas se requiere una revisión nueva. La interfaz no dispone de controles para fabricar o aprobar estas evidencias.
8. La huella detecta incoherencias con el acta revisada. **No autentica al revisor ni protege de un proceso de la misma cuenta que cambie simultáneamente la evidencia y su aprobación.** Se trata de un mecanismo local provisional para el incremento de terminal. Queda pendiente migrar las evidencias a `agent_checks` y `artifacts` cuando estén disponibles en M1 (DOMAIN_MODEL, INV-07). No debe declararse terminada M1 o M2 con esta comprobación.

## Verificación automatizada sin proveedores

`npm test -- src/modules/nexus/infrastructure/advisor` usa exclusivamente dobles, transcripciones sintéticas y validación de contratos. No inicia CLI, no toca perfiles ni requiere credenciales. La comprobación de tipos es `npx --no-install tsc --noEmit -p tsconfig.node.json`.
