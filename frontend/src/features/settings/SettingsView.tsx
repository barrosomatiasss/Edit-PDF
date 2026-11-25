import { useState } from 'react';
import { CheckCircle2, RotateCcw, Save } from 'lucide-react';

interface SettingsViewProps {
  theme: 'light' | 'dark';
  onChangeTheme: (theme: 'light' | 'dark') => void;
}

export function SettingsView({ theme, onChangeTheme }: SettingsViewProps) {
  const [defaultOcrLang, setDefaultOcrLang] = useState(
    () => localStorage.getItem('editpdf_ocr_lang') || 'es'
  );
  const [defaultFontSize, setDefaultFontSize] = useState(
    () => Number(localStorage.getItem('editpdf_font_size')) || 16
  );
  const [outputSuffix, setOutputSuffix] = useState(
    () => localStorage.getItem('editpdf_suffix') || '_editado'
  );
  const [apiUrl, setApiUrl] = useState(
    () =>
      localStorage.getItem('editpdf_api_url') ||
      'http://localhost:8000/api/pdf'
  );
  const [autoOpenOutput, setAutoOpenOutput] = useState(
    () => localStorage.getItem('editpdf_auto_open') !== 'false'
  );
  const [savedBanner, setSavedBanner] = useState(false);

  const handleSave = () => {
    localStorage.setItem('editpdf_ocr_lang', defaultOcrLang);
    localStorage.setItem('editpdf_font_size', String(defaultFontSize));
    localStorage.setItem('editpdf_suffix', outputSuffix);
    localStorage.setItem('editpdf_api_url', apiUrl);
    localStorage.setItem('editpdf_auto_open', String(autoOpenOutput));
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 3000);
  };

  const handleReset = () => {
    setDefaultOcrLang('es');
    setDefaultFontSize(16);
    setOutputSuffix('_editado');
    setApiUrl('http://localhost:8000/api/pdf');
    setAutoOpenOutput(true);
    onChangeTheme('dark');
    localStorage.clear();
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
          Ajustes de la aplicación
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
          Personaliza la apariencia, los valores predeterminados de las herramientas y la conexión con el motor de procesamiento.
        </p>
      </div>

      {savedBanner && (
        <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>Preferencias guardadas correctamente.</span>
        </div>
      )}

      {/* Apariencia */}
      <div className="p-5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-4">
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          Apariencia
        </h2>

        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
              Tema de la interfaz
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Alterna entre el diseño claro formal y el modo oscuro de descanso visual.
            </p>
          </div>

          <div className="inline-flex rounded-lg p-1 bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
            <button
              onClick={() => onChangeTheme('light')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition ${
                theme === 'light'
                  ? 'bg-white text-zinc-900 shadow-sm'
                  : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              Claro
            </button>
            <button
              onClick={() => onChangeTheme('dark')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition ${
                theme === 'dark'
                  ? 'bg-zinc-800 text-white shadow-sm'
                  : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              Oscuro
            </button>
          </div>
        </div>
      </div>

      {/* Valores por defecto de herramientas */}
      <div className="p-5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-4">
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          Preferencias de documentos
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
              Idioma predeterminado para OCR
            </label>
            <select
              value={defaultOcrLang}
              onChange={(e) => setDefaultOcrLang(e.target.value)}
              className="mt-1.5 w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none"
            >
              <option value="es">Español</option>
              <option value="en">Inglés</option>
              <option value="pt">Portugués</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
              Tamaño de fuente inicial (Editor)
            </label>
            <input
              type="number"
              min={8}
              max={72}
              value={defaultFontSize}
              onChange={(e) => setDefaultFontSize(Number(e.target.value))}
              className="mt-1.5 w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
            Sufijo para archivos exportados
          </label>
          <input
            type="text"
            value={outputSuffix}
            onChange={(e) => setOutputSuffix(e.target.value)}
            placeholder="_editado"
            className="mt-1.5 w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none"
          />
        </div>

        <label className="flex items-center justify-between pt-2 border-t border-zinc-200 dark:border-zinc-800 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
          <span>Descargar o abrir automáticamente el archivo al finalizar</span>
          <input
            type="checkbox"
            checked={autoOpenOutput}
            onChange={(e) => setAutoOpenOutput(e.target.checked)}
            className="accent-zinc-900 dark:accent-zinc-200"
          />
        </label>
      </div>

      {/* Conexión con motor */}
      <div className="p-5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-3">
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          Motor de procesamiento (Docker / Local)
        </h2>
        <div>
          <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
            URL del servicio backend
          </label>
          <input
            type="text"
            value={apiUrl}
            onChange={(e) => setApiUrl(e.target.value)}
            className="mt-1.5 w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm font-mono text-zinc-900 dark:text-zinc-100 focus:outline-none"
          />
        </div>
      </div>

      {/* Acciones */}
      <div className="flex items-center justify-between pt-2">
        <button
          onClick={handleReset}
          className="px-4 py-2 rounded-lg text-xs font-medium bg-zinc-200 dark:bg-zinc-800 hover:bg-zinc-300 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 transition flex items-center gap-2"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Restaurar valores por defecto
        </button>

        <button
          onClick={handleSave}
          className="px-5 py-2 rounded-lg text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-900 transition flex items-center gap-2"
        >
          <Save className="w-3.5 h-3.5" />
          Guardar ajustes
        </button>
      </div>
    </div>
  );
}
