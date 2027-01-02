import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  ConfirmationService,
  type ConfirmationPrompt,
  type SensitiveAction,
} from '../../../modules/sentinel/public';
import { ok, type Result } from '../../../shared/kernel/result';
import { createIpcGateway, type GatewayAuditEntry, type GatewayDeps } from './gateway';
import type { SenderFacts } from './sender';

type FakeEvent = SenderFacts;
type Listener = (event: FakeEvent, ...args: unknown[]) => Promise<unknown>;

function setup(
  handler: (input: { n: number }) => Result<{ doubled: number }> = (i) => ok({ doubled: i.n * 2 }),
  databaseFailure?: GatewayDeps<FakeEvent>['databaseFailure'],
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
    ...(databaseFailure ? { databaseFailure } : {}),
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

  it('[RF-SENTINEL-003] [RF-SENTINEL-002] rechaza y audita un remitente no autorizado sin ejecutar el caso de uso', async () => {
    let ran = false;
    const { call, audit } = setup((i) => ((ran = true), ok({ doubled: i.n })));
    const r = (await call({ ...trusted, isMainFrame: false }, { n: 1 })) as Result<unknown>;
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe('E-POLICY');
    expect(ran).toBe(false);
    expect(audit[0]?.event).toBe('remitente_rechazado');
  });

  it.each([[[{ n: 'x' }]], [[{ n: 1, extra: true }]], [[]], [[{ n: 1 }, { n: 2 }]]])(
    '[RF-SENTINEL-003] [RF-SENTINEL-002] rechaza y registra la entrada malformada %j con E-VALIDATION',
    async (args) => {
      const { call, audit } = setup();
      const r = (await call(trusted, ...args)) as Result<unknown>;
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error.code).toBe('E-VALIDATION');
      expect(audit.map((a) => a.event)).toEqual(['entrada_rechazada']);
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

  it('[RNF-AVAIL-003] [RF-SENTINEL-016] distingue PostgreSQL caído de un fallo interno', async () => {
    let message = 'conexión perdida';
    const calls: unknown[] = [];
    const { call, audit } = setup(
      () => {
        throw new Error(message);
      },
      (error, origin) => {
        calls.push(origin);
        return (error as Error).message === 'conexión perdida' ? 'PostgreSQL no responde.' : null;
      },
    );
    expect(await call(trusted, { n: 1 })).toMatchObject({
      ok: false,
      error: { code: 'E-DB', message: 'PostgreSQL no responde.', correlationId: 'c1' },
    });
    expect(calls).toEqual([{ channel: 'system.getInfo', correlationId: 'c1' }]);
    expect(audit).toEqual([]);
    message = 'otro';
    expect(await call(trusted, { n: 1 })).toMatchObject({ ok: false, error: { code: 'E-CRASH' } });
    expect(audit.map((a) => a.event)).toEqual(['fallo_interno']);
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

  describe('canales sensibles', () => {
    const action: SensitiveAction<{ projectId: string }> = {
      id: 'proyecto.desregistrar',
      describe: () => ({ title: 't', message: 'm', detail: 'd' }),
    };
    function sensitiveSetup(accept = true) {
      const listeners = new Map<string, Listener>();
      const audit: GatewayAuditEntry[] = [];
      let tokenN = 0;
      const prompt: ConfirmationPrompt = { confirm: () => Promise.resolve(accept) };
      const confirmations = new ConfirmationService({
        prompt,
        crypto: {
          sha256: (t) => `h:${t}`,
          randomToken: () => `token-de-prueba-${String(++tokenN).padStart(4, '0')}`,
        },
        clock: { now: () => 0 },
        audit: () => undefined,
        ttlMs: 60_000,
      });
      let ran = 0;
      const gateway = createIpcGateway<FakeEvent & { frameToken: string }>({
        registrar: { handle: (c, l) => listeners.set(c, l as Listener) },
        senderFacts: (e) => e,
        isTrusted: (f) => f.webContentsId === 1 && f.isMainFrame,
        audit: (e) => audit.push(e),
        now: () => 0,
        newCorrelationId: () => 'c',
        confirmations,
        containsSecret: (t) => t.includes('VALOR-SECRETO-CONOCIDO'),
      });
      gateway.register({
        channel: 'projects.unregister',
        kind: 'sensible',
        input: z.object({ projectId: z.string(), confirmationToken: z.string() }).strict(),
        output: z.object({ done: z.boolean() }).strict(),
        maxPerSecond: 10,
        sensitive: {
          action: action as SensitiveAction<unknown>,
          params: (i) => ({ projectId: i.projectId }),
          context: (i) => ({ projectId: i.projectId }),
          token: (i) => i.confirmationToken,
        },
        handle: () => ((ran += 1), ok({ done: true })),
      });
      const origin = { webContentsId: 1, frameToken: 'marco-1' };
      const issue = async (projectId: string) => {
        const r = await confirmations.request(action, { projectId }, { projectId }, origin, 'c');
        if (!r.ok) throw new Error('sin token');
        return r.value.token;
      };
      const call = (args: unknown, frameToken = 'marco-1') =>
        (listeners.get('projects.unregister') as Listener)({ ...trusted, frameToken }, args) as Promise<
          Result<unknown>
        >;
      return { issue, call, audit, ran: () => ran };
    }

    it('[RF-STUDIO-008] [RN-027] ejecuta solo con un token vinculado y de un solo uso', async () => {
      const s = sensitiveSetup();
      const token = await s.issue('p1');
      expect((await s.call({ projectId: 'p1', confirmationToken: token })).ok).toBe(true);
      const again = await s.call({ projectId: 'p1', confirmationToken: token });
      expect(!again.ok && again.error.code).toBe('E-POLICY');
      expect(s.ran()).toBe(1);
      expect(s.audit.map((a) => a.event)).toContain('confirmacion_rechazada');
    });

    it('[RN-027] rechaza un token emitido para otro proyecto o para otro marco', async () => {
      const s = sensitiveSetup();
      const t1 = await s.issue('p1');
      expect((await s.call({ projectId: 'p2', confirmationToken: t1 })).ok).toBe(false);
      const t2 = await s.issue('p1');
      expect((await s.call({ projectId: 'p1', confirmationToken: t2 }, 'otro-marco')).ok).toBe(false);
      expect(s.ran()).toBe(0);
    });
  });

  it('[RF-SENTINEL-001] bloquea una respuesta que contiene un secreto conocido', async () => {
    const listeners = new Map<string, Listener>();
    const audit: GatewayAuditEntry[] = [];
    const gateway = createIpcGateway<FakeEvent>({
      registrar: { handle: (c, l) => listeners.set(c, l) },
      senderFacts: (e) => e,
      isTrusted: () => true,
      audit: (e) => audit.push(e),
      now: () => 0,
      newCorrelationId: () => 'c',
      containsSecret: (t) => t.includes('VALOR-SECRETO-CONOCIDO'),
    });
    gateway.register({
      channel: 'system.getInfo',
      kind: 'consulta',
      input: z.object({}).strict(),
      output: z.object({ v: z.string() }).strict(),
      maxPerSecond: 5,
      handle: () => ok({ v: 'x VALOR-SECRETO-CONOCIDO' }),
    });
    const r = (await (listeners.get('system.getInfo') as Listener)(trusted, {})) as Result<unknown>;
    expect(!r.ok && r.error.code).toBe('E-POLICY');
    expect(JSON.stringify(r)).not.toContain('VALOR-SECRETO');
    expect(audit[0]?.event).toBe('salida_bloqueada_por_secreto');
  });
});
