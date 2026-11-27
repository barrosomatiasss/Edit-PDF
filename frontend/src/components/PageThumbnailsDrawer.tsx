import { useEffect, useState } from 'react';
import { X, FileText } from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';

interface PageThumbnailsDrawerProps {
  pdfDoc: pdfjsLib.PDFDocumentProxy | null;
  currentPage: number;
  onSelectPage: (page: number) => void;
  onClose: () => void;
  modifiedPages?: Set<number>;
}

export function PageThumbnailsDrawer({
  pdfDoc,
  currentPage,
  onSelectPage,
  onClose,
  modifiedPages,
}: PageThumbnailsDrawerProps) {
  const [thumbnails, setThumbnails] = useState<Record<number, string>>({});

  useEffect(() => {
    if (!pdfDoc) {
      setThumbnails({});
      return;
    }

    let cancelled = false;
    const total = pdfDoc.numPages;

    const renderThumbnailsSequentially = async () => {
      // Renderizar primero un lote rápido alrededor de la página actual y luego el resto
      const pagesOrder: number[] = [];
      for (let i = 1; i <= total; i++) {
        pagesOrder.push(i);
      }

      for (const pNum of pagesOrder) {
        if (cancelled) return;
        try {
          const page = await pdfDoc.getPage(pNum);
          const unscaled = page.getViewport({ scale: 1.0 });
          const scale = 130 / unscaled.width;
          const vp = page.getViewport({ scale });

          const canvas = document.createElement('canvas');
          canvas.width = vp.width;
          canvas.height = vp.height;
          const ctx = canvas.getContext('2d');
          if (!ctx) continue;

          await page.render({ canvasContext: ctx, viewport: vp }).promise;
          if (!cancelled) {
            const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
            setThumbnails((prev) => ({ ...prev, [pNum]: dataUrl }));
          }
        } catch {
          // Continuar con la siguiente miniatura
        }
      }
    };

    renderThumbnailsSequentially();
    return () => {
      cancelled = true;
    };
  }, [pdfDoc]);

  if (!pdfDoc) return null;

  const pages = Array.from({ length: pdfDoc.numPages }, (_, i) => i + 1);

  return (
    <div className="w-44 shrink-0 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-sm flex flex-col overflow-hidden max-h-[calc(100vh-232px)]">
      <div className="p-2.5 px-3 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between bg-zinc-50/60 dark:bg-zinc-950/40">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          Páginas ({pdfDoc.numPages})
        </span>
        <button
          onClick={onClose}
          className="p-1 rounded-md text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 hover:bg-zinc-200/50 dark:hover:bg-zinc-800 transition"
          title="Ocultar miniaturas"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5">
        {pages.map((pNum) => {
          const isCurrent = pNum === currentPage;
          const hasMod = modifiedPages?.has(pNum);
          const thumbUrl = thumbnails[pNum];

          return (
            <button
              key={pNum}
              onClick={() => onSelectPage(pNum)}
              className={`group w-full p-2 rounded-xl border transition flex flex-col items-center gap-1.5 ${
                isCurrent
                  ? 'bg-zinc-900/5 dark:bg-zinc-800/90 border-zinc-900 dark:border-zinc-400 ring-1 ring-zinc-900/20 dark:ring-zinc-400/30'
                  : 'bg-zinc-50/70 dark:bg-zinc-950/50 border-zinc-200/80 dark:border-zinc-800/80 hover:border-zinc-400 dark:hover:border-zinc-700'
              }`}
            >
              <div className="relative w-full h-28 rounded-md bg-zinc-200/60 dark:bg-zinc-900 flex items-center justify-center overflow-hidden">
                {thumbUrl ? (
                  <img
                    src={thumbUrl}
                    alt={`Página ${pNum}`}
                    className="max-h-full max-w-full object-contain rounded shadow-sm bg-white"
                  />
                ) : (
                  <FileText className="w-5 h-5 text-zinc-400 animate-pulse" />
                )}

                {hasMod && (
                  <span
                    className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-amber-400 ring-2 ring-zinc-900"
                    title="Página con ediciones pendientes"
                  />
                )}
              </div>

              <span
                className={`text-[11px] font-medium ${
                  isCurrent
                    ? 'text-zinc-900 dark:text-white font-semibold'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                Página {pNum}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
