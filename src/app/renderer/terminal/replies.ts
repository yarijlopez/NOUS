import type { AdvisorProvider, Reply } from '../../../shared/contracts/ipc/consultations';
import { t } from '../i18n/es';

export type Answer = Reply['steps'][number];
export const agentName = (id: AdvisorProvider) => (id === 'codex' ? 'Codex' : 'Claude Code');
export const number = new Intl.NumberFormat('es-MX');

// La lectura y escritura de caché ya están en la entrada, y el razonamiento en la salida.
export function tokenLabel({ usage, estimatedTokens }: Pick<Reply, 'usage' | 'estimatedTokens'>) {
  const { inputTokens, outputTokens } = usage;
  if (inputTokens !== null && outputTokens !== null && Number.isSafeInteger(inputTokens + outputTokens))
    return t('turno.medidos', { n: number.format(inputTokens + outputTokens) });
  return t('turno.estimado', { n: number.format(estimatedTokens) });
}

// Solo orienta a la revisión local. La validación del parche pertenece a main.
export function hasPatch(text: string) {
  return /(?:^|\n)(?:--- \S|diff --git |[ \t]*```(?:diff|patch))/iu.test(text);
}

export function chosenPatch(steps: readonly Answer[], choice: Answer | null) {
  return choice && steps.includes(choice) && choice.phase === 'independiente' && hasPatch(choice.text)
    ? choice
    : null;
}
