const getApiBaseUrl = () =>
  localStorage.getItem('editpdf_api_url') ||
  import.meta.env.VITE_API_URL ||
  'http://localhost:8000/api/pdf';

export interface PdfTextSpan {
  id: string;
  pageNumber: number;
  originalText: string;
  text: string;
  bbox: [number, number, number, number];
  origin: [number, number];
  xPercent: number;
  yPercent: number;
  widthPercent: number;
  heightPercent: number;
  fontName: string;
  fontSize: number;
  flags: number;
  color: string;
}

export interface ExtractedPdfPagesResponse {
  totalPages: number;
  embeddedFonts?: Record<string, string>;
  pages: {
    pageNumber: number;
    width: number;
    height: number;
    spans: PdfTextSpan[];
  }[];
}

export interface OcrPageResult {
  pageNumber: number;
  text: string;
  wordCount: number;
  confidence: number;
}

export interface OcrResultResponse {
  status: string;
  language: string;
  totalPagesProcessed: number;
  totalWords: number;
  averageConfidence: number;
  fullText: string;
  pages: OcrPageResult[];
  searchablePdfBase64?: string;
}

export function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export const pdfApi = {
  async checkHealth(): Promise<boolean> {
    try {
      const healthUrl = getApiBaseUrl().replace('/api/pdf', '/health');
      const res = await fetch(healthUrl);
      return res.ok;
    } catch {
      return false;
    }
  },

  async extractTextSpans(file: File): Promise<ExtractedPdfPagesResponse> {
    const formData = new FormData();
    formData.append('file', file);

    const res = await fetch(`${getApiBaseUrl()}/extract-text`, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) {
      throw new Error('No se pudo extraer la estructura de texto del PDF');
    }
    return res.json();
  },

  async edit(file: File, modifiedSpans: PdfTextSpan[]): Promise<Blob> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('modifications', JSON.stringify(modifiedSpans));

    const res = await fetch(`${getApiBaseUrl()}/edit`, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(errText || 'Error al guardar los cambios en el PDF');
    }
    return res.blob();
  },

  async previewEditedPage(
    file: File,
    pageNumber: number,
    modifiedSpans: PdfTextSpan[]
  ): Promise<Blob> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('page_number', String(pageNumber));
    formData.append('modifications', JSON.stringify(modifiedSpans));

    const res = await fetch(`${getApiBaseUrl()}/preview-edit-page`, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) {
      throw new Error('No se pudo renderizar la vista previa vectorial');
    }
    return res.blob();
  },

  async merge(
    files: File[],
    options?: { pageRanges?: string[]; rotations?: number[] }
  ): Promise<Blob> {
    const formData = new FormData();
    files.forEach((f) => formData.append('files', f));
    if (options?.pageRanges) {
      formData.append('page_ranges', JSON.stringify(options.pageRanges));
    }
    if (options?.rotations) {
      formData.append('rotations', JSON.stringify(options.rotations));
    }

    const res = await fetch(`${getApiBaseUrl()}/merge`, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(errText || 'Error al unir los archivos PDF');
    }
    return res.blob();
  },

  async crop(params: {
    file: File;
    applyToAll: boolean;
    pageNumber: number;
    topPercent: number;
    rightPercent: number;
    bottomPercent: number;
    leftPercent: number;
  }): Promise<Blob> {
    const formData = new FormData();
    formData.append('file', params.file);
    formData.append('apply_to_all', String(params.applyToAll));
    formData.append('page_number', String(params.pageNumber));
    formData.append('top_percent', String(params.topPercent));
    formData.append('right_percent', String(params.rightPercent));
    formData.append('bottom_percent', String(params.bottomPercent));
    formData.append('left_percent', String(params.leftPercent));

    const res = await fetch(`${getApiBaseUrl()}/crop`, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(errText || 'Error al recortar el PDF');
    }
    return res.blob();
  },

  async convertToWord(
    file: File,
    options: {
      preserveTables: boolean;
      extractImages: boolean;
      pageRange: string;
    }
  ): Promise<Blob> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('preserve_tables', String(options.preserveTables));
    formData.append('extract_images', String(options.extractImages));
    formData.append('page_range', options.pageRange);

    const res = await fetch(`${getApiBaseUrl()}/to-word`, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(errText || 'Error al convertir PDF a Word');
    }
    return res.blob();
  },

  async runOcr(
    file: File,
    options: {
      language: string;
      deskew: boolean;
      enhanceContrast: boolean;
      pageRange?: string;
    }
  ): Promise<OcrResultResponse> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('language', options.language);
    formData.append('deskew', String(options.deskew));
    formData.append('enhance_contrast', String(options.enhanceContrast));
    formData.append('page_range', options.pageRange || 'all');

    const res = await fetch(`${getApiBaseUrl()}/ocr`, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(errText || 'Error al ejecutar OCR en el PDF');
    }
    return res.json();
  },
};
