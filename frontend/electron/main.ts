import { app, BrowserWindow } from 'electron';
import { exec } from 'child_process';
import path from 'path';

let mainWindow: BrowserWindow | null = null;

function ensureDockerBackendRunning() {
  const rootDir = path.resolve(__dirname, '../..');
  exec('docker compose up -d', { cwd: rootDir }, (err) => {
    if (err) {
      // Si Docker no está corriendo o ya está iniciado manualmente, continúa normalmente
      console.log('Nota: Backend Docker no iniciado automáticamente:', err.message);
    }
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 1080,
    minHeight: 720,
    title: 'Edit-PDF',
    backgroundColor: '#09090b',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.setMenuBarVisibility(false);

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

app.whenReady().then(() => {
  ensureDockerBackendRunning();
  createWindow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
