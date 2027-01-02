// Arranque de main: entorno, esquema propio, endurecimiento, raíz de composición y ventana.
import { join } from 'node:path';
import { app, BrowserWindow, net, session } from 'electron';
import { compose } from './composition-root';
import { localDataDirectory } from './adapters/platform';
import { selectEnvironment } from './environment';
import { APP_ORIGIN } from './security/app-protocol';
import { buildCsp, inlineScriptHashes } from './security/csp';
import { guardWebContents, hardenSession } from './security/hardening';
import { registerAppSchemePrivileges, serveRendererFromAppScheme } from './security/register-protocol';
import { originOf } from './ipc/sender';
import { bringToFront, createMainWindow, superviseWindow } from './window';

const environment = selectEnvironment({
  isPackaged: app.isPackaged,
  env: process.env,
  localAppData: localDataDirectory(process.platform, process.env, () => app.getPath('appData')),
});
if (environment.userDataDir) app.setPath('userData', environment.userDataDir);

// En desarrollo, el renderer lo sirve Vite en loopback; la variable se ignora en la aplicación empaquetada.
const devUrl = (!app.isPackaged && process.env['ELECTRON_RENDERER_URL']) || undefined;
const devOrigin = devUrl ? originOf(devUrl) : null;
const allowedOrigins = devOrigin ? [devOrigin] : [APP_ORIGIN];

registerAppSchemePrivileges();

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  guardWebContents((url) => allowedOrigins.includes(originOf(url) ?? ''));

  void app.whenReady().then(async () => {
    // En desarrollo, la CSP admite por hash los scripts inline que sirve Vite en loopback (React Refresh).
    const csp =
      devUrl && devOrigin
        ? buildCsp('development', devOrigin, inlineScriptHashes(await (await net.fetch(devUrl)).text()))
        : buildCsp('production');
    hardenSession(session.defaultSession, csp);
    serveRendererFromAppScheme(join(__dirname, '../renderer'), buildCsp('production'));
    const composition = compose(environment, allowedOrigins);
    // Cierre ordenado: se detienen las simulaciones y el agent-host, se audita y se cierran la base y los registros.
    let quitting = false;
    app.on('will-quit', (event) => {
      if (quitting) return;
      quitting = true;
      event.preventDefault();
      void composition.shutdown().finally(() => app.exit(0));
    });

    const window = createMainWindow({
      preloadPath: join(__dirname, '../preload/index.js'),
      devTools: !app.isPackaged,
    });
    composition.trusted.windowIds.add(window.webContents.id);
    superviseWindow(window, {
      ongoing: composition.ongoing,
      onCrash: (reason, exitCode) =>
        composition.runtime.log('error', 'ventana.interfaz_caida', { reason, exitCode }),
    });
    window.on('closed', () => composition.trusted.windowIds.clear());
    void window.loadURL(devUrl ?? `${APP_ORIGIN}/index.html`);
  });

  app.on('second-instance', () => BrowserWindow.getAllWindows().forEach(bringToFront));
  app.on('window-all-closed', () => app.quit());
}
