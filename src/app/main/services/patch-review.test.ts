import { describe, expect, it } from 'vitest';
import { SecretDetector } from '../../../modules/sentinel/public';
import {
  patchExportSchema,
  patchPreviewSchema,
  patchSelectionSchema,
  patchInputSchema,
} from '../../../shared/contracts/ipc/patch-review';
import { PatchReviewService } from './patch-review';

const projectId = 'c5eb61a3-ce41-48a7-ac9a-87feeeb5145b';
const service = new PatchReviewService(new SecretDetector());
const preview = (text: string) => service.preview({ projectId, text }, 'test');
const choose = (text: string, selected: number[]) =>
  service.exportSelection({ projectId, text, selected }, 'test');
const one = (file = 'src/demo.ts', body = '-original\n+revisado') =>
  ['--- a/' + file, '+++ b/' + file, '@@ -1 +1 @@', body].join('\n');
const multi = [
  'diff --git a/src/demo.ts b/src/demo.ts',
  'index 7b42fb2..caffedd 100644',
  '--- a/src/demo.ts',
  '+++ b/src/demo.ts',
  '@@ -1,2 +1,3 @@ Inicio',
  ' igual',
  '-antigua',
  '+primera',
  '+segunda',
  '@@ -9,2 +10,1 @@ Mitad',
  ' conservar',
  '-sobrante',
  '@@ -18 +18 @@',
  '-anterior',
  '+última',
  one('docs/guía de uso.md'),
].join('\n');

