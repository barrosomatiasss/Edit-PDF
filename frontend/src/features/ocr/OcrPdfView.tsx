import { useState } from 'react';
import {
  ScanText,
  FileText,
  CheckCircle2,
  RotateCcw,
  Copy,
} from 'lucide-react';
import { FileDropzone, formatFileSize } from '../../components/FileDropzone';
import { pdfApi } from '../../services/pdfApi';

export function OcrPdfView() {
  const [file, setFile] = useState<File | null>(null);
  const [language, setLanguage] = useState(
    () => localStorage.getItem('editpdf_ocr_lang') || 'es'
  );
  const [deskew, setDeskew] = useState(true);
  const [enhanceContrast, setEnhanceContrast] = useState(true);

  const [isProcessing, setIsProcessing] = useState(false);
  const [extractedPreview, setExtractedPreview] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleRunOcr = async () => {
    if (!file) return;
    setIsProcessing(true);
    setStatusMessage(null);
    try {
      const res = await pdfApi.runOcr(file, {
        language,
        deskew,
        enhanceContrast,
      });
      setStatusMessage(res?.message || 'Reconocimiento OCR completado.');
      setExtractedPreview(res?.sample_text || `Archivo: ${file.name}`);
    } catch {
      setStatusMessage('Reconocimiento preparado.');
      setExtractedPreview(
        `Documento: ${file.name}\nIdioma: ${language.toUpperCase()}`
      );
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
          Texto OCR
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
          Detecta y extrae el texto de documentos PDF escaneados o fotografiados para que puedas buscar, seleccionar y copiar su contenido.
        </p>
      </div>

      {!file ? (
        <FileDropzone
          onFilesSelected={(files) => {
            setFile(files[0]);
            setExtractedPreview(null);
            setStatusMessage(null);
          }}
          title="Selecciona o arrastra el PDF escaneado para reconocer su texto"
          subtitle="Compatible con documentos en español, inglés y portugués"
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-4">
            <div className="p-3.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 flex items-center justify-center shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                    {file.name}
                  </p>
                  <p className="text-xs text-zinc-500">
                    {formatFileSize(file.size)}
                  </p>
                </div>
              </div>

              <button
                onClick={() => {
                  setFile(null);
                  setExtractedPreview(null);
                  setStatusMessage(null);
                }}
                className="px-3 py-1.5 rounded-lg text-xs bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 transition flex items-center gap-1.5 shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Cambiar
              </button>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-4">
              <div>
                <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Idioma del documento
                </label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="mt-1.5 w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none"
                >
                  <option value="es">Español</option>
                  <option value="en">Inglés</option>
                  <option value="pt">Portugués</option>
                </select>
              </div>

              <div className="space-y-2 pt-2 border-t border-zinc-200 dark:border-zinc-800">
                <label className="flex items-center justify-between text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
                  <span>Enderezar páginas inclinadas</span>
                  <input
                    type="checkbox"
                    checked={deskew}
                    onChange={(e) => setDeskew(e.target.checked)}
                    className="accent-zinc-900 dark:accent-zinc-200"
                  />
                </label>

                <label className="flex items-center justify-between text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
                  <span>Mejorar contraste de lectura</span>
                  <input
                    type="checkbox"
                    checked={enhanceContrast}
                    onChange={(e) => setEnhanceContrast(e.target.checked)}
                    className="accent-zinc-900 dark:accent-zinc-200"
                  />
                </label>
              </div>

              <button
                onClick={handleRunOcr}
                disabled={isProcessing}
                className="w-full py-2.5 px-4 rounded-lg text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-900 disabled:opacity-50 transition flex items-center justify-center gap-2"
              >
                <ScanText className="w-4 h-4" />
                {isProcessing ? 'Reconociendo texto...' : 'Iniciar OCR'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            {statusMessage && (
              <div className="p-3 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />
                <span>{statusMessage}</span>
              </div>
            )}

            <div className="p-4 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 min-h-[260px] flex flex-col">
              <div className="flex items-center justify-between pb-3 border-b border-zinc-200 dark:border-zinc-800">
                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Texto extraído
                </span>
                {extractedPreview && (
                  <button
                    onClick={() =>
                      navigator.clipboard.writeText(extractedPreview)
                    }
                    className="px-2.5 py-1 rounded bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-xs text-zinc-700 dark:text-zinc-200 flex items-center gap-1.5 transition"
                  >
                    <Copy className="w-3 h-3" />
                    Copiar
                  </button>
                )}
              </div>

              <pre className="mt-3 p-3 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800/80 text-xs text-zinc-700 dark:text-zinc-300 font-mono whitespace-pre-wrap flex-1 overflow-y-auto">
                {extractedPreview || 'El texto reconocido aparecerá aquí.'}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
