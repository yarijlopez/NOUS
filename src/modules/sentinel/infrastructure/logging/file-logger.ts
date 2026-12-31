// Registros técnicos estructurados (RF-SENTINEL-015; RF-STORAGE-001; SECURITY CT-C-05).
// JSONL con nivel, módulo, evento y correlación. Todo pasa por el detector de secretos antes de escribirse.
// Rotación por tamaño y por día; los rotados se comprimen con gzip; se conservan como máximo `maxFiles` archivos
// rotados y ninguno más antiguo que `retentionDays`. La auditoría no pasa por aquí (DP-19).
import { createReadStream, createWriteStream } from 'node:fs';
import { appendFile, mkdir, readdir, rename, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { createGzip } from 'node:zlib';
import type { SecretDetector } from '../../domain/secret-detector';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogEntry {
  readonly level: LogLevel;
  readonly module: string;
  readonly event: string;
  readonly message?: string;
  readonly correlationId?: string;
  readonly data?: Record<string, unknown>;
}

export interface Logger {
  log(entry: LogEntry): void;
  /** Espera a que se escriba todo lo encolado. */
  flush(): Promise<void>;
  close(): Promise<void>;
}

export interface FileLoggerOptions {
  readonly dir: string;
  readonly baseName?: string;
  readonly detector: SecretDetector;
  readonly maxBytes?: number;
  readonly maxFiles?: number;
  readonly retentionDays?: number;
  readonly now?: () => number;
  readonly minLevel?: LogLevel;
}

const LEVELS: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 };
const MAX_LINE = 16 * 1024;

const day = (ms: number): string => new Date(ms).toISOString().slice(0, 10);

export function createFileLogger(o: FileLoggerOptions): Logger {
  const base = o.baseName ?? 'nous';
  const maxBytes = o.maxBytes ?? 10 * 1024 * 1024;
  const maxFiles = o.maxFiles ?? 10;
  const retentionMs = (o.retentionDays ?? 30) * 86_400_000;
  const now = o.now ?? Date.now;
  const minLevel = LEVELS[o.minLevel ?? 'info'];
  const current = join(o.dir, `${base}.jsonl`);
  let queue: Promise<void> = mkdir(o.dir, { recursive: true }).then(() => undefined);
  let currentDay: string | null = null;
  let closed = false;
  let seq = 0;

  async function rotateIfNeeded(incoming: number): Promise<void> {
    let size: number;
    let modified: number;
    try {
      const s = await stat(current);
      size = s.size;
      modified = s.mtimeMs;
    } catch {
      currentDay = day(now());
      return;
    }
    currentDay ??= day(modified);
    if (size + incoming <= maxBytes && currentDay === day(now())) return;
    const rotated = join(
      o.dir,
      `${base}.${new Date(now()).toISOString().replace(/[:.]/g, '-')}.${++seq}.jsonl`,
    );
    await rename(current, rotated);
    currentDay = day(now());
    await pipeline(createReadStream(rotated), createGzip(), createWriteStream(`${rotated}.gz`));
    await rm(rotated, { force: true });
    await prune();
  }

  async function prune(): Promise<void> {
    const names = (await readdir(o.dir))
      .filter((n) => n.startsWith(`${base}.`) && n.endsWith('.jsonl.gz'))
      .sort();
    const cutoff = now() - retentionMs;
    const excess = names.length - maxFiles;
    for (const [i, n] of names.entries()) {
      const full = join(o.dir, n);
      const old = (await stat(full)).mtimeMs < cutoff;
      if (i < excess || old) await rm(full, { force: true });
    }
  }

  function serialize(e: LogEntry): string {
    const redacted = o.detector.redactValue({
      t: new Date(now()).toISOString(),
      level: e.level,
      module: e.module,
      event: e.event,
      ...(e.message !== undefined ? { message: e.message } : {}),
      ...(e.correlationId !== undefined ? { correlationId: e.correlationId } : {}),
      ...(e.data !== undefined ? { data: e.data } : {}),
    });
    let line = JSON.stringify(redacted);
    // Segunda barrera: si un valor conocido sobrevivió a la serialización (p. ej., escapado), se descarta la línea.
    if (o.detector.containsKnownSecret(line))
      line = JSON.stringify({
        t: new Date(now()).toISOString(),
        level: 'warn',
        module: 'sentinel',
        event: 'registro_descartado_por_secreto',
      });
    if (line.length > MAX_LINE) line = `${line.slice(0, MAX_LINE - 32)}…[truncado]"}`;
    return `${line}\n`;
  }

  return {
    log(entry) {
      if (closed || LEVELS[entry.level] < minLevel) return;
      const line = serialize(entry);
      queue = queue
        .then(() => rotateIfNeeded(Buffer.byteLength(line)))
        .then(() => appendFile(current, line, 'utf8'))
        .catch(() => undefined);
    },
    flush() {
      return queue;
    },
    async close() {
      closed = true;
      await queue;
    },
  };
}

/** Registrador que no escribe (pruebas y herramientas). */
export const nullLogger: Logger = {
  log: () => undefined,
  flush: () => Promise.resolve(),
  close: () => Promise.resolve(),
};
