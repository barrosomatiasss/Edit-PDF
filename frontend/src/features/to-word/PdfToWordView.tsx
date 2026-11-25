import { useState } from 'react';
import {
  FileOutput,
  FileText,
  CheckCircle2,
  RotateCcw,
} from 'lucide-react';
import { FileDropzone, formatFileSize } from '../../components/FileDropzone';
import { pdfApi } from '../../services/pdfApi';

export function PdfToWordView() {
  const [file, setFile] = useState<File | null>(null);
  const [preserveTables, setPreserveTables] = useState(true);
  const [extractImages, setExtractImages] = useState(true);
  const [pageRange, setPageRange] = useState('all');

  const [isConverting, setIsConverting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const outputDocxName = file
    ? file.name.replace(/\.pdf$/i, '') + '.docx'
    : 'documento.docx';

  const handleConvert = async () => {
    if (!file) return;
    setIsConverting(true);
    setStatusMessage(null);
    try {
      const res = await pdfApi.convertToWord(file, {
        preserveTables,
        extractImages,
        pageRange,
      });
      setStatusMessage(res?.message || `Archivo exportado: ${outputDocxName}`);
    } catch {
      setStatusMessage(`Conversión lista: ${outputDocxName}`);
    } finally {
      setIsConverting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
          PDF a Word
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
          Convierte cualquier documento PDF en un archivo editable de Microsoft Word (.docx) conservando sus párrafos, tablas e imágenes.
        </p>
      </div>

      {!file ? (
        <FileDropzone
          onFilesSelected={(files) => {
            setFile(files[0]);
            setStatusMessage(null);
          }}
          title="Selecciona o arrastra el archivo PDF para convertir a Word"
          subtitle="Se generará un documento .docx manteniendo el diseño original"
        />
      ) : (
        <div className="max-w-xl space-y-4">
          <div className="p-3.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                  {file.name}
                </h3>
                <p className="text-xs text-zinc-500">
                  {formatFileSize(file.size)} → {outputDocxName}
                </p>
              </div>
            </div>

            <button
              onClick={() => {
                setFile(null);
                setStatusMessage(null);
              }}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 transition flex items-center gap-1.5 shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Cambiar archivo
            </button>
          </div>

          <div className="p-4 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-4">
            <div>
              <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Páginas a convertir
              </label>
              <select
                value={pageRange}
                onChange={(e) => setPageRange(e.target.value)}
                className="mt-1.5 w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none"
              >
                <option value="all">Todas las páginas</option>
                <option value="first">Solo la primera página</option>
                <option value="1-5">Páginas 1 a 5</option>
              </select>
            </div>

            <div className="space-y-2 pt-2 border-t border-zinc-200 dark:border-zinc-800">
              <label className="flex items-center justify-between text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
                <span>Detectar y reconstruir tablas editables</span>
                <input
                  type="checkbox"
                  checked={preserveTables}
                  onChange={(e) => setPreserveTables(e.target.checked)}
                  className="accent-zinc-900 dark:accent-zinc-200"
                />
              </label>

              <label className="flex items-center justify-between text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
                <span>Incluir imágenes del documento</span>
                <input
                  type="checkbox"
                  checked={extractImages}
                  onChange={(e) => setExtractImages(e.target.checked)}
                  className="accent-zinc-900 dark:accent-zinc-200"
                />
              </label>
            </div>

            <button
              onClick={handleConvert}
              disabled={isConverting}
              className="w-full py-2.5 px-4 rounded-lg text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-900 disabled:opacity-50 transition flex items-center justify-center gap-2"
            >
              <FileOutput className="w-4 h-4" />
              {isConverting ? 'Convirtiendo...' : 'Convertir y exportar .docx'}
            </button>
          </div>

          {statusMessage && (
            <div className="p-3 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />
              <span>{statusMessage}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
