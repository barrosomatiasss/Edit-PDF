import { useState, useEffect, useRef } from 'react';
import {
  ScanText,
  FileText,
  RotateCcw,
  Copy,
  Check,
  Download,
  ChevronLeft,
  ChevronRight,
  FileDown,
  LayoutGrid,
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { FileDropzone, formatFileSize } from '../../components/FileDropzone';
import { PageThumbnailsDrawer } from '../../components/PageThumbnailsDrawer';
import { SharedFilePrompt } from '../../components/SharedFilePrompt';
import { SharedWorkspaceProps } from '../../App';
import {
  pdfApi,
  OcrResultResponse,
  triggerBlobDownload,
} from '../../services/pdfApi';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

type RangeMode = 'all' | 'current' | 'custom';

export function OcrPdfView({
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

  const [language, setLanguage] = useState(
    () => localStorage.getItem('editpdf_ocr_lang') || 'es'
  );
  const [deskew, setDeskew] = useState(true);
  const [enhanceContrast, setEnhanceContrast] = useState(true);
  const [rangeMode, setRangeMode] = useState<RangeMode>('all');
  const [customRange, setCustomRange] = useState('1-5');

  const [isProcessing, setIsProcessing] = useState(false);
  const [ocrResult, setOcrResult] = useState<OcrResultResponse | null>(null);
  const [editableText, setEditableText] = useState<string>('');
  const [viewScope, setViewScope] = useState<'all' | 'page'>('all');
  const [copied, setCopied] = useState(false);

  const viewerContainerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const selectFile = (newFile: File | null) => {
    setFile(newFile);
    setOcrResult(null);
    setEditableText('');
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
      setOcrResult(null);
      setEditableText('');
      return;
    }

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

  // Renderizar página activa en el canvas
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;
    let renderTask: pdfjsLib.RenderTask | null = null;

    const renderPage = async () => {
      try {
        const page = await pdfDoc.getPage(pageNumber);
        const unscaledVp = page.getViewport({ scale: 1.0 });

        const containerWidth =
          viewerContainerRef.current?.clientWidth || 720;
        const maxCardW = ocrResult
          ? Math.max(320, Math.min(520, containerWidth - 40))
          : Math.max(380, Math.min(680, containerWidth - 64));
        const fitScale = Math.min(1.35, maxCardW / unscaledVp.width);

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
  }, [pdfDoc, pageNumber, ocrResult]);

  // Actualizar texto mostrado según el alcance (Todo el documento vs Página actual)
  useEffect(() => {
    if (!ocrResult) return;
    if (viewScope === 'all') {
      setEditableText(ocrResult.fullText);
    } else {
      const pageEntry = ocrResult.pages.find(
        (p) => p.pageNumber === pageNumber
      );
      setEditableText(
        pageEntry
          ? pageEntry.text
          : `(La página ${pageNumber} no fue incluida en el rango de OCR procesado).`
      );
    }
  }, [ocrResult, viewScope, pageNumber]);

  const handleRunOcr = async () => {
    if (!file) return;
    setIsProcessing(true);

    const effectiveRange =
      rangeMode === 'all'
        ? 'all'
        : rangeMode === 'current'
        ? String(pageNumber)
        : customRange.trim() || 'all';

    try {
      const result = await pdfApi.runOcr(file, {
        language,
        pageRange: effectiveRange,
        deskew,
        enhanceContrast,
      });

      setOcrResult(result);
      setViewScope('all');
      setEditableText(result.fullText);

      onNotify(
        'success',
        `Reconocimiento completado: ${result.totalWords} palabras detectadas en ${result.totalPagesProcessed} página(s) (confianza media: ${result.averageConfidence}%).`
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Error al conectar con el motor Python.';
      onNotify(
        'error',
        `No se pudo completar el OCR (${msg}). Verifica que el contenedor Docker esté activo.`
      );
    } finally {
      setIsProcessing(false);
    }
  };

  // Atajos de teclado: Ctrl+S (Iniciar OCR o descargar texto si ya terminó), Flechas (Paginación)
  useEffect(() => {
    if (!file) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const isInputFocused = tag === 'INPUT' || tag === 'TEXTAREA';

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (ocrResult) {
          handleDownloadTxt();
        } else if (!isProcessing) {
          handleRunOcr();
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
  }, [file, ocrResult, isProcessing, totalPages, language, deskew, enhanceContrast, rangeMode, customRange, pageNumber, editableText]);

  const handleCopyText = async () => {
    if (!editableText) return;
    await navigator.clipboard.writeText(editableText);
    setCopied(true);
    onNotify('success', 'Texto copiado al portapapeles.');
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadTxt = () => {
    if (!editableText || !file) return;
    const blob = new Blob([editableText], {
      type: 'text/plain;charset=utf-8',
    });
    const baseName = file.name.replace(/\.pdf$/i, '');
    triggerBlobDownload(blob, `${baseName}_ocr.txt`);
    onNotify('success', `Archivo "${baseName}_ocr.txt" descargado.`);
  };

  const handleDownloadSearchablePdf = () => {
    if (!ocrResult?.searchablePdfBase64 || !file) return;
    const binStr = atob(ocrResult.searchablePdfBase64);
    const bytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) {
      bytes[i] = binStr.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: 'application/pdf' });
    const baseName = file.name.replace(/\.pdf$/i, '');
    triggerBlobDownload(blob, `${baseName}_ocr_buscable.pdf`);
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
          Texto OCR
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
          Reconoce y extrae el texto de documentos PDF escaneados o imágenes, y descarga tanto el texto plano (.txt) como un nuevo PDF 100% buscable y seleccionable.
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
            title="Selecciona o arrastra el archivo PDF escaneado para reconocer su texto"
            subtitle="Motor híbrido 300 DPI (OpenCV + Tesseract LSTM + RapidOCR) con generación de PDF buscable"
          />
        </div>
      ) : (
        <div className="space-y-3">
          {/* Barra superior unificada tipo Studio */}
          <div className="p-2.5 px-3.5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-sm flex flex-wrap items-center justify-between gap-3">
            {/* Archivo activo + botón Miniaturas */}
            <div className="flex items-center gap-2.5 min-w-0">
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
                <span className="hidden md:inline">Páginas</span>
              </button>

              <div className="w-8 h-8 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate max-w-[180px]">
                  {file.name}
                </h3>
                <p className="text-[11px] text-zinc-500">
                  {formatFileSize(file.size)}
                  {ocrResult && (
                    <span className="ml-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
                      • {ocrResult.totalWords} palabras ({ocrResult.averageConfidence}%)
                    </span>
                  )}
                </p>
              </div>
            </div>

            {/* Controles centrales: Paginación, Rango e Idioma */}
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
                  placeholder="Ej: 1-3"
                  className="w-20 px-2.5 py-1 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none"
                />
              )}

              {/* Idioma */}
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-800 dark:text-zinc-200 focus:outline-none"
              >
                <option value="es">Español</option>
                <option value="en">Inglés</option>
                <option value="pt">Portugués</option>
              </select>

              {/* Controles de preprocesamiento OpenCV 300 DPI */}
              <button
                onClick={() => setDeskew((v) => !v)}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-medium border transition ${
                  deskew
                    ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-zinc-800 dark:text-white dark:border-zinc-700'
                    : 'bg-zinc-50 dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 text-zinc-500'
                }`}
                title="Enderezar automáticamente páginas escaneadas inclinadas (OpenCV Deskew)"
              >
                Enderezar
              </button>

              <button
                onClick={() => setEnhanceContrast((v) => !v)}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-medium border transition ${
                  enhanceContrast
                    ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-zinc-800 dark:text-white dark:border-zinc-700'
                    : 'bg-zinc-50 dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 text-zinc-500'
                }`}
                title="Filtro bilateral + Ecualización CLAHE + Enfoque 300 DPI"
              >
                Nitidez 300 DPI
              </button>
            </div>

            {/* Acciones derechas */}
            <div className="flex items-center gap-2">
              {ocrResult?.searchablePdfBase64 && (
                <button
                  onClick={handleDownloadSearchablePdf}
                  className="px-3 py-1.5 rounded-xl text-xs font-medium bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 transition flex items-center gap-1.5"
                  title="Descargar el PDF con capa de texto seleccionable inyectada"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>PDF Buscable</span>
                </button>
              )}

              <button
                onClick={() => selectFile(null)}
                className="px-2.5 py-1.5 rounded-xl text-xs font-medium bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 transition flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Cambiar</span>
              </button>

              <button
                onClick={handleRunOcr}
                disabled={isProcessing}
                className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-900 disabled:opacity-40 transition flex items-center gap-1.5 shadow-sm"
              >
                <ScanText className="w-3.5 h-3.5" />
                {isProcessing ? 'Reconociendo...' : 'Iniciar OCR'}
              </button>
            </div>
          </div>

          {/* Área de Trabajo: Panel opcional de Miniaturas + Vista del Documento + Resultado de Texto Extraído */}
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
              className={`flex-1 grid grid-cols-1 ${
                ocrResult ? 'lg:grid-cols-12' : ''
              } gap-4`}
            >
              {/* Lienzo del PDF */}
              <div
                ref={viewerContainerRef}
                className={`${
                  ocrResult ? 'lg:col-span-6' : ''
                } relative w-full overflow-auto rounded-2xl border border-zinc-200 dark:border-zinc-800/90 bg-zinc-200/60 dark:bg-zinc-900/60 p-6 flex justify-center items-start h-[calc(100vh-232px)] min-h-[380px]`}
              >
                {isProcessing && (
                  <div className="absolute inset-0 z-30 bg-zinc-950/60 backdrop-blur-sm flex flex-col items-center justify-center gap-2.5 text-white p-6 text-center">
                    <ScanText className="w-8 h-8 animate-pulse text-sky-400" />
                    <span className="text-xs font-semibold">
                      Procesando OCR de Alta Precisión (300 DPI)...
                    </span>
                    <span className="text-[11px] text-zinc-300 max-w-xs">
                      Aplicando limpieza OpenCV (CLAHE + Deskew) y reconocimiento híbrido Tesseract LSTM + RapidOCR
                    </span>
                  </div>
                )}

                <div className="relative inline-block shadow-2xl rounded-sm overflow-hidden bg-white">
                  <canvas ref={canvasRef} className="block" />
                </div>
              </div>

              {/* Panel de Texto Extraído (aparece al completar el OCR) */}
              {ocrResult && (
                <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-sm flex flex-col h-[calc(100vh-232px)] min-h-[380px] overflow-hidden">
                  {/* Barra superior del texto reconocido */}
                  <div className="p-3 px-4 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 bg-zinc-50/50 dark:bg-zinc-950/40">
                    <div className="inline-flex rounded-lg p-0.5 bg-zinc-200/70 dark:bg-zinc-900 border border-zinc-300/60 dark:border-zinc-800">
                      <button
                        onClick={() => setViewScope('all')}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium transition ${
                          viewScope === 'all'
                            ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                            : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
                        }`}
                      >
                        Todo el texto
                      </button>
                      <button
                        onClick={() => setViewScope('page')}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium transition ${
                          viewScope === 'page'
                            ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                            : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
                        }`}
                      >
                        Página {pageNumber}
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={handleCopyText}
                        className="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-200 transition flex items-center gap-1.5"
                      >
                        {copied ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                            <span>Copiado</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copiar</span>
                          </>
                        )}
                      </button>

                      <button
                        onClick={handleDownloadTxt}
                        className="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-200 transition flex items-center gap-1.5"
                      >
                        <FileDown className="w-3.5 h-3.5" />
                        <span>.txt</span>
                      </button>
                    </div>
                  </div>

                  {/* Editor de texto extraído */}
                  <textarea
                    value={editableText}
                    onChange={(e) => setEditableText(e.target.value)}
                    placeholder="No se detectó texto en las páginas seleccionadas."
                    className="flex-1 w-full p-4 bg-transparent text-xs sm:text-sm text-zinc-800 dark:text-zinc-200 font-mono leading-relaxed resize-none focus:outline-none overflow-y-auto"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
