import { describe, expect, it } from 'vitest';
import { assemblePrompt, plainOutput, reduceTerminalOutput } from './context';
import { ConsultationBudget, estimateTokens, normalizeUsage, UNKNOWN_USAGE } from './budget';

describe('Contexto acotado de consulta', () => {
  it('[RF-SENTINEL-009] elimina controles de terminal, secuencias truncadas y direccionalidad', () => {
    expect(plainOutput('A\x1b[31mB\x1b[0m\r\nC\x1b]52;c;dato\x07D\u202eE')).toBe('AB\nCDE');
    expect(plainOutput('A\x1bPorden\x1b\\B\x9doculto\x9cC\x1b]truncado')).toBe('ABC');
    expect(plainOutput('a\tb\x00\x07\x9b1;4mc\x1b[90')).toBe('a\tbc');
  });

  it('[RF-TERMINAL-015] conserva el último avance y cuenta las líneas repetidas', () => {
    const repeated = Array<string>(1_000).fill('dato').join('\n');
    const result = reduceTerminalOutput(repeated);
    expect(result).toEqual({ text: 'dato [líneas omitidas: 999]', omittedLines: 999 });
    expect(reduceTerminalOutput('[=   ] 20%\r[=== ] 80%\r[====] 100%\nerror 1\nerror 2')).toEqual({
      text: '[====] 100% [+2]\nerror 1\nerror 2',
      omittedLines: 2,
    });
  });

  it('[RF-CORE-018] [RF-CORTEX-007] acota extractos iguales, conserva las atribuciones y no corta pares Unicode', () => {
    const text = '🌱'.repeat(1700);
    const prompt = assemblePrompt({
      question: '¿Qué se propone?',
      instruction: 'Contrasta ambas propuestas.',
      selection: '',
      contributions: ['uno', 'dos'].map((provider) => ({ provider, phase: 'independiente', text })),
    });
    expect(prompt).toContain('uno/independiente');
    expect(prompt).toContain('dos/independiente');
    expect(prompt).toContain('🌱'.repeat(1600) + ' [extracto parcial]');
    expect(prompt.split('🌱')).toHaveLength(1601);
  });

  it('[RF-CORTEX-011] distingue estimación y medición parcial sin inventar el consumo ausente', () => {
    const budget = new ConsultationBudget(30);
    const partial = normalizeUsage({ measurement: 'medido', inputTokens: 8, outputTokens: -2 });
    budget.record('prompt', 'salida', partial);
    expect(budget.usage).toEqual({ measurement: 'medido', inputTokens: 8, outputTokens: null });
    expect(budget.charged).toBe(8 + estimateTokens('salida'));
    budget.record('otro', 'sin medición', UNKNOWN_USAGE);
    expect(budget.usage).toEqual(UNKNOWN_USAGE);
    expect(normalizeUsage({ measurement: 'no_disponible', inputTokens: 0, outputTokens: 0 })).toEqual(
      UNKNOWN_USAGE,
    );
  });
  it('[RF-CORTEX-011] solo suma categorías completas y no vuelve a cobrar subconjuntos', () => {
    const budget = new ConsultationBudget(60);
    const measured = { measurement: 'medido' as const, inputTokens: 22, outputTokens: 8 };
    const breakdown = { cacheReadTokens: 4, cacheWriteTokens: 0, reasoningTokens: 3 };
    budget.record('p', 'r', { ...measured, breakdown });
    budget.record('p', 'r', { ...measured, breakdown: { ...breakdown, reasoningTokens: null } });
    expect(budget.charged).toBe(60);
    expect(budget.usage).toEqual({
      measurement: 'medido',
      inputTokens: 44,
      outputTokens: 16,
      breakdown: { cacheReadTokens: 8, cacheWriteTokens: 0, reasoningTokens: null },
    });
    budget.record('p', 'r', measured);
    expect(budget.usage).toEqual({ measurement: 'medido', inputTokens: 66, outputTokens: 24 });
    expect(normalizeUsage({ ...measured, breakdown: { ...breakdown, reasoningTokens: 9 } })).toEqual(
      measured,
    );
    expect(normalizeUsage({ ...measured, breakdown: { ...breakdown, cacheWriteTokens: 19 } })).toEqual(
      measured,
    );
  });
});
