import React, { useState, useRef, useEffect } from 'react';
import {
  FileText,
  ArrowLeft,
  ArrowRight,
  Trash2,
  Combine,
  Plus,
  RotateCw,
  GripVertical,
  Copy,
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { FileDropzone, formatFileSize } from '../../components/FileDropzone';
import { SharedFilePrompt } from '../../components/SharedFilePrompt';
import { SharedWorkspaceProps } from '../../App';
import { pdfApi, triggerBlobDownload } from '../../services/pdfApi';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface MergeItem {
  id: string;
  file: File;
  pageCount: number;
  thumbnailDataUrl: string | null;
  pageRange: string;
  rotation: number;
}

async function generatePdfPreview(
  file: File
): Promise<{ pageCount: number; thumbnailDataUrl: string | null }> {
  try {
    const arrayBuffer = await file.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
    const pdf = await loadingTask.promise;
    const pageCount = pdf.numPages;

    const page = await pdf.getPage(1);
    const unscaledVp = page.getViewport({ scale: 1.0 });
    const targetWidth = 240;
    const scale = targetWidth / unscaledVp.width;
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { pageCount, thumbnailDataUrl: null };
    }

    await page.render({ canvasContext: ctx, viewport }).promise;
    const thumbnailDataUrl = canvas.toDataURL('image/jpeg', 0.85);
    return { pageCount, thumbnailDataUrl };
  } catch {
    return { pageCount: 1, thumbnailDataUrl: null };
  }
}

