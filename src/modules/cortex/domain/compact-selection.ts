// RF-TERMINAL-015. Solo para una selección ya convertida a texto plano y filtrada.
// El búfer original de la terminal queda intacto y conserva todos los detalles.
interface Progress {
  width: number;
  percent: number;
  label: string;
}

function progress(line: string): Progress | undefined {
  // Se exige una barra completa. Un log con un prefijo, error o mensaje final es otra línea.
  const match =
    /^[ \t]*((?:Progreso|Progress):[ \t]*)?\[([ #=█▓░▉▊▌▍▎▏>.-]{3,})\][ \t]*(\d{1,3})%[ \t]*$/iu.exec(line);
  if (!match?.[2] || !match[3]) return;
  const percent = Number(match[3]);
  if (percent > 100) return;
  return { width: match[2].length, percent, label: match[1] ?? '' };
}

function protectedLine(line: string) {
  // Dos valores filtrados diferentes pueden producir exactamente la misma representación.
  // Tampoco se suman ni se interpretan como propios contadores presentes en el material original.
  return line.includes('[REDACTADO') || / \[(?:líneas omitidas: |\+)\d+\]$/u.test(line);
}

/**
 * Devuelve el texto para la vista previa. Aplicar de nuevo la reducción no modifica ese texto.
 * El contador solo mide las líneas que omite esta llamada, sin fiarse de un contador de entrada.
 */
export function compactSelection(text: string): { text: string; omitted: number } {
  const output: string[] = [];
  let omitted = 0;
  let start = 0;
  let count = 0;
  let last = '';
  let ending = '';
  let bar: Progress | undefined;

  function flush(end: number) {
    if (!count) return;
    if (count > 1) {
      const remaining = end - start - last.length - ending.length;
      const full = ' [líneas omitidas: ' + (count - 1) + ']';
      // La í usa dos bytes en UTF-8. Para grupos cortos se indica el número de líneas adicionales.
      const suffix = full.length + 1 < remaining ? full : ' [+' + (count - 1) + ']';
      if (suffix.length < remaining) {
        output.push(last, suffix, ending);
        omitted += count - 1;
        return;
      }
    }
    output.push(text.slice(start, end));
  }

  // Conservar CRLF, LF, CR y el último salto de línea, incluidos los de las secciones no resumidas.
  for (const m of text.matchAll(/([^\r\n]*)(\r\n?|\n|$)/g)) {
    if (!m[0]) break;
    const body = m[1] ?? '';
    const next = progress(body);
    const sameBar =
      bar && next && bar.label === next.label && bar.width === next.width && bar.percent <= next.percent;
    if (!count || protectedLine(body) || (body !== last && !sameBar)) {
      flush(m.index);
      start = m.index;
      count = 0;
    }
    last = body;
    ending = m[2] ?? '';
    bar = next;
    count++;
  }
  flush(text.length);
  return { text: output.join(''), omitted };
}
