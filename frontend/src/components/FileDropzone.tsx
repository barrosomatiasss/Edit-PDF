import React, { useRef, useState } from 'react';
import { Upload, FileText } from 'lucide-react';

interface FileDropzoneProps {
  multiple?: boolean;
  onFilesSelected: (files: File[]) => void;
  title?: string;
  subtitle?: string;
  compact?: boolean;
}

export function FileDropzone({
  multiple = false,
  onFilesSelected,
  title = 'Seleccionar o arrastrar archivo PDF',
  subtitle,
  compact = false,
}: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const droppedFiles = Array.from(e.dataTransfer.files).filter(
      (file) =>
        file.type === 'application/pdf' ||
        file.name.toLowerCase().endsWith('.pdf')
    );
    if (droppedFiles.length > 0) {
      onFilesSelected(multiple ? droppedFiles : [droppedFiles[0]]);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const selected = Array.from(e.target.files);
    if (selected.length > 0) {
      onFilesSelected(multiple ? selected : [selected[0]]);
    }
    e.target.value = '';
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={() => inputRef.current?.click()}
      className={`cursor-pointer rounded-xl border border-dashed transition-colors flex flex-col items-center justify-center text-center ${
        compact ? 'p-6' : 'p-14'
      } ${
        isDragging
          ? 'border-zinc-500 bg-zinc-100 dark:bg-zinc-900'
          : 'border-zinc-300 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 hover:border-zinc-400 dark:hover:border-zinc-700 hover:bg-zinc-100/60 dark:hover:bg-zinc-900'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple={multiple}
        onChange={handleChange}
        className="hidden"
      />

      <div
        className={`rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 flex items-center justify-center ${
          compact ? 'w-9 h-9 mb-2.5' : 'w-12 h-12 mb-3'
        }`}
      >
        {multiple ? (
          <Upload className={compact ? 'w-4 h-4' : 'w-5 h-5'} />
        ) : (
          <FileText className={compact ? 'w-4 h-4' : 'w-5 h-5'} />
        )}
      </div>

      <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
        {title}
      </span>
      {subtitle && (
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 max-w-md">
          {subtitle}
        </p>
      )}
    </div>
  );
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}
