import { describe, expect, it, vi } from 'vitest';
import type { SettingRecord, SettingsRepository } from '../../../modules/memory/public';
import { historySchema } from '../../../shared/contracts/ipc/consultations';
import { budgetSchema } from '../../../shared/contracts/ipc/project-budget';
import { loadHistory, openJournal } from './consultation-journal';
import { budgetKey, initialBudget, loadBudget, reserveTurn } from './project-budget';
import {
  closeInterrupted,
  historyKey,
  recoverAtStartup,
  recoverConsultations,
} from './consultation-recovery';

const id = 'c6611849-d53c-4fa3-9ef7-bccef0d44eb3';
const other = 'c6611849-d53c-4fa3-9ef7-bccef0d44eb4';
const now = new Date('2026-01-02T10:00:00Z');
const restart = new Date('2026-01-02T11:00:00Z');
const tomorrow = new Date('2026-01-03T00:00:00Z');
const first = { projectId: id, provider: 'codex' as const, prompt: 'pregunta privada' };
const second = { ...first, provider: 'claude-code' as const };
const plan = {
  projectId: id,
  providers: [first.provider, second.provider],
  budgetTokens: 6000,
  mode: 'comparar' as const,
};
const usage = { measurement: 'medido' as const, inputTokens: 8, outputTokens: 3 };
const answer = { ok: true as const, text: 'respuesta privada', usage };

function memory() {
  const rows = new Map<string, SettingRecord>();
  const write = vi.fn<SettingsRepository['setProjectBatch']>(async (project, entries, _via, at) => {
    if (project !== id) throw Error('Otro proyecto');
    for (const entry of entries) rows.set(entry.key, { ...structuredClone(entry), updatedAt: at });
  });
  const db = {
    getForProject: async (project: string, keys: readonly string[]) =>
      project === id ? [...rows.values()].filter((r) => keys.includes(r.key)) : [],
    setProjectBatch: write,
    setForProject: vi.fn<SettingsRepository['setForProject']>(),
  };
  const ledger = () => budgetSchema.parse(rows.get(budgetKey)?.value);
  const history = () => historySchema.parse(rows.get(historyKey)?.value);
  return { db, rows, write, ledger, history };
}

// El fallo de confirmación impide cerrar el diario original. Representa el último lote visible
// al reiniciar tanto si se perdió el acuse de la liquidación como si se perdió la escritura.
async function interrupted(ackLost = false) {
  const f = memory();
  const send = vi.fn(async () => answer);
  const budget = initialBudget(id, now);
  budget.policy.daily = 2200;
  const journal = await openJournal(f.db, budget, plan, send, () => now);
  await journal.begin();
  await journal.ask(first);
  const write = f.write.getMockImplementation();
  if (!write) throw Error('Falta el repositorio de prueba');
  f.write.mockImplementationOnce(write).mockImplementationOnce(async (...args) => {
    if (ackLost) await write(...args);
    throw Error('Corte');
  });
  expect(await journal.ask(second)).toMatchObject({ code: 'E-DB' });
  return { ...f, send };
}

