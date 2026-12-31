// RF-PROJ-010. Las posiciones se refieren siempre a la base, incluso al omitir un bloque.
interface Change {
  readonly oldStart: number;
  readonly oldCount: number;
  readonly newCount: number;
  readonly lines: readonly string[];
}

export function applySelectedChanges(original: string, blocks: readonly Change[]): string | null {
  if (!original.endsWith('\n') || !blocks.length) return null;
  const eol = original.endsWith('\r\n') ? '\r\n' : '\n';
  const source = original.slice(0, -eol.length).split(eol);
  // Un final mixto no ofrece una convención inequívoca para las líneas nuevas.
  if (source.some((line) => /[\r\n]/.test(line))) return null;
  const output: string[] = [];
  let cursor = 0;
  for (const block of blocks) {
    const first = block.oldStart - 1;
    if (first < cursor || block.oldCount < 1 || first + block.oldCount > source.length) return null;
    while (cursor < first) output.push(source[cursor++] ?? '');
    const initial = output.length;
    for (const line of block.lines) {
      if (!/^[ +-]/.test(line) || /[\r\n]/.test(line)) return null;
      const content = line.slice(1);
      if (line[0] !== '+' && source[cursor++] !== content) return null;
      if (line[0] !== '-') output.push(content);
    }
    if (cursor !== first + block.oldCount || output.length - initial !== block.newCount) return null;
  }
  const result = output.concat(source.slice(cursor));
  const text = result.length ? result.join(eol) + eol : '';
  return text === original ? null : text;
}
