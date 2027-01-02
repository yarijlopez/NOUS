// Una sesión personal por utilityProcess. Las únicas órdenes de main son abrir y cerrar.
// Entradas y salidas viajan por un puerto dedicado. Nunca se registra texto de la sesión.
import { createRequire } from 'node:module';
import type { MessagePortMain } from 'electron';
import type { IPty } from 'node-pty';
import { OutputFlow } from '../../../modules/terminal/application/output-flow';
import {
  resolveShell,
  validateTerminalDirectory,
} from '../../../modules/terminal/infrastructure/shell-catalog';
import { protectPtyHost } from '../../../modules/terminal/infrastructure/windows-job';
import {
  ptyControlSchema,
  terminalInputSchema,
  type PtyOpen,
  type TerminalOutput,
} from '../../../shared/contracts/terminal/protocol';

const parent = process.parentPort;
if (!parent) process.exit(2);
let started = false;
let closed = false;
let port: MessagePortMain | undefined;

function send(packet: TerminalOutput) {
  if (!closed) port?.postMessage(packet);
}

function close(code: number): void {
  if (closed) return;
  closed = true;
  try {
    port?.postMessage({ type: 'exit', code });
    port?.close();
  } finally {
    // ConPTY se cierra con el Job del host o, si la consola no entra en él, con el propio host. No invocamos
    // kill() de node-pty, que en algunas versiones usa fork y enumeración de PID. La sesión no se reutiliza.
    setImmediate(() => process.exit(0));
  }
}

function fail(reason: 'cwd' | 'shell' | 'job' | 'pty'): void {
  if (closed) return;
  parent.postMessage({ v: 1, type: 'failed', reason });
  close(1);
}

function connect(session: IPty, channel: MessagePortMain) {
  const flow = new OutputFlow({
    send,
    pause: () => session.pause(),
    resume: () => session.resume(),
  });
  let timer: NodeJS.Timeout | undefined;
  let exitCode: number | undefined;
  const flush = () => {
    timer = undefined;
    if (closed) return;
    flow.flush();
    if (exitCode !== undefined && flow.drained) close(exitCode);
  };
  session.onData((data) => {
    if (closed) return;
    if (!flow.push(data)) {
      send({ type: 'error', message: 'Se agotó el búfer de la terminal. Vuelve a abrir la sesión.' });
      return close(1);
    }
    timer ??= setTimeout(flush, 12);
  });
  session.onExit((event) => {
    exitCode = Number.isSafeInteger(event.exitCode) ? event.exitCode : 0;
    if (timer) clearTimeout(timer);
    flush();
    // Un renderer bloqueado no debe dejar vivo el host cuando el intérprete ya terminó.
    setTimeout(() => close(exitCode ?? 0), 2000).unref();
  });
  channel.on('message', (event) => {
    if (closed) return;
    const result = terminalInputSchema.safeParse(event.data);
    if (!result.success || event.ports.length > 0) return close(1);
    const message = result.data;
    if (message.type === 'close') return close(0);
    if (message.type === 'ack') {
      flow.ack(message.seq);
      if (exitCode !== undefined && flow.drained) close(exitCode);
      return;
    }
    if (exitCode !== undefined) return;
    try {
      if (message.type === 'input') session.write(message.data);
      else session.resize(message.cols, message.rows);
    } catch {
      send({ type: 'error', message: 'El intérprete dejó de responder.' });
      close(1);
    }
  });
  channel.on('close', () => close(0));
  channel.start();
}

async function open(request: PtyOpen, channel: MessagePortMain) {
  const shell = await resolveShell(request.shell, process.env);
  if (!shell) return fail('shell');
  try {
    // Con una consola que no entra en el Job, este solo cortaría ConPTY antes de tiempo. Sin él, al terminar el host,
    // también si se cae, ConPTY cierra la consola y los programas que corren en ella. Los que tienen su propia ventana,
    // visible u oculta, siguen como en Windows Terminal.
    if (shell.staysInJob) await protectPtyHost();
  } catch {
    return fail('job');
  }
  if (!(await validateTerminalDirectory(request.cwd, process.env))) return fail('cwd');
  if (closed) return;
  // El Worker de conout necesita una ruta de disco física en la aplicación empaquetada.
  const load = createRequire(__filename);
  const entry = load.resolve('node-pty').replace(/\\app\.asar\\/i, '\\app.asar.unpacked\\');
  const driver = load(entry) as typeof import('node-pty');
  const pty = driver.spawn(shell.file, shell.args, {
    cwd: request.cwd,
    cols: request.cols,
    rows: request.rows,
    env: shell.env,
    name: 'xterm-256color',
    useConpty: true,
    useConptyDll: true,
    conptyInheritCursor: false,
  });
  connect(pty, channel);
  parent.postMessage({ v: 1, type: 'ready', pid: pty.pid });
}

parent.on('message', (event) => {
  const result = ptyControlSchema.safeParse(event.data);
  if (!result.success) return close(1);
  if (result.data.type === 'close') return close(0);
  const [channel] = event.ports;
  if (started || !channel || event.ports.length !== 1) return close(1);
  started = true;
  port = channel;
  void open(result.data.request, channel).catch(() => fail('pty'));
});
