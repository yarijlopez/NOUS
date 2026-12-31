import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { SecretDetector } from '../../../src/modules/sentinel/domain/secret-detector';
import {
  AuditService,
  type AuditChainRow,
  type AuditStore,
} from '../../../src/modules/sentinel/application/audit-service';

const sha = (t: string) => createHash('sha256').update(t, 'utf8').digest('hex');

function memoryStore(): AuditStore & { rows: AuditChainRow[] } {
  const rows: AuditChainRow[] = [];
  return {
    rows,
    append: (build) => {
      const last = rows.at(-1);
      const row = build(last ? { seq: last.seq, hash: last.hash } : null);
      rows.push(row);
      return Promise.resolve(row);
    },
    readChain: (after, limit) => Promise.resolve(rows.filter((r) => r.seq > after).slice(0, limit)),
    recent: (limit) => Promise.resolve([...rows].reverse().slice(0, limit)),
  };
}

function setup() {
  const store = memoryStore();
  let t = Date.parse('2026-12-09T10:00:00Z');
  const detector = new SecretDetector();
  const audit = new AuditService({ store, hash: sha, detector, now: () => (t += 1000) });
  return { store, audit, detector };
}

describe('AuditService', () => {
  it('[RF-SENTINEL-011] encadena cada fila con la anterior y la cadena íntegra se verifica', async () => {
    const { store, audit } = setup();
    for (let i = 0; i < 5; i++)
      await audit.record({ actor: 'usuaria', action: 'proyecto.registrado', objectRef: `p${i}` });
    expect(store.rows.map((r) => r.seq)).toEqual([1, 2, 3, 4, 5]);
    expect(store.rows[0]?.prevHash).toBeNull();
    expect(store.rows[1]?.prevHash).toBe(store.rows[0]?.hash);
    expect(await audit.verify(2)).toEqual({ ok: true, rows: 5, lastSeq: 5 });
  });

  it('[RF-SENTINEL-011] [RNF-SEC-006] alterar una fila se detecta en la siguiente verificación', async () => {
    const { store, audit } = setup();
    for (let i = 0; i < 4; i++)
      await audit.record({ actor: 'sistema', action: 'ejecucion.creada', objectRef: `r${i}` });
    const original = store.rows[2];
    if (!original) throw new Error('falta la fila');
    store.rows[2] = { ...original, objectRef: 'manipulado' };
    expect(await audit.verify()).toMatchObject({ ok: false, brokenAt: 3, reason: 'hash' });
    // Recalcular solo el hash de la fila alterada rompe el enlace con la siguiente.
    store.rows[2] = { ...original, objectRef: 'manipulado', hash: 'f'.repeat(64) };
    expect(await audit.verify()).toMatchObject({ ok: false, brokenAt: 3 });
  });

  it('[RF-SENTINEL-011] detecta filas eliminadas o reordenadas', async () => {
    const { store, audit } = setup();
    for (let i = 0; i < 3; i++) await audit.record({ actor: 'sistema', action: 'ejecucion.creada' });
    store.rows.splice(1, 1);
    expect(await audit.verify()).toMatchObject({ ok: false, brokenAt: 3, reason: 'secuencia' });
  });

  it('[RF-SENTINEL-011] ningún registro contiene secretos (criterio 2)', async () => {
    const { store, audit, detector } = setup();
    detector.registerKnownSecret('credencial-sintetica-xyz');
    await audit.record({
      actor: 'usuaria',
      action: 'preferencia.rechazada',
      details: { motivo: 'contenía credencial-sintetica-xyz', password: 'p', nested: { token: 't' } },
    });
    const text = JSON.stringify(store.rows);
    expect(text).not.toContain('credencial-sintetica-xyz');
    expect(text).toContain('REDACTADO');
  });

  it('[RF-SENTINEL-011] rechaza nombres de acción fuera del formato', async () => {
    const { audit } = setup();
    await expect(audit.record({ actor: 'sistema', action: 'Borrar Todo' })).rejects.toThrow();
  });
});
