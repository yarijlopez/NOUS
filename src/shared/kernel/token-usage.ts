// RF-CORTEX-011. Estos contadores ya forman parte de entrada o salida.
export interface Breakdown {
  readonly cacheReadTokens: number | null;
  readonly cacheWriteTokens: number | null;
  readonly reasoningTokens: number | null;
}

interface Counters {
  readonly inputTokens: number | null;
  readonly outputTokens: number | null;
  readonly breakdown?: Breakdown | undefined;
}

export function validBreakdown({ inputTokens, outputTokens, breakdown }: Counters): boolean {
  if (!breakdown) return true;
  const { cacheReadTokens: read, cacheWriteTokens: write, reasoningTokens: reasoning } = breakdown;
  return (
    [read, write, reasoning].every((n) => n === null || (Number.isSafeInteger(n) && n >= 0)) &&
    ((read === null && write === null) ||
      (inputTokens !== null && (read ?? 0) + (write ?? 0) <= inputTokens)) &&
    (reasoning === null || (outputTokens !== null && reasoning <= outputTokens))
  );
}

/** Conservar los totales si un proveedor omite o contradice los subconjuntos. */
export function usageDetails(inputTokens: number | null, outputTokens: number | null, breakdown?: Breakdown) {
  if (!breakdown || !validBreakdown({ inputTokens, outputTokens, breakdown })) return {};
  const { cacheReadTokens, cacheWriteTokens, reasoningTokens } = breakdown;
  return cacheReadTokens === null && cacheWriteTokens === null && reasoningTokens === null
    ? {}
    : { breakdown: { cacheReadTokens, cacheWriteTokens, reasoningTokens } };
}
