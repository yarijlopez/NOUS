// RF-NEXUS-010, RF-SENTINEL-021. Una tubería de protocolo y un árbol por operación.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import type { AdvisorFailure } from '../../../../shared/contracts/advisor/v1';

export const errors: Record<AdvisorFailure['code'], string> = {
  'E-PROCESS': 'No se confirmó la salida del proceso del proveedor.',
  'E-AUTH': 'Abre el flujo oficial de acceso en el perfil de NOUS.',
  'E-CONFIG': 'El proveedor no cumple la política de aislamiento de NOUS.',
  'E-CANCELLED': 'Consulta cancelada.',
  'E-TIMEOUT': 'Tiempo de espera agotado.',
  'E-PROVIDER': 'El proveedor no completó la consulta o emitió datos incompatibles.',
  'E-RATE': 'El proveedor ha indicado un límite de uso.',
  'E-NET': 'El proveedor no pudo conectar.',
  'E-VALIDATION': 'La consulta no es válida.',
};
export class Failure extends Error {
  constructor(
    readonly code: AdvisorFailure['code'],
    message = errors[code],
  ) {
    super(message);
  }
}
export function requirePolicy(ok: unknown): asserts ok {
  if (!ok) throw new Failure('E-CONFIG');
}
export function cancelled(signal: AbortSignal): void {
  if (signal.aborted)
    throw new Failure(signal.reason instanceof Failure ? signal.reason.code : 'E-CANCELLED');
}
export interface Pipe {
  send(obj: unknown): Promise<void>;
  read(): Promise<unknown>;
  onCancel(handler: () => unknown): void;
}
export interface ProcessSpec {
  exe: string;
  cwd: string;
  env: Record<string, string>;
  beforeSpawn?: (spec: ProcessSpec) => Promise<void>;
}

export async function* decodeFrames(stream: AsyncIterable<Buffer>) {
  let rest = '';
  let bytes = 0;
  const decoder = new TextDecoder('utf-8', { fatal: true });
  for await (const piece of stream) {
    bytes += piece.length;
    if (bytes > 8 * 1024 * 1024) throw new Failure('E-PROVIDER');
    rest += decoder.decode(piece, { stream: true });
    let end: number;
    while ((end = rest.indexOf('\n')) !== -1) {
      if (end > 524288) throw new Failure('E-PROVIDER');
      const line = rest.slice(0, end).trim();
      rest = rest.slice(end + 1);
      if (line) yield line;
    }
    if (rest.length > 524288) throw new Failure('E-PROVIDER');
  }
  const tail = (rest + decoder.decode()).trim();
  if (tail) yield tail;
}

export async function withCli<T>(
  spec: ProcessSpec,
  args: string[],
  signal: AbortSignal,
  work: (p: Pipe, stream: AsyncGenerator<string>) => Promise<T>,
): Promise<T> {
  cancelled(signal);
  if (spec.beforeSpawn) {
    await spec.beforeSpawn(spec);
    cancelled(signal);
  }
  const child = spawn(spec.exe, args, {
    cwd: spec.cwd,
    env: spec.env,
    windowsHide: true,
    shell: false,
    stdio: 'pipe',
  });
  const closed = new Promise<void>((resolve) => child.once('close', () => resolve()));
  const failed = new Promise<never>((_, reject) => {
    const fail = () => reject(new Failure('E-PROVIDER'));
    child.on('error', fail);
    child.stdin.on('error', fail);
    child.stdout.on('error', fail);
    child.stderr.on('error', fail);
  });
  // No retransmitimos ni almacenamos stderr. Un CLI podría incluir datos locales o de la cuenta.
  child.stderr.resume();
  const frames = decodeFrames(child.stdout);
  let abortHook: (() => unknown) | undefined;
  let drain: ReturnType<typeof setTimeout> | undefined;
  let cancel = () => {};
  const interrupted = new Promise<never>((_, reject) => {
    cancel = () => {
      const stop = () =>
        reject(new Failure(signal.reason instanceof Failure ? signal.reason.code : 'E-CANCELLED'));
      if (!abortHook) return stop();
      // Solo el turno ya abierto puede consumir la confirmación de interrupción.
      drain = setTimeout(stop, 1000);
      try {
        void Promise.resolve(abortHook()).catch(stop);
      } catch {
        stop();
      }
    };
    signal.addEventListener('abort', cancel, { once: true });
  });
  const pipe: Pipe = {
    async send(data) {
      if (child.stdin.destroyed || child.stdin.writableEnded || (signal.aborted && !abortHook))
        throw new Failure('E-PROVIDER');
      if (!child.stdin.write(JSON.stringify(data) + '\n')) await once(child.stdin, 'drain');
    },
    async read() {
      if (!drain) cancelled(signal);
      const next = await frames.next();
      if (!drain) cancelled(signal);
      if (next.done) throw new Failure('E-PROVIDER');
      return JSON.parse(next.value) as unknown;
    },
    onCancel(handler) {
      abortHook = handler;
    },
  };
  let result: { ok: true; value: T } | { ok: false; error: unknown };
  try {
    result = { ok: true, value: await Promise.race([failed, interrupted, work(pipe, frames)]) };
  } catch (error) {
    result = { ok: false, error };
  } finally {
    clearTimeout(drain);
    drain = undefined;
    signal.removeEventListener('abort', cancel);
    child.stdin.end();
    await Promise.race([closed, delay(signal.aborted ? 600 : 1200)]);
    if (child.exitCode === null && child.signalCode === null) {
      // El Job de main recoge también los nietos tras la salida del padre.
      // Aquí solo se termina el hijo propio por su handle, sin reutilizar un PID.
      if (child.pid) child.kill();
      await Promise.race([closed, delay(500)]);
    }
  }
  if (child.pid && child.exitCode === null && child.signalCode === null) throw new Failure('E-PROCESS');
  cancelled(signal);
  if (!result.ok) throw result.error;
  return result.value;
}

export async function capture(spec: ProcessSpec, args: string[], signal: AbortSignal) {
  return withCli(spec, args, signal, async (_, stream) => {
    let output = '';
    for await (const line of stream) {
      if (output.length + line.length > 16_384) throw new Failure('E-PROVIDER');
      output += line + '\n';
    }
    return output.trim();
  });
}
