# Distribución de NOUS

**DP-15 sigue abierta.** Evaluación local para Windows 11 x64, sin firma y sin actualizaciones. **No apta para distribución.** Se comprobó el contenido estático del instalador. Quedan pendientes la instalación y desinstalación en una máquina desechable, la firma, las actualizaciones y el aprovisionamiento seguro de `nous_app`.

## Repetir la evaluación

Desde la raíz del repositorio, con el Node del proyecto, las dependencias del archivo de bloqueo y 7-Zip completo (`7z.exe` en PATH con soporte NSIS), ejecuta estos comandos en PowerShell.

```powershell
npm run release:win
npm run release:verify
```

El primer comando compila, genera el [instalador NSIS](https://www.electron.build/v26/docs/nsis/), lo comprueba y registra su SHA-256. Electron Builder puede descargar sus herramientas de compilación a caché. El segundo repite la comprobación contra el instalador, su suma y el directorio sin empaquetar de la misma compilación. Conserva esos archivos juntos en `dist/evaluation/`. El artefacto se llama `NOUS-Evaluacion-<version>-x64-sin-firma.exe`. Evita ejecutar el instalador en el equipo de trabajo.

Se conserva `npm run package` para el directorio habitual. La evaluación usa nombre, identificador, ejecutable y salida independientes. Rechaza `NOUS_E2E_BUILD=1`, deshabilita publicación y descubrimiento de certificados y configura el asistente sin elevación automática, sin iniciar NOUS al terminar y sin solicitar que se borren datos al desinstalar. La selección de entorno de la aplicación empaquetada sigue en `app`, con `nous_app` sin aprovisionar. Este cambio no habilita una base de datos ni da acceso a entornos de desarrollo o pruebas.

## Alcance comprobado

- **RNF-PORT-001, DP-15.** El verificador abre el ZIP interno de NSIS en memoria y coteja nombres, tamaños y SHA-256 de todos los archivos con `win-unpacked`. Revisa las migraciones, las licencias de fuentes, los procesos auxiliares, ConPTY y las versiones de dependencias de producción obligatorias. Rechaza entradas de credenciales conocidas, la herramienta de aprovisionamiento y archivos del actualizador.
- **RNF-SEC-001, AD-23.** Se leen los [fusibles de Electron](https://www.electronjs.org/docs/latest/tutorial/fuses) del ejecutable. Se comprueba el [recurso de integridad ASAR](https://www.electronjs.org/docs/latest/tutorial/asar-integrity) y el contenido de los archivos, incluidos los componentes nativos externos al ASAR. Se exige la rama de arranque que devuelve `sin_aprovisionar` para `app`. Es una comprobación estática y debe revisarse si cambia la forma compilada de ese bloqueo.
- **Prueba local.** Windows 11 x64, Node 24.19.0, Electron 45.7.0, electron-builder 26.18.0 y 7-Zip 26.02. En un árbol de trabajo con `node_modules` enlazado, la primera compilación omitió dependencias transitivas de `pg`. Para ese caso el generador copia las dependencias de producción del archivo de bloqueo a un directorio temporal bajo `dist`. La configuración rechaza dependencias ausentes. Las pruebas de `tools/release/verify-windows.test.mjs` cubren la separación de perfiles, fusibles alterados y rutas excluidas.

La suma conservada junto al archivo sirve para detectar cambios locales. Cualquiera con escritura sobre ambos archivos podría sustituirlos. Esta prueba tampoco analiza el comportamiento completo del asistente, ni sustituye los controles de secretos, la revisión de licencias y la validación en un equipo limpio. No se publicó ningún binario.

## Condiciones para avanzar

1. **Windows.** Resolver el aprovisionamiento de producción y validar instalación, arranque, migraciones, cierre de procesos y desinstalación con conservación de datos en una máquina aislada. Preparar identidad de editor y [firma de código](https://www.electronjs.org/docs/latest/tutorial/code-signing) con sellado de tiempo y verificación del ejecutable y del instalador, sin credenciales en el repositorio. El icono actual es el predeterminado de Electron.
2. **Actualizaciones.** [electron-updater para NSIS](https://www.electron.build/v26/docs/features/auto-update/) admite validación de firmas. Antes de activarlo hacen falta una fuente HTTPS de confianza, un editor aprobado, autenticación de metadatos, protección contra retrocesos y rotación de claves. Probar dos versiones firmadas y simular un paquete alterado, un editor incorrecto, una descarga interrumpida y una actualización fallida. La evaluación carece de canal, proveedor y actualizador.
3. **macOS, RNF-PORT-002.** Compatibilidad sin probar. Hay que sustituir las raíces dependientes de `LOCALAPPDATA`, resolver rutas y permisos, adaptar `safeStorage` al llavero, detectar las herramientas de PostgreSQL y reemplazar ConPTY, el catálogo de shells y los trabajos de Windows por adaptadores POSIX. Validar módulos nativos en las arquitecturas elegidas y probar firma Developer ID, notarización y actualización en macOS real según la [guía de Electron para macOS](https://www.electronjs.org/docs/latest/tutorial/code-signing#signing--notarizing-macos-builds).
