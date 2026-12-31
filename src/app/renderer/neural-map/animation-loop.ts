// AnimationLoop (ARCHITECTURE §23.4; PRF-01, PRF-02): requestAnimationFrame propio con cadencia limitada
// (un cuadro cada más de 31 ms). Quien lo usa decide cuándo arrancarlo y detenerlo (visibilidad, pausa, movimiento).
export class AnimationLoop {
  readonly #tick: (dtMs: number, now: number) => void;
  readonly #intervalMs: number;
  #raf = 0;
  #last = 0;
  #running = false;

  constructor(tick: (dtMs: number, now: number) => void, intervalMs = 31) {
    this.#tick = tick;
    this.#intervalMs = intervalMs;
  }

  get running(): boolean {
    return this.#running;
  }

  start(): void {
    if (this.#running) return;
    this.#running = true;
    this.#last = 0;
    const frame = (now: number) => {
      if (!this.#running) return;
      if (now - this.#last > this.#intervalMs) {
        const dt = this.#last ? now - this.#last : 0;
        this.#last = now;
        this.#tick(dt, now);
      }
      this.#raf = requestAnimationFrame(frame);
    };
    this.#raf = requestAnimationFrame(frame);
  }

  stop(): void {
    this.#running = false;
    cancelAnimationFrame(this.#raf);
  }
}
