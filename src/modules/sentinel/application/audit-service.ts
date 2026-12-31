// Auditoría de solo anexado con encadenamiento de hashes (RF-SENTINEL-011; RNF-SEC-006; AD-14).
// Cada fila guarda el hash de la anterior y el suyo: hash = SHA-256(prev_hash + "\n" + forma canónica de la fila).
// La verificación recorre la cadena y detecta cualquier alteración posterior de una fila.
//
// Limitación declarada: un proceso con los mismos privilegios que NOUS (por ejemplo, con las credenciales del rol
// de migración) podría reescribir y recalcular la cadena. La auditoría detecta manipulaciones, pero no es
// inalterable frente a ese caso, y ni la documentación ni la interfaz la describen así.
import { canonicalJson } from '../../../shared/kernel/canonical-json';
import type { SecretDetector } from '../domain/secret-detector';

export type AuditActor = 'usuaria' | 'sistema' | 'planificador' | 'agente';

export interface AuditRecordInput {
  readonly actor: AuditActor;
  readonly actorRef?: string;
  readonly action: string;
  readonly projectRef?: string;
  readonly objectKind?: string;
  readonly objectRef?: string;
  readonly details?: Record<string, unknown>;
}

export interface AuditChainRow {
  readonly seq: number;
  readonly at: Date;
  readonly actor: AuditActor;
  readonly actorRef: string | null;
  readonly action: string;
  readonly projectRef: string | null;
  readonly objectKind: string | null;
  readonly objectRef: string | null;
  readonly details: Record<string, unknown>;
  readonly prevHash: string | null;
  readonly hash: string;
}

/** Puerto de persistencia de la auditoría. Lo implementa un puente sobre Memory (AD-26). */
export interface AuditStore {
  append(
    build: (last: { readonly seq: number; readonly hash: string } | null) => AuditChainRow,
  ): Promise<AuditChainRow>;
  readChain(afterSeq: number, limit: number): Promise<AuditChainRow[]>;
  recent(limit: number): Promise<AuditChainRow[]>;
}

export type HashFn = (text: string) => string;

export const ACTION_PATTERN = /^[a-z][a-z_]*(?:\.[a-z][a-z_]*){1,3}$/;

export function auditPayload(row: Omit<AuditChainRow, 'hash'>): string {
  return `${row.prevHash ?? ''}\n${canonicalJson({
    seq: row.seq,
    at: row.at.toISOString(),
    actor: row.actor,
    actorRef: row.actorRef,
    action: row.action,
    projectRef: row.projectRef,
    objectKind: row.objectKind,
    objectRef: row.objectRef,
    details: row.details,
  })}`;
}

export type ChainVerification =
  | { readonly ok: true; readonly rows: number; readonly lastSeq: number }
  | {
      readonly ok: false;
      readonly rows: number;
      readonly brokenAt: number;
      readonly reason: 'hash' | 'enlace' | 'secuencia';
    };

export interface AuditServiceDeps {
  readonly store: AuditStore;
  readonly hash: HashFn;
  readonly detector: SecretDetector;
  readonly now: () => number;
}

export class AuditService {
  readonly #d: AuditServiceDeps;

  constructor(deps: AuditServiceDeps) {
    this.#d = deps;
  }

  async record(input: AuditRecordInput): Promise<AuditChainRow> {
    if (!ACTION_PATTERN.test(input.action)) throw new Error(`Acción de auditoría no válida: ${input.action}`);
    // Metadatos mínimos y sin secretos (RF-SENTINEL-011, criterio 2).
    const details = this.#d.detector.redactValue(input.details ?? {}) as Record<string, unknown>;
    const at = new Date(this.#d.now());
    return this.#d.store.append((last) => {
      const base = {
        seq: (last?.seq ?? 0) + 1,
        at,
        actor: input.actor,
        actorRef: input.actorRef ?? null,
        action: input.action,
        projectRef: input.projectRef ?? null,
        objectKind: input.objectKind ?? null,
        objectRef: input.objectRef ?? null,
        details,
        prevHash: last?.hash ?? null,
      };
      return { ...base, hash: this.#d.hash(auditPayload(base)) };
    });
  }

  /** Recorre la cadena completa por bloques y recalcula cada eslabón. */
  async verify(batch = 1000): Promise<ChainVerification> {
    let after = 0;
    let prev: string | null = null;
    let rows = 0;
    for (;;) {
      const chunk = await this.#d.store.readChain(after, batch);
      for (const row of chunk) {
        rows++;
        if (row.seq !== after + 1) return { ok: false, rows, brokenAt: row.seq, reason: 'secuencia' };
        if (row.prevHash !== prev) return { ok: false, rows, brokenAt: row.seq, reason: 'enlace' };
        if (this.#d.hash(auditPayload(row)) !== row.hash)
          return { ok: false, rows, brokenAt: row.seq, reason: 'hash' };
        prev = row.hash;
        after = row.seq;
      }
      if (chunk.length < batch) return { ok: true, rows, lastSeq: after };
    }
  }

  recent(limit: number): Promise<AuditChainRow[]> {
    return this.#d.store.recent(limit);
  }
}
