// Solo la prueba de componente. Perfil desechable, sin preload, IPC de NOUS, red ni base de datos.
const { app, BrowserWindow, session } = require('electron');

if (!app.commandLine.hasSwitch('user-data-dir')) throw new Error('Falta el perfil de prueba.');
app.whenReady().then(() => {
  session.defaultSession.webRequest.onBeforeRequest(
    { urls: ['http://*/*', 'https://*/*', 'file://*/*'] },
    (_request, done) => done({ cancel: true }),
  );
  const window = new BrowserWindow({
    show: false,
    width: 1120,
    height: 900,
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });
  window.webContents.on('will-navigate', (event) => event.preventDefault());
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  void window.loadURL(
    'data:text/html;charset=utf-8,<!doctype html><html lang="es"><title>Comparar · Simulación</title><body><div id="root"></div></body></html>',
  );
});
app.on('window-all-closed', () => app.quit());
