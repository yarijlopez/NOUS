// Un proceso por diagnóstico o consulta. No se acepta del renderer ningún ejecutable, ruta ni argumento.
import { utilityProcess } from 'electron';
import { advisorEnvironment } from '../adapters/platform';
import { locateAdvisor, sensitivePrompt } from '../../../modules/nexus/public';
import { SecretDetector, watchWindowsTree, type WindowsTree } from '../../../modules/sentinel/public';
import {
  AdvisorAskSchema,
  AdvisorFrameSchema,
  AdvisorResultSchema,
  AdvisorReadySchema,
  AdvisorTargetSchema,
  AdvisorStatusSchema,
  type AdvisorAsk,
  type AdvisorTarget,
  type AdvisorStatus,
  type AdvisorReply,
  type AdvisorResult,
  type AdvisorFailure,
} from '../../../shared/contracts/advisor/v1';

interface Options {
  entry: string;
  environmentRoot: string;
  tempDir: string;
  enabled: boolean;
}
const blocked = (code: AdvisorFailure['code'], message: string): AdvisorFailure => ({
  ok: false,
  code,
  message,
});
// Señal estrictamente local, nunca aceptada desde el auxiliar ni el proveedor.
type LocalFailure = AdvisorFailure & { notSent?: true };
const unsent = (failure: AdvisorFailure): LocalFailure => ({ ...failure, notSent: true });
const abort = () => blocked('E-CANCELLED', 'Operación cancelada.');
const processFailure = () =>
  blocked(
    'E-PROCESS',
    'No se confirmó la protección o el cierre del árbol de procesos. Comprueba los procesos de NOUS antes de volver a usar este perfil.',
  );
const unavailable = () => blocked('E-PROVIDER', 'El proceso de consulta no respondió correctamente.');

export class AdvisorHost {
  private readonly active = new Set<AbortController>();
  private readonly pending = new Set<Promise<unknown>>();
  private readonly busy = new Set<string>();
  private disposed = false;
  // Un cierre sin confirmar requiere reiniciar antes de reutilizar ese perfil.
  private readonly quarantined = new Set<string>();
  private readonly detector = new SecretDetector();
  constructor(private readonly opts: Options) {}

