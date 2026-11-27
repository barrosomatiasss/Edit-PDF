import { useEffect, useState } from 'react';

export function TitleBar() {
  const [isMaximized, setIsMaximized] = useState(false);

  useEffect(() => {
    let cleanup: (() => void) | undefined;
    if (window.electronAPI) {
      window.electronAPI
        .isWindowMaximized()
        .then((val) => setIsMaximized(Boolean(val)))
        .catch(() => {});
      cleanup = window.electronAPI.onMaximizedChange((val) => {
        setIsMaximized(Boolean(val));
      });
    }
    return () => {
      cleanup?.();
    };
  }, []);

  return (
    <header
      style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
      className="h-9 shrink-0 w-full bg-white dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800/90 pl-3.5 flex items-center justify-between select-none transition-colors"
    >
      {/* Izquierda: Logo + Nombre exactamente al mismo nivel central */}
      <div className="flex items-center gap-2 h-full">
        <img
          src="./icon.svg"
          alt="Edit-PDF"
          className="w-4 h-4 object-contain shrink-0"
          draggable={false}
        />
        <span className="text-xs font-semibold tracking-tight leading-none text-zinc-800 dark:text-zinc-200">
          Edit-PDF
        </span>
      </div>

      {/* Derecha: Controles de ventana integrados al mismo nivel (estilo Antigravity / VS Code) */}
      <div
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
        className="flex items-center h-full"
      >
        <button
          type="button"
          onClick={() => window.electronAPI?.minimizeWindow()}
          title="Minimizar"
          className="h-full w-11 flex items-center justify-center text-zinc-500 dark:text-zinc-400 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
        >
          <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
            <path
              d="M1 5h8"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
          </svg>
        </button>

        <button
          type="button"
          onClick={() => window.electronAPI?.toggleMaximizeWindow()}
          title={isMaximized ? 'Restaurar' : 'Maximizar'}
          className="h-full w-11 flex items-center justify-center text-zinc-500 dark:text-zinc-400 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
        >
          {isMaximized ? (
            <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
              <path
                d="M3 3V1.8c0-.44.36-.8.8-.8h4.4c.44 0 .8.36.8.8v4.4c0 .44-.36.8-.8.8H7"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.1"
              />
              <rect
                x="1"
                y="3"
                width="6"
                height="6"
                rx="0.8"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.1"
              />
            </svg>
          ) : (
            <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
              <rect
                x="1.5"
                y="1.5"
                width="7"
                height="7"
                rx="1"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.2"
              />
            </svg>
          )}
        </button>

        <button
          type="button"
          onClick={() => window.electronAPI?.closeWindow()}
          title="Cerrar"
          className="h-full w-11 flex items-center justify-center text-zinc-500 dark:text-zinc-400 hover:bg-[#e81123] hover:text-white transition-colors"
        >
          <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
            <path
              d="M1.5 1.5l7 7M8.5 1.5l-7 7"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>
    </header>
  );
}
