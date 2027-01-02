// Puente de control de terminales personales. main no lee sus bytes. Cada pestaña posee
// un utilityProcess y su Job Object, de modo que cerrar una no afecta a las demás.
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { MessageChannelMain, utilityProcess, type MessagePortMain, type UtilityProcess } from 'electron';
import { listShells, terminalEnvironment, validateTerminalDirectory } from '../../../modules/terminal/public';
import {
  ptyOpenSchema,
  ptyResponseSchema,
  type PtyOpen,
  type ShellInfo,
} from '../../../shared/contracts/terminal/protocol';

const MAX_SESSIONS = 8;
const START_TIMEOUT_MS = 18000;
const STOP_TIMEOUT_MS = 2000;
const FAILURE = {
  cwd: 'La carpeta activa ya no está disponible. Vuelve a seleccionarla.',
  shell: 'El intérprete seleccionado no está instalado.',
  job: 'Windows no pudo proteger el árbol de la sesión. Se canceló la apertura.',
  pty: 'No se pudo iniciar ConPTY en esta sesión.',
};

export interface OpenedPty {
  id: string;
  pid: number;
  port: MessagePortMain;
}

interface HostSession {
  projectId: string;
  child: UtilityProcess;
  finished: Promise<void>;
  closing: boolean;
}

export class PtyHost {
  readonly #sessions = new Map<string, HostSession>();
  readonly #onExit: ((id: string) => void) | undefined;
  #disposed = false;

  constructor(onExit?: (id: string) => void) {
    this.#onExit = onExit;
  }

  listShells(): Promise<ShellInfo[]> {
    return listShells(process.env);
  }

  // Un intento fallido todavía puede tener un proceso vivo. Solo exit libera el proyecto.
  busy(projectId: string) {
    return [...this.#sessions.values()].some((s) => s.projectId === projectId);
  }

  /** Consolas abiertas o abriéndose, sin contar las que ya se están cerrando. */
  openCount() {
    return [...this.#sessions.values()].filter((s) => !s.closing).length;
  }

  canTransfer(id: string) {
    return this.#sessions.get(id)?.closing === false;
  }

  async open(request: PtyOpen, projectId: string, signal: AbortSignal): Promise<OpenedPty> {
    const parsed = ptyOpenSchema.safeParse(request);
    if (!parsed.success || !(await validateTerminalDirectory(parsed.data.cwd, process.env))) {
      throw new Error(FAILURE.cwd);
    }
    signal.throwIfAborted();
    if (this.#disposed) throw new Error('NOUS se está cerrando.');
    if (this.#sessions.size >= MAX_SESSIONS)
      throw new Error('Cierra una de las ocho sesiones antes de abrir otra.');

    const id = randomUUID();
    const { port1, port2 } = new MessageChannelMain();
    let child: UtilityProcess;
    try {
      child = utilityProcess.fork(join(__dirname, 'pty-host.js'), [], {
        serviceName: 'nous-pty-host',
        stdio: 'ignore',
        env: terminalEnvironment(process.env),
      });
    } catch (error) {
      port1.close();
      port2.close();
      throw error;
    }
    const ready = Promise.withResolvers<OpenedPty>();
    const finished = Promise.withResolvers<undefined>();
    const session: HostSession = { projectId, child, finished: finished.promise, closing: false };
    this.#sessions.set(id, session);
    let opened = false;
    let failed = false;
    const abort = () => {
      void this.close(id);
    };
    signal.addEventListener('abort', abort, { once: true });
    const timeout = setTimeout(() => fail('La terminal tardó demasiado en responder.'), START_TIMEOUT_MS);
    const fail = (message: string) => {
      if (failed) return;
      failed = true;
      clearTimeout(timeout);
      if (!opened) {
        port1.close();
        ready.reject(new Error(message));
      }
      if (this.#sessions.has(id)) void this.close(id);
    };
    child.once('exit', () => {
      signal.removeEventListener('abort', abort);
      clearTimeout(timeout);
      this.#sessions.delete(id);
      finished.resolve(undefined);
      if (!opened) fail(FAILURE.pty);
      else this.#onExit?.(id);
    });
    child.on('error', () => fail(FAILURE.pty));
    child.on('message', (message: unknown) => {
      const result = ptyResponseSchema.safeParse(message);
      if (!result.success || opened || session.closing) return fail(FAILURE.pty);
      if (result.data.type === 'failed') return fail(FAILURE[result.data.reason]);
      clearTimeout(timeout);
      opened = true;
      ready.resolve({ id, port: port1, pid: result.data.pid });
    });
    try {
      child.postMessage({ v: 1, type: 'open', request: parsed.data }, [port2]);
    } catch {
      port2.close();
      fail(FAILURE.pty);
    }
    return ready.promise;
  }

  async close(id: string): Promise<void> {
    const session = this.#sessions.get(id);
    if (!session) return;
    if (session.closing) return session.finished;
    session.closing = true;
    const timeout = setTimeout(() => session.child.kill(), STOP_TIMEOUT_MS);
    try {
      session.child.postMessage({ v: 1, type: 'close' });
    } catch {
      session.child.kill();
    }
    try {
      await session.finished;
    } finally {
      clearTimeout(timeout);
    }
  }

  async dispose(): Promise<void> {
    this.#disposed = true;
    await Promise.all(Array.from(this.#sessions.keys(), (id) => this.close(id)));
  }
}