  async status(target: AdvisorTarget, signal?: AbortSignal): Promise<AdvisorStatus> {
    return this.inspect('status', target, signal);
  }
  async login(target: AdvisorTarget, signal: AbortSignal): Promise<AdvisorStatus> {
    return this.inspect('login', target, signal);
  }
  private async inspect(
    type: 'status' | 'login',
    target: AdvisorTarget,
    signal?: AbortSignal,
  ): Promise<AdvisorStatus> {
    const parsed = AdvisorTargetSchema.safeParse(target);
    if (!parsed.success) throw new TypeError('Destino no válido');
    const t = parsed.data;
    const unavailableStatus = (detail: string, installed = false): AdvisorStatus => ({
      provider: t.provider,
      installed,
      version: null,
      authentication: 'desconocida',
      available: false,
      detail,
      isolation: 'desconocido',
    });
    if (!this.opts.enabled || this.disposed)
      return unavailableStatus('El entorno no admite conexiones reales.');
    const exe = await locateAdvisor(t.provider);
    if (!exe) return unavailableStatus('No se encontró el ejecutable oficial en las ubicaciones admitidas.');
    const result = await this.exec(type, t, exe, signal);
    if (!('type' in result)) return unavailableStatus(result.message, true);
    if (result.type !== type || result.data.provider !== t.provider)
      return unavailableStatus('Diagnóstico no válido.', true);
    return AdvisorStatusSchema.parse({
      ...result.data,
      detail: this.detector.redact(result.data.detail).text,
    });
  }
  async ask(input: AdvisorAsk, signal?: AbortSignal): Promise<AdvisorReply | LocalFailure> {
    if (signal?.aborted) return unsent(abort());
    const parsed = AdvisorAskSchema.safeParse(input);
    if (!parsed.success || sensitivePrompt(parsed.data.prompt, this.detector))
      return unsent(blocked('E-VALIDATION', 'Revisa el texto y la selección de la consulta.'));
    if (!this.opts.enabled || this.disposed)
      return unsent(blocked('E-CONFIG', 'Este entorno no admite consultas reales.'));
    const exe = await locateAdvisor(parsed.data.provider).catch(() => null);
    if (signal?.aborted) return unsent(abort());
    if (!exe) return unsent(blocked('E-CONFIG', 'Falta el ejecutable oficial del proveedor.'));
    const result = await this.exec('ask', parsed.data, exe, signal);
    if (!('type' in result)) return result;
    if (result.type !== 'ask') return unavailable();
    const reply = result.data;
    return reply.ok
      ? { ...reply, text: this.detector.redact(reply.text).text }
      : { ...reply, message: this.detector.redact(reply.message).text };
  }
  private exec(
    type: 'ask' | 'status' | 'login',
    data: AdvisorTarget | AdvisorAsk,
    exe: string,
    signal?: AbortSignal,
  ): Promise<AdvisorResult | LocalFailure> {
    if (this.disposed || signal?.aborted) return Promise.resolve(unsent(abort()));
    const key = data.provider + ':' + data.projectId;
    if (this.quarantined.has(key)) return Promise.resolve(unsent(processFailure()));
    if (this.busy.has(key) || this.busy.size >= 4)
      return Promise.resolve(
        unsent(blocked('E-CONFIG', 'Ya hay una operación en curso. Espera a que termine.')),
      );
    const ctrl = new AbortController();
    const cancel = () => ctrl.abort();
    signal?.addEventListener('abort', cancel, { once: true });
    this.active.add(ctrl);
    this.busy.add(key);
    const run = async (): Promise<AdvisorResult | LocalFailure> => {
      const start = (phase: typeof type) => this.start(phase, data, exe, key, ctrl.signal);
      if (type !== 'login') return start(type);
      // Una reserva para las tres fases. Solo el acceso que abre el navegador carece de Job.
      const before = await start('status');
      if (!('type' in before)) return before;
      if (before.type !== 'status' || before.data.provider !== data.provider) return unavailable();
      if (before.data.authentication !== 'requerida') return { ...before, type: 'login' };
      const opened = await start('login');
      if (!('type' in opened)) return opened;
      if (opened.type !== 'login' || opened.data.provider !== data.provider) return unavailable();
      const after = await start('status');
      if (!('type' in after)) return after;
      return after.type === 'status' ? { ...after, type: 'login' } : unavailable();
    };
    const op = run()
      .catch(() => unavailable())
      .finally(() => {
        signal?.removeEventListener('abort', cancel);
        this.active.delete(ctrl);
        this.busy.delete(key);
        this.pending.delete(op);
      });
    this.pending.add(op);
    return op;
  }
  private start(
    type: 'ask' | 'status' | 'login',
    data: AdvisorTarget | AdvisorAsk,
    exe: string,
    key: string,
    signal: AbortSignal,
  ): Promise<AdvisorResult | LocalFailure> {
    if (this.disposed || signal.aborted) return Promise.resolve(unsent(abort()));
    const { entry, environmentRoot, tempDir } = this.opts;
    let dispatched = false;
    return new Promise<AdvisorResult | AdvisorFailure>((resolve) => {
      const frame = AdvisorFrameSchema.parse({ v: 1, type, data, exe, environmentRoot, tempDir });
      const env = advisorEnvironment(process.platform, process.env, tempDir);
      if (!env) return resolve(unavailable());
      const child = utilityProcess.fork(entry, [], {
        serviceName: 'NOUS · Consulta',
        stdio: 'ignore',
        cwd: tempDir,
        env,
      });
      let closing = false;
      let tree: WindowsTree | undefined;
      let awaitingReady = false;
      let reason: AdvisorFailure | undefined;
      let grace: ReturnType<typeof setTimeout> | undefined;
      const exited = Promise.withResolvers<boolean>();
      let gone = false;
      const finish = (result: AdvisorResult | AdvisorFailure) => {
        if (closing) return;
        closing = true;
        clearTimeout(deadline);
        clearTimeout(grace);
        const timeout = Promise.withResolvers<[boolean, boolean]>();
        const limit = setTimeout(() => timeout.resolve([false, false]), 5500);
        signal.removeEventListener('abort', onAbort);
        const empty = tree?.close().catch(() => false) ?? Promise.resolve(true);
        if (!gone && child.pid) {
          try {
            child.kill();
          } catch {
            /* Se espera la confirmación de salida. */
          }
        }
        void Promise.race([Promise.all([exited.promise, empty]), timeout.promise]).then(
          ([confirmed, clean]) => {
            clearTimeout(limit);
            if (!confirmed || (dispatched && !clean)) {
              this.quarantined.add(key);
              resolve(processFailure());
              return;
            }
            const failure =
              'type' in result &&
              result.type === 'ask' &&
              !result.data.ok &&
              result.data.code === 'E-PROCESS';
            resolve(failure ? result : (reason ?? result));
          },
        );
      };
      const stop = (why: AdvisorFailure) => {
        if (closing || reason) return;
        reason = why;
        if (!dispatched) return finish(why);
        grace = setTimeout(() => finish(why), 5_000);
        try {
          child.postMessage({ v: 1, type: 'cancel' });
        } catch {
          finish(why);
        }
      };
      const deadline = setTimeout(
        () => stop(blocked('E-TIMEOUT', 'Se agotó el plazo del proveedor.')),
        type === 'login' ? 240_000 : type === 'ask' ? 120_000 : 25_000,
      );
      const dispatch = () => {
        if (closing) return;
        try {
          // Una excepción de postMessage no garantiza que el hijo no recibiese el mensaje.
          dispatched = true;
          child.postMessage(frame);
        } catch {
          finish(unavailable());
        }
      };
      const onAbort = () => stop(abort());
      signal.addEventListener('abort', onAbort, { once: true });
      child.once('exit', () => {
        gone = true;
        exited.resolve(true);
        finish(unavailable());
      });
      child.on('error', () => finish(unavailable()));
      child.on('message', (msg: unknown) => {
        if (closing) return;
        if (awaitingReady && tree && AdvisorReadySchema.safeParse(msg).success) {
          awaitingReady = false;
          void tree.bind().then((bound) => (bound ? dispatch() : finish(processFailure())));
          return;
        }
        if (!dispatched) return finish(unavailable());
        const parsed = AdvisorResultSchema.safeParse(msg);
        finish(parsed.success && parsed.data.type === type ? parsed.data : unavailable());
      });
      child.once('spawn', () => {
        if (closing) {
          if (!gone && child.pid) child.kill();
          return;
        }
        // El navegador de acceso puede nacer como hijo de la CLI. Nunca incluirlo en el Job.
        if (type === 'login') return dispatch();
        if (!child.pid) return finish(processFailure());
        try {
          tree = watchWindowsTree(child.pid, tempDir);
          void tree.closed.then(() => finish(processFailure()));
          void tree.pinned.then((ready) => {
            if (closing) return;
            if (!ready) return finish(processFailure());
            try {
              awaitingReady = true;
              child.postMessage({ v: 1, type: 'probe' });
            } catch {
              finish(processFailure());
            }
          });
        } catch {
          finish(processFailure());
        }
      });
    })
      .catch(() => unavailable())
      .then((result) => (!dispatched && !('type' in result) ? unsent(result) : result));
  }
  async dispose(): Promise<void> {
    this.disposed = true;
    for (const op of this.active) op.abort();
    await Promise.allSettled([...this.pending]);
  }
}
