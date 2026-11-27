import { useState, useRef, useEffect, useCallback } from 'react';
import {
  FileText,
  Eye,
  FilePenLine,
  Crop,
  FileOutput,
  ScanText,
  Trash2,
  Plus,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  RotateCw,
  PanelLeft,
  ArrowLeft,
  Clock,
  Download,
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { FileDropzone, formatFileSize } from '../../components/FileDropzone';
import { PageThumbnailsDrawer } from '../../components/PageThumbnailsDrawer';
import { RecentPdfRecord } from '../../services/recentPdfsStore';
import { ToolId } from '../../components/Sidebar';
import { triggerBlobDownload } from '../../services/pdfApi';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface HomePdfViewProps {
  recentFiles: RecentPdfRecord[];
  activeViewerFile: File | null;
  onSetViewerFile: (file: File | null) => void;
  onAddRecentFiles: (files: File[]) => Promise<void>;
  onRemoveRecentFile: (id: string) => Promise<void>;
  onClearRecentFiles: () => Promise<void>;
  onSendToTool: (tool: Exclude<ToolId, 'home' | 'settings'>, file: File) => void;
}

function formatRelativeTime(timestamp: number): string {
  const diffSec = Math.floor((Date.now() - timestamp) / 1000);
  if (diffSec < 60) return 'Hace unos segundos';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Hace ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `Hace ${diffHours} h`;
  const diffDays = Math.floor(diffHours / 24);
  return `Hace ${diffDays} d`;
}

interface ContinuousPdfPageProps {
  pdfDoc: pdfjsLib.PDFDocumentProxy;
  pageNumber: number;
  zoomScale: number;
  rotation: number;
  scrollRoot: HTMLDivElement | null;
  registerPageRef: (pageNum: number, el: HTMLDivElement | null) => void;
}

function ContinuousPdfPage({
  pdfDoc,
  pageNumber,
  zoomScale,
  rotation,
  scrollRoot,
  registerPageRef,
}: ContinuousPdfPageProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [dimensions, setDimensions] = useState<{ width: number; height: number }>({
    width: Math.round(595 * zoomScale),
    height: Math.round(842 * zoomScale),
  });
  const [isNearViewport, setIsNearViewport] = useState<boolean>(pageNumber <= 3);
  const [isRendered, setIsRendered] = useState<boolean>(false);

  // Registrar el contenedor de la página para saltos con scrollIntoView y detección de página activa
  const setWrapperElement = useCallback(
    (el: HTMLDivElement | null) => {
      wrapperRef.current = el;
      registerPageRef(pageNumber, el);
    },
    [pageNumber, registerPageRef]
  );

  // Observar cercanía al área visible del contenedor de scroll para renderizar fluidamente
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setIsNearViewport(true);
          }
        }
      },
      {
        root: scrollRoot,
        rootMargin: '900px 0px 900px 0px',
        threshold: 0.01,
      }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [scrollRoot]);

  // Cuando cambia el zoom, la rotación o el documento, marcamos para re-renderizar si está visible
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;
        const vp = page.getViewport({ scale: zoomScale, rotation });
        setDimensions({
          width: Math.round(vp.width),
          height: Math.round(vp.height),
        });
      } catch {
        // ignore
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pdfDoc, pageNumber, zoomScale, rotation]);

  // Renderizar el canvas de la página cuando entra en la zona cercana al viewport
  useEffect(() => {
    if (!isNearViewport || !canvasRef.current) return;

    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;

    (async () => {
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled || !canvasRef.current) return;

        const viewport = page.getViewport({ scale: zoomScale, rotation });
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        canvas.width = viewport.width;
        canvas.height = viewport.height;
        setDimensions({
          width: Math.round(viewport.width),
          height: Math.round(viewport.height),
        });

        renderTask = page.render({ canvasContext: ctx, viewport });
        await renderTask.promise;
        if (!cancelled) {
          setIsRendered(true);
        }
      } catch {
        // ignore
      }
    })();

    return () => {
      cancelled = true;
      if (renderTask) {
        try {
          renderTask.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, [pdfDoc, pageNumber, zoomScale, rotation, isNearViewport]);

  return (
    <div
      ref={setWrapperElement}
      data-page-number={pageNumber}
      style={{
        width: `${dimensions.width}px`,
        minHeight: `${dimensions.height}px`,
      }}
      className="relative shadow-xl rounded-sm bg-white transition-shadow"
    >
      <canvas ref={canvasRef} className="block" />
      {!isRendered && (
        <div
          style={{
            width: `${dimensions.width}px`,
            height: `${dimensions.height}px`,
          }}
          className="absolute inset-0 flex items-center justify-center bg-white text-zinc-400 text-xs"
        >
          Página {pageNumber}...
        </div>
      )}
      <span className="absolute bottom-2 right-2.5 px-2 py-0.5 rounded bg-zinc-900/65 text-white text-[10px] font-medium backdrop-blur-sm select-none pointer-events-none">
        {pageNumber}
      </span>
    </div>
  );
}

export function HomePdfView({
  recentFiles,
  activeViewerFile,
  onSetViewerFile,
  onAddRecentFiles,
  onRemoveRecentFile,
  onClearRecentFiles,
  onSendToTool,
}: HomePdfViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Estados del visualizador continuo de PDF
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageInputText, setPageInputText] = useState('1');
  const [zoomScale, setZoomScale] = useState(1.2);
  const [rotation, setRotation] = useState(0);
  const [showThumbnails, setShowThumbnails] = useState(false);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const pageElementsRef = useRef<Map<number, HTMLDivElement>>(new Map());
  const isProgrammaticScrollRef = useRef<boolean>(false);

  const registerPageRef = useCallback(
    (pageNum: number, el: HTMLDivElement | null) => {
      if (el) {
        pageElementsRef.current.set(pageNum, el);
      } else {
        pageElementsRef.current.delete(pageNum);
      }
    },
    []
  );

  // Cargar el PDF cuando el usuario abre un documento en el visualizador
  useEffect(() => {
    if (!activeViewerFile) {
      setPdfDoc(null);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const buffer = await activeViewerFile.arrayBuffer();
        const loadingTask = pdfjsLib.getDocument({ data: buffer });
        const pdf = await loadingTask.promise;
        if (cancelled) return;
        pageElementsRef.current.clear();
        setPdfDoc(pdf);
        setNumPages(pdf.numPages);
        setCurrentPage(1);
        setPageInputText('1');
        setRotation(0);
        if (scrollContainerRef.current) {
          scrollContainerRef.current.scrollTop = 0;
        }
      } catch {
        // ignore
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeViewerFile]);

  // Sincronizar el texto del input cuando cambia currentPage
  useEffect(() => {
    setPageInputText(String(currentPage));
  }, [currentPage]);

  // Función para desplazarse suavemente a una página específica (desde botones, input o panel de miniaturas)
  const scrollToPage = useCallback(
    (targetPage: number) => {
      const clamped = Math.max(1, Math.min(numPages, targetPage));
      setCurrentPage(clamped);

      const pageEl = pageElementsRef.current.get(clamped);
      const container = scrollContainerRef.current;
      if (pageEl && container) {
        isProgrammaticScrollRef.current = true;
        const targetTop = pageEl.offsetTop - 16;
        container.scrollTo({
          top: Math.max(0, targetTop),
          behavior: 'smooth',
        });
        window.setTimeout(() => {
          isProgrammaticScrollRef.current = false;
        }, 420);
      }
    },
    [numPages]
  );

  // Detectar automáticamente qué página está en pantalla mientras el usuario mueve la rueda del mouse
  const handleContainerScroll = useCallback(() => {
    if (isProgrammaticScrollRef.current) return;
    const container = scrollContainerRef.current;
    if (!container) return;

    const viewportCenterY = container.scrollTop + container.clientHeight * 0.35;
    let closestPage = 1;
    let minDistance = Number.POSITIVE_INFINITY;

    pageElementsRef.current.forEach((el, pageNum) => {
      const pageTop = el.offsetTop;
      const pageBottom = pageTop + el.offsetHeight;
      if (viewportCenterY >= pageTop && viewportCenterY <= pageBottom) {
        closestPage = pageNum;
        minDistance = 0;
      } else {
        const dist = Math.min(
          Math.abs(viewportCenterY - pageTop),
          Math.abs(viewportCenterY - pageBottom)
        );
        if (dist < minDistance) {
          minDistance = dist;
          closestPage = pageNum;
        }
      }
    });

    setCurrentPage((prev) => (prev !== closestPage ? closestPage : prev));
  }, []);

  // Atajos de teclado dentro del visualizador (Flechas izquierda/derecha para saltar páginas, Escape para volver)
  useEffect(() => {
    if (!activeViewerFile) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);
      if (isInput) return;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        scrollToPage(currentPage - 1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        scrollToPage(currentPage + 1);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onSetViewerFile(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeViewerFile, currentPage, scrollToPage, onSetViewerFile]);

  const handleOpenNewFiles = async (files: File[]) => {
    if (files.length === 0) return;
    await onAddRecentFiles(files);
    if (files.length === 1) {
      onSetViewerFile(files[0]);
    }
  };

  // ============================================================================
  // MODO VISUALIZADOR CONTINUO DE PDF
  // ============================================================================
  if (activeViewerFile) {
    const pagesArray = Array.from({ length: numPages }, (_, idx) => idx + 1);

    return (
      <div className="space-y-3">
        {/* Barra superior de control del Visualizador */}
        <div className="p-2.5 px-3.5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-sm flex flex-wrap items-center justify-between gap-2">
          {/* Botón volver a la galería de recientes + Botón panel de páginas + Nombre del documento */}
          <div className="flex items-center gap-2 min-w-0">
            <button
              onClick={() => onSetViewerFile(null)}
              className="px-2.5 py-1.5 rounded-xl text-xs font-medium bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 transition flex items-center gap-1.5 shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Recientes</span>
            </button>

            <button
              onClick={() => setShowThumbnails((v) => !v)}
              title="Mostrar/ocultar panel lateral de páginas"
              className={`px-2.5 py-1.5 rounded-xl text-xs font-medium transition flex items-center gap-1.5 shrink-0 ${
                showThumbnails
                  ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                  : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700'
              }`}
            >
              <PanelLeft className="w-3.5 h-3.5" />
              <span>Páginas</span>
            </button>

            <div className="h-4 w-px bg-zinc-200 dark:bg-zinc-800 mx-0.5 hidden sm:block" />

            <div className="min-w-0 hidden sm:block">
              <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate max-w-[200px]">
                {activeViewerFile.name}
              </p>
              <p className="text-[10px] text-zinc-500">
                {numPages} {numPages === 1 ? 'página' : 'páginas'} •{' '}
                {formatFileSize(activeViewerFile.size)}
              </p>
            </div>
          </div>

          {/* Controles centrales: Paginación directa + Zoom + Rotación */}
          <div className="flex items-center gap-1.5">
            <div className="flex items-center gap-1 bg-zinc-100 dark:bg-zinc-800/90 p-1 rounded-xl">
              <button
                onClick={() => scrollToPage(currentPage - 1)}
                disabled={currentPage <= 1}
                className="p-1 rounded-lg hover:bg-white dark:hover:bg-zinc-700 disabled:opacity-30 transition"
                title="Ir a página anterior"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>

              <div className="flex items-center gap-1 px-1 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                <input
                  type="text"
                  value={pageInputText}
                  onChange={(e) => setPageInputText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      const parsed = parseInt(pageInputText, 10);
                      if (!Number.isNaN(parsed)) {
                        scrollToPage(parsed);
                      } else {
                        setPageInputText(String(currentPage));
                      }
                    }
                  }}
                  onBlur={() => {
                    const parsed = parseInt(pageInputText, 10);
                    if (!Number.isNaN(parsed)) {
                      scrollToPage(parsed);
                    } else {
                      setPageInputText(String(currentPage));
                    }
                  }}
                  title="Escribe un número de página y presiona Enter"
                  className="w-9 text-center py-0.5 rounded bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-500"
                />
                <span className="text-zinc-400">/ {numPages}</span>
              </div>

              <button
                onClick={() => scrollToPage(currentPage + 1)}
                disabled={currentPage >= numPages}
                className="p-1 rounded-lg hover:bg-white dark:hover:bg-zinc-700 disabled:opacity-30 transition"
                title="Ir a página siguiente"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-1 bg-zinc-100 dark:bg-zinc-800/90 p-1 rounded-xl">
              <button
                onClick={() =>
                  setZoomScale((s) => Math.max(0.6, Number((s - 0.15).toFixed(2))))
                }
                className="p-1 rounded-lg hover:bg-white dark:hover:bg-zinc-700 transition"
                title="Alejar"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-[11px] font-medium px-1.5 text-zinc-700 dark:text-zinc-300">
                {Math.round(zoomScale * 100)}%
              </span>
              <button
                onClick={() =>
                  setZoomScale((s) => Math.min(2.5, Number((s + 0.15).toFixed(2))))
                }
                className="p-1 rounded-lg hover:bg-white dark:hover:bg-zinc-700 transition"
                title="Acercar"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              onClick={() => setRotation((r) => (r + 90) % 360)}
              title="Rotar todas las páginas 90°"
              className="p-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 transition"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Acciones directas para enviar este PDF a cualquier herramienta */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => onSendToTool('edit', activeViewerFile)}
              title="Abrir en Editar PDF"
              className="px-2.5 py-1.5 rounded-xl text-xs font-medium bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 hover:opacity-90 transition flex items-center gap-1.5"
            >
              <FilePenLine className="w-3.5 h-3.5" />
              <span>Editar</span>
            </button>

            <button
              onClick={() => onSendToTool('crop', activeViewerFile)}
              title="Abrir en Recortar PDF"
              className="px-2.5 py-1.5 rounded-xl text-xs font-medium bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 transition flex items-center gap-1"
            >
              <Crop className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Recortar</span>
            </button>

            <button
              onClick={() => onSendToTool('to-word', activeViewerFile)}
              title="Convertir este PDF a Word"
              className="px-2.5 py-1.5 rounded-xl text-xs font-medium bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 transition flex items-center gap-1"
            >
              <FileOutput className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Word</span>
            </button>

            <button
              onClick={() => onSendToTool('ocr', activeViewerFile)}
              title="Extraer texto OCR de este PDF"
              className="px-2.5 py-1.5 rounded-xl text-xs font-medium bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 transition flex items-center gap-1"
            >
              <ScanText className="w-3.5 h-3.5" />
              <span className="hidden md:inline">OCR</span>
            </button>

            <button
              onClick={() =>
                triggerBlobDownload(activeViewerFile, activeViewerFile.name)
              }
              title="Descargar copia del PDF"
              className="p-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 transition"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Lienzo continuo desplazable con la rueda del mouse + Panel lateral colapsable de miniaturas */}
        <div className="rounded-2xl bg-zinc-200/70 dark:bg-zinc-900/90 border border-zinc-300/80 dark:border-zinc-800 flex overflow-hidden h-[calc(100vh-156px)] min-h-[400px]">
          {showThumbnails && (
            <PageThumbnailsDrawer
              pdfDoc={pdfDoc}
              currentPage={currentPage}
              onSelectPage={(page) => scrollToPage(page)}
              onClose={() => setShowThumbnails(false)}
            />
          )}

          <div
            ref={scrollContainerRef}
            onScroll={handleContainerScroll}
            className="flex-1 overflow-auto p-4 sm:p-6 flex flex-col items-center gap-5 scroll-smooth"
          >
            {pdfDoc &&
              pagesArray.map((pageNum) => (
                <ContinuousPdfPage
                  key={pageNum}
                  pdfDoc={pdfDoc}
                  pageNumber={pageNum}
                  zoomScale={zoomScale}
                  rotation={rotation}
                  scrollRoot={scrollContainerRef.current}
                  registerPageRef={registerPageRef}
                />
              ))}
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // MODO PANTALLA GENERAL (GALERÍA DE CARDS DE PDFS RECIENTES)
  // ============================================================================
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
            Inicio y Visualizador PDF
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Accede rápidamente a los documentos que abriste recientemente, léelos de corrido con la rueda del mouse o envíalos a cualquier herramienta con un clic.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => fileInputRef.current?.click()}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-900 transition flex items-center gap-1.5 shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Abrir PDF</span>
          </button>

          {recentFiles.length > 0 && (
            <button
              onClick={onClearRecentFiles}
              className="px-3 py-2 rounded-xl text-xs font-medium bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-400 transition"
            >
              Limpiar historial
            </button>
          )}
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            handleOpenNewFiles(Array.from(e.target.files));
          }
          e.target.value = '';
        }}
        className="hidden"
      />

      {recentFiles.length === 0 ? (
        <FileDropzone
          multiple
          onFilesSelected={handleOpenNewFiles}
          title="Abre o arrastra aquí cualquier PDF para visualizarlo"
          subtitle="Los documentos que abras en el visualizador o en las demás herramientas quedarán guardados aquí en tarjetas de acceso rápido"
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {recentFiles.map((item) => (
            <div
              key={item.id}
              className="group rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 shadow-sm transition-all flex flex-col justify-between overflow-hidden"
            >
              {/* Cabecera de la Card: Tiempo relativo + Botón quitar */}
              <div className="p-2.5 px-3 border-b border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between bg-zinc-50/60 dark:bg-zinc-950/40">
                <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                  <Clock className="w-3 h-3" />
                  <span>{formatRelativeTime(item.openedAt)}</span>
                </div>

                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemoveRecentFile(item.id);
                  }}
                  title="Quitar de recientes"
                  className="p-1 rounded-lg hover:bg-rose-500/10 text-zinc-400 hover:text-rose-500 transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Portada en miniatura del PDF (clic para abrir el visualizador) */}
              <div
                onClick={() => onSetViewerFile(item.file)}
                className="relative h-48 bg-zinc-100 dark:bg-zinc-950/80 flex items-center justify-center p-3 overflow-hidden cursor-pointer"
              >
                {item.thumbnailDataUrl ? (
                  <img
                    src={item.thumbnailDataUrl}
                    alt={item.name}
                    className="max-h-full max-w-full object-contain rounded shadow-md bg-white group-hover:scale-[1.03] transition-transform duration-200"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-2 text-zinc-400">
                    <FileText className="w-8 h-8" />
                    <span className="text-[11px]">Documento PDF</span>
                  </div>
                )}

                {/* Overlay sutil al pasar el cursor para indicar Visualizador */}
                <div className="absolute inset-0 bg-zinc-950/0 group-hover:bg-zinc-950/30 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                  <span className="px-3 py-1.5 rounded-xl bg-zinc-900/90 text-white text-xs font-medium flex items-center gap-1.5 shadow-lg backdrop-blur-sm">
                    <Eye className="w-3.5 h-3.5" />
                    <span>Visualizar PDF</span>
                  </span>
                </div>

                <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-zinc-900/80 text-white text-[10px] font-medium backdrop-blur-sm">
                  {item.pageCount} {item.pageCount === 1 ? 'página' : 'páginas'}
                </span>
              </div>

              {/* Pie de la Card: Nombre, tamaño y acciones rápidas */}
              <div className="p-3 space-y-2.5">
                <div>
                  <p
                    onClick={() => onSetViewerFile(item.file)}
                    className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate cursor-pointer hover:underline"
                    title={item.name}
                  >
                    {item.name}
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    {formatFileSize(item.size)}
                  </p>
                </div>

                {/* Botón principal Visualizar + Accesos rápidos a herramientas */}
                <div className="pt-1 border-t border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between gap-1">
                  <button
                    onClick={() => onSetViewerFile(item.file)}
                    className="flex-1 py-1.5 px-2.5 rounded-xl text-[11px] font-semibold bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 hover:opacity-90 transition flex items-center justify-center gap-1.5"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Visualizar</span>
                  </button>

                  <button
                    onClick={() => onSendToTool('edit', item.file)}
                    title="Editar texto de este PDF"
                    className="p-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 transition"
                  >
                    <FilePenLine className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => onSendToTool('crop', item.file)}
                    title="Recortar márgenes de este PDF"
                    className="p-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 transition"
                  >
                    <Crop className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => onSendToTool('to-word', item.file)}
                    title="Convertir a Word (.docx)"
                    className="p-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 transition"
                  >
                    <FileOutput className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => onSendToTool('ocr', item.file)}
                    title="Reconocimiento de texto OCR"
                    className="p-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 transition"
                  >
                    <ScanText className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}

          {/* Card final para abrir otro archivo PDF */}
          <button
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[280px] rounded-2xl border-2 border-dashed border-zinc-300 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-700 bg-zinc-50/40 dark:bg-zinc-900/30 hover:bg-zinc-100/60 dark:hover:bg-zinc-900/60 transition flex flex-col items-center justify-center gap-2 text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 p-6"
          >
            <div className="w-10 h-10 rounded-xl bg-zinc-200/70 dark:bg-zinc-800 flex items-center justify-center">
              <Plus className="w-5 h-5" />
            </div>
            <span className="text-xs font-medium">Abrir otro PDF</span>
          </button>
        </div>
      )}
    </div>
  );
}
