/// <reference types="vite/client" />

interface Window {
  electronAPI?: {
    setTheme: (theme: 'light' | 'dark') => void;
    minimizeWindow: () => void;
    toggleMaximizeWindow: () => void;
    closeWindow: () => void;
    isWindowMaximized: () => Promise<boolean>;
    onMaximizedChange: (callback: (isMaximized: boolean) => void) => () => void;
  };
}
