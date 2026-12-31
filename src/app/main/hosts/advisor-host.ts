// Un proceso por diagnóstico o consulta. No se acepta del renderer ningún ejecutable, ruta ni argumento.
import { utilityProcess } from 'electron';
import { advisorEnvironment } from '../adapters/platform';
import { locateAdvisor, sensitivePrompt } from '../../../modules/nexus/public';
import { SecretDetector } from '../../../modules/sentinel/public';
import {
  AdvisorAskSchema,
  AdvisorFrameSchema,
  AdvisorResultSchema,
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
const unavailable = () => blocked('E-PROVIDER', 'El proceso de consulta no respondió correctamente.');

export class AdvisorHost {
  private readonly active = new Set<AbortController>();
  private readonly pending = new Set<Promise<unknown>>();
  private readonly busy = new Set<string>();
  private disposed = false;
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
    if (this.busy.has(key) || this.busy.size >= 4)
      return Promise.resolve(
        unsent(blocked('E-CONFIG', 'Ya hay una operación en curso. Espera a que termine.')),
      );
    const ctrl = new AbortController();
    const cancel = () => ctrl.abort();
    signal?.addEventListener('abort', cancel, { once: true });
    this.active.add(ctrl);
    this.busy.add(key);
    const { entry, environmentRoot, tempDir } = this.opts;
    let dispatched = false;
    const op = new Promise<AdvisorResult | AdvisorFailure>((resolve) => {
      const frame = AdvisorFrameSchema.parse({ v: 1, type, data, exe, environmentRoot, tempDir });
      const env = advisorEnvironment(process.platform, process.env, tempDir);
      if (!env) return resolve(unavailable());
      const child = utilityProcess.fork(entry, [], {
        serviceName: 'NOUS · Consulta',
        stdio: 'ignore',
        cwd: tempDir,
        env,
      });
      let done = false;
      let reason: AdvisorFailure | undefined;
      let grace: ReturnType<typeof setTimeout> | undefined;
      const finish = (result: AdvisorResult | AdvisorFailure) => {
        if (done) return;
        done = true;
        clearTimeout(deadline);
        clearTimeout(grace);
        if (child.pid) child.kill();
        resolve(reason ?? result);
      };
      const stop = (why: AdvisorFailure) => {
        if (done || reason) return;
        reason = why;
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
      ctrl.signal.addEventListener('abort', () => stop(abort()), { once: true });
      child.on('exit', () => finish(unavailable()));
      child.on('error', () => finish(unavailable()));
      child.on('message', (msg: unknown) => {
        if (!dispatched) return finish(unavailable());
        const parsed = AdvisorResultSchema.safeParse(msg);
        finish(parsed.success && parsed.data.type === type ? parsed.data : unavailable());
      });
      child.once('spawn', () => {
        if (done) return;
        if (reason) return finish(reason);
        try {
          // Una excepción de postMessage no garantiza que el hijo no recibiese el mensaje.
          dispatched = true;
          child.postMessage(frame);
        } catch {
          finish(unavailable());
        }
      });
    })
      .catch(() => unavailable())
      .then((result) => (!dispatched && !('type' in result) ? unsent(result) : result))
      .finally(() => {
        signal?.removeEventListener('abort', cancel);
        this.active.delete(ctrl);
        this.busy.delete(key);
        this.pending.delete(op);
      });
    this.pending.add(op);
    return op;
  }
  async dispose(): Promise<void> {
    this.disposed = true;
    for (const op of this.active) op.abort();
    await Promise.allSettled([...this.pending]);
  }
}
