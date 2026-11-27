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
}: SidebarProps) {
  return (
    <aside className="w-56 shrink-0 border-r border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex flex-col justify-between select-none transition-colors">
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
