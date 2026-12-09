import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { ok, type Result } from '../../../shared/kernel/result';
import { createIpcGateway, type GatewayAuditEntry } from './gateway';
import type { SenderFacts } from './sender';

type FakeEvent = SenderFacts;
type Listener = (event: FakeEvent, ...args: unknown[]) => Promise<unknown>;

function setup(
  handler: (input: { n: number }) => Result<{ doubled: number }> = (i) => ok({ doubled: i.n * 2 }),
) {
  const listeners = new Map<string, Listener>();
  const audit: GatewayAuditEntry[] = [];
  let id = 0;
  const gateway = createIpcGateway<FakeEvent>({
    registrar: { handle: (c, l) => listeners.set(c, l) },
    senderFacts: (e) => e,
    isTrusted: (f) => f.webContentsId === 1 && f.isMainFrame,
    audit: (e) => audit.push(e),
    now: () => 0,
    newCorrelationId: () => `c${++id}`,
  });
  gateway.register({
    channel: 'system.getInfo',
    kind: 'consulta',
    input: z.object({ n: z.number() }).strict(),
    output: z.object({ doubled: z.number() }).strict(),
    maxPerSecond: 3,
    handle: handler,
  });
  const call = (event: FakeEvent, ...args: unknown[]) => {
    const listener = listeners.get('system.getInfo');
    if (!listener) throw new Error('canal no registrado');
    return listener(event, ...args);
  };
  return { gateway, audit, call };
}

const trusted: FakeEvent = { webContentsId: 1, frameUrl: 'nous://app/', isMainFrame: true };

describe('gateway IPC', () => {
  it('[RF-SENTINEL-003] procesa una solicitud válida de un remitente válido', async () => {
    const { call } = setup();
    expect(await call(trusted, { n: 2 })).toEqual({ ok: true, value: { doubled: 4 } });
  });

  it('[RF-SENTINEL-003] rechaza y audita un remitente no autorizado sin ejecutar el caso de uso', async () => {
    let ran = false;
    const { call, audit } = setup((i) => ((ran = true), ok({ doubled: i.n })));
    const r = (await call({ ...trusted, isMainFrame: false }, { n: 1 })) as Result<unknown>;
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe('E-POLICY');
    expect(ran).toBe(false);
    expect(audit[0]?.event).toBe('remitente_rechazado');
  });

  it.each([[[{ n: 'x' }]], [[{ n: 1, extra: true }]], [[]], [[{ n: 1 }, { n: 2 }]]])(
    '[RF-SENTINEL-003] rechaza la entrada malformada %j con E-VALIDATION',
    async (args) => {
      const { call } = setup();
      const r = (await call(trusted, ...args)) as Result<unknown>;
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error.code).toBe('E-VALIDATION');
    },
  );

  it('[RF-SENTINEL-003] no deja cruzar excepciones ni su detalle', async () => {
    const { call } = setup(() => {
      throw new Error('C:\\secreto\\ruta interna');
    });
    const r = (await call(trusted, { n: 1 })) as Result<unknown>;
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error.code).toBe('E-CRASH');
      expect(JSON.stringify(r)).not.toContain('secreto');
    }
  });

  it('[RF-SENTINEL-003] valida también la salida', async () => {
    const { call } = setup(() => ok({ doubled: 1, filtrado: 'x' } as unknown as { doubled: number }));
    const r = (await call(trusted, { n: 1 })) as Result<unknown>;
    expect(r.ok).toBe(false);
  });

  it('[RF-SENTINEL-003] limita la frecuencia por canal y ventana', async () => {
    const { call } = setup();
    const results = [];
    for (let i = 0; i < 4; i++) results.push((await call(trusted, { n: i })) as Result<unknown>);
    expect(results.slice(0, 3).every((r) => r.ok)).toBe(true);
    const last = results.at(-1);
    expect(last?.ok).toBe(false);
    if (last && !last.ok) expect(last.error.code).toBe('E-RATE');
  });

  it('[RN-027] no registra canales sensibles sin confirmación nativa', () => {
    const { gateway } = setup();
    expect(() =>
      gateway.register({
        channel: 'system.getInfo',
        kind: 'sensible',
        input: z.object({}),
        output: z.object({}),
        maxPerSecond: 1,
        handle: () => ok({}),
      }),
    ).toThrow();
  });
});