describe('Revisión local de propuestas sin escritura', () => {
  it('[RF-PROJ-010] asigna identificadores globales y conserva texto, contexto y líneas', () => {
    const result = preview(multi.replaceAll('\n', '\r\n') + '\r\n');
    if (!result.ok) throw new Error(result.error.message);
    expect(patchPreviewSchema.safeParse(result.value).success).toBe(true);
    const files = result.value.files;
    expect(files.map((f) => f.path)).toEqual(['src/demo.ts', 'docs/guía de uso.md']);
    expect(files.flatMap((f) => f.hunks.map((h) => h.id))).toEqual([1, 2, 3, 4]);
    expect(files[0]?.hunks[0]).toMatchObject({
      oldStart: 1,
      oldCount: 2,
      newStart: 1,
      newCount: 3,
      label: ' Inicio',
      lines: [' igual', '-antigua', '+primera', '+segunda'],
    });
  });
  it('[RF-PROJ-010] solo exporta bloques elegidos en orden de origen y recalcula las coordenadas', () => {
    const out = choose(multi, [3, 2]);
    if (!out.ok) throw new Error(out.error.message);
    expect(patchExportSchema.safeParse(out.value).success).toBe(true);
    expect(out.value.text).toBe(
      [
        '--- a/src/demo.ts',
        '+++ b/src/demo.ts',
        '@@ -9,2 +9,1 @@ Mitad',
        ' conservar',
        '-sobrante',
        '@@ -18,1 +17,1 @@',
        '-anterior',
        '+última',
        '',
      ].join('\n'),
    );
    expect(preview(out.value.text).ok).toBe(true);
    const all = choose(multi, [1, 2, 3, 4]);
    if (!all.ok) throw new Error(all.error.message);
    expect(all.value.text).not.toContain('index ');
    expect(preview(all.value.text)).toEqual(preview(multi));
  });
  it('[RF-PROJ-010] ajusta posiciones de inserciones y supresiones puras en archivos existentes', () => {
    const text = [
      '--- texto.txt',
      '+++ texto.txt',
      '@@ -0,0 +1,2 @@',
      '+a',
      '+b',
      '@@ -4 +5,0 @@',
      '-c',
      '@@ -8,0 +10 @@',
      '+d',
    ].join('\n');
    const output = choose(text, [2, 3]);
    if (!output.ok) throw new Error(output.error.message);
    expect(output.value.text).toContain('@@ -4,1 +3,0 @@\n-c\n@@ -8,0 +8,1 @@\n+d\n');
  });
  it('[RF-SENTINEL-009] admite un solo bloque de IA y excluye el texto exterior', () => {
    const fenced = '```diff\n' + one() + '\n```';
    const answer = 'Esta es la propuesta.\n' + fenced + '\nDespués, revísala.';
    expect(preview(answer)).toEqual(preview(one()));
    expect(choose(answer, [1])).toEqual(choose(one(), [1]));
    expect(preview(fenced + '\n' + fenced).ok).toBe(false);
    expect(preview(fenced + '\n' + one()).ok).toBe(false);
    expect(preview(fenced.slice(0, -3)).ok).toBe(false);
    expect(preview(one('index.html', '-antes\n+<a href="x">después</a>')).ok).toBe(true);
  });
  it('[RF-SENTINEL-003] rechaza campos de ejecución, duplicados y selecciones inexistentes', () => {
    const input = { projectId, text: one() };
    for (const extra of [
      { path: 'otro' },
      { projectId: '..' },
      { run: true },
      { command: 'escribir' },
      { text: 'x'.repeat(100001) },
    ])
      expect(patchInputSchema.safeParse({ ...input, ...extra }).success).toBe(false);
    for (const selected of [[], [0], [-1], [1.5], [1, 1], [2], [1, 2], [161]])
      expect(choose(one(), selected).ok).toBe(false);
    expect(patchSelectionSchema.safeParse({ ...input, selected: [1], apply: true }).success).toBe(false);
  });
  it('[RF-SENTINEL-007] no admite rutas absolutas, colisiones, escapes, nombres de dispositivo o credenciales', () => {
    for (const name of [
      '../a.ts',
      'D:/a.ts',
      'a/../b.ts',
      '/otro.ts',
      'src//a.ts',
      'a/./b.ts',
      'a\\b.ts',
      '//host/a.ts',
      'src/file:datos.ts',
      'a./demo.ts',
      'a /demo.ts',
      'con.ts',
      'NUL .txt',
      'Lpt9.txt',
      'COM¹.md',
      'src/.git/config.ts',
      '.github/workflows/main.yml',
      '.env.local.ts',
      '.codex/file.md',
      'node_modules/a.js',
      'id_copia.txt',
      'archivo.pem',
      'auth.json',
      'config/auth.local.json',
      'AGENTS.md',
      'docs/Claude.md',
      'codex.toml',
      'secrets/app.ts',
      'src/auth/tokens.json',
      'app/(auth)/usuarios.json',
      'agents/revisor.md',
      'claude/settings.json',
      'codex/config.toml',
      '(secrets).json',
      '[secrets]/a.ts',
      '[...credentials].ts',
      '$secrets.json',
      'credentials.json',
      'directorio~1/app.ts',
      'setup.exe',
      'imagen.png',
      'cmd.bat',
    ]) {
      expect(preview(one(name)).ok, name).toBe(false);
      expect(choose(one(name), [1]).ok, name).toBe(false);
    }
    expect(preview(one() + '\n' + one('SRC/DEMO.ts')).ok).toBe(false);
  });
  it('[RF-PROJ-010] admite carpetas y archivos de código corrientes, también las rutas dinámicas', () => {
    for (const name of [
      'src/auth/login.ts',
      'config/auth.php',
      'src/views/Agents.tsx',
      'src/agents/claude.ts',
      'lib/codex/profile.test.ts',
      'app/(auth)/usuarios/[id]/page.tsx',
      'app/[...slug]/page.tsx',
      'app/clientes/[id_cliente].tsx',
      'src/routes/[[idioma]]/+page.svelte',
      'app/routes/$postId.tsx',
    ])
      expect(preview(one(name)).ok, name).toBe(true);
  });
  it('[RF-SENTINEL-009] descarta cambios de modo, enlaces, cabeceras ambiguas y formatos no soportados', () => {
    const git = 'diff --git a/src/demo.ts b/src/demo.ts\n';
    for (const input of [
      git + 'old mode 100644\nnew mode 100755\n' + one(),
      git + 'index 1234..abcd 120000\n' + one(),
      git + 'index 1234..abcd 100755\n' + one(),
      git + one('otro.ts'),
      git + 'GIT binary patch\nliteral 7',
      one().replace('+++ b/src/demo.ts', '+++ b/src/otro.ts'),
      one().replace('--- a/src/demo.ts', '--- /dev/null'),
      one() + '\nrename to ../otro',
      one() + '\n\\ No newline at end of file',
      one('x.ts', '--- a/../a.txt\n+++ b/../a.txt'),
      one() + '\0',
      one() + '\x1b[0m',
      one() + '\u202e',
      one() + '\u200b',
    ])
      expect(preview(input).ok).toBe(false);
  });
  it('[RF-PROJ-010] descarta huecos incoherentes, desbordamientos, texto sobrante y bloques truncados', () => {
    for (const text of [
      one().replace('@@ -1 +1 @@', '@@ -0 +1 @@'),
      one().replace('@@ -1 +1 @@', '@@ -1 +4 @@'),
      one().replace('@@ -1 +1 @@', '@@ -1,2 +1,2 @@'),
      one().replace('@@ -1 +1 @@', '@@ -1 +1,0 @@'),
      one() + '\n@@ -1 +1 @@\n-x\n+y',
      one('x.ts', ' mismo'),
      one('x.ts', '-a'),
      one('x.ts', '-a\n+b\n+c'),
      one() + '\n' + ' '.repeat(4097),
      one() + '\n'.repeat(4001),
    ])
      expect(preview(text).ok).toBe(false);
  });
  it('[RF-SENTINEL-022] bloquea datos sensibles al revisar y vuelve a comprobar antes de preparar la copia', () => {
    const canary = 'señuelo local sintético';
    for (const text of [
      one('x.ts', '-antes\n+' + ['password', canary].join('=')),
      one() + ' [REDACTADO:clave_valor]',
    ]) {
      const rejected = preview(text);
      expect(rejected).toMatchObject({ ok: false, error: { code: 'E-POLICY' } });
      expect(JSON.stringify(rejected)).not.toContain(canary);
      expect(choose(text, [1]).ok).toBe(false);
    }
    const detector = new SecretDetector();
    const local = new PatchReviewService(detector);
    const input = { projectId, text: one() + ' ' + canary };
    expect(local.preview(input, 'corr').ok).toBe(true);
    detector.registerKnownSecret(canary);
    expect(local.exportSelection({ ...input, selected: [1] }, 'corr').ok).toBe(false);
  });
});

it('[RF-PROJ-010] admite un cerco de Markdown en las líneas de contexto de un diff sin envoltura', () => {
  const text = [
    '--- a/README.md',
    '+++ b/README.md',
    '@@ -1,3 +1,3 @@',
    ' ```ts',
    '-antes',
    '+después',
    ' ```',
  ].join('\n');
  expect(preview(text).ok).toBe(true);
  expect(choose(text, [1]).ok).toBe(true);
});
