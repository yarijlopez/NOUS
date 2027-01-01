// RF-CORTEX-009/011, RF-MEMORY-002. Una única consulta activa por proyecto en main.
// Cada intento comparte confirmación de PostgreSQL con su reserva o liquidación.
import { randomUUID } from 'node:crypto';
import type { ConsultationDeps, ConsultationResult } from '../../../modules/core/public';
import { estimateTokens, normalizeUsage, UNKNOWN_USAGE } from '../../../modules/cortex/public';
import type { SettingsRepository } from '../../../modules/memory/public';
import {
  historySchema,
  type ConsultationHistory,
  type Preview,
} from '../../../shared/contracts/ipc/consultations';
import { budgetSchema, type BudgetState } from '../../../shared/contracts/ipc/project-budget';
import { budgetKey, reserveTurn, settleTurn } from './project-budget';
import { historyKey, incomplete, projectHistory, retainHistory } from './consultation-recovery';

type Store = Pick<SettingsRepository, 'getForProject' | 'setProjectBatch'>;
type Entry = ConsultationHistory[number];
type Turn = Entry['turns'][number];
type Reservation = NonNullable<ReturnType<typeof reserveTurn>>;
type Ask = ConsultationDeps['ask'];
type Response = Awaited<ReturnType<Ask>>;
export async function loadHistory(store: Pick<Store, 'getForProject'>, projectId: string) {
  const [row] = await store.getForProject(projectId, [historyKey]);
  return projectHistory(row, projectId);
}

