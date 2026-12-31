// Ventana mínima y endurecida para BM-04: sin preload, sin Node y con sandbox. Solo la usa tests/bench/bm04.spec.ts.
const { app, BrowserWindow } = require('electron');

app.whenReady().then(() => {
  const win = new BrowserWindow({
    width: 1000,
    height: 640,
    backgroundColor: '#0b1622',
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  void win.loadURL(
    'data:text/html;charset=utf-8,<!doctype html><meta charset="utf-8"><title>BM-04</title><body style="margin:0"></body>',
  );
});
app.on('window-all-closed', () => app.quit());