describe('Recuperación de consultas de texto sin proveedor', () => {
  it('[RF-CORE-009] no pisa interrupciones abiertas al rotar el diario lleno', async () => {
    const f = await interrupted();
    const [row] = (await recoverConsultations(f.db, id, restart)).history;
    if (!row) throw Error('Falta la consulta');
    expect(row.projectId).toBe(id);
    const rows = Array.from({ length: 50 }, (_, i) => ({
      ...row,
      id: i.toString(16).padStart(8, '0') + row.id.slice(8),
    }));
    f.rows.set(historyKey, { key: historyKey, value: rows, schemaVersion: 1, updatedAt: restart });
    f.write.mockClear();
    await expect(openJournal(f.db, f.ledger(), plan, f.send, () => restart)).rejects.toThrow('interrupción');
    expect(f.write).not.toHaveBeenCalled();
    const reviewed = rows[7]?.id;
    if (!reviewed) throw Error('Falta el aviso para revisar');
    expect(await closeInterrupted(f.db, id, reviewed, restart)).toBe(true);
    const journal = await openJournal(f.db, f.ledger(), plan, f.send, () => restart);
    expect(await journal.begin()).toBe(true);
    expect(
      f
        .history()
        .slice(1)
        .map((r) => r.id),
    ).toEqual(rows.filter((r) => r.id !== reviewed).map((r) => r.id));
  });

  it('[RF-MEMORY-002] rechaza diarios ajenos, ambiguos o de versión desconocida antes de recuperar', async () => {
    const f = await interrupted();
    const [entry] = f.history();
    if (!entry) throw Error('Falta la consulta');
    f.write.mockClear();
    for (const value of [
      [{ ...entry, projectId: other }],
      [entry, entry],
      [entry, { ...entry, id: entry.id.toUpperCase() }],
    ]) {
      f.rows.set(historyKey, { key: historyKey, value, schemaVersion: 1, updatedAt: now });
      await expect(recoverConsultations(f.db, id, restart)).rejects.toThrow();
      await expect(loadHistory(f.db, id)).rejects.toThrow();
    }
    f.rows.set(historyKey, { key: historyKey, value: [entry], schemaVersion: 2, updatedAt: now });
    await expect(recoverConsultations(f.db, id, restart)).rejects.toThrow();
    f.rows.set(historyKey, { key: historyKey, value: [entry], schemaVersion: 1, updatedAt: now });
    f.rows.set(budgetKey, { key: budgetKey, value: f.ledger(), schemaVersion: 2, updatedAt: now });
    await expect(loadBudget(f.db, id, restart)).rejects.toThrow();
    await expect(recoverConsultations(f.db, id, restart)).rejects.toThrow();
    expect(f.write).not.toHaveBeenCalled();
  });
  it('[RF-CORE-009] detecta la preparación interrumpida antes de reservar un turno', async () => {
    const f = memory();
    const send = vi.fn(async () => answer);
    const budget = initialBudget(id, now);
    const journal = await openJournal(f.db, budget, plan, send, () => now);
    expect(await journal.begin()).toBe(true);
    await expect(openJournal(f.db, budget, plan, send, () => now)).rejects.toThrow();
    const { history } = await recoverConsultations(f.db, id, restart);
    expect(history[0]).toMatchObject({
      lifecycle: { state: 'interrumpida', detectedAt: restart.toISOString() },
      turns: [],
      budgetTokens: 6000,
      mode: plan.mode,
    });
    expect(f.ledger()).toEqual({ ...budget, revision: 1 });
    expect(send).not.toHaveBeenCalled();
  });

  it.each([true, false])(
    '[RF-CORE-009] [RF-CORTEX-011] recupera una única vez con liquidación persistida %s',
    async (saved) => {
      const f = await interrupted(saved);
      const before = f.ledger();
      const after = await recoverConsultations(f.db, id, restart);
      expect(after.recovered).toBe(1);
      const entry = after.history[0];
      expect(entry?.ok).toBe(false);
      expect(entry?.turns.map((t) => t.status)).toEqual(['confirmado', saved ? 'confirmado' : 'incierto']);
      expect(entry?.usage).toMatchObject(
        saved
          ? { measurement: 'medido', inputTokens: 16, outputTokens: 6 }
          : { measurement: 'no_disponible', inputTokens: null, outputTokens: null },
      );
      expect(entry?.turns[0]?.usage).toEqual(usage);
      expect(f.ledger()).toEqual({ ...before, revision: before.revision + 1 });
      expect(f.ledger()['claude-code'].pending).toBe(saved ? 0 : entry?.turns[1]?.reservedTokens);
      expect(f.write.mock.calls.at(-1)?.[1].map((e) => e.key)).toEqual([historyKey, budgetKey]);
      f.write.mockClear();
      expect(await recoverConsultations(f.db, id, tomorrow)).toEqual({ ...after, recovered: 0 });
      expect(f.write).not.toHaveBeenCalled();
      expect(f.send).toHaveBeenCalledTimes(2);
      expect(JSON.stringify([...f.rows.values()])).not.toMatch(/privada|prompt|selection|tokenDeEnvio/);
    },
  );

  it('[RF-CORTEX-009] cerrar el aviso no libera reservas, no cambia los límites ni duplica el cierre', async () => {
    const f = await interrupted();
    const { history } = await recoverConsultations(f.db, id, restart);
    const key = history[0]?.id;
    if (!key) throw Error('Falta la consulta del proyecto');
    const before = f.ledger();
    expect(await closeInterrupted(f.db, other, key, restart)).toBe(false);
    expect(await closeInterrupted(f.db, id, key, restart)).toBe(true);
    expect(await closeInterrupted(f.db, id, key, restart)).toBe(false);
    expect(f.ledger()).toEqual(before);
    expect(f.history()[0]?.lifecycle).toMatchObject({ closedAt: restart.toISOString() });
    expect(reserveTurn(before, first.provider, 'n'.repeat(600), restart)).toBeNull();
    const next = await loadBudget(f.db, id, tomorrow);
    expect(next.policy).toEqual(before.policy);
    expect(next[second.provider].pending).toBe(0);
    expect(f.send).toHaveBeenCalledTimes(2);
  });

  it('[RF-MEMORY-002] conserva la reserva del día original y admite filas anteriores sin importes', async () => {
    const f = await interrupted();
    const rows = f.history();
    const entry = rows[0];
    if (!entry) throw Error('Falta la consulta del proyecto');
    delete entry.lifecycle;
    for (const turn of entry.turns) delete turn.reservedTokens;
    f.rows.set(historyKey, { key: historyKey, schemaVersion: 1, updatedAt: now, value: rows });
    const before = f.ledger();
    await recoverConsultations(f.db, id, tomorrow);
    expect(f.ledger()).toEqual({ ...before, revision: before.revision + 1 });
    expect((await loadHistory(f.db, id))[0]?.turns[1]?.status).toBe('incierto');
    expect((await loadBudget(f.db, id, tomorrow))['claude-code'].pending).toBe(0);
  });

  it('[RF-CORE-009] el arranque aísla proyectos dañados y se recupera de un acuse perdido sin otra escritura', async () => {
    const f = await interrupted();
    const original = f.write.getMockImplementation();
    f.write.mockClear().mockImplementationOnce(async (...args) => {
      await original?.(...args);
      throw Error('Acuse perdido');
    });
    await expect(recoverConsultations(f.db, id, restart)).rejects.toThrow();
    expect(await recoverConsultations(f.db, id, restart)).toMatchObject({ recovered: 0 });
    expect(f.write).toHaveBeenCalledTimes(1);
    const g = await interrupted();
    const read = g.db.getForProject;
    g.db.getForProject = async (project, keys) => {
      if (project === other) throw Error('Registro no legible');
      return read(project, keys);
    };
    expect(await recoverAtStartup(g.db, [{ id: other }, { id }])).toEqual({ recovered: 1, failed: 1 });
    expect(g.history()[0]?.lifecycle?.state).toBe('interrumpida');
  });

  it('[RF-MEMORY-002] ante un libro incoherente no inventa ni descuenta consumo', async () => {
    const f = await interrupted();
    const before = f.ledger();
    f.write.mockClear();
    for (const invalid of [
      { ...before, projectId: other },
      { ...before, codex: { ...before.codex, measured: 0 } },
      { ...before, 'claude-code': { ...before['claude-code'], pending: 0 } },
      { ...before, date: '2030-01-01' },
    ]) {
      f.rows.set(budgetKey, { key: budgetKey, schemaVersion: 1, updatedAt: now, value: invalid });
      await expect(recoverConsultations(f.db, id, restart)).rejects.toThrow();
    }
    expect(f.write).not.toHaveBeenCalled();
  });
});
