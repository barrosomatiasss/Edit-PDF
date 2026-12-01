import { app, BrowserWindow, ipcMain } from 'electron';
import { ChildProcess, spawn, execFileSync } from 'child_process';
import fs from 'fs';
import http from 'http';
import path from 'path';

let mainWindow: BrowserWindow | null = null;
let engineProcess: ChildProcess | null = null;

function checkEngineHealth(): Promise<boolean> {
  return new Promise((resolve) => {
    const req = http.get('http://127.0.0.1:8000/api/pdf/health', (res) => {
      resolve(res.statusCode === 200);
      res.resume();
    });
    req.on('error', () => resolve(false));
    req.setTimeout(800, () => {
      req.destroy();
      resolve(false);
    });
  });
}

function findPackagedEngineExe(): string | null {
  const exeName =
    process.platform === 'win32' ? 'edit-pdf-engine.exe' : 'edit-pdf-engine';
  const candidates = [
    path.join(process.resourcesPath, 'engine', exeName),
    path.resolve(__dirname, '../../engine', exeName),
    path.resolve(__dirname, '../../backend/dist/edit-pdf-engine', exeName),
    path.resolve(process.cwd(), 'backend/dist/edit-pdf-engine', exeName),
  ];

  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    } catch {
      // ignore
    }
  }
  return null;
}

function findDevPythonAndScript(): { pythonBin: string; mainPy: string } | null {
  const repoRoots = [
    path.resolve(process.cwd(), '..'),
    process.cwd(),
    path.resolve(__dirname, '../..'),
    path.resolve(__dirname, '../../..'),
  ];

  for (const root of repoRoots) {
    const mainPy = path.join(root, 'backend', 'main.py');
    if (!fs.existsSync(mainPy)) continue;

    const venvWin = path.join(root, 'backend', '.venv', 'Scripts', 'python.exe');
    const venvPosix = path.join(root, 'backend', '.venv', 'bin', 'python');

    if (fs.existsSync(venvWin)) {
      return { pythonBin: venvWin, mainPy };
    }
    if (fs.existsSync(venvPosix)) {
      return { pythonBin: venvPosix, mainPy };
    }
    return { pythonBin: 'python', mainPy };
  }
  return null;
}

async function startLocalPdfEngine() {
  // Si ya hay una instancia del motor escuchando en 127.0.0.1:8000 (por ej. en modo dev), reutilizarla
  const alreadyRunning = await checkEngineHealth();
  if (alreadyRunning) return;

  const packagedExe = findPackagedEngineExe();
  if (packagedExe) {
    engineProcess = spawn(packagedExe, [], {
      cwd: path.dirname(packagedExe),
      windowsHide: true,
      stdio: 'ignore',
    });
    engineProcess.on('error', () => {
      engineProcess = null;
    });
    return;
  }

  const devTarget = findDevPythonAndScript();
  if (devTarget) {
    engineProcess = spawn(devTarget.pythonBin, [devTarget.mainPy], {
      cwd: path.dirname(devTarget.mainPy),
      windowsHide: true,
      stdio: 'ignore',
    });
    engineProcess.on('error', () => {
      engineProcess = null;
    });
  }
}

function stopLocalPdfEngine() {
  if (!engineProcess || !engineProcess.pid) return;
  const pid = engineProcess.pid;
  engineProcess = null;

  try {
    if (process.platform === 'win32') {
      execFileSync('taskkill', ['/PID', String(pid), '/T', '/F'], {
        windowsHide: true,
        stdio: 'ignore',
      });
    } else {
      process.kill(pid, 'SIGTERM');
    }
  } catch {
    // El proceso ya finalizó
  }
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
  startLocalPdfEngine();
  createWindow();
});

app.on('will-quit', () => {
  stopLocalPdfEngine();
});

app.on('window-all-closed', () => {
  stopLocalPdfEngine();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
