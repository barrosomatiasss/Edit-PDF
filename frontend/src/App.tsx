import { useState, useEffect } from 'react';
import { Sidebar, ToolId } from './components/Sidebar';
import { EditPdfView } from './features/edit/EditPdfView';
import { MergePdfView } from './features/merge/MergePdfView';
import { CropPdfView } from './features/crop/CropPdfView';
import { PdfToWordView } from './features/to-word/PdfToWordView';
import { OcrPdfView } from './features/ocr/OcrPdfView';
import { SettingsView } from './features/settings/SettingsView';

export default function App() {
  const [activeTool, setActiveTool] = useState<ToolId>('edit');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('editpdf_theme');
    return saved === 'light' || saved === 'dark' ? saved : 'dark';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('editpdf_theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100 transition-colors">
      <Sidebar
        activeTool={activeTool}
        onSelectTool={setActiveTool}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      <main className="flex-1 overflow-y-auto p-8 bg-zinc-50 dark:bg-zinc-950 transition-colors">
        <div className="max-w-5xl mx-auto">
          {activeTool === 'edit' && <EditPdfView />}
          {activeTool === 'merge' && <MergePdfView />}
          {activeTool === 'crop' && <CropPdfView />}
          {activeTool === 'to-word' && <PdfToWordView />}
          {activeTool === 'ocr' && <OcrPdfView />}
          {activeTool === 'settings' && (
            <SettingsView theme={theme} onChangeTheme={setTheme} />
          )}
        </div>
      </main>
    </div>
  );
}