export async function openJournal(
  store: Store,
  initial: BudgetState,
  preview: Pick<Preview, 'projectId' | 'mode' | 'providers' | 'note'> &
    Partial<Pick<Preview, 'budgetTokens'>>,
  send: Ask,
  clock: () => Date = () => new Date(),
) {
  let ledger = budgetSchema.parse(initial);
  const projectId = ledger.projectId;
  if (projectId !== preview.projectId) throw new Error('El presupuesto pertenece a otro proyecto.');
  const previous = await loadHistory(store, projectId);
  if (previous.some(incomplete)) throw new Error('Hay consultas pendientes de recuperación.');
  const available = retainHistory(previous);
  if (!available) throw new Error('Revisa una interrupción antes de abrir otra consulta.');
  const retained = available;
  let entry: Entry = {
    id: randomUUID(),
    projectId,
    ok: false,
    at: clock().toISOString(),
    mode: preview.mode,
    ...(preview.budgetTokens === undefined ? {} : { budgetTokens: preview.budgetTokens }),
    providers: [...preview.providers],
    ...(preview.note ? { note: { id: preview.note.id, version: preview.note.version } } : {}),
    usage: UNKNOWN_USAGE,
    estimatedTokens: 0,
    message: 'Sin confirmar',
    turns: [],
  };
  let failed = false;
  let closed = false;
  let closing = false;
  let warned = false;
  const active = new Set<Promise<Response>>();
  // En Comparar pueden coincidir varias llamadas. Solo serializamos los cambios
  // del diario y del libro, siempre contra su última versión confirmada.
  let writes = Promise.resolve();
  function serialize<T>(change: () => Promise<T>) {
    const result = writes.then(() => {
      if (failed || closed) throw new Error('Registro de consulta cerrado.');
      return change();
    });
    writes = result.then(
      () => undefined,
      () => {
        failed = true;
      },
    );
    return result;
  }
  // Si se pierde la confirmación de una escritura no se conoce qué versión quedó persistida.
  // Nunca sobrescribir esa versión desde una copia anterior, tampoco al cerrar la consulta.
  async function persist(candidate: Entry, next: BudgetState, final = false) {
    if (failed || closed) throw new Error('Registro de consulta cerrado.');
    try {
      const rows = historySchema.parse([
        { ...candidate, lifecycle: { state: final ? 'finalizada' : 'activa' } },
        ...retained,
      ]);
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
  // Antes de preparar el primer turno se persiste solo el plan confirmado, sin contenido.
  function begin() {
    return serialize(async () => {
      if (entry.at.slice(0, 10) !== ledger.date || clock().toISOString().slice(0, 10) !== ledger.date)
        return false;
      await persist(entry, ledger);
      return true;
    });
  }
  const stop = (code: string, message: string) => ({ ok: false as const, notSent: true, code, message });
  // Cada reserva conserva la referencia privada a su fila. No usamos índices:
  // otra entrega puede retirar un turno anterior mientras este sigue activo.
  function release(turn: Turn, reservation: Reservation) {
    const next = structuredClone(ledger);
    next[turn.provider].pending -= reservation.held;
    next[turn.provider].turns--;
    next.revision++;
    return persist({ ...entry, turns: entry.turns.filter((item) => item !== turn) }, next);
  }
  const execute: Ask = async (req, signal, phase = 'independiente') => {
    const canceled = () => stop('E-CANCELLED', 'Cancelado antes del envío.');
    const limited = () =>
      stop('E-BUDGET', 'Presupuesto insuficiente o cambio de día. Prepara otra vista previa.');
    const turn: Turn = {
      provider: req.provider,
      phase,
      status: 'pendiente',
      inputChars: req.prompt.length,
      usage: UNKNOWN_USAGE,
    };
    const update = (item: Turn) => ({
      ...entry,
      turns: entry.turns.map((row) => (row === turn ? item : row)),
    });
    let dispatched = false;
    async function dispatch(): Promise<Response> {
      dispatched = true;
      try {
        return await send(req, signal, phase);
      } catch {
        return { ok: false, code: 'E-PROVIDER', message: 'No se recibió una respuesta del agente.' };
      }
    }
    try {
      const start = await serialize(async () => {
        if (signal?.aborted) return canceled();
        const reserve = reserveTurn(ledger, req.provider, req.prompt, clock());
        if (!reserve) return limited();
        turn.reservedTokens = reserve.held;
        await persist({ ...entry, turns: [...entry.turns, turn] }, reserve.next);
        if (signal?.aborted || clock().toISOString().slice(0, 10) !== ledger.date) {
          await release(turn, reserve);
          return signal?.aborted ? canceled() : limited();
        }
        // Se inicia el envío después del acuse, sin esperar su respuesta en la cola.
        return { reserve, reply: dispatch() };
      });
      if (!('reserve' in start)) return start;
      const response = await start.reply;
      return await serialize(async () => {
        if (!response.ok) {
          if (response.notSent) await release(turn, start.reserve);
          else await persist(update({ ...turn, status: 'incierto' }), ledger);
          return response;
        }
        const settled = settleTurn(
          { ...start.reserve, next: ledger },
          response.text,
          response.usage,
          phase !== 'independiente',
        );
        await persist(
          update({
            ...turn,
            status: 'confirmado',
            usage: normalizeUsage(response.usage),
            estimatedTokens: start.reserve.input + estimateTokens(response.text),
          }),
          settled.state,
        );
        warned ||= settled.warning;
        return settled.exceeded ? { ...response, budgetExceeded: true } : response;
      });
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
  const ask: Ask = (req, signal, phase) => {
    if (failed || closing || closed || req.projectId !== projectId || !entry.providers.includes(req.provider))
      return Promise.resolve(stop('E-POLICY', 'El registro de la consulta ya no es válido.'));
    const operation = execute(req, signal, phase);
    active.add(operation);
    return operation.finally(() => active.delete(operation));
  };
  async function finish(
    result: Pick<ConsultationResult, 'ok' | 'estimatedTokens' | 'usage'> & {
      code?: string;
      steps?: ConsultationResult['steps'];
    },
    source?: 'advisor',
  ) {
    if (closing || closed) return null;
    closing = true;
    await Promise.all(active);
    if (failed) return null;
    const message = result.ok ? 'Completada' : (result.code ?? 'E-PROVIDER');
    try {
      // Identidades de participación locales a esta ejecución, independientes del catálogo simulado.
      // No se guarda texto del resultado ni de la pregunta.
      const complete =
        source === 'advisor' &&
        result.ok &&
        entry.turns.length > 0 &&
        result.steps?.length === entry.turns.length &&
        entry.providers.every((provider) => entry.turns.some((t) => t.provider === provider)) &&
        entry.turns.every(
          (turn, i) =>
            turn.status === 'confirmado' &&
            turn.phase === result.steps?.[i]?.phase &&
            turn.provider === result.steps[i]?.provider,
        );
      await persist(
        {
          ...entry,
          ok: result.ok,
          estimatedTokens: result.estimatedTokens,
          usage: result.usage,
          message,
          ...(complete
            ? {
                learning: {
                  source,
                  projectId,
                  endedAt: clock().toISOString(),
                  participants: entry.providers.map(() => randomUUID()),
                  steps: entry.turns.map(() => randomUUID()),
                },
              }
            : {}),
        },
        ledger,
        true,
      );
      closed = true;
      return { id: entry.id, message, warned };
    } catch {
      return null;
    }
  }
  return { begin, ask, finish };
}
