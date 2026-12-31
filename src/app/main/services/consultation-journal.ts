// RF-CORTEX-009/011, RF-MEMORY-002. Una única consulta activa por proyecto en main.
// Cada intento comparte confirmación de PostgreSQL con su reserva o liquidación.
import { randomUUID } from 'node:crypto';
import type { ConsultationDeps, ConsultationResult } from '../../../modules/core/public';
import { normalizeUsage, UNKNOWN_USAGE } from '../../../modules/cortex/public';
import type { SettingsRepository } from '../../../modules/memory/public';
import {
  historySchema,
  type ConsultationHistory,
  type Preview,
} from '../../../shared/contracts/ipc/consultations';
import { budgetSchema, type BudgetState } from '../../../shared/contracts/ipc/project-budget';
import { budgetKey, reserveTurn, settleTurn } from './project-budget';

type Store = Pick<SettingsRepository, 'getForProject' | 'setProjectBatch'>;
type Entry = ConsultationHistory[number];
type Ask = ConsultationDeps['ask'];
type Response = Awaited<ReturnType<Ask>>;
const historyKey = 'studio.consultas.v1';
export async function loadHistory(store: Pick<Store, 'getForProject'>, projectId: string) {
  const [row] = await store.getForProject(projectId, [historyKey]);
  return historySchema.parse(row?.value ?? []);
}

export async function openJournal(
  store: Store,
  initial: BudgetState,
  preview: Pick<Preview, 'projectId' | 'mode' | 'providers' | 'note'>,
  send: Ask,
  clock: () => Date = () => new Date(),
) {
  let ledger = budgetSchema.parse(initial);
  const projectId = ledger.projectId;
  if (projectId !== preview.projectId) throw new Error('El presupuesto pertenece a otro proyecto.');
  const previous = await loadHistory(store, projectId);
  let entry: Entry = {
    id: randomUUID(),
    ok: false,
    at: clock().toISOString(),
    mode: preview.mode,
    providers: [...preview.providers],
    ...(preview.note ? { note: { id: preview.note.id, version: preview.note.version } } : {}),
    usage: UNKNOWN_USAGE,
    estimatedTokens: 0,
    message: 'Sin confirmar',
    turns: [],
  };
  let failed = false;
  let closed = false;
  let warned = false;
  // Si se pierde la confirmación de una escritura no se conoce qué versión quedó persistida.
  // Nunca sobrescribir esa versión desde una copia anterior, tampoco al cerrar la consulta.
  async function persist(candidate: Entry, next: BudgetState) {
    if (failed || closed) throw new Error('Registro de consulta cerrado.');
    try {
      const rows = historySchema.parse([candidate, ...previous.slice(0, 49)]);
      const state = budgetSchema.parse(next);
      if (state.projectId !== projectId) throw new Error('Presupuesto ajeno.');
      await store.setProjectBatch(
        projectId,
        [
          { key: historyKey, value: rows, schemaVersion: 1 },
          { key: budgetKey, value: state, schemaVersion: 1 },
        ],
        'sistema',
        clock(),
      );
      entry = candidate;
      ledger = state;
    } catch {
      failed = true;
      throw new Error('No se confirmó el registro de la consulta.');
    }
  }
  const stop = (code: string, message: string) => ({ ok: false as const, notSent: true, code, message });
  const ask: Ask = async (req, signal, phase = 'independiente') => {
    if (failed || closed || req.projectId !== projectId || !entry.providers.includes(req.provider))
      return stop('E-POLICY', 'El registro de la consulta ya no es válido.');
    const canceled = () => stop('E-CANCELLED', 'Cancelado antes del envío.');
    if (signal?.aborted) return canceled();
    const before = entry;
    const prior = ledger;
    const reserve = reserveTurn(prior, req.provider, req.prompt, clock());
    const limited = () =>
      stop('E-BUDGET', 'Presupuesto insuficiente o cambio de día. Prepara otra vista previa.');
    if (!reserve) return limited();
    const turn: Entry['turns'][number] = {
      provider: req.provider,
      phase,
      status: 'pendiente',
      inputChars: req.prompt.length,
      usage: UNKNOWN_USAGE,
    };
    const append = (item: typeof turn) => ({ ...before, turns: [...before.turns, item] });
    const release = () => persist(before, { ...prior, revision: reserve.next.revision + 1 });
    let dispatched = false;
    try {
      await persist(append(turn), reserve.next);
      if (signal?.aborted || clock().toISOString().slice(0, 10) !== prior.date) {
        await release();
        return signal?.aborted ? canceled() : limited();
      }
      dispatched = true;
      let response: Response;
      try {
        response = await send(req, signal, phase);
      } catch {
        response = { ok: false, code: 'E-PROVIDER', message: 'No se recibió una respuesta del agente.' };
      }
      if (!response.ok) {
        if (response.notSent) await release();
        else await persist(append({ ...turn, status: 'incierto' }), reserve.next);
        return response;
      }
      const settled = settleTurn(reserve, response.text, response.usage, phase !== 'independiente');
      await persist(
        append({ ...turn, status: 'confirmado', usage: normalizeUsage(response.usage) }),
        settled.state,
      );
      warned ||= settled.warning;
      return settled.exceeded ? { ...response, budgetExceeded: true } : response;
    } catch {
      failed = true;
      return {
        ok: false,
        code: 'E-DB',
        message: 'No se confirmó el registro de consumo. Revisa el historial antes de repetir.',
        notSent: !dispatched,
      };
    }
  };
  async function finish(
    result: Pick<ConsultationResult, 'ok' | 'estimatedTokens' | 'usage'> & { code?: string },
  ) {
    if (failed || closed) return null;
    const message = result.ok ? 'Completada' : (result.code ?? 'E-PROVIDER');
    try {
      await persist(
        { ...entry, ok: result.ok, estimatedTokens: result.estimatedTokens, usage: result.usage, message },
        ledger,
      );
      closed = true;
      return { id: entry.id, message, warned };
    } catch {
      return null;
    }
  }
  return { ask, finish };
}
