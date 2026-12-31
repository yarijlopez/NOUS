import { initialBudget, planEstimate } from './project-budget';
import type { Draft, Preview, AdvisorProvider } from '../../../shared/contracts/ipc/consultations';
import { estimateTokens, plainOutput, reduceTerminalOutput } from '../../../modules/cortex/public';

export function previewConsultation(
  input: Draft,
  redact: (text: string) => string,
  state = initialBudget(input.projectId),
): Preview {
  const sharing = ['fusion', 'revision_cruzada', 'consejo'].includes(input.mode);
  const first = input.provider;
  const providers: AdvisorProvider[] = [first];
  if (sharing || input.mode === 'comparar') providers.push(first === 'codex' ? 'claude-code' : 'codex');
  const question = redact(plainOutput(input.question)).trim();
  const filtered = redact(plainOutput(input.selection));
  const { text: selection, omittedLines } = reduceTerminalOutput(filtered);
  return {
    ...input,
    calls: { manual: 1, automatico: 1, comparar: 2, fusion: 5, revision_cruzada: 3, consejo: 7 }[input.mode],
    question,
    selection,
    providers,
    estimate: planEstimate(state, {
      ...input,
      question,
      selection,
      providers,
      allowSharing: sharing,
      ...(input.mode === 'fusion' ? { synthesizer: first } : {}),
    }),
    sharing,
    omittedLines,
    redacted: question !== input.question || filtered !== input.selection,
    estimatedInput: estimateTokens(question + '\n' + selection),
  };
}

export function matchesPreview(
  value: Preview,
  redact: (text: string) => string,
  state = initialBudget(value.projectId),
) {
  const expected = previewConsultation(value, redact, state);
  return (
    JSON.stringify(expected.estimate) === JSON.stringify(value.estimate) &&
    expected.providers.join() === value.providers.join() &&
    value.calls === expected.calls &&
    value.sharing === expected.sharing &&
    expected.question === value.question &&
    expected.selection === value.selection &&
    expected.estimatedInput === value.estimatedInput
  );
}
