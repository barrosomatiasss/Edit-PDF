import { FileText, ArrowRight, X, EyeOff } from 'lucide-react';
import { formatFileSize } from './FileDropzone';

interface SharedFilePromptProps {
  sharedFile: File | null;
  visible: boolean;
  onUseFile: (file: File) => void;
  onDismiss: () => void;
}

export function SharedFilePrompt({
  sharedFile,
  visible,
  onUseFile,
  onDismiss,
}: SharedFilePromptProps) {
  if (!sharedFile || !visible) return null;

  return (
    <div className="p-3 px-4 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-sm flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-8 h-8 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 flex items-center justify-center shrink-0">
          <FileText className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-medium text-zinc-800 dark:text-zinc-200 truncate">
            Documento reciente disponible:{' '}
            <span className="font-semibold text-zinc-900 dark:text-white">
              {sharedFile.name}
            </span>
          </p>
          <p className="text-[11px] text-zinc-500">
            {formatFileSize(sharedFile.size)} • Puedes continuar trabajando con este archivo o esconder este aviso
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          onClick={() => onUseFile(sharedFile)}
          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-900 transition flex items-center gap-1.5"
        >
          <span>Usar este PDF</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={onDismiss}
          title="Esconder sugerencia de documento activo"
          className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 transition flex items-center gap-1"
        >
          <EyeOff className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Ocultar</span>
          <X className="w-3 h-3 sm:hidden" />
        </button>
      </div>
    </div>
  );
}
