import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Comparison } from './Comparison';
import { chosenPatch, tokenLabel, type Answer } from './replies';

const codex: Answer = {
  provider: 'codex',
  phase: 'independiente',
  text: '--- a/a.txt\n+++ b/a.txt\n@@ -1 +1 @@\n-a\n+b',
  estimatedTokens: 60,
  durationMs: 148,
  usage: {
    measurement: 'medido',
    inputTokens: 45,
    outputTokens: 15,
    breakdown: { cacheReadTokens: 30, cacheWriteTokens: 1, reasoningTokens: 8 },
  },
};
const claude: Answer = {
  ...codex,
  provider: 'claude-code',
  text: '<script>ejecutar()</script>\n```diff\n--- a/b.txt\n+++ b/b.txt\n```',
  estimatedTokens: 74,
  durationMs: null,
  usage: { measurement: 'no_disponible', inputTokens: null, outputTokens: null },
};

describe('Comparar con datos sintéticos', () => {
  it('[RF-MODE-005] solo ofrece revisar el parche elegido en la consulta actual', () => {
    const steps = [claude, codex];
    expect(chosenPatch(steps, null)).toBeNull();
    expect(chosenPatch(steps, codex)).toBe(codex);
    expect(chosenPatch(steps, claude)).toBe(claude);
    expect(chosenPatch(steps, { ...claude })).toBeNull();
    const plain = { ...codex, text: 'Texto sin cambios' };
    expect(chosenPatch([plain, claude], plain)).toBeNull();
  });
  it('[RF-CORTEX-011] contabiliza una vez los subconjuntos y distingue medición, estimación y cero', () => {
    expect(tokenLabel(codex)).toBe('60 tokens medidos');
    expect(tokenLabel(claude)).toBe('Estimación local · 74 tokens');
    expect(
      tokenLabel({ ...claude, usage: { measurement: 'medido', inputTokens: 20, outputTokens: null } }),
    ).toBe('Estimación local · 74 tokens');
    expect(tokenLabel({ ...codex, usage: { measurement: 'medido', inputTokens: 0, outputTokens: 0 } })).toBe(
      '0 tokens medidos',
    );
  });
  it('[RF-MODE-005] [RF-SENTINEL-009] muestra dos respuestas como texto sin elegir ni abrir una revisión', () => {
    const reviewPatch = vi.fn();
    const html = renderToStaticMarkup(createElement(Comparison, { steps: [codex, claude], reviewPatch }));
    expect(html.match(/type="radio"/g)).toHaveLength(3);
    expect(html.match(/checked=""/g)).toHaveLength(1);
    expect(html).toMatch(/checked=""[^>]*\/>Ninguna/);
    expect(html).not.toContain('<button');
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('60 tokens medidos · 148 ms');
    expect(html).toContain('Estimación local · 74 tokens · Tiempo no disponible');
    expect(reviewPatch).not.toHaveBeenCalled();
  });
  it('[RF-MODE-005] identifica resultados parciales y omite el selector si no hay respuestas', () => {
    const partial = renderToStaticMarkup(createElement(Comparison, { steps: [codex], reviewPatch: vi.fn() }));
    expect(partial).toContain('Solo se obtuvo una respuesta');
    expect(renderToStaticMarkup(createElement(Comparison, { steps: [], reviewPatch: vi.fn() }))).toBe('');
  });
});
