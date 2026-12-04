import { toPng } from 'html-to-image';
import jsPDF from 'jspdf';

export interface ExportPdfOptions {
  element: HTMLElement;
  filename: string;
  orientation?: 'portrait' | 'landscape';
  format?: 'a4';
  quality?: number;
  pixelRatio?: number;
  margin?: number; // margin in mm
}

/**
 * Filter function to ignore elements marked with no-print or ignore attributes
 */
export const defaultPdfNodeFilter = (node: Node): boolean => {
  if (node instanceof HTMLElement) {
    if (
      node.classList.contains('no-print') ||
      node.getAttribute('data-html2canvas-ignore') === 'true' ||
      node.getAttribute('data-pdf-ignore') === 'true'
    ) {
      return false;
    }
  }
  return true;
};

let cachedFontCssPromise: Promise<string> | null = null;

async function blobToDataUrl(blob: Blob): Promise<string> {
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function inlineFontUrlsInCss(cssText: string, baseHref?: string | null): Promise<string> {
  const urlRegex = /url\(["']?([^"')]+)["']?\)/g;
  const matches = Array.from(cssText.matchAll(urlRegex));
  if (matches.length === 0) return cssText;

  let result = cssText;
  const replacements = await Promise.all(
    matches.map(async (m) => {
      const fullMatch = m[0];
      const rawUrl = m[1]?.trim();
      if (!rawUrl || rawUrl.startsWith('data:')) return null;
      try {
        const resolvedUrl =
          rawUrl.startsWith('http://') || rawUrl.startsWith('https://')
            ? rawUrl
            : baseHref
            ? new URL(rawUrl, baseHref).href
            : new URL(rawUrl, window.location.href).href;
        const resp = await fetch(resolvedUrl, { mode: 'cors' });
        if (!resp.ok) return null;
        const blob = await resp.blob();
        const dataUrl = await blobToDataUrl(blob);
        if (!dataUrl) return null;
        return { fullMatch, replacement: `url("${dataUrl}")` };
      } catch {
        return null;
      }
    })
  );

  for (const item of replacements) {
    if (item) {
      result = result.split(item.fullMatch).join(item.replacement);
    }
  }
  return result;
}

/**
 * Safely collects accessible @font-face rules without letting html-to-image
 * throw SecurityError on cross-origin stylesheets (e.g. non-CORS links or extensions).
 */
async function getSafeFontEmbedCSS(): Promise<string> {
  if (cachedFontCssPromise) return cachedFontCssPromise;

  cachedFontCssPromise = (async () => {
    const chunkPromises: Array<Promise<string>> = [];
    const sheets = Array.from(document.styleSheets || []);

    for (const sheet of sheets) {
      let rules: CSSRuleList | null = null;
      try {
        rules = sheet.cssRules;
      } catch {
        if (sheet.href && sheet.href.includes('fonts.googleapis.com')) {
          chunkPromises.push(
            fetch(sheet.href, { mode: 'cors' })
              .then((resp) => (resp.ok ? resp.text() : ''))
              .then((rawCss) => (rawCss ? inlineFontUrlsInCss(rawCss, sheet.href) : ''))
              .catch(() => '')
          );
        }
        continue;
      }

      if (!rules) continue;
      for (const rule of Array.from(rules)) {
        if (rule.type === CSSRule.FONT_FACE_RULE) {
          chunkPromises.push(inlineFontUrlsInCss(rule.cssText, sheet.href || null));
        }
      }
    }

    const chunks = await Promise.all(chunkPromises);
    return chunks.filter(Boolean).join('\n');
  })().catch(() => {
    cachedFontCssPromise = null;
    return '';
  });

  return cachedFontCssPromise;
}

/**
 * Converts a DOM element into a high-resolution PNG data URL.
 * Works seamlessly with Tailwind CSS v4 OKLCH colors and Bengali typography.
 */
export async function getElementImageDataUrl(
  element: HTMLElement,
  options?: { pixelRatio?: number; quality?: number }
): Promise<string> {
  if (typeof document !== 'undefined' && (document as any).fonts?.ready) {
    try {
      await (document as any).fonts.ready;
    } catch {
      // ignore font loading timeout
    }
  }
  const fontEmbedCSS = await getSafeFontEmbedCSS();
  const captureWidth = element.scrollWidth || element.offsetWidth || undefined;
  const captureHeight = element.scrollHeight || element.offsetHeight || undefined;
  return await toPng(element, {
    pixelRatio: options?.pixelRatio ?? 2,
    quality: options?.quality ?? 0.98,
    backgroundColor: '#ffffff',
    filter: defaultPdfNodeFilter,
    cacheBust: true,
    fontEmbedCSS,
    width: captureWidth,
    height: captureHeight,
  });
}

function addSingleElementImageToPdf(
  pdf: jsPDF,
  dataUrl: string,
  element: HTMLElement,
  orientation: 'portrait' | 'landscape',
  margin: number
) {
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const maxWidth = pageWidth - margin * 2;
  const maxHeight = pageHeight - margin * 2;

  const originalWidth =
    element.scrollWidth || element.offsetWidth || (orientation === 'landscape' ? 1122 : 794);
  const originalHeight =
    element.scrollHeight || element.offsetHeight || (orientation === 'landscape' ? 794 : 1122);

  // Scale proportionally to fit cleanly inside A4 page bounds without clipping
  const widthScale = maxWidth / originalWidth;
  const heightScale = maxHeight / originalHeight;
  const scale = Math.min(widthScale, heightScale);

  const renderWidth = originalWidth * scale;
  const renderHeight = Math.min(originalHeight * scale, margin === 0 ? pageHeight - 0.1 : maxHeight);
  const offsetX = margin + Math.max(0, (maxWidth - renderWidth) / 2);

  pdf.addImage(dataUrl, 'PNG', offsetX, margin, renderWidth, renderHeight);
}

/**
 * Export a single HTML element to a downloadable PDF file.
 */
export async function exportElementToPdf({
  element,
  filename,
  orientation = 'portrait',
  format = 'a4',
  pixelRatio = 2,
  quality = 0.98,
  margin = 4,
}: ExportPdfOptions): Promise<void> {
  const dataUrl = await getElementImageDataUrl(element, { pixelRatio, quality });

  const pdf = new jsPDF({
    orientation,
    unit: 'mm',
    format,
  });

  addSingleElementImageToPdf(pdf, dataUrl, element, orientation, margin);

  const cleanFilename = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  pdf.save(cleanFilename);
}

export interface BatchPdfExportOptions {
  elements: HTMLElement[];
  filename: string;
  orientation?: 'portrait' | 'landscape';
  format?: 'a4';
  pixelRatio?: number;
  quality?: number;
  margin?: number;
  onProgress?: (completed: number, total: number) => void;
}

/**
 * Export multiple HTML elements into a single multi-page PDF (1 element per A4 page).
 */
export async function exportElementsBatchToPdf({
  elements,
  filename,
  orientation = 'portrait',
  format = 'a4',
  pixelRatio = 2,
  quality = 0.98,
  margin = 4,
  onProgress,
}: BatchPdfExportOptions): Promise<void> {
  if (!elements || elements.length === 0) return;

  const pdf = new jsPDF({
    orientation,
    unit: 'mm',
    format,
  });

  for (let i = 0; i < elements.length; i++) {
    const el = elements[i];
    if (i > 0) {
      pdf.addPage(format, orientation);
    }
    const dataUrl = await getElementImageDataUrl(el, { pixelRatio, quality });
    addSingleElementImageToPdf(pdf, dataUrl, el, orientation, margin);
    if (onProgress) onProgress(i + 1, elements.length);
  }

  const cleanFilename = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  pdf.save(cleanFilename);
}

