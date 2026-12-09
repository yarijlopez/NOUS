// Ventana principal con las opciones seguras de BrowserWindow (SECURITY.md; RF-UX-013 tamaño mínimo).
import { BrowserWindow, nativeTheme } from 'electron';

export interface MainWindowOptions {
  readonly preloadPath: string;
  readonly devTools: boolean;
}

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
