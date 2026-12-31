import { describe, it, expect, vi } from 'vitest';
import { initialBudget, budgetKey, reserveTurn } from './project-budget';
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
const second = { ...input, provider: 'claude-code' as const };
type Reply = Awaited<ReturnType<ConsultationDeps['ask']>>;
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
    afterWrite?: (n: number) => void | Promise<void>;
    clock?: () => Date;
    note?: ConsultationNote;
    compare?: boolean;
    daily?: number;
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
    await opts.afterWrite?.(n);
  };
  const send = vi.fn(opts.send ?? (async () => response));
  const initial = initialBudget(projectId, day);
  initial.policy.daily = opts.daily ?? null;
  const journal = await openJournal(
    { getForProject: async () => [], setProjectBatch },
    initial,
    opts.compare
      ? { projectId, mode: 'comparar', providers: [input.provider, second.provider] }
      : { ...request, note: opts.note },
    send,
    opts.clock ?? (() => day),
  );
  const snapshot = () => ({
    state: budgetSchema.parse(rows.get(budgetKey)?.value),
    entry: historySchema.parse(rows.get('studio.consultas.v1')?.value)[0],
  });
  return { journal, send, snapshot, rows, writes: () => n };
}
function participants() {
  const firstReply = Promise.withResolvers<Reply>();
  const secondReply = Promise.withResolvers<Reply>();
  const bothSent = Promise.withResolvers<undefined>();
  let calls = 0;
  const send: ConsultationDeps['ask'] = (req) => {
    if (++calls === 2) bothSent.resolve(undefined);
    return req.provider === 'codex' ? firstReply.promise : secondReply.promise;
  };
  return { send, firstReply, secondReply, bothSent: bothSent.promise };
}
describe('Diario de Comparar con proveedores simulados', () => {
  it('[RF-MODE-005] [RF-CORTEX-011] paraleliza los envíos después de reservar en serie y liquida en orden inverso', async () => {
    const gate = Promise.withResolvers<undefined>();
    const firstWrite = Promise.withResolvers<undefined>();
    const p = participants();
    const f = await fixture({
      compare: true,
      send: p.send,
      async afterWrite(n) {
        if (n === 1) {
          firstWrite.resolve(undefined);
          await gate.promise;
        }
      },
    });
    const one = f.journal.ask(input);
    const two = f.journal.ask(second);
    await firstWrite.promise;
    expect(f.writes()).toBe(1);
    expect(f.send).not.toHaveBeenCalled();
    gate.resolve(undefined);
    await p.bothSent;
    const before = f.snapshot();
    expect(before.entry?.turns.map((t) => t.provider)).toEqual(['codex', 'claude-code']);
    expect(before.state.codex.pending).toBeGreaterThan(0);
    expect(before.state['claude-code'].pending).toBeGreaterThan(0);
    p.secondReply.resolve({ ...response, usage: { ...response.usage, outputTokens: 32 } });
    await two;
    const interim = f.snapshot();
    expect(interim.entry?.turns.map((t) => t.status)).toEqual(['pendiente', 'confirmado']);
    expect(interim.state.codex).toEqual(before.state.codex);
    expect(interim.state['claude-code']).toMatchObject({ pending: 0, measured: 122, turns: 1 });
    p.firstReply.resolve(response);
    await one;
    const after = f.snapshot();
    expect(after.entry?.turns.map((t) => t.usage.outputTokens)).toEqual([21, 32]);
    expect(after.state.codex).toMatchObject({ pending: 0, measured: 111, turns: 1 });
    expect(after.state['claude-code']).toEqual(interim.state['claude-code']);
    expect(after.state.revision).toBe(4);
  });

  it('[RF-CORTEX-009] retirar un turno sin enviar conserva la reserva posterior y permite liquidarla', async () => {
    const p = participants();
    const f = await fixture({ compare: true, send: p.send });
    const one = f.journal.ask(input);
    const two = f.journal.ask(second);
    await p.bothSent;
    const before = f.snapshot();
    p.firstReply.resolve({ ok: false, notSent: true, code: 'E-CANCELLED', message: 'No enviada' });
    await one;
    expect(f.snapshot().state['claude-code']).toEqual(before.state['claude-code']);
    expect(f.snapshot().state.codex).toEqual(initialBudget(projectId, day).codex);
    p.secondReply.resolve(response);
    await two;
    expect(f.snapshot().entry?.turns).toMatchObject([{ provider: 'claude-code', status: 'confirmado' }]);
    expect(f.snapshot().state['claude-code']).toMatchObject({ measured: 111, pending: 0, turns: 1 });
    expect(f.snapshot().state.revision).toBe(4);
  });

  it('[RF-CORTEX-009] una reserva en vuelo ya cuenta al comprobar el límite diario del otro agente', async () => {
    const reserve = reserveTurn(initialBudget(projectId, day), 'codex', input.prompt, day);
    if (!reserve) throw Error('Se esperaba una reserva.');
    const p = participants();
    const f = await fixture({ compare: true, send: p.send, daily: reserve.held });
    const one = f.journal.ask(input);
    expect(await f.journal.ask(second)).toMatchObject({ code: 'E-BUDGET', notSent: true });
    expect(f.send).toHaveBeenCalledTimes(1);
    p.firstReply.resolve(response);
    await one;
    expect(f.snapshot().state['claude-code'].turns).toBe(0);
  });

  it('[RF-CORTEX-011] el fallo de un proveedor mantiene su saldo incierto y el consumo confirmado del otro', async () => {
    const p = participants();
    const f = await fixture({ compare: true, send: p.send });
    const one = f.journal.ask(input);
    const two = f.journal.ask(second);
    await p.bothSent;
    p.secondReply.resolve(response);
    await two;
    p.firstReply.reject(Error(input.prompt));
    expect(await one).toMatchObject({ code: 'E-PROVIDER' });
    const { entry, state } = f.snapshot();
    expect(entry?.turns.map((t) => t.status)).toEqual(['incierto', 'confirmado']);
    expect(state.codex.pending).toBeGreaterThan(0);
    expect(state['claude-code'].measured).toBe(111);
    expect(JSON.stringify(entry)).not.toContain(input.prompt);
  });

  it.each([true, false])(
    '[RF-MEMORY-002] impide que una liquidación concurrente sobrescriba una escritura incierta, acuse perdido %s',
    async (lostAck) => {
      const p = participants();
      const f = await fixture({ compare: true, send: p.send, failAt: 3, lostAck });
      const one = f.journal.ask(input);
      const two = f.journal.ask(second);
      await p.bothSent;
      p.secondReply.resolve(response);
      p.firstReply.resolve(response);
      expect(await Promise.all([one, two])).toMatchObject([
        { code: 'E-DB', notSent: false },
        { code: 'E-DB', notSent: false },
      ]);
      expect(await f.journal.finish(summary)).toBeNull();
      expect(f.writes()).toBe(3);
      // Ambas respuestas están listas a la vez. No importa cuál llegue primero al diario.
      const { state, entry } = f.snapshot();
      expect(state.codex.measured + state['claude-code'].measured).toBe(lostAck ? 111 : 0);
      expect(entry?.turns).toHaveLength(2);
      for (const t of entry?.turns ?? []) {
        expect(state[t.provider].pending > 0).toBe(t.status === 'pendiente');
        expect(state[t.provider].measured).toBe(t.status === 'confirmado' ? 111 : 0);
      }
    },
  );

  it('[RF-CORTEX-009] un cambio de fecha al reservar el segundo turno solo cancela el que aún no se envió', async () => {
    let now = day;
    const p = participants();
    const f = await fixture({
      compare: true,
      send: p.send,
      clock: () => now,
      afterWrite(n) {
        if (n === 2) now = new Date('2027-01-01T00:00:00Z');
      },
    });
    const one = f.journal.ask(input);
    expect(await f.journal.ask(second)).toMatchObject({ code: 'E-BUDGET', notSent: true });
    expect(f.send).toHaveBeenCalledTimes(1);
    p.firstReply.resolve(response);
    await one;
    expect(f.snapshot().entry?.turns).toMatchObject([{ provider: 'codex', status: 'confirmado' }]);
    expect(f.snapshot().state['claude-code'].pending).toBe(0);
    expect(f.snapshot().state.codex.measured).toBe(111);
  });

  it('[RF-CORTEX-011] el cierre espera a las liquidaciones iniciadas y no admite nuevas reservas', async () => {
    const p = participants();
    const f = await fixture({ compare: true, send: p.send });
    const one = f.journal.ask(input);
    const two = f.journal.ask(second);
    const finish = f.journal.finish(cancelled);
    expect(await f.journal.finish(summary)).toBeNull();
    expect(await f.journal.ask(input)).toMatchObject({ notSent: true });
    await p.bothSent;
    p.secondReply.resolve(response);
    await two;
    expect(f.snapshot().entry?.message).toBe('Sin confirmar');
    p.firstReply.resolve({ ok: false, code: 'E-CANCELLED', message: 'Cancelada' });
    await one;
    expect(await finish).toMatchObject({ message: 'E-CANCELLED' });
    expect(f.snapshot().entry?.turns.map((t) => t.status)).toEqual(['incierto', 'confirmado']);
    expect(f.writes()).toBe(5);
  });
});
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
