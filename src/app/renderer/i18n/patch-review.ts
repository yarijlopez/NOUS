// Catálogo local del panel. El contenido de la propuesta siempre se representa como texto.
export const patchReviewText = {
  title: 'Revisar cambios',
  close: 'Cerrar revisión',
  scope: 'Solo lectura',
  intro: 'Elige qué bloques quieres copiar. Tu selección se descarta al cerrar y no modifica archivos.',
  source: 'Diff unificado',
  paste: 'Pega un diff unificado o una respuesta con un único bloque de código marcado como diff o patch.',
  hint: 'Solo cambios de texto en archivos existentes. Evita datos privados.',
  gitCheck: 'Comparar con el último commit de Git',
  gitDetail:
    'Hasta 8 archivos. Revisa las líneas originales de HEAD, sin incluir cambios locales sin confirmar.',
  localCheck: 'Verificar también la copia local',
  localDetail: 'Lee los archivos completos de tu carpeta. Si difieren del commit, se detiene la revisión.',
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
