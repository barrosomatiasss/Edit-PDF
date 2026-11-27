import { app, BrowserWindow, ipcMain } from 'electron';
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

ipcMain.on('set-theme', (_event, theme: 'light' | 'dark') => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    try {
      mainWindow.setBackgroundColor(theme === 'light' ? '#fafafa' : '#09090b');
    } catch {
      // ignore
    }
  }
});

ipcMain.on('window-minimize', () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.minimize();
  }
});

ipcMain.on('window-toggle-maximize', () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow.maximize();
    }
  }
});

ipcMain.on('window-close', () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.close();
  }
});

ipcMain.handle('window-is-maximized', () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    return mainWindow.isMaximized();
  }
  return false;
});

function createWindow() {
  const iconPath = path.join(__dirname, '../dist/icon.ico');
  const preloadPath = path.join(__dirname, 'preload.js');

  mainWindow = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 1080,
    minHeight: 720,
    title: 'Edit-PDF',
    backgroundColor: '#09090b',
    frame: false,
    autoHideMenuBar: true,
    ...(fs.existsSync(iconPath) ? { icon: iconPath } : {}),
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.setMenuBarVisibility(false);

  mainWindow.on('maximize', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('window-maximized-changed', true);
    }
  });

  mainWindow.on('unmaximize', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('window-maximized-changed', false);
    }
  });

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
