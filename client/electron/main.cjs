// electron/main.js
// Electron's main process. This is what actually runs on the user's OS.
// It opens a window and loads the built React app (dist/index.html).
// The React app itself talks to your deployed backend over the internet
// (configured via VITE_SERVER_URL at build time) — Electron does NOT run
// the Node/Express/SQLite server; that must be hosted separately (see
// /DEPLOY.md at the repo root).

const { app, BrowserWindow, shell } = require('electron');
const path = require('path');

const isDev = !app.isPackaged;

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: '#0d0e11', // matches the app's dark theme, avoids a white flash on load
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, 'preload.cjs'),
    },
    title: 'Meety',
  });

  // Open external links (e.g. anything with target="_blank") in the OS
  // browser instead of inside the Electron window.
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  if (isDev) {
    // In dev, point at the Vite dev server for hot reload.
    win.loadURL(process.env.ELECTRON_START_URL || 'http://localhost:5173');
    win.webContents.openDevTools({ mode: 'detach' });
  } else {
    win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
