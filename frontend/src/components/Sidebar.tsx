import React from 'react';
import {
  LayoutGrid,
  FilePenLine,
  Files,
  Crop,
  FileOutput,
  ScanText,
  Sun,
  Moon,
  Settings,
  PanelLeftClose,
} from 'lucide-react';

export type ToolId =
  | 'home'
  | 'edit'
  | 'merge'
  | 'crop'
  | 'to-word'
  | 'ocr'
  | 'settings';

interface SidebarProps {
  activeTool: ToolId;
  onSelectTool: (tool: ToolId) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onCollapse: () => void;
}

export const TOOLS: {
  id: Exclude<ToolId, 'settings'>;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'home', label: 'Recientes', icon: LayoutGrid },
  { id: 'edit', label: 'Editar PDF', icon: FilePenLine },
  { id: 'merge', label: 'Unir PDFs', icon: Files },
  { id: 'crop', label: 'Recortar PDF', icon: Crop },
  { id: 'to-word', label: 'PDF a Word', icon: FileOutput },
  { id: 'ocr', label: 'Texto OCR', icon: ScanText },
];

export function Sidebar({
  activeTool,
  onSelectTool,
  theme,
  onToggleTheme,
  onCollapse,
}: SidebarProps) {
  return (
    <aside className="w-56 shrink-0 border-r border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex flex-col justify-between select-none transition-colors">
      <div>
        {/* Cabecera de marca con el logo arriba de Recientes + botón para ocultar el panel */}
        <div className="px-4 py-3.5 border-b border-zinc-200 dark:border-zinc-800/80 flex items-center justify-between gap-2">
          <div
            onClick={() => onSelectTool('home')}
            className="flex items-center gap-2.5 cursor-pointer min-w-0"
          >
            <img
              src="./icon.svg"
              alt="Edit-PDF"
              className="w-8 h-8 object-contain shrink-0"
              draggable={false}
            />
            <span className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 truncate">
              Edit-PDF
            </span>
          </div>

          <button
            type="button"
            onClick={onCollapse}
            title="Ocultar panel lateral (Ctrl+B)"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors shrink-0"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        </div>

        <nav className="p-3 space-y-1">
          {TOOLS.map((tool) => {
            const Icon = tool.icon;
            const isActive = activeTool === tool.id;
            return (
              <button
                key={tool.id}
                onClick={() => onSelectTool(tool.id)}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors flex items-center gap-3 ${
                  isActive
                    ? 'bg-zinc-900 text-white dark:bg-zinc-800 dark:text-white'
                    : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/50 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                <Icon
                  className={`w-4 h-4 ${
                    isActive
                      ? 'text-white dark:text-zinc-100'
                      : 'text-zinc-500 dark:text-zinc-400'
                  }`}
                />
                <span>{tool.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Controles inferiores: Modo Claro/Oscuro y Ajustes */}
      <div className="p-3 border-t border-zinc-200 dark:border-zinc-800 space-y-1">
        <button
          onClick={onToggleTheme}
          className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/50 hover:text-zinc-900 dark:hover:text-zinc-200 transition-colors flex items-center justify-between"
        >
          <span className="flex items-center gap-3">
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
            ) : (
              <Moon className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
            )}
            <span>{theme === 'dark' ? 'Modo claro' : 'Modo oscuro'}</span>
          </span>
        </button>

        <button
          onClick={() => onSelectTool('settings')}
          className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors flex items-center gap-3 ${
            activeTool === 'settings'
              ? 'bg-zinc-900 text-white dark:bg-zinc-800 dark:text-white'
              : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/50 hover:text-zinc-900 dark:hover:text-zinc-200'
          }`}
        >
          <Settings
            className={`w-4 h-4 ${
              activeTool === 'settings'
                ? 'text-white dark:text-zinc-100'
                : 'text-zinc-500 dark:text-zinc-400'
            }`}
          />
          <span>Ajustes</span>
        </button>
      </div>
    </aside>
  );
}
