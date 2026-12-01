/// <reference types="vite/client" />

interface ExternalPdfPayload {
  name: string;
  data: Uint8Array;
}

interface Window {
  electronAPI?: {
    setTheme: (theme: 'light' | 'dark') => void;
    minimizeWindow: () => void;
    toggleMaximizeWindow: () => void;
    closeWindow: () => void;
    isWindowMaximized: () => Promise<boolean>;
    onMaximizedChange: (callback: (isMaximized: boolean) => void) => () => void;
    consumeStartupPdf: () => Promise<ExternalPdfPayload | null>;
    onExternalPdfOpened: (
      callback: (payload: ExternalPdfPayload) => void
    ) => () => void;
  };
}
