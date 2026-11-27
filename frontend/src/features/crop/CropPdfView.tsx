import React, { useState, useEffect, useRef } from 'react';
import {
  Crop,
  RotateCcw,
  FileText,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Maximize2,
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

type DragHandle =
  | 'move'
  | 'n'
  | 's'
  | 'e'
  | 'w'
  | 'nw'
  | 'ne'
  | 'sw'
  | 'se'
  | null;

export function CropPdfView({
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
  const [zoomFactor, setZoomFactor] = useState(1.0);
  const [showThumbnails, setShowThumbnails] = useState(false);

  // Márgenes a recortar en porcentaje (0% a 80%)
  const [topPercent, setTopPercent] = useState(8);
  const [bottomPercent, setBottomPercent] = useState(8);
  const [leftPercent, setLeftPercent] = useState(8);
  const [rightPercent, setRightPercent] = useState(8);
  const [applyToAll, setApplyToAll] = useState(true);

  // Estado para arrastre interactivo de bordes/esquinas con el mouse
  const [activeHandle, setActiveHandle] = useState<DragHandle>(null);
  const dragStartRef = useRef<{
    clientX: number;
    clientY: number;
    top: number;
    bottom: number;
    left: number;
    right: number;
  } | null>(null);

  const [isCropping, setIsCropping] = useState(false);

  const viewerContainerRef = useRef<HTMLDivElement | null>(null);
  const pageWrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const selectFile = (newFile: File | null) => {
    setFile(newFile);
    if (newFile) {
      onUpdateSharedFile(newFile);
    }
  };

  // Cargar documento PDF con PDF.js
  useEffect(() => {
    if (!file) {
      setPdfDoc(null);
      setTotalPages(1);
      setPageNumber(1);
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
          setZoomFactor(1.0);
        }
      } catch {
        if (!cancelled) {
          onNotify('error', 'No se pudo cargar el archivo PDF.');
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
          viewerContainerRef.current?.clientWidth || 820;
        const targetBaseWidth = Math.max(
          400,
          Math.min(720, containerWidth - 64)
        );
        const fitScale = Math.min(1.4, targetBaseWidth / unscaledVp.width);
        const finalScale = fitScale * zoomFactor;

        const viewport = page.getViewport({ scale: finalScale });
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
  }, [pdfDoc, pageNumber, zoomFactor]);

  const startDrag = (e: React.MouseEvent, handle: DragHandle) => {
    e.stopPropagation();
    e.preventDefault();
    setActiveHandle(handle);
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      top: topPercent,
      bottom: bottomPercent,
      left: leftPercent,
      right: rightPercent,
    };
  };

  useEffect(() => {
    if (!activeHandle) return;

    const handleMouseMove = (e: MouseEvent) => {
      const start = dragStartRef.current;
      const wrapper = pageWrapperRef.current;
      if (!start || !wrapper) return;

      const rect = wrapper.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const dxPct = ((e.clientX - start.clientX) / rect.width) * 100;
      const dyPct = ((e.clientY - start.clientY) / rect.height) * 100;

      const minBoxSize = 10;

      if (activeHandle === 'move') {
        const boxW = 100 - start.left - start.right;
        const boxH = 100 - start.top - start.bottom;

        const newLeft = Math.max(
          0,
          Math.min(100 - boxW, Math.round((start.left + dxPct) * 10) / 10)
        );
        const newTop = Math.max(
          0,
          Math.min(100 - boxH, Math.round((start.top + dyPct) * 10) / 10)
        );

        setLeftPercent(newLeft);
        setRightPercent(+(100 - boxW - newLeft).toFixed(1));
        setTopPercent(newTop);
        setBottomPercent(+(100 - boxH - newTop).toFixed(1));
        return;
      }

      if (activeHandle.includes('n')) {
        const maxTop = 100 - start.bottom - minBoxSize;
        const nextTop = Math.max(
          0,
          Math.min(maxTop, +(start.top + dyPct).toFixed(1))
        );
        setTopPercent(nextTop);
      }
      if (activeHandle.includes('s')) {
        const maxBottom = 100 - start.top - minBoxSize;
        const nextBottom = Math.max(
          0,
          Math.min(maxBottom, +(start.bottom - dyPct).toFixed(1))
        );
        setBottomPercent(nextBottom);
      }
      if (activeHandle.includes('w')) {
        const maxLeft = 100 - start.right - minBoxSize;
        const nextLeft = Math.max(
          0,
          Math.min(maxLeft, +(start.left + dxPct).toFixed(1))
        );
        setLeftPercent(nextLeft);
      }
      if (activeHandle.includes('e')) {
        const maxRight = 100 - start.left - minBoxSize;
        const nextRight = Math.max(
          0,
          Math.min(maxRight, +(start.right - dxPct).toFixed(1))
        );
        setRightPercent(nextRight);
      }
    };

    const handleMouseUp = () => {
      setActiveHandle(null);
      dragStartRef.current = null;
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [activeHandle]);

  const applyPreset = (margin: number) => {
    setTopPercent(margin);
    setBottomPercent(margin);
    setLeftPercent(margin);
    setRightPercent(margin);
  };

  const handleCrop = async () => {
    if (!file) return;
    setIsCropping(true);

    try {
      const croppedBlob = await pdfApi.crop({
        file,
        applyToAll,
        pageNumber,
        topPercent,
        rightPercent,
        bottomPercent,
        leftPercent,
      });

      const baseName = file.name.replace(/\.pdf$/i, '');
      const outName = `${baseName}_recortado.pdf`;
      triggerBlobDownload(croppedBlob, outName);

      onNotify(
        'success',
        `Recorte aplicado (${
          applyToAll ? `todas las ${totalPages} páginas` : `página ${pageNumber}`
        }) y descargado como "${outName}".`
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Error al conectar con el motor Python.';
      onNotify(
        'error',
        `No se pudo recortar el PDF (${msg}). Verifica que el contenedor Docker esté activo.`
      );
    } finally {
      setIsCropping(false);
    }
  };

  // Atajos de teclado: Ctrl+S (Aplicar recorte), Flechas (Paginación)
  useEffect(() => {
    if (!file) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const isInputFocused = tag === 'INPUT' || tag === 'TEXTAREA';

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (!isCropping) {
          handleCrop();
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
  }, [file, isCropping, totalPages, applyToAll, pageNumber, topPercent, rightPercent, bottomPercent, leftPercent]);

  const visibleWidthPct = Math.max(0, +(100 - leftPercent - rightPercent).toFixed(1));
  const visibleHeightPct = Math.max(0, +(100 - topPercent - bottomPercent).toFixed(1));

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
          Recortar PDF
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
          Arrastra los bordes o las esquinas del recuadro directamente sobre la página para definir el área exacta que deseas conservar y eliminar márgenes innecesarios.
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
            title="Selecciona o arrastra el archivo PDF que deseas recortar"
            subtitle="Ajuste visual e interactivo sobre la hoja para una página o todo el documento"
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
                  {formatFileSize(file.size)} • Área:{' '}
                  <span className="font-mono text-zinc-700 dark:text-zinc-300">
                    {visibleWidthPct}% × {visibleHeightPct}%
                  </span>
                </p>
              </div>
            </div>

            {/* Controles centrales: Paginación, Zoom, Alcance y Presets */}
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

              {/* Zoom */}
              <div className="flex items-center gap-0.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl px-1.5 py-1">
                <button
                  onClick={() =>
                    setZoomFactor((z) => Math.max(0.6, +(z - 0.15).toFixed(2)))
                  }
                  className="p-1 rounded-md hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setZoomFactor(1.0)}
                  className="px-1.5 font-mono text-[11px] text-zinc-700 dark:text-zinc-300"
                >
                  {Math.round(zoomFactor * 100)}%
                </button>
                <button
                  onClick={() =>
                    setZoomFactor((z) => Math.min(1.8, +(z + 0.15).toFixed(2)))
                  }
                  className="p-1 rounded-md hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Alcance: Todas las páginas vs Página actual */}
              <div className="inline-flex rounded-xl p-0.5 bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
                <button
                  onClick={() => setApplyToAll(true)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                    applyToAll
                      ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                      : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                >
                  Todas ({totalPages})
                </button>
                <button
                  onClick={() => setApplyToAll(false)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                    !applyToAll
                      ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                      : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                >
                  Solo pág. {pageNumber}
                </button>
              </div>

              {/* Presets rápidos */}
              <div className="hidden xl:flex items-center gap-1">
                {[0, 5, 10].map((preset) => (
                  <button
                    key={preset}
                    onClick={() => applyPreset(preset)}
                    className="px-2 py-1 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-[11px] text-zinc-600 dark:text-zinc-300 transition"
                  >
                    {preset === 0 ? '0% (Original)' : `${preset}%`}
                  </button>
                ))}
              </div>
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
                onClick={handleCrop}
                disabled={isCropping}
                title="Aplicar recorte y descargar PDF (Ctrl+S)"
                className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-900 disabled:opacity-40 transition flex items-center gap-1.5 shadow-sm"
              >
                <Crop className="w-3.5 h-3.5" />
                {isCropping ? 'Recortando...' : 'Recortar y Guardar PDF'}
              </button>
            </div>
          </div>

          {/* Área de Trabajo: Panel opcional de Miniaturas + Lienzo Principal */}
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
              className="relative flex-1 overflow-auto rounded-2xl border border-zinc-200 dark:border-zinc-800/90 bg-zinc-200/60 dark:bg-zinc-900/60 p-6 pb-20 flex justify-center items-start h-[calc(100vh-232px)] min-h-[380px]"
            >
              <div
                ref={pageWrapperRef}
                className="relative inline-block shadow-2xl select-none rounded-sm overflow-hidden bg-white"
              >
                <canvas ref={canvasRef} className="block" />

                {/* Superposición interactiva de recorte */}
                <div className="absolute inset-0">
                  <div
                    onMouseDown={(e) => startDrag(e, 'move')}
                    style={{
                      top: `${topPercent}%`,
                      bottom: `${bottomPercent}%`,
                      left: `${leftPercent}%`,
                      right: `${rightPercent}%`,
                    }}
                    className="absolute border-2 border-sky-400 shadow-[0_0_0_9999px_rgba(9,9,11,0.68)] cursor-move group"
                  >
                    {/* Guías de regla de tercios sutiles */}
                    <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 pointer-events-none opacity-35">
                      <div className="border-r border-b border-sky-300/50" />
                      <div className="border-r border-b border-sky-300/50" />
                      <div className="border-b border-sky-300/50" />
                      <div className="border-r border-b border-sky-300/50" />
                      <div className="border-r border-b border-sky-300/50" />
                      <div className="border-b border-sky-300/50" />
                      <div className="border-r border-sky-300/50" />
                      <div className="border-r border-sky-300/50" />
                      <div />
                    </div>

                    {/* Etiqueta flotante de dimensiones */}
                    <div className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-zinc-900/90 text-white text-[10px] font-mono pointer-events-none shadow">
                      {visibleWidthPct}% × {visibleHeightPct}%
                    </div>

                    {/* 4 Tiradores de Borde (N, S, E, W) */}
                    <div
                      onMouseDown={(e) => startDrag(e, 'n')}
                      className="absolute -top-1.5 left-4 right-4 h-3 cursor-ns-resize flex items-center justify-center"
                    >
                      <div className="w-8 h-1 rounded-full bg-sky-400 shadow" />
                    </div>
                    <div
                      onMouseDown={(e) => startDrag(e, 's')}
                      className="absolute -bottom-1.5 left-4 right-4 h-3 cursor-ns-resize flex items-center justify-center"
                    >
                      <div className="w-8 h-1 rounded-full bg-sky-400 shadow" />
                    </div>
                    <div
                      onMouseDown={(e) => startDrag(e, 'w')}
                      className="absolute -left-1.5 top-4 bottom-4 w-3 cursor-ew-resize flex items-center justify-center"
                    >
                      <div className="h-8 w-1 rounded-full bg-sky-400 shadow" />
                    </div>
                    <div
                      onMouseDown={(e) => startDrag(e, 'e')}
                      className="absolute -right-1.5 top-4 bottom-4 w-3 cursor-ew-resize flex items-center justify-center"
                    >
                      <div className="h-8 w-1 rounded-full bg-sky-400 shadow" />
                    </div>

                    {/* 4 Tiradores de Esquina (NW, NE, SW, SE) */}
                    <div
                      onMouseDown={(e) => startDrag(e, 'nw')}
                      className="absolute -top-2 -left-2 w-4 h-4 rounded-full bg-white border-2 border-sky-500 shadow cursor-nwse-resize"
                    />
                    <div
                      onMouseDown={(e) => startDrag(e, 'ne')}
                      className="absolute -top-2 -right-2 w-4 h-4 rounded-full bg-white border-2 border-sky-500 shadow cursor-nesw-resize"
                    />
                    <div
                      onMouseDown={(e) => startDrag(e, 'sw')}
                      className="absolute -bottom-2 -left-2 w-4 h-4 rounded-full bg-white border-2 border-sky-500 shadow cursor-nesw-resize"
                    />
                    <div
                      onMouseDown={(e) => startDrag(e, 'se')}
                      className="absolute -bottom-2 -right-2 w-4 h-4 rounded-full bg-white border-2 border-sky-500 shadow cursor-nwse-resize"
                    />
                  </div>
                </div>
              </div>

              {/* Barra flotante inferior de ajuste fino numérico */}
              <div className="fixed bottom-6 z-30 px-4 py-2 rounded-2xl bg-zinc-900/95 text-zinc-100 backdrop-blur-md border border-zinc-700/80 shadow-2xl flex flex-wrap items-center gap-4 text-xs">
                <div className="flex items-center gap-1.5 text-zinc-400 font-medium">
                  <Maximize2 className="w-3.5 h-3.5 text-sky-400" />
                  <span>Márgenes (%):</span>
                </div>

                {[
                  { label: 'Sup', val: topPercent, set: setTopPercent },
                  { label: 'Inf', val: bottomPercent, set: setBottomPercent },
                  { label: 'Izq', val: leftPercent, set: setLeftPercent },
                  { label: 'Der', val: rightPercent, set: setRightPercent },
                ].map((m) => (
                  <label key={m.label} className="flex items-center gap-1.5">
                    <span className="text-[11px] text-zinc-400">{m.label}:</span>
                    <input
                      type="number"
                      min={0}
                      max={45}
                      step={1}
                      value={Math.round(m.val)}
                      onChange={(e) =>
                        m.set(Math.max(0, Math.min(45, Number(e.target.value))))
                      }
                      className="w-12 px-1.5 py-0.5 rounded-md bg-zinc-950 border border-zinc-700 text-center font-mono text-xs text-white focus:outline-none focus:border-sky-400"
                    />
                  </label>
                ))}

                <button
                  onClick={() => applyPreset(0)}
                  className="px-2 py-0.5 rounded-md bg-zinc-800 hover:bg-zinc-700 text-[11px] text-zinc-300 transition"
                >
                  Restablecer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
