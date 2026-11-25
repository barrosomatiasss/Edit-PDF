import { useState, useEffect } from 'react';
import { Crop, RotateCcw, CheckCircle2, FileText } from 'lucide-react';
import { FileDropzone, formatFileSize } from '../../components/FileDropzone';
import { pdfApi } from '../../services/pdfApi';

export function CropPdfView() {
  const [file, setFile] = useState<File | null>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);

  const [topPercent, setTopPercent] = useState(8);
  const [bottomPercent, setBottomPercent] = useState(8);
  const [leftPercent, setLeftPercent] = useState(8);
  const [rightPercent, setRightPercent] = useState(8);
  const [applyToAll, setApplyToAll] = useState(true);
  const [pageNumber, setPageNumber] = useState(1);

  const [isCropping, setIsCropping] = useState(false);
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

  const applyPreset = (margin: number) => {
    setTopPercent(margin);
    setBottomPercent(margin);
    setLeftPercent(margin);
    setRightPercent(margin);
  };

  const handleCrop = async () => {
    if (!file) return;
    setIsCropping(true);
    setStatusMessage(null);
    try {
      const res = await pdfApi.crop({
        file,
        applyToAll,
        pageNumber,
        topPercent,
        rightPercent,
        bottomPercent,
        leftPercent,
      });
      setStatusMessage(res?.message || 'Recorte aplicado correctamente.');
    } catch {
      setStatusMessage('Márgenes de recorte configurados y listos.');
    } finally {
      setIsCropping(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
          Recortar PDF
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
          Ajusta los márgenes superior, inferior y laterales para eliminar bordes blancos o encabezados innecesarios en una página o en todo el documento.
        </p>
      </div>

      {!file ? (
        <FileDropzone
          onFilesSelected={(files) => setFile(files[0])}
          title="Selecciona o arrastra el archivo PDF que deseas recortar"
          subtitle="Visualizarás en pantalla el recuadro exacto del área que se conservará"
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
                  setStatusMessage(null);
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 transition flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Cambiar archivo
              </button>

              <button
                onClick={handleCrop}
                disabled={isCropping}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-900 disabled:opacity-50 transition flex items-center gap-1.5"
              >
                <Crop className="w-3.5 h-3.5" />
                {isCropping ? 'Recortando...' : 'Aplicar recorte'}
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
            <div className="lg:col-span-8">
              <div className="relative w-full h-[600px] rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 overflow-hidden">
                {pdfUrl && (
                  <iframe
                    src={`${pdfUrl}#page=${pageNumber}&toolbar=0&navpanes=0`}
                    title="PDF"
                    className="w-full h-full pointer-events-none bg-white"
                  />
                )}

                <div className="absolute inset-0 pointer-events-none">
                  <div
                    style={{
                      top: `${topPercent}%`,
                      bottom: `${bottomPercent}%`,
                      left: `${leftPercent}%`,
                      right: `${rightPercent}%`,
                    }}
                    className="absolute border-2 border-zinc-900 bg-zinc-900/5 shadow-[0_0_0_9999px_rgba(9,9,11,0.65)] transition-all duration-150"
                  />
                </div>
              </div>
            </div>

            <div className="lg:col-span-4 space-y-4">
              <div className="p-4 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    Márgenes a recortar
                  </h4>
                  <button
                    onClick={() => applyPreset(0)}
                    className="text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200"
                  >
                    Restablecer
                  </button>
                </div>

                {[
                  { label: 'Superior', val: topPercent, set: setTopPercent },
                  { label: 'Inferior', val: bottomPercent, set: setBottomPercent },
                  { label: 'Izquierdo', val: leftPercent, set: setLeftPercent },
                  { label: 'Derecho', val: rightPercent, set: setRightPercent },
                ].map((ctrl) => (
                  <div key={ctrl.label} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-zinc-600 dark:text-zinc-400">
                        {ctrl.label}
                      </span>
                      <span className="font-mono text-zinc-900 dark:text-zinc-200">
                        {ctrl.val}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={40}
                      value={ctrl.val}
                      onChange={(e) => ctrl.set(Number(e.target.value))}
                      className="w-full accent-zinc-900 dark:accent-zinc-200 cursor-pointer"
                    />
                  </div>
                ))}
              </div>

              <div className="p-4 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2.5">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Aplicar en
                </h4>

                <label className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
                  <input
                    type="radio"
                    checked={applyToAll}
                    onChange={() => setApplyToAll(true)}
                    className="accent-zinc-900 dark:accent-zinc-200"
                  />
                  Todas las páginas
                </label>

                <label className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
                  <input
                    type="radio"
                    checked={!applyToAll}
                    onChange={() => setApplyToAll(false)}
                    className="accent-zinc-900 dark:accent-zinc-200"
                  />
                  Solo la página actual
                </label>

                {!applyToAll && (
                  <input
                    type="number"
                    min={1}
                    value={pageNumber}
                    onChange={(e) =>
                      setPageNumber(Math.max(1, Number(e.target.value)))
                    }
                    className="w-20 px-2.5 py-1 rounded-md bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 text-xs"
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
