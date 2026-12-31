// RF-CORE-009, RF-CORTEX-009/011, INV-47. El diario y el libro salen de una sola lectura.
// Esta operación no recibe texto, permisos de envío ni ningún puerto de proveedor.
import { combinedUsage, UNKNOWN_USAGE } from '../../../modules/cortex/public';
import type { SettingsRepository } from '../../../modules/memory/public';
import { historySchema, type ConsultationHistory } from '../../../shared/contracts/ipc/consultations';
import { budgetSchema, type BudgetState } from '../../../shared/contracts/ipc/project-budget';
import { budgetKey } from './project-budget';

type Store = Pick<SettingsRepository, 'getForProject' | 'setProjectBatch'>;
type Entry = ConsultationHistory[number];
export const historyKey = 'studio.consultas.v1';
export function incomplete(entry: Entry) {
  if (entry.lifecycle) return entry.lifecycle.state === 'activa';
  // El diario v1 original no identificaba explícitamente el estado de la consulta.
  return (
    !entry.ok && (entry.message === 'Sin confirmar' || entry.turns.some((t) => t.status === 'pendiente'))
  );
}

function interrupt(entry: Entry, now: Date): Entry {
  const turns = entry.turns.map((turn) =>
    turn.status === 'pendiente' ? { ...turn, status: 'incierto' as const } : turn,
  );
  const confirmed = turns.filter((t) => t.status === 'confirmado');
  const complete = confirmed.length === turns.length && confirmed.length > 0;
  const usage = complete ? confirmed.map((t) => t.usage).reduce(combinedUsage) : UNKNOWN_USAGE;
  return {
    ...entry,
    ok: false,
    lifecycle: { state: 'interrumpida', detectedAt: now.toISOString() },
    message: 'Interrumpida',
    turns,
    usage,
    estimatedTokens:
      complete && confirmed.every((t) => t.estimatedTokens !== undefined)
        ? confirmed.reduce((sum, t) => sum + (t.estimatedTokens ?? 0), 0)
        : 0,
  };
}

// Los gastos de consultas que ya salieron de las últimas 50 filas también cuentan.
// No reconstruir el libro sumando el historial ni inferir tokens desde caracteres.
function checkReservations(entries: Entry[], ledger: BudgetState) {
  for (const provider of ['codex', 'claude-code'] as const) {
    let held = 0;
    let count = 0;
    let measured = 0;
    for (const entry of entries) {
      if (entry.at.slice(0, 10) !== ledger.date) continue;
      for (const turn of entry.turns) {
        if (turn.provider !== provider) continue;
        count++;
        // Una reserva antigua sin importe también exige saldo pendiente.
        if (turn.status !== 'confirmado') held += turn.reservedTokens ?? 1;
        else measured += (turn.usage.inputTokens ?? 0) + (turn.usage.outputTokens ?? 0);
      }
    }
    if (
      held > ledger[provider].pending ||
      count > ledger[provider].turns ||
      measured > ledger[provider].measured
    )
      throw Error('El diario no coincide con las reservas del proyecto.');
  }
}

// Solo al arrancar antes de publicar Core o bajo ProjectGate, sin diario activo de este proyecto.
export async function recoverConsultations(store: Store, projectId: string, now = new Date()) {
  const rows = await store.getForProject(projectId, [historyKey, budgetKey]);
  const saved = rows.find((r) => r.key === historyKey);
  const history = historySchema.parse(saved ? saved.value : []);
  const unfinished = history.filter(incomplete);
  if (!unfinished.length) return { history, recovered: 0 };
  const ledger = budgetSchema.parse(rows.find((r) => r.key === budgetKey)?.value);
  if (
    ledger.projectId !== projectId ||
    ledger.date > now.toISOString().slice(0, 10) ||
    unfinished.some((entry) => entry.at.slice(0, 10) > ledger.date)
  )
    throw Error('Presupuesto incoherente al recuperar consultas.');
  checkReservations(history, ledger);
  const updated = historySchema.parse(
    history.map((entry) => (incomplete(entry) ? interrupt(entry, now) : entry)),
  );
  // Liquidaciones y reservas ya se registraron junto al turno. Solo se invalida la vista
  // previa. loadBudget aplica su cambio de día normal sin trasladar reservas a otro día.
  const next = budgetSchema.parse({ ...ledger, revision: ledger.revision + 1 });
  await store.setProjectBatch(
    projectId,
    [
      { key: historyKey, value: updated, schemaVersion: 1 },
      { key: budgetKey, value: next, schemaVersion: 1 },
    ],
    'sistema',
    now,
  );
  return { history: updated, recovered: unfinished.length };
}

export async function recoverAtStartup(store: Store, projects: readonly { id: string }[]) {
  let recovered = 0;
  let failed = 0;
  for (const { id } of projects) {
    try {
      recovered += (await recoverConsultations(store, id)).recovered;
    } catch {
      // Aislar el fallo y exigir una lectura nueva al volver a usar ese proyecto.
      failed++;
    }
  }
  return { recovered, failed };
}

export async function closeInterrupted(store: Store, projectId: string, id: string, now = new Date()) {
  const { history } = await recoverConsultations(store, projectId, now);
  const item = history.find((row) => row.id === id);
  if (item?.lifecycle?.state !== 'interrumpida' || item.lifecycle.closedAt) return false;
  item.lifecycle.closedAt = now.toISOString();
  item.message = 'Interrupción revisada';
  await store.setProjectBatch(
    projectId,
    [{ key: historyKey, value: historySchema.parse(history), schemaVersion: 1 }],
    'usuaria_ipc',
    now,
  );
  return true;
}
