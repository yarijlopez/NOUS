// RF-PROJ-010, CT-E-09. Proyección de texto para revisión humana, sin acceso al árbol,
// a Git, a procesos o al portapapeles. No confiere permisos de escritura.
import { PathGuard, pathKey, type SecretDetector } from '../../../modules/sentinel/public';
import {
  patchLimits as limit,
  patchInputSchema,
  patchSelectionSchema,
  patchPreviewSchema,
  patchExportSchema,
  type PatchPreview,
  type PatchInput,
  type PatchExport,
  type PatchHunk,
  type PatchFile,
  type PatchSelection,
} from '../../../shared/contracts/ipc/patch-review';
import { fail, ok, type Result } from '../../../shared/kernel/result';

const ERRORS = {
  input: 'Revisa el proyecto y el texto. El máximo es de 100 000 caracteres.',
  limits: 'Divide la propuesta en partes más pequeñas. Se admiten 40 archivos, 160 bloques y 4000 líneas.',
  format: 'Usa un diff unificado de archivos existentes con cabeceras --- y +++ y bloques @@.',
  path: 'Revisa las rutas. Solo se admiten archivos de texto del proyecto con nombres relativos y sin renombrados.',
  meta: 'No se admiten binarios, enlaces, cambios de permisos ni metadatos especiales.',
  hunk: 'Revisa los números de línea y el contenido de los bloques. El diff puede estar incompleto o solapado.',
  secret: 'Se detectaron datos sensibles o marcas de redacción. Retíralos antes de revisar la propuesta.',
  control: 'Retira los controles invisibles o el contenido binario antes de revisar.',
  selection: 'Elige al menos un bloque válido, sin duplicados.',
  fence: 'Pega solo el diff o un único bloque de código marcado como diff o patch.',
};
type Reason = keyof typeof ERRORS;
class Invalid extends Error {
  constructor(readonly reason: Reason) {
    super(ERRORS[reason]);
  }
}
function check(value: unknown, reason: Reason): asserts value {
  if (!value) throw new Invalid(reason);
}
function result<T>(correlation: string, fn: () => T): Result<T> {
  try {
    return ok(fn());
  } catch (error) {
    if (!(error instanceof Invalid))
      return fail('E-POLICY', 'No se pudo verificar la propuesta.', correlation);
    const sensitive = ['secret', 'control', 'meta', 'path'].includes(error.reason);
    return fail(sensitive ? 'E-POLICY' : 'E-VALIDATION', error.message, correlation);
  }
}

// Prefijo sintáctico para PathGuard. Nunca se resuelven ni se abren rutas del proyecto.
// Si se incorpora aplicación real se deberá comprobar la ruta canónica en cada operación.
const SOURCE =
  /\.(?:[cm]?[jt]sx?|css|scss|less|html?|vue|svelte|json|mdx?|txt|rst|csv|xml|ya?ml|toml|sql|py|rb|java|kt|cs|cpp|hpp|c|h|go|rs|php|swift|dart|scala|lua|r|ex|zig)$/i;
const PRIVATE =
  /^(?:node_modules|secrets?|credentials?|auth|id_.*|private[_-]?key|psreadline|profile|microsoft\.powershell_profile|consolehost_history|agents|claude|codex)(?:\.|$)/i;
const RESERVED = /^(?:con|prn|aux|nul|com\d|lpt\d)(?: *\.|$)/i;
function safePath(name: string) {
  check(name.length <= 240 && SOURCE.test(name) && !PathGuard.checkSyntax('C:\\' + name), 'path');
  for (const part of name.split('/')) {
    check(
      /^[\p{Script=Latin}\d_@+-][\p{Script=Latin}\d_@+. -]*$/u.test(part) &&
        part.normalize('NFKC') === part &&
        !/[ .]$/.test(part) &&
        !RESERVED.test(part) &&
        !PRIVATE.test(part),
      'path',
    );
  }
  return name;
}

function linesOf(source: string): string[] {
  const normalized = source.replaceAll('\r\n', '\n');
  check(!/[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}\ufffd]/u.test(normalized.replace(/[\n\t]/g, '')), 'control');
  let lines = normalized.split('\n');
  check(lines.length <= limit.lines + 1 && lines.every((l) => l.length <= limit.width), 'limits');
  // Un bloque Markdown dentro del contexto del diff lleva el prefijo de espacio.
  // Si el texto empieza con la cabecera del parche, dejamos toda la validación al analizador.
  const raw = /^(?:diff --git |--- )/.test(lines.find((line) => line !== '') ?? '');
  const fences = raw ? [] : lines.flatMap((line, i) => (/^[ \t]*```/.test(line) ? [i] : []));
  if (fences.length) {
    const [first, last] = fences;
    check(
      fences.length === 2 &&
        first !== undefined &&
        last !== undefined &&
        /^```(?:diff|patch)$/i.test(lines[first]?.trim() ?? '') &&
        lines[last]?.trim() === '```',
      'fence',
    );
    const outside = [...lines.slice(0, first), ...lines.slice(last + 1)];
    check(!outside.some((l) => /^(?:diff --|--- |\+\+\+ |@@ |.* mode |GIT binary)/.test(l)), 'fence');
    lines = lines.slice(first + 1, last);
  }
  while (lines.at(-1) === '') lines.pop();
  while (lines[0] === '') lines.shift();
  check(lines.length > 0, 'format');
  return lines;
}

