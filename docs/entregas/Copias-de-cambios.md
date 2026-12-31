# M2 · Aplicar una selección a copias de texto

Incremento parcial de RF-PROJ-010 y RF-PROJ-014. Amplía el [cotejo con Git y la copia local](./Presupuesto-y-revision.md). El proyecto registrado permanece en modo de solo lectura durante todo el proceso.

## Uso en Studio

1. Con un proyecto activo, abre **Revisar parche**. Pega un diff unificado y marca las dos opciones de cotejo. Autoriza la lectura local en el diálogo de Windows.
2. Acepta los bloques que quieras conservar. **Preparar selección** muestra el parche resultante y permite copiarlo al portapapeles. Los bloques rechazados y pendientes se omiten.
3. Pulsa **Aplicar a una copia**. Elige una carpeta local de confianza fuera de los proyectos y de las ubicaciones protegidas. El diálogo nativo muestra el origen, el commit, el destino, los archivos, los números de bloque y la huella del parche. Cancelar deja el destino intacto.
4. Tras la confirmación, NOUS crea una subcarpeta nueva `NOUS-<identificador>`. Contiene el parche `seleccion.diff.txt`, las versiones completas `antes-N.txt` y `despues-N.txt` de los archivos seleccionados y un índice `indice.json`. El orden de los archivos del índice determina N, empezando por uno.

**La salida contiene código sin cifrar.** Evita carpetas compartidas o sincronizadas. Los nombres de las rutas del diff solo aparecen como datos y nunca se interpretan como rutas de escritura. Los originales no se abren para escribir, no se ejecutan comandos del parche y no se envía contenido a agentes.

## Comprobación y recuperación

Al volver a abrir la revisión, Studio muestra el último estado registrado para ese proyecto. **Comprobar copia** pide elegir la carpeta que contiene la última copia o la subcarpeta `NOUS-<identificador>` de una copia concreta. Debe conservarse en su ubicación original. Se exige que la identidad de la carpeta de destino coincida con la autorizada.

La comprobación compara los SHA-256 de los archivos registrados con los previstos antes de escribir. La interfaz distingue una copia verificada, ausente, incompleta o alterada y enumera los archivos ausentes o no verificables. Otros archivos añadidos a la carpeta quedan fuera de esta comprobación. Si se interrumpió la operación, el estado inicial es pendiente de comprobación. NOUS nunca completa, borra ni repite la copia por su cuenta. Para obtener otra copia, vuelve a cotejar y confirmar una selección nueva.

## Controles y límites

- Se conservan el límite de ocho archivos, la vigencia de diez minutos y las restricciones del cotejo local. Se exige UTF-8 con finales uniformes LF o CRLF y se conserva la convención local. Se bloquean selecciones sin efecto en un archivo y hallazgos del detector de secretos tanto en el parche como en las versiones completas.
- Sentinel vincula el permiso de un uso a los parámetros, la ventana y su marco. El proceso principal vuelve a validar el proyecto, su versión, la propuesta, el commit, los bytes locales y el destino. Comprueba el marco antes de crear la carpeta y antes de cada apertura y escritura. Usa creación exclusiva y verifica las huellas al terminar.
- La intención y la referencia a la operación más reciente se guardan juntas en PostgreSQL mediante Memory, en los ajustes del proyecto. Se guardan identificadores, rutas relativas, selección, huellas, avance y estado. La ruta absoluta de destino y los textos completos quedan fuera de ese registro. Se auditan la decisión y la verificación. Cada copia tiene una entrada propia para poder revisar una operación anterior aunque se cree otra.
- La comprobación de rutas y archivos reduce el riesgo de cambios simultáneos. No impide que otro proceso de la misma cuenta modifique datos durante la operación. El detector solo reconoce patrones y valores conocidos. La verificación demuestra coincidencia de bytes en el momento de la lectura.
- RF-PROJ-008. El cotejo local comprueba el índice de las rutas autorizadas antes y después de leer la copia. Se detiene si el índice difiere del commit o se detectan bloqueos y operaciones Git pendientes, entre ellas fusiones y rebases. Las pruebas de `git-index.test.ts` cubren también entradas en conflicto, archivos omitidos y cambios durante la lectura.
- El permiso de copia no concede escritura en el proyecto. La [aplicación al proyecto](./Aplicacion-de-cambios.md) requiere una autorización independiente. Quedan pendientes los worktrees por ejecución y la restauración guiada mediante el diario de ARCHITECTURE §21.

## Pruebas

Las pruebas de `selected-changes.test.ts` y `patch-copy.test.ts` usan datos sintéticos. Cubren selección parcial, finales de línea, caducidad por cambios locales, secreto formado al recomponer el archivo, interrupciones inyectadas, pérdida del marco, duplicados y enlaces. La prueba de Electron `tests/e2e/patch-base.spec.ts` usa un repositorio temporal y un esquema aislado de `nous_test`. Comprueba el rechazo, la aprobación, los textos generados, la detección de una alteración externa y la conservación del proyecto.
