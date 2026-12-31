import { describe, it, expect, vi } from 'vitest';
import { initialBudget, budgetKey } from './project-budget';
import { openJournal } from './consultation-journal';
import { UNKNOWN_USAGE } from '../../../modules/cortex/public';
import type { ConsultationDeps } from '../../../modules/core/public';
import type { SettingRecord, SettingsRepository } from '../../../modules/memory/public';
import { budgetSchema } from '../../../shared/contracts/ipc/project-budget';
import { historySchema } from '../../../shared/contracts/ipc/consultations';
import type { ConsultationNote } from '../../../shared/contracts/ipc/notes';

const projectId = 'c6611849-d53c-4fa3-9ef7-bccef0d44eb3';
const day = new Date('2026-12-31T23:59:59Z');
const input = { projectId, provider: 'codex' as const, prompt: 'Esta entrada debe seguir siendo privada.' };
const request = { projectId, providers: ['codex' as const], mode: 'manual' as const };
const response = {
  ok: true as const,
  text: 'La salida tampoco se persiste.',
  usage: { measurement: 'medido' as const, inputTokens: 90, outputTokens: 21 },
};
const summary = { ok: true, estimatedTokens: 111, usage: response.usage };
const cancelled = { ok: false, estimatedTokens: 0, usage: UNKNOWN_USAGE, code: 'E-CANCELLED' };
async function fixture(
  opts: {
    failAt?: number;
    lostAck?: boolean;
    send?: ConsultationDeps['ask'];
    afterWrite?: (n: number) => void;
    clock?: () => Date;
    note?: ConsultationNote;
  } = {},
) {
  const rows = new Map<string, SettingRecord>();
  let n = 0;
  const setProjectBatch: SettingsRepository['setProjectBatch'] = async (id, all, _via, at) => {
    if (id !== projectId || all.length !== 2) throw Error('Lote no válido');
    n++;
    if (n === opts.failAt && !opts.lostAck) throw Error('No confirmado');
    for (const item of all) rows.set(item.key, { ...structuredClone(item), updatedAt: at });
    if (n === opts.failAt) throw Error('Falló el acuse');
    opts.afterWrite?.(n);
  };
  const send = vi.fn(opts.send ?? (async () => response));
  const journal = await openJournal(
    { getForProject: async () => [], setProjectBatch },
    initialBudget(projectId, day),
    { ...request, note: opts.note },
    send,
    opts.clock ?? (() => day),
  );
  const snapshot = () => ({
    state: budgetSchema.parse(rows.get(budgetKey)?.value),
    entry: historySchema.parse(rows.get('studio.consultas.v1')?.value)[0],
  });
  return { journal, send, snapshot, rows, writes: () => n };
}
describe('Diario por proyecto', () => {
  it('[RF-SENTINEL-017] conserva la referencia a la nota sin copiar su texto ni su título', async () => {
    const ref = { id: '3075291a-1a48-4b89-ad31-d64dc4f135f0', version: 4 };
    const note = {
      ...ref,
      title: 'Decisión interna',
      body: 'Contenido privado',
      validUntil: null,
      kind: 'decision' as const,
    };
    const f = await fixture({ note });
    await f.journal.ask({ ...input, prompt: note.body });
    await f.journal.finish(summary);
    expect(f.snapshot().entry?.note).toEqual(ref);
    const persisted = JSON.stringify([...f.rows.values()]);
    expect(persisted).not.toContain(note.body);
    expect(persisted).not.toContain(note.title);
  });
  it('[RF-MEMORY-002] una reserva fallida impide el envío y el cierre no sobrescribe la base', async () => {
    const f = await fixture({ failAt: 1 });
    expect(await f.journal.ask(input)).toMatchObject({ ok: false, code: 'E-DB', notSent: true });
    expect(f.send).not.toHaveBeenCalled();
    expect(await f.journal.finish(cancelled)).toBeNull();
    expect(f.writes()).toBe(1);
    expect(f.rows.size).toBe(0);
  });
  it.each([false, true])(
    '[RF-MEMORY-002] una liquidación dudosa no se persiste de nuevo tras perder la confirmación, escritura realizada %s',
    async (lostAck) => {
      const f = await fixture({ failAt: 2, lostAck });
      expect(await f.journal.ask(input)).toMatchObject({ ok: false, code: 'E-DB', notSent: false });
      expect(await f.journal.finish(cancelled)).toBeNull();
      expect((await f.journal.ask(input)).ok).toBe(false);
      expect(f.writes()).toBe(2);
      expect(f.send).toHaveBeenCalledTimes(1);
      const { state, entry } = f.snapshot();
      expect(state.codex.pending === 0).toBe(lostAck);
      expect(state.codex.measured).toBe(lostAck ? 111 : 0);
      expect(entry?.turns[0]?.status).toBe(lostAck ? 'confirmado' : 'pendiente');
    },
  );
  it('[RF-CORTEX-009] cancelar durante la reserva libera el saldo sin llamar al agente', async () => {
    const ctrl = new AbortController();
    const f = await fixture({ afterWrite: () => ctrl.abort() });
    expect(await f.journal.ask(input, ctrl.signal)).toMatchObject({
      ok: false,
      notSent: true,
      code: 'E-CANCELLED',
    });
    await f.journal.finish(cancelled);
    expect(f.send).not.toHaveBeenCalled();
    expect(f.snapshot().entry?.turns).toEqual([]);
    expect(f.snapshot().state.codex).toEqual(initialBudget(projectId, day).codex);
  });
  it('[RF-CORTEX-009] si cambia el día mientras se registra la reserva no se inicia el turno', async () => {
    let now = day;
    const f = await fixture({
      clock: () => now,
      afterWrite: () => {
        now = new Date('2027-01-01T00:00:00Z');
      },
    });
    expect(await f.journal.ask(input)).toMatchObject({ ok: false, notSent: true, code: 'E-BUDGET' });
    expect(f.send).not.toHaveBeenCalled();
    expect(f.snapshot().state.codex.pending).toBe(0);
    expect(f.snapshot().entry?.turns).toEqual([]);
  });
  it('[RF-CORTEX-009] el rechazo local ya reservado se revierte con el historial en el mismo lote', async () => {
    const f = await fixture({
      send: async () => ({ ok: false, notSent: true, code: 'E-CANCELLED', message: 'Cancelada' }),
    });
    await f.journal.ask(input);
    await f.journal.finish(cancelled);
    expect(f.snapshot().entry?.turns).toEqual([]);
    expect(f.snapshot().state.codex).toEqual(initialBudget(projectId, day).codex);
    expect(f.snapshot().state.revision).toBe(2);
  });
  it('[RF-CORTEX-011] si se pierde la conexión conserva la reserva y el estado incierto sin texto privado', async () => {
    const f = await fixture({
      send: async () => {
        throw Error(input.prompt);
      },
    });
    await f.journal.ask(input);
    const { entry, state } = f.snapshot();
    expect(state.codex.pending).toBeGreaterThan(0);
    expect(entry?.turns[0]?.status).toBe('incierto');
    expect(JSON.stringify(entry)).not.toContain(input.prompt);
  });
  it('[RF-STUDIO-009] el diario deniega otro proyecto y otro proveedor sin reservar', async () => {
    const f = await fixture();
    expect((await f.journal.ask({ ...input, projectId: 'otro' })).ok).toBe(false);
    expect((await f.journal.ask({ ...input, provider: 'claude-code' })).ok).toBe(false);
    expect(f.writes()).toBe(0);
    expect(f.send).not.toHaveBeenCalled();
  });
  it('[RF-CORTEX-011] el cierre es único y las respuestas quedan fuera del registro', async () => {
    const f = await fixture();
    await f.journal.ask(input);
    expect(await f.journal.finish(summary)).not.toBeNull();
    expect(await f.journal.finish(summary)).toBeNull();
    expect((await f.journal.ask(input)).ok).toBe(false);
    expect(f.writes()).toBe(3);
    const serialized = JSON.stringify(f.snapshot());
    expect(serialized).not.toContain(input.prompt);
    expect(serialized).not.toContain(response.text);
    expect(f.snapshot().entry?.message).toBe('Completada');
  });
});
