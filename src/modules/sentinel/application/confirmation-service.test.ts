import { describe, expect, it } from 'vitest';
import type { ConfirmationContext, ConfirmationOrigin } from '../domain/confirmation';
import {
  ConfirmationService,
  type ConfirmationAuditEntry,
  type SensitiveAction,
} from './confirmation-service';

interface DeleteParams {
  readonly projectId: string;
  readonly scope: 'artefactos' | 'todo';
}

const deleteData: SensitiveAction<DeleteParams> = {
  id: 'data.delete',
  describe: (p) => ({
    title: 'Eliminar datos',
    message: `Eliminar ${p.scope}`,
    detail: `Proyecto ${p.projectId}`,
  }),
};
const otherAction: SensitiveAction<DeleteParams> = { ...deleteData, id: 'backup.restore' };

const origin: ConfirmationOrigin = { webContentsId: 1, frameToken: 'frame-a' };
const context: ConfirmationContext = { projectId: 'p1', entityVersion: 3 };
const params: DeleteParams = { projectId: 'p1', scope: 'artefactos' };

function setup(answer = true) {
  let now = 1_000;
  let counter = 0;
  const audit: ConfirmationAuditEntry[] = [];
  const shown: string[] = [];
  const service = new ConfirmationService({
    prompt: {
      confirm: async (_o, text) => {
        shown.push(`${text.title}|${text.message}|${text.detail}`);
        return answer;
      },
    },
    crypto: { sha256: (t) => `h(${t})`, randomToken: () => `tok-${++counter}` },
    clock: { now: () => now },
    audit: (e) => audit.push(e),
    ttlMs: 30_000,
  });
  return { service, audit, shown, advance: (ms: number) => (now += ms) };
}

async function issue(s: ReturnType<typeof setup>) {
  const r = await s.service.request(deleteData, params, context, origin, 'c1');
  if (!r.ok) throw new Error('no emitido');
  return r.value.token;
}

describe('ConfirmationService', () => {
  it('[RF-STUDIO-008] emite un token solo tras confirmar en el diálogo de main con texto generado por main', async () => {
    const s = setup(true);
    const token = await issue(s);
    expect(token).toBe('tok-1');
    expect(s.shown).toEqual(['Eliminar datos|Eliminar artefactos|Proyecto p1']);
    expect(s.service.consume(token, deleteData, params, context, origin, 'c2').ok).toBe(true);
  });

  it('[RN-027] no emite token si la usuaria cancela el diálogo', async () => {
    const s = setup(false);
    const r = await s.service.request(deleteData, params, context, origin, 'c1');
    expect(r.ok).toBe(false);
    expect(s.service.pendingCount).toBe(0);
    expect(s.audit.map((a) => a.event)).toEqual(['denegada_por_usuaria']);
  });

  it('[RN-027] el token es de un solo uso', async () => {
    const s = setup();
    const token = await issue(s);
    expect(s.service.consume(token, deleteData, params, context, origin, 'c2').ok).toBe(true);
    const again = s.service.consume(token, deleteData, params, context, origin, 'c3');
    expect(again.ok).toBe(false);
    if (!again.ok) expect(again.error.details).toEqual(['desconocido']);
  });

  it.each([
    ['parametros', { action: deleteData, params: { ...params, scope: 'todo' as const }, context, origin }],
    ['contexto', { action: deleteData, params, context: { ...context, entityVersion: 4 }, origin }],
    ['origen', { action: deleteData, params, context, origin: { ...origin, frameToken: 'frame-b' } }],
    ['origen', { action: deleteData, params, context, origin: { ...origin, webContentsId: 2 } }],
    ['accion', { action: otherAction, params, context, origin }],
  ])(
    '[RF-STUDIO-008] rechaza y audita un intento con %s distinto, e invalida el token',
    async (reason, attempt) => {
      const s = setup();
      const token = await issue(s);
      const r = s.service.consume(
        token,
        attempt.action,
        attempt.params,
        attempt.context,
        attempt.origin,
        'c2',
      );
      expect(r.ok).toBe(false);
      if (!r.ok) {
        expect(r.error.code).toBe('E-POLICY');
        expect(r.error.details).toEqual([reason]);
      }
      expect(s.audit.at(-1)).toMatchObject({ event: 'rechazada', reason });
      expect(s.service.consume(token, deleteData, params, context, origin, 'c3').ok).toBe(false);
    },
  );

  it('[RF-STUDIO-008] rechaza un token caducado', async () => {
    const s = setup();
    const token = await issue(s);
    s.advance(30_000);
    const r = s.service.consume(token, deleteData, params, context, origin, 'c2');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.details).toEqual(['caducado']);
  });

  it('[RN-027] un token inventado por el renderer no sirve', () => {
    const s = setup();
    expect(s.service.consume('tok-1', deleteData, params, context, origin, 'c1').ok).toBe(false);
  });
});
