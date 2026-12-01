import { useState, useEffect, useCallback } from 'react';
import { PanelLeftOpen } from 'lucide-react';
import { Sidebar, ToolId } from './components/Sidebar';
import { TitleBar } from './components/TitleBar';
import { ToastContainer, ToastMessage } from './components/Toast';
import { HomePdfView } from './features/home/HomePdfView';
import { EditPdfView } from './features/edit/EditPdfView';
import { MergePdfView } from './features/merge/MergePdfView';
import { CropPdfView } from './features/crop/CropPdfView';
import { PdfToWordView } from './features/to-word/PdfToWordView';
import { OcrPdfView } from './features/ocr/OcrPdfView';
import { SettingsView } from './features/settings/SettingsView';
import {
  RecentPdfRecord,
  loadRecentPdfs,
  saveRecentPdf,
  removeRecentPdf,
  clearAllRecentPdfs,
} from './services/recentPdfsStore';

export interface SharedWorkspaceProps {
  sharedFile: File | null;
  showSharedPrompt: boolean;
  directLaunchFile?: File | null;
  onConsumeDirectLaunch?: () => void;
  onUpdateSharedFile: (file: File | null) => void;
  onDismissSharedPrompt: () => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export default function App() {
  const [activeTool, setActiveTool] = useState<ToolId>('home');
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(() => {
    return localStorage.getItem('editpdf_sidebar_open') !== 'false';
  });
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('editpdf_theme');
    return saved === 'light' || saved === 'dark' ? saved : 'dark';
  });

  // Estado compartido del último PDF abierto y lista persistente de PDFs recientes
  const [sharedFile, setSharedFile] = useState<File | null>(null);
  const [showSharedPrompt, setShowSharedPrompt] = useState<boolean>(true);
  const [directLaunchFile, setDirectLaunchFile] = useState<File | null>(null);
  const [recentFiles, setRecentFiles] = useState<RecentPdfRecord[]>([]);
  const [activeViewerFile, setActiveViewerFile] = useState<File | null>(null);

  // Notificaciones Toast flotantes
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('editpdf_theme', theme);
    window.electronAPI?.setTheme(theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('editpdf_sidebar_open', String(isSidebarOpen));
  }, [isSidebarOpen]);

  // Atajo rápido Ctrl+B para mostrar u ocultar el panel lateral izquierdo
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setIsSidebarOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Cargar historial de PDFs recientes y abrir cualquier PDF recibido desde Windows ("Abrir con")
  useEffect(() => {
    let cancelled = false;

    const openExternalPayload = async (payload: {
      name: string;
      data: Uint8Array;
    }) => {
      const bytes = new Uint8Array(payload.data);
      const file = new File([bytes], payload.name, { type: 'application/pdf' });
      setSharedFile(file);
      setShowSharedPrompt(true);
      setActiveTool('home');
      setActiveViewerFile(file);
      const updated = await saveRecentPdf(file);
      if (!cancelled) {
        setRecentFiles(updated);
      }
    };

    (async () => {
      const [initialRecords, startupPdf] = await Promise.all([
        loadRecentPdfs(),
        window.electronAPI?.consumeStartupPdf?.() ?? Promise.resolve(null),
      ]);
      if (cancelled) return;
      if (startupPdf) {
        await openExternalPayload(startupPdf);
      } else {
        setRecentFiles(initialRecords);
      }
    })();

    const unsubscribe = window.electronAPI?.onExternalPdfOpened?.((payload) => {
      void openExternalPayload(payload);
    });

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleUpdateSharedFile = useCallback((file: File | null) => {
    if (file) {
      setSharedFile(file);
      setShowSharedPrompt(true);
      saveRecentPdf(file).then((updated) => {
        setRecentFiles(updated);
      });
    }
  }, []);

  const handleAddRecentFiles = useCallback(async (files: File[]) => {
    let latest: RecentPdfRecord[] = [];
    for (const file of files) {
      setSharedFile(file);
      setShowSharedPrompt(true);
      latest = await saveRecentPdf(file);
    }
    if (latest.length > 0) {
      setRecentFiles(latest);
    }
  }, []);

  const handleRemoveRecentFile = useCallback(async (id: string) => {
    const updated = await removeRecentPdf(id);
    setRecentFiles(updated);
  }, []);

  const handleClearRecentFiles = useCallback(async () => {
    await clearAllRecentPdfs();
    setRecentFiles([]);
  }, []);

  const handleSendToTool = useCallback(
    (tool: Exclude<ToolId, 'home' | 'settings'>, file: File) => {
      setSharedFile(file);
      setShowSharedPrompt(true);
      setDirectLaunchFile(file);
      saveRecentPdf(file).then((updated) => setRecentFiles(updated));
      setActiveTool(tool);
    },
    []
  );

  const handleConsumeDirectLaunch = useCallback(() => {
    setDirectLaunchFile(null);
  }, []);

  const handleDismissSharedPrompt = useCallback(() => {
    setShowSharedPrompt(false);
  }, []);

  const handleNotify = useCallback((type: 'success' | 'error', text: string) => {
    setToasts((prev) => [
      ...prev,
      { id: crypto.randomUUID(), type, text },
    ]);
  }, []);

  const handleDismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const workspaceProps: SharedWorkspaceProps = {
    sharedFile,
    showSharedPrompt,
    directLaunchFile,
    onConsumeDirectLaunch: handleConsumeDirectLaunch,
    onUpdateSharedFile: handleUpdateSharedFile,
    onDismissSharedPrompt: handleDismissSharedPrompt,
    onNotify: handleNotify,
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100 transition-colors">
      {/* Barra de título limpia sin nombre de archivo */}
      <TitleBar />

      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        {isSidebarOpen ? (
          <Sidebar
            activeTool={activeTool}
            onSelectTool={(tool) => {
              if (tool === 'home') {
                setActiveViewerFile(null);
              }
              setActiveTool(tool);
            }}
            theme={theme}
            onToggleTheme={toggleTheme}
            onCollapse={() => setIsSidebarOpen(false)}
          />
        ) : (
          <button
            type="button"
            onClick={() => setIsSidebarOpen(true)}
            title="Mostrar panel lateral (Ctrl+B)"
            className="absolute top-3.5 left-3.5 z-30 p-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 shadow-sm transition-colors"
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>
        )}

        <main
          className={`flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950 transition-colors ${
            isSidebarOpen ? 'p-5 sm:p-6' : 'py-5 px-14 sm:py-6 sm:px-14'
          }`}
        >
          <div className="max-w-5xl mx-auto">
            {activeTool === 'home' && (
              <HomePdfView
                recentFiles={recentFiles}
                activeViewerFile={activeViewerFile}
                onSetViewerFile={setActiveViewerFile}
                onAddRecentFiles={handleAddRecentFiles}
                onRemoveRecentFile={handleRemoveRecentFile}
                onClearRecentFiles={handleClearRecentFiles}
                onSendToTool={handleSendToTool}
              />
            )}
            {activeTool === 'edit' && <EditPdfView {...workspaceProps} />}
            {activeTool === 'merge' && <MergePdfView {...workspaceProps} />}
            {activeTool === 'crop' && <CropPdfView {...workspaceProps} />}
            {activeTool === 'to-word' && <PdfToWordView {...workspaceProps} />}
            {activeTool === 'ocr' && <OcrPdfView {...workspaceProps} />}
            {activeTool === 'settings' && (
              <SettingsView
                theme={theme}
                onChangeTheme={setTheme}
                onNotify={handleNotify}
              />
            )}
          </div>
        </main>
      </div>

      {/* Notificaciones Toast Flotantes (esquina inferior derecha) */}
      <ToastContainer toasts={toasts} onDismiss={handleDismissToast} />
    </div>
  );
}
