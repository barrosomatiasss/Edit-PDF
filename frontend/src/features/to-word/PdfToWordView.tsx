import { useState, useEffect, useRef } from 'react';
import {
  FileOutput,
  FileText,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Table,
  Image,
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { FileDropzone, formatFileSize } from '../../components/FileDropzone';
import { pdfApi, triggerBlobDownload } from '../../services/pdfApi';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

type RangeMode = 'all' | 'current' | 'custom';

export function PdfToWordView() {
  const [file, setFile] = useState<File | null>(null);
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [totalPages, setTotalPages] = useState(1);
  const [pageNumber, setPageNumber] = useState(1);

  const [preserveTables, setPreserveTables] = useState(true);
  const [extractImages, setExtractImages] = useState(true);
  const [rangeMode, setRangeMode] = useState<RangeMode>('all');
  const [customRange, setCustomRange] = useState('1-5');
  const [outputName, setOutputName] = useState('documento.docx');

  const [isConverting, setIsConverting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const viewerContainerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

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
          setErrorMessage('No se pudo cargar la vista previa del PDF.');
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
    setStatusMessage(null);
    setErrorMessage(null);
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

      const cleanName = outputName.trim().toLowerCase().endsWith('.docx')
        ? outputName.trim()
        : `${outputName.trim() || 'documento'}.docx`;

      triggerBlobDownload(docxBlob, cleanName);
      setStatusMessage(
        `Conversión completada con éxito. Se descargó "${cleanName}".`
      );
    } catch (err: unknown) {
      clearInterval(timer);
      setProgress(0);
      const msg =
        err instanceof Error
          ? err.message
          : 'Error de conexión con el motor Python.';
      setErrorMessage(
        `No se pudo convertir a Word (${msg}). Verifica que el contenedor Docker esté activo.`
      );
    } finally {
      setIsConverting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
          PDF a Word
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
          Convierte tu documento PDF en un archivo editable de Microsoft Word (.docx) reconstruyendo automáticamente sus párrafos, tablas, columnas e imágenes.
        </p>
      </div>

      {!file ? (
        <FileDropzone
          onFilesSelected={(files) => {
            setFile(files[0]);
            setProgress(0);
            setStatusMessage(null);
            setErrorMessage(null);
          }}
          title="Selecciona o arrastra el archivo PDF para convertir a Word (.docx)"
          subtitle="Mantiene la estructura de tablas, formato de texto e imágenes del documento original"
        />
      ) : (
        <div className="space-y-3">
          {/* Barra superior unificada tipo Studio */}
          <div className="p-2.5 px-3.5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-sm flex flex-wrap items-center justify-between gap-3">
            {/* Archivo y salida */}
            <div className="flex items-center gap-2.5 min-w-0">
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
                    className="px-2 py-0.5 rounded-md bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs font-semibold text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-500 w-44"
                  />
                </div>
                <p className="text-[11px] text-zinc-500 mt-0.5">
                  Origen: {formatFileSize(file.size)} • {totalPages} pág.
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
                onClick={() => {
                  setFile(null);
                  setProgress(0);
                  setStatusMessage(null);
                  setErrorMessage(null);
                }}
                className="px-2.5 py-1.5 rounded-xl text-xs font-medium bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 transition flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Cambiar</span>
              </button>

              <button
                onClick={handleConvert}
                disabled={isConverting}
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

          {statusMessage && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{statusMessage}</span>
            </div>
          )}

          {errorMessage && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Visor Central del Documento a Convertir */}
          <div
            ref={viewerContainerRef}
            className="relative w-full overflow-auto rounded-2xl border border-zinc-200 dark:border-zinc-800/90 bg-zinc-200/60 dark:bg-zinc-900/60 p-6 flex justify-center items-start min-h-[600px] max-h-[calc(100vh-215px)]"
          >
            <div className="relative inline-block shadow-2xl rounded-sm overflow-hidden bg-white">
              <canvas ref={canvasRef} className="block" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
