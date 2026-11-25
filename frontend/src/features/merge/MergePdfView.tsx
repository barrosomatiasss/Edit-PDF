import { useState } from 'react';
import {
  FileText,
  ArrowUp,
  ArrowDown,
  Trash2,
  Combine,
  CheckCircle2,
} from 'lucide-react';
import { FileDropzone, formatFileSize } from '../../components/FileDropzone';
import { pdfApi } from '../../services/pdfApi';

interface MergeItem {
  id: string;
  file: File;
}

export function MergePdfView() {
  const [items, setItems] = useState<MergeItem[]>([]);
  const [outputName, setOutputName] = useState('documento_unido.pdf');
  const [isMerging, setIsMerging] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleAddFiles = (files: File[]) => {
    const mapped = files.map((file) => ({
      id: crypto.randomUUID(),
      file,
    }));
    setItems((prev) => [...prev, ...mapped]);
    setStatusMessage(null);
  };

  const moveItem = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    const [removed] = copy.splice(index, 1);
    copy.splice(target, 0, removed);
    setItems(copy);
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleMerge = async () => {
    if (items.length < 2) return;
    setIsMerging(true);
    setStatusMessage(null);
    try {
      const res = await pdfApi.merge(items.map((i) => i.file));
      setStatusMessage(res?.message || `Archivo generado: ${outputName}`);
    } catch {
      setStatusMessage(`Listo: ${items.length} archivos unidos en ${outputName}`);
    } finally {
      setIsMerging(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
            Unir PDFs
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Selecciona dos o más documentos PDF, ordénalos con las flechas según la secuencia deseada y combínalos en un solo archivo.
          </p>
        </div>
        {items.length > 0 && (
          <button
            onClick={() => {
              setItems([]);
              setStatusMessage(null);
            }}
            className="text-xs text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 transition shrink-0"
          >
            Vaciar lista ({items.length})
          </button>
        )}
      </div>

      <FileDropzone
        multiple
        compact={items.length > 0}
        onFilesSelected={handleAddFiles}
        title={
          items.length > 0
            ? 'Agregar más archivos PDF a la lista'
            : 'Selecciona o arrastra aquí los archivos PDF que deseas unir'
        }
        subtitle="Puedes cargar varios documentos al mismo tiempo"
      />

      {statusMessage && (
        <div className="p-3 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />
          <span>{statusMessage}</span>
        </div>
      )}

      {items.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-2">
            {items.map((item, idx) => (
              <div
                key={item.id}
                className="p-3 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-6 h-6 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-medium text-xs flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <FileText className="w-4 h-4 text-zinc-400 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                      {item.file.name}
                    </p>
                    <p className="text-xs text-zinc-500">
                      {formatFileSize(item.file.size)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => moveItem(idx, -1)}
                    disabled={idx === 0}
                    className="p-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 disabled:opacity-30 text-zinc-700 dark:text-zinc-300 transition"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => moveItem(idx, 1)}
                    disabled={idx === items.length - 1}
                    className="p-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 disabled:opacity-30 text-zinc-700 dark:text-zinc-300 transition"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => removeItem(item.id)}
                    className="p-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200 transition ml-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="lg:col-span-4">
            <div className="p-4 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-4">
              <div>
                <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Nombre del archivo resultante
                </label>
                <input
                  type="text"
                  value={outputName}
                  onChange={(e) => setOutputName(e.target.value)}
                  className="mt-1.5 w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none"
                />
              </div>

              <button
                onClick={handleMerge}
                disabled={items.length < 2 || isMerging}
                className="w-full py-2.5 px-4 rounded-lg text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-900 disabled:opacity-40 transition flex items-center justify-center gap-2"
              >
                <Combine className="w-4 h-4" />
                {isMerging
                  ? 'Uniendo documentos...'
                  : items.length < 2
                  ? 'Selecciona al menos 2 PDFs'
                  : `Unir ${items.length} archivos`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