export function MergePdfView({
  sharedFile,
  showSharedPrompt,
  onUpdateSharedFile,
  onDismissSharedPrompt,
  onNotify,
}: SharedWorkspaceProps) {
  const [items, setItems] = useState<MergeItem[]>([]);
  const [outputName, setOutputName] = useState('documento_unido.pdf');
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);

  const [isMerging, setIsMerging] = useState(false);

  const addMoreInputRef = useRef<HTMLInputElement | null>(null);

  const handleAddFiles = async (files: File[]) => {
    for (const f of files) {
      onUpdateSharedFile(f);
    }

    const placeholders: MergeItem[] = files.map((file) => ({
      id: crypto.randomUUID(),
      file,
      pageCount: 1,
      thumbnailDataUrl: null,
      pageRange: 'all',
      rotation: 0,
    }));

    setItems((prev) => [...prev, ...placeholders]);

    // Generar miniaturas y conteo real de páginas en segundo plano con PDF.js
    for (const ph of placeholders) {
      const { pageCount, thumbnailDataUrl } = await generatePdfPreview(ph.file);
      setItems((prev) =>
        prev.map((item) =>
          item.id === ph.id
            ? { ...item, pageCount, thumbnailDataUrl }
            : item
        )
      );
    }
  };

  const moveItem = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    const [removed] = copy.splice(index, 1);
    copy.splice(target, 0, removed);
    setItems(copy);
  };

  const rotateItem = (id: string) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, rotation: (item.rotation + 90) % 360 }
          : item
      )
    );
  };

  const duplicateItem = (index: number) => {
    const source = items[index];
    if (!source) return;
    const clone: MergeItem = {
      ...source,
      id: crypto.randomUUID(),
    };
    const copy = [...items];
    copy.splice(index + 1, 0, clone);
    setItems(copy);
  };

  const updateItemRange = (id: string, pageRange: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, pageRange } : item))
    );
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleDragStart = (idx: number) => {
    setDraggedIdx(idx);
  };

  const handleDragOver = (e: React.DragEvent, idx: number) => {
    e.preventDefault();
    if (dragOverIdx !== idx) {
      setDragOverIdx(idx);
    }
  };

  const handleDrop = (idx: number) => {
    if (draggedIdx === null || draggedIdx === idx) {
      setDraggedIdx(null);
      setDragOverIdx(null);
      return;
    }
    const copy = [...items];
    const [moved] = copy.splice(draggedIdx, 1);
    copy.splice(idx, 0, moved);
    setItems(copy);
    setDraggedIdx(null);
    setDragOverIdx(null);
  };

  const handleMerge = async () => {
    if (items.length < 2) return;
    setIsMerging(true);

    try {
      const files = items.map((i) => i.file);
      const pageRanges = items.map((i) =>
        i.pageRange.trim() ? i.pageRange.trim() : 'all'
      );
      const rotations = items.map((i) => i.rotation);

      const mergedBlob = await pdfApi.merge(files, {
        pageRanges,
        rotations,
      });

      const cleanName = outputName.trim().toLowerCase().endsWith('.pdf')
        ? outputName.trim()
        : `${outputName.trim() || 'documento_unido'}.pdf`;

      triggerBlobDownload(mergedBlob, cleanName);
      onNotify(
        'success',
        `Se unieron ${items.length} documentos (${totalPages} páginas) y se descargó "${cleanName}".`
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Error al conectar con el motor Python.';
      onNotify(
        'error',
        `No se pudo unir los PDFs (${msg}). Verifica que el contenedor Docker esté activo.`
      );
    } finally {
      setIsMerging(false);
    }
  };

  // Atajo Ctrl+S para unir los PDFs
  useEffect(() => {
    if (items.length < 2) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (!isMerging) {
          handleMerge();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [items, isMerging, outputName]);

  const totalSize = items.reduce((acc, curr) => acc + curr.file.size, 0);
  const totalPages = items.reduce((acc, curr) => acc + curr.pageCount, 0);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
          Unir PDFs
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
          Carga dos o más documentos PDF, arrastra las tarjetas para definir el orden exacto, elige si deseas rotar o filtrar páginas y combínalos en un único archivo.
        </p>
      </div>

      <input
        ref={addMoreInputRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            handleAddFiles(Array.from(e.target.files));
          }
          e.target.value = '';
        }}
        className="hidden"
      />

      {items.length === 0 ? (
        <div className="space-y-3">
          <SharedFilePrompt
            sharedFile={sharedFile}
            visible={showSharedPrompt}
            onUseFile={(f) => handleAddFiles([f])}
            onDismiss={onDismissSharedPrompt}
          />
          <FileDropzone
            multiple
            onFilesSelected={handleAddFiles}
            title="Selecciona o arrastra aquí los archivos PDF que deseas unir"
            subtitle="Puedes elegir varios documentos a la vez y luego ordenarlos visualmente"
          />
        </div>
      ) : (
        <div className="space-y-4">
          {/* Barra superior unificada tipo Studio */}
          <div className="p-3 px-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-sm flex flex-wrap items-center justify-between gap-3">
            {/* Resumen de la cola */}
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 flex items-center justify-center font-semibold text-xs">
                {items.length}
              </div>
              <div>
                <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  {items.length} documento(s) en cola
                </h3>
                <p className="text-[11px] text-zinc-500">
                  {totalPages} páginas en total • {formatFileSize(totalSize)}
                </p>
              </div>
            </div>

            {/* Nombre del archivo resultante */}
            <div className="flex items-center gap-2 flex-1 max-w-xs">
              <span className="text-xs text-zinc-500 shrink-0 hidden sm:inline">
                Salida:
              </span>
              <input
                type="text"
                value={outputName}
                onChange={(e) => setOutputName(e.target.value)}
                placeholder="documento_unido.pdf"
                className="w-full px-3 py-1.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-500"
              />
            </div>

            {/* Acciones */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => addMoreInputRef.current?.click()}
                className="px-3 py-1.5 rounded-xl text-xs font-medium bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 transition flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Añadir PDFs</span>
              </button>

              <button
                onClick={() => setItems([])}
                className="px-3 py-1.5 rounded-xl text-xs font-medium bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-400 transition"
              >
                Vaciar
              </button>

              <button
                onClick={handleMerge}
                disabled={items.length < 2 || isMerging}
                title="Unir y descargar PDF (Ctrl+S)"
                className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-900 disabled:opacity-40 transition flex items-center gap-1.5 shadow-sm"
              >
                <Combine className="w-3.5 h-3.5" />
                {isMerging
                  ? 'Uniendo...'
                  : items.length < 2
                  ? 'Agrega al menos 2 PDFs'
                  : `Unir PDFs (${items.length})`}
              </button>
            </div>
          </div>

          {/* Cuadrícula Visual de Tarjetas de Documentos con Drag & Drop */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {items.map((item, idx) => {
              const isBeingDragged = draggedIdx === idx;
              const isDragTarget = dragOverIdx === idx && draggedIdx !== idx;

              return (
                <div
                  key={item.id}
                  draggable
                  onDragStart={() => handleDragStart(idx)}
                  onDragOver={(e) => handleDragOver(e, idx)}
                  onDrop={() => handleDrop(idx)}
                  onDragEnd={() => {
                    setDraggedIdx(null);
                    setDragOverIdx(null);
                  }}
                  className={`group rounded-2xl bg-white dark:bg-zinc-900 border transition-all flex flex-col justify-between overflow-hidden ${
                    isBeingDragged
                      ? 'opacity-40 scale-95 border-zinc-400'
                      : isDragTarget
                      ? 'border-sky-400 ring-2 ring-sky-400/30 scale-[1.01]'
                      : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 shadow-sm'
                  }`}
                >
                  {/* Cabecera de la tarjeta: Orden y acciones rápidas */}
                  <div className="p-2.5 px-3 border-b border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between bg-zinc-50/60 dark:bg-zinc-950/40">
                    <div className="flex items-center gap-1.5 cursor-grab active:cursor-grabbing">
                      <GripVertical className="w-3.5 h-3.5 text-zinc-400" />
                      <span className="px-2 py-0.5 rounded-md bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 font-semibold text-[11px]">
                        #{idx + 1}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => rotateItem(item.id)}
                        title="Rotar 90°"
                        className="p-1.5 rounded-lg hover:bg-zinc-200/70 dark:hover:bg-zinc-800 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200 transition"
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => duplicateItem(idx)}
                        title="Duplicar documento en la cola"
                        className="p-1.5 rounded-lg hover:bg-zinc-200/70 dark:hover:bg-zinc-800 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200 transition"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => removeItem(item.id)}
                        title="Quitar documento"
                        className="p-1.5 rounded-lg hover:bg-rose-500/10 text-zinc-400 hover:text-rose-500 transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Vista previa en miniatura de la portada del PDF */}
                  <div className="relative h-48 bg-zinc-100 dark:bg-zinc-950/80 flex items-center justify-center p-3 overflow-hidden">
                    {item.thumbnailDataUrl ? (
                      <img
                        src={item.thumbnailDataUrl}
                        alt={item.file.name}
                        style={{
                          transform: `rotate(${item.rotation}deg)`,
                        }}
                        className="max-h-full max-w-full object-contain rounded shadow-md bg-white transition-transform duration-200"
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-2 text-zinc-400">
                        <FileText className="w-8 h-8 animate-pulse" />
                        <span className="text-[11px]">Cargando vista...</span>
                      </div>
                    )}

                    <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-zinc-900/80 text-white text-[10px] font-medium backdrop-blur-sm">
                      {item.pageCount}{' '}
                      {item.pageCount === 1 ? 'página' : 'páginas'}
                    </span>

                    {item.rotation > 0 && (
                      <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-sky-500/90 text-zinc-950 text-[10px] font-semibold">
                        {item.rotation}°
                      </span>
                    )}
                  </div>

                  {/* Pie de tarjeta: Nombre, selector de rango de páginas y orden */}
                  <div className="p-3 space-y-2.5">
                    <div>
                      <p
                        className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate"
                        title={item.file.name}
                      >
                        {item.file.name}
                      </p>
                      <p className="text-[11px] text-zinc-500">
                        {formatFileSize(item.file.size)}
                      </p>
                    </div>

                    {/* Rango de páginas opcional */}
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-zinc-400 shrink-0">
                        Páginas:
                      </span>
                      <input
                        type="text"
                        value={item.pageRange === 'all' ? '' : item.pageRange}
                        onChange={(e) =>
                          updateItemRange(
                            item.id,
                            e.target.value || 'all'
                          )
                        }
                        placeholder={`Todas (1-${item.pageCount})`}
                        title="Ej: 1-3, 5 o déjalo vacío para incluir todas las páginas"
                        className="w-full px-2 py-1 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-[11px] text-zinc-800 dark:text-zinc-200 focus:outline-none focus:border-zinc-500"
                      />
                    </div>

                    {/* Botones de mover a izquierda / derecha */}
                    <div className="flex items-center justify-between pt-1 border-t border-zinc-100 dark:border-zinc-800/80">
                      <button
                        onClick={() => moveItem(idx, -1)}
                        disabled={idx === 0}
                        className="px-2 py-1 rounded-lg text-[11px] text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-25 transition flex items-center gap-1"
                      >
                        <ArrowLeft className="w-3 h-3" />
                        <span>Anterior</span>
                      </button>

                      <button
                        onClick={() => moveItem(idx, 1)}
                        disabled={idx === items.length - 1}
                        className="px-2 py-1 rounded-lg text-[11px] text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-25 transition flex items-center gap-1"
                      >
                        <span>Siguiente</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Tarjeta final para añadir más archivos rápidamente */}
            <button
              onClick={() => addMoreInputRef.current?.click()}
              className="min-h-[280px] rounded-2xl border-2 border-dashed border-zinc-300 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-700 bg-zinc-50/40 dark:bg-zinc-900/30 hover:bg-zinc-100/60 dark:hover:bg-zinc-900/60 transition flex flex-col items-center justify-center gap-2 text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 p-6"
            >
              <div className="w-10 h-10 rounded-xl bg-zinc-200/70 dark:bg-zinc-800 flex items-center justify-center">
                <Plus className="w-5 h-5" />
              </div>
              <span className="text-xs font-medium">Añadir otro PDF</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
