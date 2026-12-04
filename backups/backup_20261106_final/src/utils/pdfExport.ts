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

/**
 * Converts a DOM element into a high-resolution PNG data URL.
 * Works seamlessly with Tailwind CSS v4 OKLCH colors and Bengali typography.
 */
export async function getElementImageDataUrl(
  element: HTMLElement,
  options?: { pixelRatio?: number; quality?: number }
): Promise<string> {
  return await toPng(element, {
    pixelRatio: options?.pixelRatio ?? 2,
    quality: options?.quality ?? 0.98,
    backgroundColor: '#ffffff',
    filter: defaultPdfNodeFilter,
    cacheBust: true,
  });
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
  margin = 0,
}: ExportPdfOptions): Promise<void> {
  const dataUrl = await getElementImageDataUrl(element, { pixelRatio, quality });

  const pdf = new jsPDF({
    orientation,
    unit: 'mm',
    format,
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();

  const printWidth = pageWidth - margin * 2;
  const originalWidth = element.offsetWidth || 800;
  const originalHeight = element.offsetHeight || 1130;
  const printHeight = (originalHeight * printWidth) / originalWidth;

  pdf.addImage(
    dataUrl,
    'PNG',
    margin,
    margin,
    printWidth,
    Math.min(printHeight, pageHeight - margin * 2)
  );

  const cleanFilename = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  pdf.save(cleanFilename);
}
