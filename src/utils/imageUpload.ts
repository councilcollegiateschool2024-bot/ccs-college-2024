export interface ProcessImageOptions {
  maxDimension?: number;
  maxFileSizeMB?: number;
  preserveTransparency?: boolean;
  quality?: number;
}

const ALLOWED_IMAGE_TYPES = [
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
  'image/svg+xml',
];

export const processImageFileToDataUrl = (
  file: File,
  options: ProcessImageOptions = {}
): Promise<string> => {
  const {
    maxDimension = 1280,
    maxFileSizeMB = 10,
    preserveTransparency = false,
    quality = 0.86,
  } = options;

  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('No image file selected.'));
      return;
    }

    const normalizedType = file.type.toLowerCase();
    if (!ALLOWED_IMAGE_TYPES.includes(normalizedType)) {
      reject(new Error('Unsupported image format. Please choose PNG, JPG, or WEBP.'));
      return;
    }

    if (file.size > maxFileSizeMB * 1024 * 1024) {
      reject(new Error(`Image file is too large (max ${maxFileSizeMB}MB).`));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const rawDataUrl = reader.result as string;
      if (!rawDataUrl || !rawDataUrl.startsWith('data:image/')) {
        reject(new Error('Invalid image file content.'));
        return;
      }

      // Preserve SVG or GIF directly without rasterizing
      if (normalizedType === 'image/svg+xml' || normalizedType === 'image/gif') {
        resolve(rawDataUrl);
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('Selected file is not a valid image.'));
      img.onload = () => {
        const origW = img.naturalWidth || img.width;
        const origH = img.naturalHeight || img.height;
        if (!origW || !origH) {
          resolve(rawDataUrl);
          return;
        }

        const scale = Math.min(1, maxDimension / Math.max(origW, origH));
        // If already compact and smaller than ~450KB raw data URL, return untouched
        if (scale === 1 && rawDataUrl.length <= 600_000) {
          resolve(rawDataUrl);
          return;
        }

        const targetW = Math.max(1, Math.round(origW * scale));
        const targetH = Math.max(1, Math.round(origH * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }

        ctx.drawImage(img, 0, 0, targetW, targetH);
        const outputMime =
          preserveTransparency || normalizedType === 'image/png' ? 'image/png' : 'image/jpeg';
        const optimized =
          outputMime === 'image/png'
            ? canvas.toDataURL('image/png')
            : canvas.toDataURL('image/jpeg', quality);

        resolve(optimized.length < rawDataUrl.length || scale < 1 ? optimized : rawDataUrl);
      };
      img.src = rawDataUrl;
    };

    reader.readAsDataURL(file);
  });
};
