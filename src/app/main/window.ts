// Ventana principal con las opciones seguras de BrowserWindow (SECURITY.md; RF-UX-013 tamaño mínimo), aviso al
// cerrar con trabajo en curso y recuperación si falla la interfaz.
import { BrowserWindow, dialog, nativeTheme } from 'electron';

export interface MainWindowOptions {
  readonly preloadPath: string;
  readonly devTools: boolean;
}

/** Lo que se detiene al cerrar NOUS. */
export interface OngoingWork {
  readonly consoles: number;
  readonly consultation: boolean;
  readonly demo: boolean;
}

export interface WindowSupervision {
  readonly ongoing: () => OngoingWork;
  readonly onCrash: (reason: string, exitCode: number) => void;
}

/** Un segundo fallo dentro de este plazo no se recarga sin preguntar: podría repetirse sin fin. */
const CRASH_WINDOW_MS = 60_000;

export function createMainWindow(options: MainWindowOptions): BrowserWindow {
  const window = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 960,
    minHeight: 620,
    show: false,
    title: 'NOUS',
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#090F1A' : '#E8F3FA',
    autoHideMenuBar: true,
    webPreferences: {
      preload: options.preloadPath,
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      nodeIntegrationInWorker: false,
      nodeIntegrationInSubFrames: false,
      webSecurity: true,
      allowRunningInsecureContent: false,
      webviewTag: false,
      spellcheck: false,
      devTools: options.devTools,
    },
  });
  window.removeMenu();
  window.once('ready-to-show', () => window.show());
  return window;
}

export function bringToFront(window: BrowserWindow): void {
  if (window.isMinimized()) window.restore();
  window.focus();
}

function closingDetail({ consoles, consultation, demo }: OngoingWork): string {
  const lines: string[] = [];
  if (consoles > 0) {
    const [which, there] =
      consoles === 1 ? ['la consola abierta', 'ella'] : [`las ${consoles} consolas abiertas`, 'ellas'];
    lines.push(
      `Se detendrán ${which} y lo que se ejecuta en ${there}. Los programas que abriste desde ${there} también pueden cerrarse.`,
    );
  }
  if (demo) lines.push('Se interrumpirá la demostración en curso.');
  if (consultation) lines.push('Se cancelará la consulta en curso y se perderá su respuesta.');
  return lines.join('\n\n');
}

export function superviseWindow(window: BrowserWindow, { ongoing, onCrash }: WindowSupervision): void {
  /** Diálogo nativo de dos opciones. La primera es la segura: también la eligen Intro y Esc. */
  const choosesSecond = async (message: string, detail: string, buttons: [string, string]) => {
    bringToFront(window);
    const { response } = await dialog.showMessageBox(window, {
      type: 'warning',
      title: 'NOUS',
      message,
      detail,
      buttons,
      defaultId: 0,
      cancelId: 0,
      noLink: true,
    });
    return response === 1;
  };

  let asking = false;
  let accepted = false;
  window.on('close', (event) => {
    const detail = accepted ? '' : closingDetail(ongoing());
    if (!detail) return;
    event.preventDefault();
    if (asking) return;
    asking = true;
    void choosesSecond('¿Cerrar NOUS? Hay trabajo en curso.', detail, ['Cancelar', 'Cerrar NOUS'])
      .then((close) => {
        accepted = close;
        if (close && !window.isDestroyed()) window.close();
      })
      .finally(() => (asking = false));
  });

  let lastCrash = Number.NEGATIVE_INFINITY;
  const recover = async (repeated: boolean) => {
    const close =
      repeated &&
      (await choosesSecond(
        'La interfaz de NOUS ha vuelto a fallar.',
        'Puedes cargarla de nuevo o cerrar NOUS. Las consolas que estaban abiertas ya se han detenido.',
        ['Volver a cargar', 'Cerrar NOUS'],
      ));
    if (window.isDestroyed()) return;
    if (close) window.destroy();
    else window.reload();
  };
  window.webContents.on('render-process-gone', (_event, { reason, exitCode }) => {
    if (reason === 'clean-exit') return;
    onCrash(reason, exitCode);
    const now = performance.now();
    const repeated = now - lastCrash < CRASH_WINDOW_MS;
    lastCrash = now;
    void recover(repeated);
  });
}
