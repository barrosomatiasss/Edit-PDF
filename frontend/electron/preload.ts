import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  setTheme: (theme: 'light' | 'dark') => {
    ipcRenderer.send('set-theme', theme);
  },
  minimizeWindow: () => {
    ipcRenderer.send('window-minimize');
  },
  toggleMaximizeWindow: () => {
    ipcRenderer.send('window-toggle-maximize');
  },
  closeWindow: () => {
    ipcRenderer.send('window-close');
  },
  isWindowMaximized: (): Promise<boolean> => {
    return ipcRenderer.invoke('window-is-maximized');
  },
  onMaximizedChange: (callback: (isMaximized: boolean) => void) => {
    const listener = (_event: unknown, isMaximized: boolean) => {
      callback(isMaximized);
    };
    ipcRenderer.on('window-maximized-changed', listener);
    return () => {
      ipcRenderer.removeListener('window-maximized-changed', listener);
    };
  },
  consumeStartupPdf: (): Promise<{ name: string; data: Uint8Array } | null> => {
    return ipcRenderer.invoke('consume-startup-pdf');
  },
  onExternalPdfOpened: (
    callback: (payload: { name: string; data: Uint8Array }) => void
  ) => {
    const listener = (
      _event: unknown,
      payload: { name: string; data: Uint8Array }
    ) => {
      callback(payload);
    };
    ipcRenderer.on('external-pdf-opened', listener);
    return () => {
      ipcRenderer.removeListener('external-pdf-opened', listener);
    };
  },
});
