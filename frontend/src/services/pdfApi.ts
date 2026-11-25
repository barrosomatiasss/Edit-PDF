const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:8000/api/pdf';
const HEALTH_URL = API_BASE_URL.replace('/api/pdf', '/health');

export interface TextAnnotationPayload {
  id: string;
  pageNumber: number;
  xPercent: number;
  yPercent: number;
  text: string;
  fontSize: number;
  color: string;
}

export const pdfApi = {
  async checkHealth(): Promise<boolean> {
    try {
      const res = await fetch(HEALTH_URL);
      return res.ok;
    } catch {
      return false;
    }
  },

  async merge(files: File[]) {
    const formData = new FormData();
    files.forEach((f) => formData.append('files', f));
    const res = await fetch(`${API_BASE_URL}/merge`, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) throw new Error('Error al unir los archivos PDF');
    return res.json();
  },

  async crop(params: {
    file: File;
    applyToAll: boolean;
    pageNumber: number;
    topPercent: number;
    rightPercent: number;
    bottomPercent: number;
    leftPercent: number;
  }) {
    const formData = new FormData();
    formData.append('file', params.file);
    formData.append('apply_to_all', String(params.applyToAll));
    formData.append('page_number', String(params.pageNumber));
    formData.append('top_percent', String(params.topPercent));
    formData.append('right_percent', String(params.rightPercent));
    formData.append('bottom_percent', String(params.bottomPercent));
    formData.append('left_percent', String(params.leftPercent));

    const res = await fetch(`${API_BASE_URL}/crop`, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) throw new Error('Error al recortar el PDF');
    return res.json();
  },

  async edit(file: File, annotations: TextAnnotationPayload[]) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('annotations', JSON.stringify(annotations));

    const res = await fetch(`${API_BASE_URL}/edit`, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) throw new Error('Error al aplicar ediciones al PDF');
    return res.json();
  },

  async convertToWord(
    file: File,
    options: { preserveTables: boolean; extractImages: boolean; pageRange: string }
  ) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('preserve_tables', String(options.preserveTables));
    formData.append('extract_images', String(options.extractImages));
    formData.append('page_range', options.pageRange);

    const res = await fetch(`${API_BASE_URL}/to-word`, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) throw new Error('Error al convertir PDF a Word');
    return res.json();
  },

  async runOcr(
    file: File,
    options: { language: string; deskew: boolean; enhanceContrast: boolean }
  ) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('language', options.language);
    formData.append('deskew', String(options.deskew));
    formData.append('enhance_contrast', String(options.enhanceContrast));

    const res = await fetch(`${API_BASE_URL}/ocr`, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) throw new Error('Error al ejecutar OCR en el PDF');
    return res.json();
  },
};
