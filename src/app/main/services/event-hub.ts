// Suscripción de eventos main → renderer por MessagePort (ARCHITECTURE §12.2): lotes con secuencia, frecuencia
// acotada y cola limitada. Solo publica hechos de main. Cada evento se valida con su esquema del contrato (COD-15),
// como las salidas de invoke, y la barrera de secretos descarta el evento que contenga un valor conocido
// (RF-SENTINEL-001); los demás eventos del lote se entregan.
import { MessageChannelMain, type MessagePortMain, type WebContents } from 'electron';
import { EVENTS_PORT_CHANNEL, type EventBatch, type NousEvent } from '../../../shared/contracts/ipc/channels';
import { NousEventSchema } from '../../../shared/contracts/ipc/schemas';

export interface EventHubOptions {
  readonly flushMs?: number;
  readonly maxQueue?: number;
  readonly containsSecret?: (serialized: string) => boolean;
  readonly onDropped?: (reason: 'cola_llena' | 'secreto' | 'invalido') => void;
}

interface Subscriber {
  readonly port: MessagePortMain;
  /** Secuencia propia de cada puerto: su primer lote es el 1, así el renderer detecta también un hueco inicial. */
  seq: number;
}

export class EventHub {
  readonly #ports = new Map<number, Subscriber>();
  readonly #o: Required<Omit<EventHubOptions, 'containsSecret' | 'onDropped'>> & EventHubOptions;
  #queue: NousEvent[] = [];
  #timer: NodeJS.Timeout | null = null;
  /** Hubo un evento descartado desde el último lote: el siguiente salta un número de secuencia. */
  #gap = false;

  constructor(o: EventHubOptions = {}) {
    this.#o = { flushMs: 50, maxQueue: 2_000, ...o };
  }

  /** Entrega un puerto nuevo al webContents; sustituye al anterior (recarga de la ventana). */
  attach(contents: WebContents): void {
    this.#ports.get(contents.id)?.port.close();
    const { port1, port2 } = new MessageChannelMain();
    const subscriber: Subscriber = { port: port1, seq: 0 };
    this.#ports.set(contents.id, subscriber);
    contents.once('destroyed', () => {
      port1.close();
      if (this.#ports.get(contents.id) === subscriber) this.#ports.delete(contents.id);
    });
    port1.start();
    contents.postMessage(EVENTS_PORT_CHANNEL, null, [port2]);
  }

  publish(event: NousEvent): void {
    if (this.#ports.size === 0) return;
    if (!NousEventSchema.safeParse(event).success) return this.#dropWithGap('invalido');
    if (this.#o.containsSecret?.(JSON.stringify(event))) return this.#dropWithGap('secreto');
    if (this.#queue.length >= this.#o.maxQueue) {
      // Se descarta la actividad visual antes que los cambios de estado. Toda pérdida deja un hueco en la secuencia.
      if (event.type === 'agent.activity') return this.#dropWithGap('cola_llena');
      const before = this.#queue.length;
      this.#queue = this.#queue.filter((e) => e.type !== 'agent.activity');
      if (this.#queue.length < before) this.#gap = true;
    }
    this.#queue.push(event);
    this.#timer ??= setTimeout(() => this.flush(), this.#o.flushMs);
  }

  flush(): void {
    this.#timer = null;
    if (this.#queue.length === 0 && !this.#gap) return;
    const skip = this.#gap ? 1 : 0;
    const events = this.#queue;
    this.#queue = [];
    this.#gap = false;
    for (const s of this.#ports.values()) {
      s.seq += 1 + skip;
      const batch: EventBatch = { seq: s.seq, events };
      s.port.postMessage(batch);
    }
  }

  /**
   * Todo evento descartado deja un hueco en la secuencia, aunque no haya más eventos, para que el renderer detecte la
   * pérdida y vuelva a consultar por IPC (ARCHITECTURE §12.2). Varios descartes entre dos lotes dejan un solo hueco.
   */
  #dropWithGap(reason: 'invalido' | 'secreto' | 'cola_llena'): void {
    this.#gap = true;
    this.#timer ??= setTimeout(() => this.flush(), this.#o.flushMs);
    this.#o.onDropped?.(reason);
  }

  close(): void {
    if (this.#timer) clearTimeout(this.#timer);
    this.#timer = null;
    for (const s of this.#ports.values()) s.port.close();
    this.#ports.clear();
  }
}
