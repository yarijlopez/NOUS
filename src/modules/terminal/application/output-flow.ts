import { PACKET_CHARS, type TerminalOutput } from '../../../shared/contracts/terminal/protocol';
import { OutputFilter } from '../domain/output-filter';

// RF-TERMINAL-016, RNF-PERF-005. Créditos de escritura en xterm, no de recepción IPC.
// Las marcas son provisionales para BM-05. El historial visible reside en xterm.
// La cola de transporte es volátil, no se registra ni se comparte con otros procesos.
const WINDOW = 8;
const MAX_BUFFER = 32 * PACKET_CHARS;

interface OutputSink {
  send(packet: TerminalOutput): void;
  pause(): void;
  resume(): void;
}

export class OutputFlow {
  readonly #sink: OutputSink;
  readonly #filter = new OutputFilter();
  readonly #pending = new Set<number>();
  #buffer = '';
  #seq = 0;
  #paused = false;

  constructor(sink: OutputSink) {
    this.#sink = sink;
  }

  push(raw: string): boolean {
    const data = this.#filter.push(raw);
    if (this.#buffer.length + data.length > MAX_BUFFER) return false;
    this.#buffer += data;
    if (this.#buffer.length >= WINDOW * PACKET_CHARS) this.#pause();
    return true;
  }

  ack(seq: number): void {
    if (!this.#pending.delete(seq) || !this.#paused) return;
    this.flush();
  }

  flush(): void {
    while (this.#buffer.length && this.#pending.size < WINDOW) {
      let width = Math.min(PACKET_CHARS, this.#buffer.length);
      const last = this.#buffer.charCodeAt(width - 1);
      if (last >= 0xd800 && last <= 0xdbff) width--;
      if (width <= 0) break;
      const data = this.#buffer.slice(0, width);
      this.#buffer = this.#buffer.slice(width);
      this.#pending.add(++this.#seq);
      this.#sink.send({ type: 'data', seq: this.#seq, data });
    }
    if (this.#pending.size >= WINDOW) this.#pause();
    else if (this.#paused && this.#pending.size <= WINDOW / 2) {
      this.#paused = false;
      this.#sink.resume();
    }
  }

  get drained(): boolean {
    return this.#pending.size === 0 && this.#buffer.length === 0;
  }

  #pause(): void {
    if (this.#paused) return;
    this.#paused = true;
    this.#sink.pause();
  }
}
