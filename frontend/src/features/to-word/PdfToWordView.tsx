import { useState, useEffect, useRef } from 'react';
import {
  FileOutput,
  FileText,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Table,
  Image,
  LayoutGrid,
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { FileDropzone, formatFileSize } from '../../components/FileDropzone';
import { PageThumbnailsDrawer } from '../../components/PageThumbnailsDrawer';
import { SharedFilePrompt } from '../../components/SharedFilePrompt';
import { SharedWorkspaceProps } from '../../App';
import { pdfApi, triggerBlobDownload } from '../../services/pdfApi';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

type RangeMode = 'all' | 'current' | 'custom';

export function PdfToWordView({
  sharedFile,
  showSharedPrompt,
  directLaunchFile,
  onConsumeDirectLaunch,
  onUpdateSharedFile,
  onDismissSharedPrompt,
  onNotify,
}: SharedWorkspaceProps) {
  const [file, setFile] = useState<File | null>(null);

  useEffect(() => {
    if (directLaunchFile) {
      setFile(directLaunchFile);
      onConsumeDirectLaunch?.();
    }
  }, [directLaunchFile, onConsumeDirectLaunch]);

  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [totalPages, setTotalPages] = useState(1);
  const [pageNumber, setPageNumber] = useState(1);
  const [showThumbnails, setShowThumbnails] = useState(false);

  const [preserveTables, setPreserveTables] = useState(true);
  const [extractImages, setExtractImages] = useState(true);
  const [rangeMode, setRangeMode] = useState<RangeMode>('all');
  const [customRange, setCustomRange] = useState('1-5');
  const [outputName, setOutputName] = useState('documento.docx');

  const [isConverting, setIsConverting] = useState(false);
  const [progress, setProgress] = useState(0);

  const viewerContainerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const selectFile = (newFile: File | null) => {
    setFile(newFile);
    setProgress(0);
    if (newFile) {
      onUpdateSharedFile(newFile);
    }
  };

  // Cargar PDF con PDF.js
  useEffect(() => {
    if (!file) {
      setPdfDoc(null);
      setTotalPages(1);
      setPageNumber(1);
      return;
    }

    const defaultDocx = file.name.replace(/\.pdf$/i, '') + '.docx';
    setOutputName(defaultDocx);

    let cancelled = false;
    const loadPdf = async () => {
      try {
        const arrayBuffer = await file.arrayBuffer();
        const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
        const loadedDoc = await loadingTask.promise;
        if (!cancelled) {
          setPdfDoc(loadedDoc);
          setTotalPages(loadedDoc.numPages);
          setPageNumber(1);
          setCustomRange(`1-${Math.min(5, loadedDoc.numPages)}`);
        }
      } catch {
        if (!cancelled) {
          onNotify('error', 'No se pudo cargar la vista previa del PDF.');
        }
      }
    };

    loadPdf();
    return () => {
      cancelled = true;
    };
  }, [file]);

  // Renderizar página actual en el canvas
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;
    let renderTask: pdfjsLib.RenderTask | null = null;

    const renderPage = async () => {
      try {
        const page = await pdfDoc.getPage(pageNumber);
        const unscaledVp = page.getViewport({ scale: 1.0 });

        const containerWidth =
          viewerContainerRef.current?.clientWidth || 820;
        const targetBaseWidth = Math.max(
          380,
          Math.min(680, containerWidth - 64)
        );
        const fitScale = Math.min(1.35, targetBaseWidth / unscaledVp.width);

        const viewport = page.getViewport({ scale: fitScale });
        const canvas = canvasRef.current!;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        canvas.width = viewport.width;
        canvas.height = viewport.height;

        renderTask = page.render({ canvasContext: ctx, viewport });
        await renderTask.promise;
      } catch {
        // Cancelación normal
      }
    };

    renderPage();
    return () => {
      if (renderTask) {
        renderTask.cancel();
      }
    };
  }, [pdfDoc, pageNumber]);

  const handleConvert = async () => {
    if (!file) return;
    setIsConverting(true);
    setProgress(20);

    const timer = setInterval(() => {
      setProgress((p) => (p < 88 ? p + 12 : p));
    }, 350);

    const effectiveRange =
      rangeMode === 'all'
        ? 'all'
        : rangeMode === 'current'
        ? String(pageNumber)
        : customRange.trim() || 'all';

    try {
      const docxBlob = await pdfApi.convertToWord(file, {
        preserveTables,
        extractImages,
        pageRange: effectiveRange,
      });

      clearInterval(timer);
      setProgress(100);

      const finalName = outputName.trim()
        ? outputName.trim().endsWith('.docx')
          ? outputName.trim()
          : `${outputName.trim()}.docx`
        : file.name.replace(/\.pdf$/i, '') + '.docx';

      triggerBlobDownload(docxBlob, finalName);

      onNotify(
        'success',
        `Documento Word generado (${
          effectiveRange === 'all'
            ? `todas las ${totalPages} páginas`
            : `páginas ${effectiveRange}`
        }) y descargado como "${finalName}".`
      );
    } catch (err: unknown) {
      clearInterval(timer);
      setProgress(0);
      const msg =
        err instanceof Error
          ? err.message
          : 'Error al conectar con el motor Python.';
      onNotify(
        'error',
        `No se pudo convertir a Word (${msg}). Verifica que el contenedor Docker esté activo.`
      );
    } finally {
      setIsConverting(false);
    }
  };

  // Atajos de teclado: Ctrl+S (Convertir a Word), Flechas (Paginación)
  useEffect(() => {
    if (!file) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const isInputFocused = tag === 'INPUT' || tag === 'TEXTAREA';

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (!isConverting) {
          handleConvert();
        }
        return;
      }

      if (!isInputFocused) {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          setPageNumber((p) => Math.max(1, p - 1));
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          setPageNumber((p) => Math.min(totalPages, p + 1));
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [file, isConverting, totalPages, preserveTables, extractImages, rangeMode, customRange, pageNumber, outputName]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
          PDF a Word
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
          Convierte tus documentos PDF a formato editable Microsoft Word (.docx) conservando párrafos, tablas, columnas e imágenes.
        </p>
      </div>

      {!file ? (
        <div className="space-y-3">
          <SharedFilePrompt
            sharedFile={sharedFile}
            visible={showSharedPrompt}
            onUseFile={(f) => selectFile(f)}
            onDismiss={onDismissSharedPrompt}
          />
          <FileDropzone
            onFilesSelected={(files) => selectFile(files[0])}
            title="Selecciona o arrastra el archivo PDF para convertir a Word"
            subtitle="Reconstrucción de estructura editable .docx con soporte para tablas e imágenes"
          />
        </div>
      ) : (
        <div className="space-y-3">
          {/* Barra superior unificada tipo Studio */}
          <div className="p-2.5 px-3.5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-sm flex flex-wrap items-center justify-between gap-2">
            {/* Archivo y salida + botón Miniaturas */}
            <div className="flex items-center gap-2 min-w-0">
              <button
                onClick={() => setShowThumbnails((v) => !v)}
                className={`p-2 rounded-xl border transition flex items-center gap-1.5 text-xs font-medium ${
                  showThumbnails
                    ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 dark:border-zinc-100'
                    : 'bg-zinc-50 dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                }`}
                title="Mostrar / ocultar miniaturas de páginas"
              >
                <LayoutGrid className="w-4 h-4" />
                <span className="hidden lg:inline">Páginas</span>
              </button>

              <div className="w-8 h-8 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={outputName}
                    onChange={(e) => setOutputName(e.target.value)}
                    title="Nombre del archivo Word (.docx) a exportar"
                    className="px-2 py-0.5 rounded-md bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs font-semibold text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-500 w-36"
                  />
                </div>
                <p className="text-[11px] text-zinc-500 mt-0.5 truncate">
                  {formatFileSize(file.size)} • {totalPages} pág.
                </p>
              </div>
            </div>

            {/* Controles centrales: Paginación, Rango de páginas, Tablas e Imágenes */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Paginación */}
              <div className="flex items-center gap-1 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl px-2 py-1">
                <button
                  onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
                  disabled={pageNumber <= 1}
                  className="p-1 rounded-md hover:bg-zinc-200/60 dark:hover:bg-zinc-800 disabled:opacity-30 transition"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="px-2 text-xs font-medium text-zinc-800 dark:text-zinc-200 select-none">
                  {pageNumber} / {totalPages}
                </span>
                <button
                  onClick={() =>
                    setPageNumber((p) => Math.min(totalPages, p + 1))
                  }
                  disabled={pageNumber >= totalPages}
                  className="p-1 rounded-md hover:bg-zinc-200/60 dark:hover:bg-zinc-800 disabled:opacity-30 transition"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Alcance de páginas */}
              <div className="inline-flex items-center rounded-xl p-0.5 bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
                <button
                  onClick={() => setRangeMode('all')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                    rangeMode === 'all'
                      ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                      : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                >
                  Todas ({totalPages})
                </button>
                <button
                  onClick={() => setRangeMode('current')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                    rangeMode === 'current'
                      ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                      : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                >
                  Pág. {pageNumber}
                </button>
                <button
                  onClick={() => setRangeMode('custom')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                    rangeMode === 'custom'
                      ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                      : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                >
                  Rango
                </button>
              </div>

              {rangeMode === 'custom' && (
                <input
                  type="text"
                  value={customRange}
                  onChange={(e) => setCustomRange(e.target.value)}
                  placeholder="Ej: 1-5, 8"
                  className="w-24 px-2.5 py-1 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none"
                />
              )}

              {/* Opciones de reconstrucción: Tablas e Imágenes */}
              <button
                onClick={() => setPreserveTables((v) => !v)}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-medium border transition flex items-center gap-1.5 ${
                  preserveTables
                    ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-zinc-800 dark:text-white dark:border-zinc-700'
                    : 'bg-zinc-50 dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 text-zinc-500'
                }`}
                title="Detectar y reconstruir tablas nativas de Word"
              >
                <Table className="w-3.5 h-3.5" />
                <span>Tablas</span>
              </button>

              <button
                onClick={() => setExtractImages((v) => !v)}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-medium border transition flex items-center gap-1.5 ${
                  extractImages
                    ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-zinc-800 dark:text-white dark:border-zinc-700'
                    : 'bg-zinc-50 dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 text-zinc-500'
                }`}
                title="Incrustar las imágenes originales en el documento Word"
              >
                <Image className="w-3.5 h-3.5" />
                <span>Imágenes</span>
              </button>
            </div>

            {/* Acciones derechas */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => selectFile(null)}
                className="px-2.5 py-1.5 rounded-xl text-xs font-medium bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 transition flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Cambiar</span>
              </button>

              <button
                onClick={handleConvert}
                disabled={isConverting}
                title="Convertir y descargar documento Word (Ctrl+S)"
                className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-900 disabled:opacity-40 transition flex items-center gap-1.5 shadow-sm"
              >
                <FileOutput className="w-3.5 h-3.5" />
                {isConverting ? 'Convirtiendo a Word...' : 'Exportar .docx'}
              </button>
            </div>
          </div>

          {/* Barra de progreso fluida durante la conversión */}
          {isConverting && (
            <div className="p-3 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-zinc-600 dark:text-zinc-300 font-medium">
                  Reconstruyendo párrafos, tablas y diseño en formato Word (.docx)...
                </span>
                <span className="font-mono text-zinc-500">{progress}%</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                <div
                  style={{ width: `${progress}%` }}
                  className="h-full bg-zinc-900 dark:bg-zinc-100 transition-all duration-300"
                />
              </div>
            </div>
          )}

          {/* Área de Trabajo: Panel opcional de Miniaturas + Visor Central */}
          <div className="flex gap-3 items-start">
            {showThumbnails && (
              <PageThumbnailsDrawer
                pdfDoc={pdfDoc}
                currentPage={pageNumber}
                onSelectPage={(p) => setPageNumber(p)}
                onClose={() => setShowThumbnails(false)}
              />
            )}

            <div
              ref={viewerContainerRef}
              className="relative flex-1 overflow-auto rounded-2xl border border-zinc-200 dark:border-zinc-800/90 bg-zinc-200/60 dark:bg-zinc-900/60 p-6 flex justify-center items-start h-[calc(100vh-232px)] min-h-[380px]"
            >
              <div className="relative inline-block shadow-2xl rounded-sm overflow-hidden bg-white">
                <canvas ref={canvasRef} className="block" />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
