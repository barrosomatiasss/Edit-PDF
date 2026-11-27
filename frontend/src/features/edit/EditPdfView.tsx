import { useState, useEffect, useRef } from 'react';
import {
  FileText,
  RotateCcw,
  Download,
  ChevronLeft,
  ChevronRight,
  Search,
  Undo2,
  ZoomIn,
  ZoomOut,
  Check,
  X,
  Replace,
  LayoutGrid,
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { FileDropzone, formatFileSize } from '../../components/FileDropzone';
import { PageThumbnailsDrawer } from '../../components/PageThumbnailsDrawer';
import { SharedFilePrompt } from '../../components/SharedFilePrompt';
import { SharedWorkspaceProps } from '../../App';
import {
  pdfApi,
  PdfTextSpan,
  triggerBlobDownload,
} from '../../services/pdfApi';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

function sanitizeFontAlias(rawName: string): string {
  const clean = (rawName || 'Helvetica').replace(/^[A-Z]{6}\+/, '');
  return `PDF_${clean.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
}

async function registerEmbeddedPdfFonts(
  embeddedFonts?: Record<string, string>
) {
  if (!embeddedFonts || typeof FontFace === 'undefined') return;
  for (const [fontName, b64] of Object.entries(embeddedFonts)) {
    try {
      const alias = sanitizeFontAlias(fontName);
      const binStr = atob(b64);
      const bytes = new Uint8Array(binStr.length);
      for (let i = 0; i < binStr.length; i++) {
        bytes[i] = binStr.charCodeAt(i);
      }
      const face = new FontFace(alias, bytes.buffer);
      const loaded = await face.load();
      document.fonts.add(loaded);
    } catch {
      // Fallback a la familia tipográfica cargada
    }
  }
}

function getCssFontFamily(pdfFontName: string): string {
  const alias = sanitizeFontAlias(pdfFontName);
  const clean = (pdfFontName || '').toLowerCase();
  if (clean.includes('ubuntu')) {
    return `"${alias}", "Ubuntu", Arial, sans-serif`;
  }
  if (clean.includes('montserrat')) {
    return `"${alias}", "Montserrat", Arial, sans-serif`;
  }
  if (clean.includes('roboto')) {
    return `"${alias}", "Roboto", Arial, sans-serif`;
  }
  if (clean.includes('open') && clean.includes('sans')) {
    return `"${alias}", "Open Sans", Arial, sans-serif`;
  }
  if (clean.includes('lato')) {
    return `"${alias}", "Lato", Arial, sans-serif`;
  }
  if (clean.includes('calibri')) {
    return `"${alias}", Calibri, "Open Sans", Arial, sans-serif`;
  }
  if (
    clean.includes('times') ||
    clean.includes('georgia') ||
    clean.includes('serif') ||
    clean.includes('garamond') ||
    clean.includes('cambria')
  ) {
    return `"${alias}", Georgia, "Times New Roman", Times, serif`;
  }
  if (
    clean.includes('courier') ||
    clean.includes('mono') ||
    clean.includes('consolas')
  ) {
    return `"${alias}", "Courier New", Courier, monospace`;
  }
  return `"${alias}", "Inter", Arial, Helvetica, sans-serif`;
}

function isBoldFont(pdfFontName: string, flags: number): boolean {
  const clean = (pdfFontName || '').toLowerCase();
  return (
    clean.includes('bold') ||
    clean.includes('black') ||
    clean.includes('heavy') ||
    clean.includes('demi') ||
    Boolean(flags & 16)
  );
}

function isItalicFont(pdfFontName: string, flags: number): boolean {
  const clean = (pdfFontName || '').toLowerCase();
  return (
    clean.includes('italic') ||
    clean.includes('oblique') ||
    Boolean(flags & 2)
  );
}

function parseHexToRgb(hex: string): [number, number, number] {
  const clean = (hex || '#000000').replace('#', '');
  if (clean.length !== 6) return [0, 0, 0];
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function detectActualTextAndBgColors(
  baseImageData: ImageData,
  x0: number,
  y0: number,
  x1: number,
  y1: number
): { bgRgb: [number, number, number]; textHex: string } {
  const W = baseImageData.width;
  const H = baseImageData.height;
  const src = baseImageData.data;

  const borderSamples: [number, number, number][] = [];
  const stepX = Math.max(1, Math.floor((x1 - x0) / 25));

  for (let gx = x0; gx <= x1; gx += stepX) {
    for (const dy of [-5, -3, 3, 5]) {
      const sy = dy < 0 ? Math.max(0, y0 + dy) : Math.min(H - 1, y1 + dy);
      const idx = (sy * W + gx) * 4;
      borderSamples.push([src[idx], src[idx + 1], src[idx + 2]]);
    }
  }

  const rs = borderSamples.map((c) => c[0]).sort((a, b) => a - b);
  const gs = borderSamples.map((c) => c[1]).sort((a, b) => a - b);
  const bs = borderSamples.map((c) => c[2]).sort((a, b) => a - b);
  const mid = Math.floor(borderSamples.length / 2) || 0;
  const bgRgb: [number, number, number] = [
    rs[mid] ?? 255,
    gs[mid] ?? 255,
    bs[mid] ?? 255,
  ];

  let maxDist = -1;
  let bestTextRgb: [number, number, number] = [0, 0, 0];
  const centerY0 = Math.floor(y0 + (y1 - y0) * 0.2);
  const centerY1 = Math.ceil(y0 + (y1 - y0) * 0.75);

  for (let py = centerY0; py <= centerY1; py += 2) {
    for (let px = x0; px <= x1; px += 2) {
      const idx = (py * W + px) * 4;
      const r = src[idx];
      const g = src[idx + 1];
      const b = src[idx + 2];
      const dist =
        Math.abs(r - bgRgb[0]) +
        Math.abs(g - bgRgb[1]) +
        Math.abs(b - bgRgb[2]);
      if (dist > maxDist) {
        maxDist = dist;
        bestTextRgb = [r, g, b];
      }
    }
  }

  const textHex = `#${bestTextRgb[0].toString(16).padStart(2, '0')}${bestTextRgb[1]
    .toString(16)
    .padStart(2, '0')}${bestTextRgb[2].toString(16).padStart(2, '0')}`;

  return { bgRgb, textHex };
}

interface GlyphBoundsPx {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  originXPx: number;
  originYPx: number;
  fontSizePx: number;
  originalWidthPx: number;
}

function computeExactGlyphBoundsPx(
  targetSpan: PdfTextSpan,
  unmodifiedNeighbors: PdfTextSpan[],
  pageWidthPt: number,
  pageHeightPt: number,
  canvasW: number,
  canvasH: number
): GlyphBoundsPx {
  const scaleX = pageWidthPt > 0 ? canvasW / pageWidthPt : 1.0;
  const scaleY = pageHeightPt > 0 ? canvasH / pageHeightPt : 1.0;

  const fontSizePx = targetSpan.fontSize * scaleY;
  const originXPx = targetSpan.origin[0] * scaleX;
  const originYPx = targetSpan.origin[1] * scaleY;

  const rawX0 = Math.floor((targetSpan.xPercent / 100) * canvasW);
  const rawX1 = Math.ceil(
    ((targetSpan.xPercent + targetSpan.widthPercent) / 100) * canvasW
  );
  const rawY0 = Math.floor((targetSpan.yPercent / 100) * canvasH);
  const rawY1 = Math.ceil(
    ((targetSpan.yPercent + targetSpan.heightPercent) / 100) * canvasH
  );

  const hasDescenders = /[gjpqy,;()Q]/.test(targetSpan.originalText);

  const ourGlyphTop = Math.floor(originYPx - fontSizePx * 0.80);
  const ourGlyphBot = Math.ceil(
    originYPx + fontSizePx * (hasDescenders ? 0.25 : 0.07)
  );

  let y0 = Math.max(0, Math.min(rawY0, ourGlyphTop) - 2);
  let y1 = Math.min(
    canvasH - 1,
    hasDescenders ? Math.max(rawY1, ourGlyphBot) + 2 : ourGlyphBot + 2
  );

  const x0 = Math.max(0, rawX0 - 3);
  const x1 = Math.min(canvasW - 1, rawX1 + 3);

  for (const nb of unmodifiedNeighbors) {
    const nbX0 = Math.floor((nb.xPercent / 100) * canvasW);
    const nbX1 = Math.ceil(((nb.xPercent + nb.widthPercent) / 100) * canvasW);

    const horizontalOverlap = Math.min(x1, nbX1) - Math.max(x0, nbX0);
    if (horizontalOverlap <= 0) continue;

    const nbOriginYPx = nb.origin[1] * scaleY;
    const nbFontSizePx = nb.fontSize * scaleY;

    if (
      Math.abs(nbOriginYPx - originYPx) <
      Math.min(fontSizePx, nbFontSizePx) * 0.4
    ) {
      continue;
    }

    const nbHasDesc = /[gjpqy,;()Q]/.test(nb.originalText);
    const nbGlyphTop = Math.floor(nbOriginYPx - nbFontSizePx * 0.77);
    const nbGlyphBot = Math.ceil(
      nbOriginYPx + nbFontSizePx * (nbHasDesc ? 0.24 : 0.06)
    );

    if (nbOriginYPx > originYPx) {
      const midGapY = Math.floor((ourGlyphBot + nbGlyphTop) / 2);
      const safeBot = Math.min(midGapY, nbGlyphTop - 1);
      if (y1 > safeBot) {
        y1 = Math.max(Math.ceil(originYPx + 1), safeBot);
      }
    } else if (nbOriginYPx < originYPx) {
      const midGapY = Math.ceil((nbGlyphBot + ourGlyphTop) / 2);
      const safeTop = Math.max(midGapY, nbGlyphBot + 1);
      if (y0 < safeTop) {
        y0 = Math.min(Math.floor(originYPx - fontSizePx * 0.72), safeTop);
      }
    }
  }

  return {
    x0,
    y0,
    x1,
    y1,
    originXPx,
    originYPx,
    fontSizePx,
    originalWidthPx: Math.max(10, rawX1 - rawX0),
  };
}

function eraseTextInCanvas(
  ctx: CanvasRenderingContext2D,
  baseImageData: ImageData,
  bounds: GlyphBoundsPx,
  textColorHex: string
) {
  const W = baseImageData.width;
  const H = baseImageData.height;
  const { x0, y0, x1, y1 } = bounds;
  if (x1 <= x0 || y1 <= y0) return;

  const rectW = x1 - x0 + 1;
  const rectH = y1 - y0 + 1;
  const src = baseImageData.data;
  const patch = ctx.createImageData(rectW, rectH);
  const dst = patch.data;

  const { bgRgb, textHex } = detectActualTextAndBgColors(
    baseImageData,
    x0,
    y0,
    x1,
    y1
  );
  const textRgb = parseHexToRgb(
    textColorHex && textColorHex !== '#000000' ? textColorHex : textHex
  );

  const totalContrast =
    Math.abs(textRgb[0] - bgRgb[0]) +
    Math.abs(textRgb[1] - bgRgb[1]) +
    Math.abs(textRgb[2] - bgRgb[2]);

  const minValidDist = Math.max(85, totalContrast * 0.85);
  let lastValidBg: [number, number, number] = bgRgb;

  const scanY0 = Math.max(0, y0 - 3);
  const scanY1 = Math.min(H - 1, y1 + 3);

  for (let col = 0; col < rectW; col++) {
    const gx = x0 + col;
    let bestColRgb: [number, number, number] | null = null;
    let bestDistFromText = -1;

    for (let sy = scanY0; sy <= scanY1; sy += 1) {
      const idx = (sy * W + gx) * 4;
      const r = src[idx];
      const g = src[idx + 1];
      const b = src[idx + 2];
      const distToText =
        Math.abs(r - textRgb[0]) +
        Math.abs(g - textRgb[1]) +
        Math.abs(b - textRgb[2]);

      if (distToText > bestDistFromText) {
        bestDistFromText = distToText;
        bestColRgb = [r, g, b];
      }
    }

    const colBg =
      bestColRgb && bestDistFromText >= minValidDist
        ? bestColRgb
        : lastValidBg;
    if (bestDistFromText >= minValidDist && bestColRgb) {
      lastValidBg = bestColRgb;
    }

    for (let row = 0; row < rectH; row++) {
      const dstIdx = (row * rectW + col) * 4;
      dst[dstIdx] = colBg[0];
      dst[dstIdx + 1] = colBg[1];
      dst[dstIdx + 2] = colBg[2];
      dst[dstIdx + 3] = 255;
    }
  }

  ctx.putImageData(patch, x0, y0);
}

function drawReplacementTextOnCanvas(
  ctx: CanvasRenderingContext2D,
  span: PdfTextSpan,
  bounds: GlyphBoundsPx,
  canvasW: number
) {
  if (!span.text) return;

  const fontFamily = getCssFontFamily(span.fontName);
  const weight = isBoldFont(span.fontName, span.flags) ? '700' : '400';
  const style = isItalicFont(span.fontName, span.flags) ? 'italic' : 'normal';

  let fontSizePx = bounds.fontSizePx;
  ctx.save();
  ctx.font = `${style} ${weight} ${fontSizePx}px ${fontFamily}`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = span.color || '#000000';

  const origMeasuredW = ctx.measureText(span.originalText || 'M').width;
  let stretchX = 1.0;
  if (origMeasuredW > 5 && bounds.originalWidthPx > 5) {
    const rawRatio = bounds.originalWidthPx / origMeasuredW;
    stretchX = Math.max(0.88, Math.min(1.12, rawRatio));
  }

  const maxAvailableWidth = Math.max(20, canvasW - bounds.originXPx - 10);
  const newMeasuredW = ctx.measureText(span.text).width * stretchX;
  if (newMeasuredW > maxAvailableWidth && newMeasuredW > 0) {
    const shrinkFactor = maxAvailableWidth / newMeasuredW;
    fontSizePx = Math.max(8, fontSizePx * shrinkFactor);
    ctx.font = `${style} ${weight} ${fontSizePx}px ${fontFamily}`;
  }

  ctx.translate(bounds.originXPx, bounds.originYPx);
  ctx.scale(stretchX, 1.0);
  ctx.fillText(span.text, 0, 0);
  ctx.restore();
}

async function extractPageSpansWithPdfJs(
  pdfDoc: pdfjsLib.PDFDocumentProxy,
  pageNumber: number
): Promise<PdfTextSpan[]> {
  const page = await pdfDoc.getPage(pageNumber);
  const vp = page.getViewport({ scale: 1.0 });
  const content = await page.getTextContent();

  const rawItems: {
    str: string;
    x0: number;
    x1: number;
    topY: number;
    botY: number;
    baselineY: number;
    fontHeight: number;
    fontName: string;
  }[] = [];

  for (const item of content.items) {
    if (!('str' in item) || !item.str.trim()) continue;
    const tx = item.transform;
    const fontHeight =
      Math.round(Math.hypot(tx[2], tx[3]) * 100) / 100 ||
      item.height ||
      12;
    const x0 = tx[4];
    const baselineY = vp.height - tx[5];
    const topY = baselineY - fontHeight * 0.85;
    const width = item.width || item.str.length * (fontHeight * 0.55);
    const botY = baselineY + fontHeight * 0.22;

    rawItems.push({
      str: item.str,
      x0,
      x1: x0 + width,
      topY,
      botY,
      baselineY,
      fontHeight,
      fontName: item.fontName || 'Helvetica',
    });
  }

  const mergedLines: typeof rawItems = [];
  for (const curr of rawItems) {
    const prev = mergedLines[mergedLines.length - 1];
    if (
      prev &&
      Math.abs(curr.baselineY - prev.baselineY) < curr.fontHeight * 0.25 &&
      Math.abs(curr.fontHeight - prev.fontHeight) < 2.0 &&
      curr.x0 >= prev.x0 - 5
    ) {
      const gap = curr.x0 - prev.x1;
      const needsSpace =
        gap > curr.fontHeight * 0.15 &&
        !prev.str.endsWith(' ') &&
        !curr.str.startsWith(' ');
      prev.str = prev.str + (needsSpace ? ' ' : '') + curr.str;
      prev.x0 = Math.min(prev.x0, curr.x0);
      prev.x1 = Math.max(prev.x1, curr.x1);
      prev.topY = Math.min(prev.topY, curr.topY);
      prev.botY = Math.max(prev.botY, curr.botY);
    } else {
      mergedLines.push({ ...curr });
    }
  }

  return mergedLines.map((line, idx) => {
    const w = line.x1 - line.x0;
    const h = line.botY - line.topY;
    return {
      id: `p${pageNumber}_s${idx + 1}`,
      pageNumber,
      originalText: line.str,
      text: line.str,
      bbox: [line.x0, line.topY, line.x1, line.botY],
      origin: [line.x0, line.baselineY],
      xPercent: (line.x0 / vp.width) * 100,
      yPercent: (line.topY / vp.height) * 100,
      widthPercent: (w / vp.width) * 100,
      heightPercent: (h / vp.height) * 100,
      fontName: line.fontName,
      fontSize: line.fontHeight,
      flags: 0,
      color: '#000000',
    };
  });
}

export function EditPdfView({
  sharedFile,
  showSharedPrompt,
  directLaunchFile,
  onConsumeDirectLaunch,
  onUpdateSharedFile,
  onDismissSharedPrompt,
  onNotify,
}: SharedWorkspaceProps) {
  const [file, setFile] = useState<File | null>(null);

  useEffect(() => {
    if (directLaunchFile) {
      setFile(directLaunchFile);
      onConsumeDirectLaunch?.();
    }
  }, [directLaunchFile, onConsumeDirectLaunch]);

  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [totalPages, setTotalPages] = useState(1);
  const [pageNumber, setPageNumber] = useState(1);

  const [pdfPageWidthPt, setPdfPageWidthPt] = useState(595);
  const [pdfPageHeightPt, setPdfPageHeightPt] = useState(842);
  const [canvasDisplayWidth, setCanvasDisplayWidth] = useState(595);
  const [canvasDisplayHeight, setCanvasDisplayHeight] = useState(842);
  const [zoomFactor, setZoomFactor] = useState(1.0);
  const [pageRenderVersion, setPageRenderVersion] = useState(0);

  const [spans, setSpans] = useState<PdfTextSpan[]>([]);
  const [selectedSpanId, setSelectedSpanId] = useState<string | null>(null);
  const [showThumbnails, setShowThumbnails] = useState(false);

  // Panel desplegable opcional de Buscar y reemplazar
  const [showFindBar, setShowFindBar] = useState(false);
  const [findText, setFindText] = useState('');
  const [replaceText, setReplaceText] = useState('');

  const [isLoadingSpans, setIsLoadingSpans] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const viewerContainerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const baseImageDataRef = useRef<ImageData | null>(null);
  const floatingInputRef = useRef<HTMLInputElement | null>(null);

  const selectFile = (newFile: File | null) => {
    setFile(newFile);
    if (newFile) {
      onUpdateSharedFile(newFile);
    }
  };

  // Cargar PDF e inmediatamente habilitar la edición con extracción local rápida + sincronización en segundo plano
  useEffect(() => {
    if (!file) {
      setPdfDoc(null);
      setSpans([]);
      setSelectedSpanId(null);
      setTotalPages(1);
      setPageNumber(1);
      baseImageDataRef.current = null;
      return;
    }

    let cancelled = false;

    const loadDocumentAndText = async () => {
      setIsLoadingSpans(true);
      try {
        const arrayBuffer = await file.arrayBuffer();
        const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
        const loadedDoc = await loadingTask.promise;
        if (cancelled) return;

        setPdfDoc(loadedDoc);
        setTotalPages(loadedDoc.numPages);
        setPageNumber(1);
        setZoomFactor(1.0);

        // 1. Extraer instantáneamente la página 1 en local para que el usuario pueda editar sin esperar
        const firstPageSpans = await extractPageSpansWithPdfJs(loadedDoc, 1);
        if (!cancelled) {
          setSpans(firstPageSpans);
          setIsLoadingSpans(false);
        }

        // 2. En segundo plano, pedir los metadatos exactos de fuentes al backend (o completar el resto de páginas con PDF.js)
        try {
          const extracted = await pdfApi.extractTextSpans(file);
          if (!cancelled) {
            await registerEmbeddedPdfFonts(extracted.embeddedFonts);
            const backendSpans = extracted.pages.flatMap((p) => p.spans);
            // Preservar cualquier cambio que el usuario ya haya hecho en la página 1 mientras cargaba
            setSpans((prev) => {
              const userEditedMap = new Map(
                prev
                  .filter((s) => s.text !== s.originalText)
                  .map((s) => [`${s.pageNumber}__${s.originalText}`, s.text])
              );
              return backendSpans.map((bs) => {
                const editedText = userEditedMap.get(
                  `${bs.pageNumber}__${bs.originalText}`
                );
                return editedText !== undefined
                  ? { ...bs, text: editedText }
                  : bs;
              });
            });
          }
        } catch {
          const allLocalSpans: PdfTextSpan[] = [...firstPageSpans];
          for (let p = 2; p <= loadedDoc.numPages; p++) {
            if (cancelled) return;
            const pSpans = await extractPageSpansWithPdfJs(loadedDoc, p);
            allLocalSpans.push(...pSpans);
          }
          if (!cancelled) {
            setSpans((prev) => {
              const page1Current = prev.filter((s) => s.pageNumber === 1);
              const otherPages = allLocalSpans.filter((s) => s.pageNumber !== 1);
              return [...page1Current, ...otherPages];
            });
          }
        }
      } catch (err) {
        console.error(err);
        if (!cancelled) {
          onNotify('error', 'No se pudo leer el archivo PDF.');
        }
      } finally {
        if (!cancelled) {
          setIsLoadingSpans(false);
        }
      }
    };

    loadDocumentAndText();
    return () => {
      cancelled = true;
    };
  }, [file]);

  // Renderizar la página actual en el canvas
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;
    let renderTask: pdfjsLib.RenderTask | null = null;
    let cancelled = false;

    const renderPage = async () => {
      try {
        const page = await pdfDoc.getPage(pageNumber);
        const unscaledViewport = page.getViewport({ scale: 1.0 });
        setPdfPageWidthPt(unscaledViewport.width);
        setPdfPageHeightPt(unscaledViewport.height);

        const containerWidth =
          viewerContainerRef.current?.clientWidth || 820;
        const targetBaseWidth = Math.max(420, Math.min(760, containerWidth - 64));
        const fitScale = Math.min(
          1.45,
          targetBaseWidth / unscaledViewport.width
        );
        const finalScale = fitScale * zoomFactor;

        const viewport = page.getViewport({ scale: finalScale });
        const canvas = canvasRef.current!;
        const context = canvas.getContext('2d');
        if (!context) return;

        canvas.width = viewport.width;
        canvas.height = viewport.height;
        setCanvasDisplayWidth(viewport.width);
        setCanvasDisplayHeight(viewport.height);

        renderTask = page.render({
          canvasContext: context,
          viewport,
        });
        await renderTask.promise;

        if (cancelled) return;

        if (document.fonts && document.fonts.ready) {
          await document.fonts.ready;
        }
        if (cancelled) return;

        const baseImg = context.getImageData(
          0,
          0,
          canvas.width,
          canvas.height
        );
        baseImageDataRef.current = baseImg;

        setSpans((prev) =>
          prev.map((sp) => {
            if (sp.pageNumber !== pageNumber) return sp;
            const W = baseImg.width;
            const H = baseImg.height;
            const x0 = Math.max(0, Math.floor((sp.xPercent / 100) * W));
            const y0 = Math.max(0, Math.floor((sp.yPercent / 100) * H));
            const x1 = Math.min(
              W - 1,
              Math.ceil(((sp.xPercent + sp.widthPercent) / 100) * W)
            );
            const y1 = Math.min(
              H - 1,
              Math.ceil(((sp.yPercent + sp.heightPercent) / 100) * H)
            );
            const { textHex } = detectActualTextAndBgColors(
              baseImg,
              x0,
              y0,
              x1,
              y1
            );
            return sp.color === '#000000' ? { ...sp, color: textHex } : sp;
          })
        );

        setPageRenderVersion((v) => v + 1);
      } catch {
        // Cancelación normal
      }
    };

    renderPage();
    return () => {
      cancelled = true;
      if (renderTask) {
        renderTask.cancel();
      }
    };
  }, [pdfDoc, pageNumber, zoomFactor]);

  // Redibujar en el propio <canvas> cualquier línea modificada
  useEffect(() => {
    const canvas = canvasRef.current;
    const baseData = baseImageDataRef.current;
    if (!canvas || !baseData) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.putImageData(baseData, 0, 0);

    const pageSpans = spans.filter((s) => s.pageNumber === pageNumber);
    const modifiedIds = new Set(
      pageSpans
        .filter((s) => s.text !== s.originalText)
        .map((s) => s.id)
    );

    if (modifiedIds.size === 0) return;

    const unmodifiedNeighbors = pageSpans.filter((s) => !modifiedIds.has(s.id));

    const computedBoundsMap = new Map<string, GlyphBoundsPx>();
    for (const sp of pageSpans) {
      if (!modifiedIds.has(sp.id)) continue;
      const bounds = computeExactGlyphBoundsPx(
        sp,
        unmodifiedNeighbors,
        pdfPageWidthPt,
        pdfPageHeightPt,
        canvas.width,
        canvas.height
      );
      computedBoundsMap.set(sp.id, bounds);
      eraseTextInCanvas(ctx, baseData, bounds, sp.color);
    }

    for (const sp of pageSpans) {
      if (!modifiedIds.has(sp.id)) continue;
      const bounds = computedBoundsMap.get(sp.id)!;
      drawReplacementTextOnCanvas(ctx, sp, bounds, canvas.width);
    }

    if (!file) return;
    let cancelled = false;
    const pageMods = pageSpans.filter((s) => modifiedIds.has(s.id));

    const timer = setTimeout(async () => {
      try {
        const pngBlob = await pdfApi.previewEditedPage(
          file,
          pageNumber,
          pageMods
        );
        if (cancelled) return;
        const bitmap = await createImageBitmap(pngBlob);
        if (cancelled || !canvasRef.current) return;
        const c = canvasRef.current;
        const cCtx = c.getContext('2d');
        if (cCtx) {
          cCtx.drawImage(bitmap, 0, 0, c.width, c.height);
        }
      } catch {
        // Fallback al renderizado local en canvas
      }
    }, 320);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    file,
    spans,
    pageNumber,
    pageRenderVersion,
    pdfPageWidthPt,
    pdfPageHeightPt,
  ]);

  const updateSpanText = (id: string, newText: string) => {
    setSpans((prev) =>
      prev.map((s) => (s.id === id ? { ...s, text: newText } : s))
    );
  };

  const updateSpanColor = (id: string, newColor: string) => {
    setSpans((prev) =>
      prev.map((s) => (s.id === id ? { ...s, color: newColor } : s))
    );
  };

  const resetSpan = (id: string) => {
    setSpans((prev) =>
      prev.map((s) => (s.id === id ? { ...s, text: s.originalText } : s))
    );
  };

  const handleFindAndReplace = () => {
    if (!findText) return;
    let count = 0;
    setSpans((prev) =>
      prev.map((s) => {
        if (s.text.includes(findText)) {
          count++;
          return { ...s, text: s.text.split(findText).join(replaceText) };
        }
        return s;
      })
    );
    if (count > 0) {
      onNotify(
        'success',
        `Se reemplazó "${findText}" por "${replaceText}" en ${count} línea(s).`
      );
      setShowFindBar(false);
    } else {
      onNotify('error', `No se encontró "${findText}" en el documento.`);
    }
  };

  const modifiedSpans = spans.filter((s) => s.text !== s.originalText);
  const modifiedPagesSet = new Set(modifiedSpans.map((s) => s.pageNumber));
  const currentPageSpans = spans.filter((s) => s.pageNumber === pageNumber);
  const selectedSpan = spans.find((s) => s.id === selectedSpanId) || null;

  const handleSavePdf = async () => {
    if (!file || modifiedSpans.length === 0) return;
    setIsSaving(true);

    try {
      const editedBlob = await pdfApi.edit(file, modifiedSpans);
      const suffix = localStorage.getItem('editpdf_suffix') || '_editado';
      const baseName = file.name.replace(/\.pdf$/i, '');
      const outName = `${baseName}${suffix}.pdf`;

      triggerBlobDownload(editedBlob, outName);
      onNotify('success', `Cambios aplicados y descargados en "${outName}".`);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Error de conexión con el motor Python.';
      onNotify(
        'error',
        `No se pudo guardar el PDF (${msg}). Verifica que el contenedor Docker esté activo.`
      );
    } finally {
      setIsSaving(false);
    }
  };

  // Atajos de teclado nativos: Ctrl+Z (Deshacer), Ctrl+S (Guardar), Ctrl+F (Buscar), Flechas (Paginación)
  useEffect(() => {
    if (!file) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const isInputFocused = tag === 'INPUT' || tag === 'TEXTAREA';

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (modifiedSpans.length > 0 && !isSaving) {
          handleSavePdf();
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setShowFindBar((v) => !v);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !isInputFocused) {
        e.preventDefault();
        if (selectedSpan && selectedSpan.text !== selectedSpan.originalText) {
          resetSpan(selectedSpan.id);
          onNotify('success', 'Se restauró el texto seleccionado a su valor original.');
        } else if (modifiedSpans.length > 0) {
          const lastMod = modifiedSpans[modifiedSpans.length - 1];
          resetSpan(lastMod.id);
          onNotify('success', `Se deshizo el cambio en "${lastMod.originalText}".`);
        }
        return;
      }

      if (!isInputFocused) {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          setSelectedSpanId(null);
          setPageNumber((p) => Math.max(1, p - 1));
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          setSelectedSpanId(null);
          setPageNumber((p) => Math.min(totalPages, p + 1));
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [file, modifiedSpans, isSaving, selectedSpan, totalPages]);

  let selectedBounds: GlyphBoundsPx | null = null;
  if (selectedSpan && selectedSpan.pageNumber === pageNumber) {
    selectedBounds = computeExactGlyphBoundsPx(
      selectedSpan,
      currentPageSpans.filter((s) => s.id !== selectedSpan.id),
      pdfPageWidthPt,
      pdfPageHeightPt,
      canvasDisplayWidth,
      canvasDisplayHeight
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
          Editar PDF
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
          Haz clic directamente sobre cualquier texto del documento para abrir su editor flotante y modificarlo conservando su diseño, fuente y tamaño original.
        </p>
      </div>

      {!file ? (
        <div className="space-y-3">
          <SharedFilePrompt
            sharedFile={sharedFile}
            visible={showSharedPrompt}
            onUseFile={(f) => selectFile(f)}
            onDismiss={onDismissSharedPrompt}
          />
          <FileDropzone
            onFilesSelected={(files) => selectFile(files[0])}
            title="Selecciona o arrastra el archivo PDF cuyo texto deseas modificar"
            subtitle="Edición directa sobre la hoja conservando fondos de color, fuentes y tamaños originales"
          />
        </div>
      ) : (
        <div className="space-y-3">
          {/* Barra de herramientas unificada tipo Studio */}
          <div className="p-2.5 px-3.5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-sm flex flex-wrap items-center justify-between gap-3">
            {/* Archivo activo + botón Miniaturas */}
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                onClick={() => setShowThumbnails((v) => !v)}
                className={`p-2 rounded-xl border transition flex items-center gap-1.5 text-xs font-medium ${
                  showThumbnails
                    ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 dark:border-zinc-100'
                    : 'bg-zinc-50 dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                }`}
                title="Mostrar / ocultar miniaturas de páginas"
              >
                <LayoutGrid className="w-4 h-4" />
                <span className="hidden md:inline">Páginas</span>
              </button>

              <div className="w-8 h-8 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate max-w-[180px]">
                  {file.name}
                </h3>
                <p className="text-[11px] text-zinc-500">
                  {formatFileSize(file.size)}
                  {modifiedSpans.length > 0 && (
                    <span className="ml-1.5 px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400 font-medium">
                      {modifiedSpans.length} cambio(s)
                    </span>
                  )}
                </p>
              </div>
            </div>

            {/* Controles centrales: Paginación y Zoom */}
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl px-2 py-1">
                <button
                  onClick={() => {
                    setSelectedSpanId(null);
                    setPageNumber((p) => Math.max(1, p - 1));
                  }}
                  disabled={pageNumber <= 1}
                  className="p-1 rounded-md hover:bg-zinc-200/60 dark:hover:bg-zinc-800 disabled:opacity-30 transition"
                  title="Página anterior"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="px-2 text-xs font-medium text-zinc-800 dark:text-zinc-200 select-none">
                  {pageNumber} / {totalPages}
                </span>
                <button
                  onClick={() => {
                    setSelectedSpanId(null);
                    setPageNumber((p) => Math.min(totalPages, p + 1));
                  }}
                  disabled={pageNumber >= totalPages}
                  className="p-1 rounded-md hover:bg-zinc-200/60 dark:hover:bg-zinc-800 disabled:opacity-30 transition"
                  title="Página siguiente"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-0.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl px-1.5 py-1">
                <button
                  onClick={() =>
                    setZoomFactor((z) => Math.max(0.6, +(z - 0.15).toFixed(2)))
                  }
                  className="p-1 rounded-md hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition"
                  title="Alejar"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setZoomFactor(1.0)}
                  className="px-1.5 font-mono text-[11px] text-zinc-700 dark:text-zinc-300"
                  title="Restablecer zoom"
                >
                  {Math.round(zoomFactor * 100)}%
                </button>
                <button
                  onClick={() =>
                    setZoomFactor((z) => Math.min(2.0, +(z + 0.15).toFixed(2)))
                  }
                  className="p-1 rounded-md hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition"
                  title="Acercar"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                onClick={() => setShowFindBar((v) => !v)}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-medium border transition flex items-center gap-1.5 ${
                  showFindBar
                    ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 dark:border-zinc-100'
                    : 'bg-zinc-50 dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                }`}
                title="Buscar y reemplazar texto"
              >
                <Search className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Buscar</span>
              </button>
            </div>

            {/* Acciones derechas */}
            <div className="flex items-center gap-2">
              {modifiedSpans.length > 0 && (
                <button
                  onClick={() =>
                    setSpans((prev) =>
                      prev.map((s) => ({ ...s, text: s.originalText }))
                    )
                  }
                  className="px-2.5 py-1.5 rounded-xl text-xs font-medium bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 transition flex items-center gap-1.5"
                  title="Revertir todos los cambios"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">Deshacer</span>
                </button>
              )}

              <button
                onClick={() => {
                  selectFile(null);
                  setSpans([]);
                  setSelectedSpanId(null);
                }}
                className="px-2.5 py-1.5 rounded-xl text-xs font-medium bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 transition flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Cambiar</span>
              </button>

              <button
                onClick={handleSavePdf}
                disabled={isSaving || modifiedSpans.length === 0}
                title="Guardar y descargar PDF (Ctrl+S)"
                className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-900 disabled:opacity-40 transition flex items-center gap-1.5 shadow-sm"
              >
                <Download className="w-3.5 h-3.5" />
                {isSaving
                  ? 'Guardando...'
                  : modifiedSpans.length > 0
                  ? `Guardar PDF (${modifiedSpans.length})`
                  : 'Guardar PDF'}
              </button>
            </div>
          </div>

          {/* Barra desplegable de Buscar y Reemplazar (solo cuando se activa o con Ctrl+F) */}
          {showFindBar && (
            <div className="p-3 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-sm flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400 mr-1">
                <Replace className="w-3.5 h-3.5" />
                <span>Reemplazar:</span>
              </div>
              <input
                type="text"
                value={findText}
                onChange={(e) => setFindText(e.target.value)}
                placeholder="Texto a buscar..."
                className="flex-1 min-w-[140px] px-3 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-500"
              />
              <input
                type="text"
                value={replaceText}
                onChange={(e) => setReplaceText(e.target.value)}
                placeholder="Nuevo texto..."
                className="flex-1 min-w-[140px] px-3 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-500"
              />
              <button
                onClick={handleFindAndReplace}
                disabled={!findText}
                className="px-3.5 py-1.5 rounded-lg bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 disabled:opacity-40 text-xs font-semibold transition"
              >
                Reemplazar todo
              </button>
              <button
                onClick={() => setShowFindBar(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Área de Trabajo: Panel opcional de Miniaturas + Lienzo Principal de Página */}
          <div className="flex gap-3 items-start">
            {showThumbnails && (
              <PageThumbnailsDrawer
                pdfDoc={pdfDoc}
                currentPage={pageNumber}
                onSelectPage={(p) => {
                  setSelectedSpanId(null);
                  setPageNumber(p);
                }}
                onClose={() => setShowThumbnails(false)}
                modifiedPages={modifiedPagesSet}
              />
            )}

            <div
              ref={viewerContainerRef}
              onClick={() => setSelectedSpanId(null)}
              className="relative flex-1 overflow-auto rounded-2xl border border-zinc-200 dark:border-zinc-800/90 bg-zinc-200/60 dark:bg-zinc-900/60 p-6 sm:p-8 flex justify-center items-start h-[calc(100vh-232px)] min-h-[380px]"
            >
              {isLoadingSpans && (
                <div className="absolute top-3 left-1/2 -translate-x-1/2 z-40 px-3 py-1 rounded-full bg-zinc-900/90 text-white text-[11px] shadow-md">
                  Preparando documento...
                </div>
              )}

              <div
                onClick={(e) => {
                  if (e.target === e.currentTarget) {
                    setSelectedSpanId(null);
                  }
                }}
                className="relative inline-block shadow-2xl select-none rounded-sm"
              >
                {/* Hoja PDF con límites estrictos para el renderizado */}
                <div className="relative overflow-hidden rounded-sm">
                  <canvas ref={canvasRef} className="block" />

                  {/* Zonas de texto interactivas sobre la hoja */}
                  <div className="absolute inset-0 overflow-hidden">
                    {currentPageSpans.map((span) => {
                      const isSelected = selectedSpanId === span.id;
                      const isModified = span.text !== span.originalText;

                      const bounds = computeExactGlyphBoundsPx(
                        span,
                        currentPageSpans.filter((s) => s.id !== span.id),
                        pdfPageWidthPt,
                        pdfPageHeightPt,
                        canvasDisplayWidth,
                        canvasDisplayHeight
                      );

                      const leftPct = (bounds.x0 / canvasDisplayWidth) * 100;
                      const topPct = (bounds.y0 / canvasDisplayHeight) * 100;
                      const widthPct = Math.max(
                        2,
                        ((bounds.x1 - bounds.x0) / canvasDisplayWidth) * 100
                      );
                      const heightPct = Math.max(
                        1.4,
                        ((bounds.y1 - bounds.y0) / canvasDisplayHeight) * 100
                      );

                      return (
                        <div
                          key={span.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedSpanId(span.id);
                            setTimeout(() => {
                              floatingInputRef.current?.focus({
                                preventScroll: true,
                              });
                              floatingInputRef.current?.select();
                            }, 15);
                          }}
                          style={{
                            left: `${leftPct}%`,
                            top: `${topPct}%`,
                            width: `${Math.min(widthPct, 99 - leftPct)}%`,
                            height: `${heightPct}%`,
                          }}
                          className={`absolute transition-all cursor-text rounded-[3px] ${
                            isSelected
                              ? 'z-20 ring-2 ring-sky-400 bg-sky-400/10 shadow-sm'
                              : isModified
                              ? 'z-10 ring-1 ring-amber-400/50 hover:ring-amber-400'
                              : 'z-10 hover:ring-1 hover:ring-sky-400/70 hover:bg-sky-400/10'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>

                {/* Editor Contextual Flotante */}
                {selectedSpan && selectedBounds && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      left: `${Math.max(
                        12,
                        Math.min(
                          canvasDisplayWidth - 340,
                          selectedBounds.x0
                        )
                      )}px`,
                      top:
                        selectedBounds.y0 > 96
                          ? `${selectedBounds.y0 - 84}px`
                          : `${selectedBounds.y1 + 10}px`,
                    }}
                    className="absolute z-50 w-[328px] p-2.5 rounded-xl bg-zinc-900/95 dark:bg-zinc-900/95 backdrop-blur-md border border-zinc-700/90 shadow-2xl text-zinc-100 space-y-2 animate-in fade-in duration-150"
                  >
                    <div className="flex items-center gap-1.5">
                      <input
                        ref={floatingInputRef}
                        type="text"
                        value={selectedSpan.text}
                        onChange={(e) =>
                          updateSpanText(selectedSpan.id, e.target.value)
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === 'Escape') {
                            setSelectedSpanId(null);
                          }
                        }}
                        placeholder="Escribe el texto..."
                        className="flex-1 px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-700 focus:border-sky-400 text-xs text-white focus:outline-none"
                      />
                      <button
                        onClick={() => setSelectedSpanId(null)}
                        title="Listo (Enter)"
                        className="p-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-zinc-950 font-semibold transition shrink-0"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-zinc-400 px-0.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-200 font-medium truncate max-w-[130px]"
                          title={selectedSpan.fontName}
                        >
                          {selectedSpan.fontName.replace(/^[A-Z]{6}\+/, '')}
                        </span>
                        <span className="font-mono text-zinc-300">
                          {selectedSpan.fontSize}pt
                        </span>
                        <label
                          className="flex items-center gap-1 cursor-pointer hover:text-zinc-200"
                          title="Cambiar color de letra"
                        >
                          <input
                            type="color"
                            value={selectedSpan.color}
                            onChange={(e) =>
                              updateSpanColor(selectedSpan.id, e.target.value)
                            }
                            className="w-3.5 h-3.5 rounded-full border border-zinc-500 cursor-pointer bg-transparent"
                          />
                        </label>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {selectedSpan.text !== selectedSpan.originalText && (
                          <button
                            onClick={() => resetSpan(selectedSpan.id)}
                            className="text-amber-400 hover:text-amber-300 flex items-center gap-1 font-medium"
                            title={`Original: "${selectedSpan.originalText}"`}
                          >
                            <Undo2 className="w-3 h-3" />
                            <span>Original</span>
                          </button>
                        )}
                        <button
                          onClick={() => setSelectedSpanId(null)}
                          className="text-zinc-400 hover:text-zinc-200"
                          title="Cerrar"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
