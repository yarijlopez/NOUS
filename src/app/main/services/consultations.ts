import { initialBudget, planEstimate } from './project-budget';
import { isDeepStrictEqual } from 'node:util';
import type { ConsultationNote } from '../../../shared/contracts/ipc/notes';
import type { Draft, Preview, AdvisorProvider, Reply } from '../../../shared/contracts/ipc/consultations';
import type { ConsultationStep } from '../../../modules/core/public';
import { estimateTokens, plainOutput, reduceTerminalOutput } from '../../../modules/cortex/public';
import type { SensitiveAction } from '../../../modules/sentinel/public';

export function replySteps(
  steps: readonly ConsultationStep[],
  redact: (s: string) => string,
): Reply['steps'] {
  return steps.map(({ provider, phase, text, usage, estimatedTokens, durationMs }) => ({
    provider,
    phase,
    text: redact(text),
    usage,
    estimatedTokens,
    durationMs,
  }));
}

export const consultationAction: SensitiveAction<Preview> = {
  id: 'consulta.compartir',
  describe: (p) => ({
    title: 'Enviar una consulta desde NOUS',
    message:
      (p.note ? '¿Compartir la pregunta y una nota del proyecto con ' : '¿Compartir la vista previa con ') +
      p.providers.join(' y ') +
      '?',
    detail: [
      p.note ? '' : p.question,
      'Plan base estimado · ' + p.estimate.base + ' tokens',
      p.estimate.warning,
      p.selection ? 'Selección de terminal\n' + p.selection : '',
      p.sharing ? 'Habrá intercambio de respuestas entre agentes.' : 'Sin intercambio de respuestas.',
      p.mode === 'comparar'
        ? 'Los dos agentes trabajarán en paralelo. Ambos pueden consumir cuota antes de que NOUS reciba la primera respuesta.'
        : '',
      'Modo ' +
        p.mode +
        ' · hasta ' +
        p.calls +
        ' envíos · presupuesto estimado de ' +
        p.budgetTokens +
        ' tokens. Una llamada en curso puede excederlo.',
      p.note
        ? 'Nota v' +
          p.note.version +
          ' · Se incluye solo este texto en cada envío como dato no confiable\n' +
          JSON.stringify(p.note.body)
        : '',
      p.note ? 'Pregunta\n' + JSON.stringify(p.question) : '',
    ]
      .filter(Boolean)
      .join('\n\n'),
  }),
};

export function previewConsultation(
  input: Draft,
  redact: (text: string) => string,
  state = initialBudget(input.projectId),
  note?: ConsultationNote,
): Preview {
  // El texto siempre procede de Memory, incluso al recalcular una vista del renderer.
  const { note: ref, ...draft } = input;
  if (ref?.id !== note?.id || ref?.version !== note?.version)
    throw new Error('La nota no corresponde a la referencia solicitada.');
  const sharing = ['fusion', 'revision_cruzada', 'consejo'].includes(input.mode);
  const first = input.provider;
  const providers: AdvisorProvider[] = [first];
  if (sharing || input.mode === 'comparar') providers.push(first === 'codex' ? 'claude-code' : 'codex');
  const question = redact(plainOutput(input.question)).trim();
  const filtered = redact(plainOutput(input.selection));
  const { text: selection, omittedLines } = reduceTerminalOutput(filtered);
  return {
    ...draft,
    ...(note ? { note } : {}),
    calls: { manual: 1, automatico: 1, comparar: 2, fusion: 5, revision_cruzada: 3, consejo: 7 }[input.mode],
    question,
    selection,
    providers,
    estimate: planEstimate(state, {
      ...draft,
      ...(note ? { noteBody: note.body } : {}),
      question,
      selection,
      providers,
      allowSharing: sharing,
      ...(input.mode === 'fusion' ? { synthesizer: first } : {}),
    }),
    sharing,
    omittedLines,
    redacted: question !== input.question || filtered !== input.selection,
    estimatedInput: estimateTokens(question + '\n' + (note?.body ?? selection)),
  };
}

export function matchesPreview(
  value: Preview,
  redact: (text: string) => string,
  state = initialBudget(value.projectId),
  note?: ConsultationNote,
) {
  if (!isDeepStrictEqual(value.note, note)) return false;
  const expected = previewConsultation(value, redact, state, note);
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
