// Catálogo local del panel. El contenido de la propuesta siempre se representa como texto.
export const patchReviewText = {
  title: 'Revisar cambios',
  close: 'Cerrar revisión',
  scope: 'Escritura con aprobación',
  intro: 'Elige bloques del parche. Para guardarlos o aplicarlos al proyecto, verifica Git y la copia local.',
  source: 'Diff unificado',
  paste: 'Pega un diff unificado o una respuesta con un único bloque de código marcado como diff o patch.',
  hint: 'Solo cambios de texto en archivos existentes. Evita datos privados.',
  gitCheck: 'Comparar con el último commit de Git',
  gitDetail:
    'Hasta 8 archivos. Revisa las líneas originales de HEAD, sin incluir cambios locales sin confirmar.',
  localCheck: 'Verificar también la copia local',
  localDetail:
    'Compara el índice y los archivos completos con el commit. La revisión se detiene si hay diferencias u operaciones Git en curso.',
  localCompared: (head: string) => 'Copia local cotejada con HEAD · ' + head.slice(0, 12),
  localHelp:
    'El contenido coincide, salvo posibles diferencias entre LF y CRLF. Al preparar la selección se comprobarán otra vez el commit y los bytes locales. El permiso vence en 10 minutos.',
  noBase: 'Solo texto · Sin cotejo con Git',
  compared: (head: string) => 'Líneas cotejadas con HEAD · ' + head.slice(0, 12),
  baseHelp: 'Se volverá a comprobar el commit al preparar la selección. La comparación vence en 10 minutos.',
  mismatch: 'La referencia dejó de ser válida. Vuelve a revisar el texto.',
  example:
    '--- a/src/saludo.ts\n+++ b/src/saludo.ts\n@@ -1 +1 @@\n-const saludo = "Hola";\n+const saludo = "Buenos días";',
  tooLong: 'El texto supera los 100 000 caracteres. Divídelo en propuestas más pequeñas.',
  review: 'Revisar propuesta',
  edit: 'Editar texto',
  clear: 'Limpiar',
  reset: 'Reiniciar revisión',
  all: 'todo',
  file: 'archivo',
  choose: 'Archivo en revisión',
  block: 'Bloque',
  accept: 'Aceptar',
  reject: 'Rechazar',
  pending: 'Pendiente',
  accepted: 'Aceptado',
  rejected: 'Rechazado',
  selecting: 'Preparando…',
  export: 'Preparar selección',
  exportHint: 'Solo se incluirán los bloques aceptados. Comprueba el texto antes de copiarlo.',
  selected: 'Propuesta seleccionada',
  finalHint: 'La numeración refleja los bloques elegidos. Revisa el resultado antes de usarlo fuera de NOUS.',
  copy: 'Copiar selección',
  applyCopy: 'Aplicar a una copia',
  applyProject: 'Aplicar al proyecto',
  applyHint:
    'Primero guarda un respaldo fuera del proyecto. Solo la segunda confirmación permite reemplazar archivos. Guarda tu trabajo y cierra las terminales antes de continuar.',
  keptBackup: 'Conservaste el respaldo. No se autorizó la escritura en el proyecto.',
  applicationTitle: 'Proyecto · Última comprobación',
  application: {
    registrada: 'Aplicación pendiente de comprobar',
    previa: 'Sin aplicar',
    aplicada: 'Cambios aplicados',
    parcial: 'Aplicación parcial',
    conflicto: 'Conflicto o archivo inaccesible',
  },
  applicationHelp:
    'Comprueba de nuevo la copia y el proyecto. Si hay diferencias, compara cada archivo con su versión anterior y posterior antes de resolverlo manualmente. No se repetirá la operación.',
  applicationUnchanged:
    'El proyecto sigue como estaba. Antes de intentarlo de nuevo, comprueba que sus archivos no sean de solo lectura ni estén abiertos en otro programa y que no haya operaciones de Git a medias.',
  applicationDone:
    'Los cambios están en tu copia de trabajo. Revísalos con git diff antes de preparar un commit.',
  copyHint:
    'Guarda el parche y las versiones completas antes y después en una carpeta nueva. El proyecto queda intacto.',
  copyCheck: 'Comprobar copia',
  copyCheckHint:
    'Elige la carpeta NOUS de una copia o el destino donde guardaste la última. Si hubo una aplicación, podrás comprobar también el proyecto.',
  copyTitle: 'Último estado registrado',
  copyResult: 'Resultado',
  copyError: 'No se pudo consultar el registro de copias. Vuelve a abrir la revisión.',
  copyFailed: 'No se pudo confirmar el resultado. Comprueba la última copia antes de continuar.',
  copyStatus: {
    registrada: 'Pendiente de comprobación',
    verificada: 'Copia verificada',
    ausente: 'Sin archivos de la copia',
    parcial: 'Copia incompleta',
    alterada: 'Copia alterada o inaccesible',
  },
  copyFolder: (id: string) => 'NOUS-' + id,
  missing: 'Faltan',
  changed: 'Modificados o inaccesibles',
  copyFile: (n: number, path: string) => path + ' · antes-' + n + '.txt → despues-' + n + '.txt',
  copyDetails: 'Archivos y huella del parche',
  copyDiff: (value: string) => 'SHA-256 · ' + value,
  copyWarning: 'Conserva la carpeta para revisarla. NOUS no repetirá la operación.',
  copied: 'Selección copiada al portapapeles.',
  manual: 'No se pudo copiar automáticamente. Usa Ctrl+C sobre el texto seleccionado.',
  failed: 'No se pudo revisar la propuesta. Vuelve a intentarlo.',
  content: (id: number) => 'Contenido del bloque ' + id,
  actionBlock: (id: number) => 'bloque ' + id,
  count: (accepted: number, total: number, rejected: number, pending: number) =>
    'Aceptados · ' +
    accepted +
    ' de ' +
    total +
    '   /   Rechazados · ' +
    rejected +
    '   /   Pendientes · ' +
    pending,
  option: (n: number, size: number, path: string, done: number, total: number) =>
    n + '/' + size + ' · ' + path + ' · ' + done + '/' + total + ' revisados',
};
