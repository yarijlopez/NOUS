import { usageDetails, type Breakdown } from '../../../shared/kernel/token-usage';
// RF-CORTEX-009/011 y AD-18. Estimador local provisional, sin asumir un tokenizador de proveedor.
export function estimateTokens(text: string): number {
  return Math.ceil(new TextEncoder().encode(text).byteLength / 3);
}

export interface TokenUsage {
  readonly measurement: 'medido' | 'no_disponible';
  readonly inputTokens: number | null;
  readonly outputTokens: number | null;
  readonly breakdown?: Breakdown | undefined;
}

export const UNKNOWN_USAGE: TokenUsage = Object.freeze({
  measurement: 'no_disponible',
  inputTokens: null,
  outputTokens: null,
});

function validCount(n: number | null): n is number {
  return n !== null && Number.isSafeInteger(n) && n >= 0;
}

/** Si falta una categoría, la otra se conserva. Nunca se suma una estimación al total medido. */
export function normalizeUsage(usage: TokenUsage): TokenUsage {
  if (usage.measurement !== 'medido') return UNKNOWN_USAGE;
  const inputTokens = validCount(usage.inputTokens) ? usage.inputTokens : null;
  const outputTokens = validCount(usage.outputTokens) ? usage.outputTokens : null;
  if (inputTokens === null && outputTokens === null) return UNKNOWN_USAGE;
  return {
    measurement: 'medido',
    inputTokens,
    outputTokens,
    ...usageDetails(inputTokens, outputTokens, usage.breakdown),
  };
}

function total(a: number | null, b: number | null): number | null {
  return a !== null && b !== null && Number.isSafeInteger(a + b) ? a + b : null;
}

export function combinedUsage(a: TokenUsage, b: TokenUsage): TokenUsage {
  const left = a.breakdown,
    right = b.breakdown;
  return normalizeUsage({
    measurement: 'medido',
    inputTokens: total(a.inputTokens, b.inputTokens),
    outputTokens: total(a.outputTokens, b.outputTokens),
    breakdown:
      left && right
        ? {
            cacheReadTokens: total(left.cacheReadTokens, right.cacheReadTokens),
            cacheWriteTokens: total(left.cacheWriteTokens, right.cacheWriteTokens),
            reasoningTokens: total(left.reasoningTokens, right.reasoningTokens),
          }
        : undefined,
  });
}

// Reserva estimada para cada respuesta. El puerto de consulta no impone un tope al proveedor.
export const ESTIMATED_REPLY_TOKENS = 1024;
export const DEFAULT_CONSULTATION_BUDGET = 64_000;

export class ConsultationBudget {
  readonly limit: number;
  #charged = 0;
  #estimated = 0;
  #usage: TokenUsage | undefined;

  constructor(limit = DEFAULT_CONSULTATION_BUDGET) {
    this.limit = limit;
  }

  get estimatedTokens(): number {
    return this.#estimated;
  }

  get usage(): TokenUsage {
    return this.#usage ?? UNKNOWN_USAGE;
  }

  get charged(): number {
    return this.#charged;
  }

  canStart(estimated: number): boolean {
    return this.#charged + estimated <= this.limit;
  }

  record(prompt: string, response: string, usage: TokenUsage): number {
    const input = estimateTokens(prompt);
    const output = estimateTokens(response);
    this.#charged += (usage.inputTokens ?? input) + (usage.outputTokens ?? output);
    this.#estimated += input + output;
    this.#usage = this.#usage ? combinedUsage(this.#usage, usage) : usage;
    return input + output;
  }
}
