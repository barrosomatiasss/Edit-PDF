import { app, BrowserWindow } from 'electron';
import { exec } from 'child_process';
import fs from 'fs';
import path from 'path';

let mainWindow: BrowserWindow | null = null;

function ensureDockerBackendRunning() {
  const candidates = [
    process.cwd(),
    path.resolve(__dirname, '../..'),
    path.resolve(__dirname, '../../../..'),
    path.resolve(path.dirname(app.getPath('exe')), '../../..'),
    path.resolve(path.dirname(app.getPath('exe')), '../..'),
  ];

  const rootDir =
    candidates.find((dir) => {
      try {
        return fs.existsSync(path.join(dir, 'docker-compose.yml'));
      } catch {
        return false;
      }
    }) || path.resolve(__dirname, '../..');

  exec('docker compose up -d', { cwd: rootDir }, (err) => {
    if (err) {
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