const HEADER = /^@@ -(\d{1,8})(?:,(\d{1,4}))? \+(\d{1,8})(?:,(\d{1,4}))? @@( .*)?$/;
// Un intervalo de longitud cero se sitúa tras la línea indicada.
function boundary(start: number, count: number) {
  return count === 0 ? start : start - 1;
}
function parse(lines: string[], includeIndex: boolean): PatchPreview {
  const files: PatchFile[] = [];
  const names = new Set<string>();
  let i = 0;
  let serial = 0;
  const peek = () => lines[i] ?? '';
  const take = () => lines[i++] ?? '';
  while (i < lines.length) {
    check(files.length < limit.files, 'limits');
    const git = peek().startsWith('diff --git ') ? take() : null;
    let oldBlob: string | undefined;
    if (git && peek().startsWith('index ')) {
      const index = /^index ([0-9a-f]{4,64})\.\.[0-9a-f]{4,64}(?: 100644)?$/i.exec(take());
      check(index?.[1], 'meta');
      if (includeIndex) oldBlob = index[1].toLowerCase();
    }
    check(peek().startsWith('--- '), git || files.length ? 'meta' : 'format');
    const before = take().slice(4).replace(/\t$/, '');
    check(peek().startsWith('+++ '), 'format');
    const after = take().slice(4).replace(/\t$/, '');
    const prefixed = before.startsWith('a/') && after.startsWith('b/');
    const path = safePath(prefixed ? before.slice(2) : before);
    check(
      (prefixed ? after.slice(2) : after) === path &&
        (!git || (prefixed && git === 'diff --git a/' + path + ' b/' + path)),
      'path',
    );
    const name = pathKey(path);
    check(!names.has(name), 'path');
    names.add(name);
    const hunks: PatchHunk[] = [];
    let delta = 0;
    let end = 0;
    while (peek().startsWith('@@')) {
      check(++serial <= limit.hunks, 'limits');
      const head = HEADER.exec(take());
      check(head, 'hunk');
      const oldStart = Number(head[1]);
      const oldCount = Number(head[2] ?? 1);
      const newStart = Number(head[3]);
      const newCount = Number(head[4] ?? 1);
      const start = boundary(oldStart, oldCount);
      check(
        start >= end &&
          boundary(newStart, newCount) === start + delta &&
          start + delta >= 0 &&
          oldCount <= limit.lines &&
          newCount <= limit.lines,
        'hunk',
      );
      end = start + oldCount;
      delta += newCount - oldCount;
      let beforeCount = 0;
      let afterCount = 0;
      let changes = 0;
      const body: string[] = [];
      while (beforeCount < oldCount || afterCount < newCount) {
        const line = take();
        check(/^[ +-]/.test(line) && !/^(?:--- |\+\+\+ )/.test(line), 'hunk');
        if (line[0] !== '+') beforeCount++;
        if (line[0] !== '-') afterCount++;
        if (line[0] !== ' ') changes++;
        body.push(line);
      }
      check(beforeCount === oldCount && afterCount === newCount && changes > 0, 'hunk');
      hunks.push({ id: serial, oldStart, oldCount, newStart, newCount, label: head[5] ?? '', lines: body });
    }
    check(hunks.length, 'hunk');
    files.push({ path, hunks, ...(oldBlob ? { oldBlob } : {}) });
  }
  return { files };
}

function selectedText(preview: PatchPreview, selected: number[]) {
  const ids = new Set(selected);
  const output: string[] = [];
  for (const file of preview.files) {
    let delta = 0;
    let first = true;
    for (const h of file.hunks) {
      if (!ids.delete(h.id)) continue;
      if (first) output.push('--- a/' + file.path, '+++ b/' + file.path);
      first = false;
      // Solo los bloques elegidos desplazan las líneas posteriores del archivo.
      const next = boundary(h.oldStart, h.oldCount) + delta + (h.newCount ? 1 : 0);
      output.push(
        '@@ -' + h.oldStart + ',' + h.oldCount + ' +' + next + ',' + h.newCount + ' @@' + h.label,
        ...h.lines,
      );
      delta += h.newCount - h.oldCount;
    }
  }
  check(!ids.size && output.length > 0, 'selection');
  return output.join('\n') + '\n';
}

export class PatchReviewService {
  constructor(private readonly detector: Pick<SecretDetector, 'redact'>) {}

  private inspect(text: string) {
    check(!text.includes('[REDACTADO') && !this.detector.redact(text).findings.length, 'secret');
  }
  private read(source: string, includeIndex = false) {
    const lines = linesOf(source);
    this.inspect(lines.join('\n'));
    const proposal = parse(lines, includeIndex);
    for (const file of proposal.files) {
      for (const hunk of file.hunks) {
        // Una credencial de varias líneas puede quedar fragmentada por los signos del diff.
        for (const exclude of ['+', '-']) {
          this.inspect(
            hunk.lines
              .filter((l) => l[0] !== exclude)
              .map((l) => l.slice(1))
              .join('\n'),
          );
        }
      }
    }
    check(patchPreviewSchema.safeParse(proposal).success, 'limits');
    return proposal;
  }

  preview(input: PatchInput, correlation: string): Result<PatchPreview> {
    return result(correlation, () => {
      const data = patchInputSchema.safeParse(input);
      check(data.success, 'input');
      return this.read(data.data.text, data.data.verifyHead);
    });
  }

  exportSelection(input: PatchSelection, correlation: string): Result<PatchExport> {
    return result(correlation, () => {
      const data = patchSelectionSchema.safeParse(input);
      check(data.success, 'selection');
      const text = selectedText(this.read(data.data.text), data.data.selected);
      check(patchExportSchema.safeParse({ text }).success, 'limits');
      this.read(text);
      return { text };
    });
  }
}
