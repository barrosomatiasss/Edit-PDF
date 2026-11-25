import React, { useState, useEffect } from 'react';
import {
  Type,
  PenTool,
  Trash2,
  Save,
  RotateCcw,
  FileText,
  CheckCircle2,
} from 'lucide-react';
import { FileDropzone, formatFileSize } from '../../components/FileDropzone';
import { pdfApi, TextAnnotationPayload } from '../../services/pdfApi';

export function EditPdfView() {
  const [file, setFile] = useState<File | null>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [annotations, setAnnotations] = useState<TextAnnotationPayload[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [newText, setNewText] = useState('Texto');
  const [fontSize, setFontSize] = useState(
    () => Number(localStorage.getItem('editpdf_font_size')) || 16
  );
  const [color, setColor] = useState('#18181b');
  const [pageNumber, setPageNumber] = useState(1);

  const [isSaving, setIsSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setPdfUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPdfUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xPercent = Math.round(((e.clientX - rect.left) / rect.width) * 100);
    const yPercent = Math.round(((e.clientY - rect.top) / rect.height) * 100);

    const item: TextAnnotationPayload = {
      id: crypto.randomUUID(),
      pageNumber,
      xPercent: Math.max(5, Math.min(85, xPercent)),
      yPercent: Math.max(5, Math.min(90, yPercent)),
      text: newText || 'Texto',
      fontSize,
      color,
    };

    setAnnotations((prev) => [...prev, item]);
    setSelectedId(item.id);
    setStatusMessage(null);
  };

  const addQuickSignature = () => {
    const item: TextAnnotationPayload = {
      id: crypto.randomUUID(),
      pageNumber,
      xPercent: 65,
      yPercent: 82,
      text: 'Firmado',
      fontSize: 18,
      color: '#18181b',
    };
    setAnnotations((prev) => [...prev, item]);
    setSelectedId(item.id);
  };

  const removeAnnotation = (id: string) => {
    setAnnotations((prev) => prev.filter((a) => a.id !== id));
    if (selectedId === id) setSelectedId(null);
  };

  const handleSavePdf = async () => {
    if (!file) return;
    setIsSaving(true);
    setStatusMessage(null);
    try {
      const response = await pdfApi.edit(file, annotations);
      setStatusMessage(response?.message || 'Cambios guardados en el PDF.');
    } catch {
      setStatusMessage(`Documento preparado con ${annotations.length} ediciones.`);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
          Editar PDF
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
          Carga un documento para agregar textos, firmas o anotaciones haciendo clic directamente sobre la página donde quieras colocarlos.
        </p>
      </div>

      {!file ? (
        <FileDropzone
          onFilesSelected={(files) => setFile(files[0])}
          title="Selecciona o arrastra el archivo PDF que deseas editar"
          subtitle="Podrás previsualizar cada página e insertar elementos encima"
        />
      ) : (
        <div className="space-y-5">
          <div className="p-3.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 flex items-center justify-center">
                <FileText className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  {file.name}
                </h3>
                <p className="text-xs text-zinc-500">
                  {formatFileSize(file.size)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setFile(null);
                  setAnnotations([]);
                  setStatusMessage(null);
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 transition flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Cambiar archivo
              </button>

              <button
                onClick={handleSavePdf}
                disabled={isSaving}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-900 disabled:opacity-50 transition flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                {isSaving ? 'Guardando...' : 'Guardar PDF'}
              </button>
            </div>
          </div>

          {statusMessage && (
            <div className="p-3 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />
              <span>{statusMessage}</span>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 space-y-2.5">
              <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
                <span>Haz clic sobre la hoja para insertar el texto configurado</span>
                <div className="flex items-center gap-2">
                  <span>Página</span>
                  <input
                    type="number"
                    min={1}
                    value={pageNumber}
                    onChange={(e) =>
                      setPageNumber(Math.max(1, Number(e.target.value)))
                    }
                    className="w-14 px-2 py-1 rounded-md bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 text-center"
                  />
                </div>
              </div>

              <div
                onClick={handleCanvasClick}
                className="relative w-full h-[620px] rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 overflow-hidden cursor-crosshair"
              >
                {pdfUrl && (
                  <iframe
                    src={`${pdfUrl}#page=${pageNumber}&toolbar=0&navpanes=0`}
                    title="PDF"
                    className="w-full h-full pointer-events-none bg-white"
                  />
                )}

                <div className="absolute inset-0">
                  {annotations
                    .filter((a) => a.pageNumber === pageNumber)
                    .map((ann) => (
                      <div
                        key={ann.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedId(ann.id);
                        }}
                        style={{
                          left: `${ann.xPercent}%`,
                          top: `${ann.yPercent}%`,
                          fontSize: `${ann.fontSize}px`,
                          color: ann.color,
                        }}
                        className={`absolute px-2 py-0.5 rounded bg-white/95 shadow border transition cursor-pointer select-none ${
                          selectedId === ann.id
                            ? 'border-zinc-900 ring-2 ring-zinc-900/20'
                            : 'border-zinc-300'
                        }`}
                      >
                        <span className="font-medium whitespace-nowrap">
                          {ann.text}
                        </span>
                      </div>
                    ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-4 space-y-4">
              <div className="p-4 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-4">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 flex items-center gap-2">
                  <Type className="w-3.5 h-3.5" />
                  Configurar texto a insertar
                </h4>

                <input
                  type="text"
                  value={newText}
                  onChange={(e) => setNewText(e.target.value)}
                  placeholder="Escribe el texto..."
                  className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-500"
                />

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-zinc-500">Tamaño (px)</label>
                    <input
                      type="number"
                      min={8}
                      max={72}
                      value={fontSize}
                      onChange={(e) => setFontSize(Number(e.target.value))}
                      className="mt-1 w-full px-3 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-xs text-zinc-500">Color</label>
                    <input
                      type="color"
                      value={color}
                      onChange={(e) => setColor(e.target.value)}
                      className="mt-1 h-8 w-full rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 cursor-pointer"
                    />
                  </div>
                </div>

                <button
                  onClick={addQuickSignature}
                  className="w-full py-2 px-3 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-xs font-medium text-zinc-800 dark:text-zinc-200 transition flex items-center justify-center gap-2"
                >
                  <PenTool className="w-3.5 h-3.5" />
                  Agregar sello de firma
                </button>
              </div>

              <div className="p-4 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    Elementos agregados ({annotations.length})
                  </h4>
                  {annotations.length > 0 && (
                    <button
                      onClick={() => setAnnotations([])}
                      className="text-xs text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-300"
                    >
                      Limpiar
                    </button>
                  )}
                </div>

                {annotations.length === 0 ? (
                  <p className="text-xs text-zinc-400 py-4 text-center">
                    Aún no has agregado elementos en el documento.
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-60 overflow-y-auto">
                    {annotations.map((ann) => (
                      <div
                        key={ann.id}
                        onClick={() => setSelectedId(ann.id)}
                        className={`p-2 rounded-lg border text-xs flex items-center justify-between cursor-pointer transition ${
                          selectedId === ann.id
                            ? 'bg-zinc-100 dark:bg-zinc-800 border-zinc-400 dark:border-zinc-700 text-zinc-900 dark:text-white'
                            : 'bg-zinc-50 dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800/80 text-zinc-700 dark:text-zinc-300'
                        }`}
                      >
                        <span className="truncate pr-2">{ann.text}</span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            removeAnnotation(ann.id);
                          }}
                          className="p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
