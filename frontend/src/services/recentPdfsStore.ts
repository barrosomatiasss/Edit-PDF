import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface RecentPdfRecord {
  id: string;
  name: string;
  size: number;
  pageCount: number;
  thumbnailDataUrl: string | null;
  openedAt: number;
  file: File;
}

interface StoredPdfEntry {
  id: string;
  name: string;
  size: number;
  type: string;
  pageCount: number;
  thumbnailDataUrl: string | null;
  openedAt: number;
  buffer: ArrayBuffer;
}

const DB_NAME = 'editpdf_recent_files_db';
const STORE_NAME = 'recent_pdfs';
const DB_VERSION = 1;
const MAX_RECENT_FILES = 16;

function openRecentDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function generatePdfCoverPreview(
  arrayBuffer: ArrayBuffer
): Promise<{ pageCount: number; thumbnailDataUrl: string | null }> {
  try {
    const copy = arrayBuffer.slice(0);
    const loadingTask = pdfjsLib.getDocument({ data: copy });
    const pdf = await loadingTask.promise;
    const pageCount = pdf.numPages;

    const page = await pdf.getPage(1);
    const unscaledVp = page.getViewport({ scale: 1.0 });
    const targetWidth = 260;
    const scale = targetWidth / unscaledVp.width;
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { pageCount, thumbnailDataUrl: null };
    }

    await page.render({ canvasContext: ctx, viewport }).promise;
    const thumbnailDataUrl = canvas.toDataURL('image/jpeg', 0.85);
    return { pageCount, thumbnailDataUrl };
  } catch {
    return { pageCount: 1, thumbnailDataUrl: null };
  }
}

export async function loadRecentPdfs(): Promise<RecentPdfRecord[]> {
  try {
    const db = await openRecentDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const raw = (req.result as StoredPdfEntry[]) || [];
        raw.sort((a, b) => b.openedAt - a.openedAt);
        const records: RecentPdfRecord[] = raw.map((item) => ({
          id: item.id,
          name: item.name,
          size: item.size,
          pageCount: item.pageCount,
          thumbnailDataUrl: item.thumbnailDataUrl,
          openedAt: item.openedAt,
          file: new File([item.buffer], item.name, {
            type: item.type || 'application/pdf',
            lastModified: item.openedAt,
          }),
        }));
        resolve(records);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveRecentPdf(file: File): Promise<RecentPdfRecord[]> {
  try {
    const buffer = await file.arrayBuffer();
    const { pageCount, thumbnailDataUrl } = await generatePdfCoverPreview(buffer);
    const id = `${file.name}__${file.size}`;
    const entry: StoredPdfEntry = {
      id,
      name: file.name,
      size: file.size,
      type: file.type || 'application/pdf',
      pageCount,
      thumbnailDataUrl,
      openedAt: Date.now(),
      buffer,
    };

    const db = await openRecentDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });

    // Mantener límite máximo de recientes
    const all = await loadRecentPdfs();
    if (all.length > MAX_RECENT_FILES) {
      const toDelete = all.slice(MAX_RECENT_FILES);
      for (const oldItem of toDelete) {
        await removeRecentPdf(oldItem.id);
      }
      return all.slice(0, MAX_RECENT_FILES);
    }
    return all;
  } catch {
    return loadRecentPdfs();
  }
}

export async function removeRecentPdf(id: string): Promise<RecentPdfRecord[]> {
  try {
    const db = await openRecentDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
  return loadRecentPdfs();
}

export async function clearAllRecentPdfs(): Promise<void> {
  try {
    const db = await openRecentDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}
