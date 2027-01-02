// Ventana y diálogo sintéticos: el recorrido real está en tests/e2e/window.spec.ts.
import { EventEmitter } from 'node:events';
import type { BrowserWindow } from 'electron';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { bringToFront, superviseWindow, type OngoingWork } from './window';

const mocks = vi.hoisted(() => ({ ask: vi.fn() }));
vi.mock('electron', () => ({
  BrowserWindow: vi.fn(),
  nativeTheme: {},
  dialog: { showMessageBox: mocks.ask },
}));

const IDLE: OngoingWork = { consoles: 0, consultation: false, demo: false };

function fixture(work: OngoingWork = IDLE) {
  const window = Object.assign(new EventEmitter(), {
    webContents: new EventEmitter(),
    isMinimized: vi.fn(() => false),
    isDestroyed: vi.fn(() => false),
    restore: vi.fn(),
    focus: vi.fn(),
    close: vi.fn(),
    destroy: vi.fn(),
    reload: vi.fn(),
  });
  const onCrash = vi.fn();
  superviseWindow(window as unknown as BrowserWindow, { ongoing: () => work, onCrash });
  /** Pide el cierre y devuelve si la ventana lo retiene. */
  const close = () => {
    const event = { preventDefault: vi.fn() };
    window.emit('close', event);
    return event.preventDefault.mock.calls.length > 0;
  };
  const crash = async (reason = 'crashed') => {
    window.webContents.emit('render-process-gone', {}, { reason, exitCode: 5 });
    await vi.advanceTimersByTimeAsync(0);
  };
  return { window, onCrash, close, crash };
}

describe('Ventana principal', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mocks.ask.mockReset();
    return () => vi.useRealTimers();
  });

  it('[RF-TERMINAL-011] cierra sin preguntar cuando no hay nada en curso', () => {
    expect(fixture().close()).toBe(false);
    expect(mocks.ask).not.toHaveBeenCalled();
  });

  it.each<[Partial<OngoingWork>, RegExp]>([
    [{ consoles: 1 }, /^Se detendrán la consola abierta y lo que se ejecuta en ella\. .+ desde ella /],
    [{ consoles: 3 }, /^Se detendrán las 3 consolas abiertas y lo que se ejecuta en ellas\. .+ desde ellas /],
    [{ demo: true }, /^Se interrumpirá la demostración en curso\.$/],
    [{ consultation: true }, /^Se cancelará la consulta en curso y se perderá su respuesta\.$/],
    [{ consoles: 1, demo: true, consultation: true }, /consola.+\n\n.+demostración.+\n\n.+consulta/],
  ])('[RF-TERMINAL-011] [RF-CORE-008] antes de cerrar dice qué se detendrá: %o', async (work, detail) => {
    mocks.ask.mockResolvedValue({ response: 0 });
    const { close } = fixture({ ...IDLE, ...work });
    expect(close()).toBe(true);
    expect(mocks.ask).toHaveBeenCalledExactlyOnceWith(
      expect.anything(),
      expect.objectContaining({
        detail: expect.stringMatching(detail),
        buttons: ['Cancelar', 'Cerrar NOUS'],
        defaultId: 0,
        cancelId: 0,
      }),
    );
  });

  it('[RF-TERMINAL-011] conserva NOUS si se cancela y lo cierra, sin repetir la pregunta, si se confirma', async () => {
    const answer = Promise.withResolvers<{ response: number }>();
    mocks.ask.mockResolvedValueOnce({ response: 0 }).mockReturnValueOnce(answer.promise);
    const { window, close } = fixture({ ...IDLE, consoles: 1 });
    close();
    await vi.advanceTimersByTimeAsync(0);
    expect(window.close).not.toHaveBeenCalled();
    // Mientras el segundo aviso está abierto, insistir no abre otro.
    expect([close(), close()]).toEqual([true, true]);
    expect(mocks.ask).toHaveBeenCalledTimes(2);
    answer.resolve({ response: 1 });
    await vi.advanceTimersByTimeAsync(0);
    expect(window.close).toHaveBeenCalledOnce();
    expect(close()).toBe(false);
    expect(mocks.ask).toHaveBeenCalledTimes(2);
  });

  it('[RF-SENTINEL-014] [RF-SENTINEL-016] vuelve a cargar la interfaz si falla y pregunta si falla otra vez enseguida', async () => {
    const { window, onCrash, crash } = fixture();
    await crash('clean-exit');
    expect(window.reload).not.toHaveBeenCalled();
    await crash();
    expect(onCrash).toHaveBeenCalledExactlyOnceWith('crashed', 5);
    expect(window.reload).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(60_000);
    await crash('oom');
    expect(window.reload).toHaveBeenCalledTimes(2);
    expect(mocks.ask).not.toHaveBeenCalled();

    mocks.ask.mockResolvedValueOnce({ response: 0 }).mockResolvedValueOnce({ response: 1 });
    await crash();
    expect(window.reload).toHaveBeenCalledTimes(3);
    await crash();
    expect(window.reload).toHaveBeenCalledTimes(3);
    expect(window.destroy).toHaveBeenCalledOnce();
  });

  it('[RF-SENTINEL-016] trae al frente la ventana minimizada', () => {
    const { window } = fixture();
    bringToFront(window as unknown as BrowserWindow);
    expect(window.restore).not.toHaveBeenCalled();
    window.isMinimized.mockReturnValue(true);
    bringToFront(window as unknown as BrowserWindow);
    expect(window.restore).toHaveBeenCalledOnce();
    expect(window.focus).toHaveBeenCalledTimes(2);
  });
});
