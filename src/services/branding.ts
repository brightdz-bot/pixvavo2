let cachedSupportsWebpEncode: boolean | null = null;

function supportsWebpCanvasEncoding(): boolean {
  if (cachedSupportsWebpEncode !== null) return cachedSupportsWebpEncode;
  if (typeof document === 'undefined') {
    cachedSupportsWebpEncode = false;
    return false;
  }
  try {
    const probe = document.createElement('canvas');
    probe.width = 1;
    probe.height = 1;
    cachedSupportsWebpEncode = probe.toDataURL('image/webp', 0.8).startsWith('data:image/webp');
  } catch {
    cachedSupportsWebpEncode = false;
  }
  return cachedSupportsWebpEncode;
}

export function encodeCanvasOptimized(
  canvas: HTMLCanvasElement,
  options: { preserveTransparency?: boolean; quality?: number } = {}
): string {
  const quality = options.quality ?? 0.8;
  if (supportsWebpCanvasEncoding()) {
    const webp = canvas.toDataURL('image/webp', quality);
    if (webp.startsWith('data:image/webp')) {
      return webp;
    }
  }
  if (options.preserveTransparency) {
    return canvas.toDataURL('image/png');
  }
  return canvas.toDataURL('image/jpeg', quality);
}

export function applyBrowserBranding(opts: {
  title?: string;
  iconUrl?: string;
}): void {
  if (typeof document === 'undefined') return;

  if (opts.title && opts.title.trim()) {
    document.title = opts.title.trim();
  }

  const icon = (opts.iconUrl || '').trim();
  if (!icon) return;

  const upsertLink = (rel: string) => {
    let link = document.head.querySelector(`link[rel="${rel}"]`) as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement('link');
      link.rel = rel;
      document.head.appendChild(link);
    }
    if (link.href !== icon) {
      link.href = icon;
    }
  };

  upsertLink('icon');
  upsertLink('shortcut icon');
  upsertLink('apple-touch-icon');
}

export async function resizeImageToDataUrl(
  file: File,
  maxSize: number,
  squareCrop = false
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة الملف'));
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) {
        reject(new Error('ملف الصورة غير صالح'));
        return;
      }
      const img = new Image();
      img.onerror = () => resolve(src);
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(src);
            return;
          }

          if (squareCrop) {
            const side = Math.min(img.width, img.height);
            const sx = Math.max(0, (img.width - side) / 2);
            const sy = Math.max(0, (img.height - side) / 2);
            canvas.width = maxSize;
            canvas.height = maxSize;
            ctx.drawImage(img, sx, sy, side, side, 0, 0, maxSize, maxSize);
            // Keep favicon/logo crisp with transparency via WebP (or PNG fallback)
            resolve(encodeCanvasOptimized(canvas, { preserveTransparency: true, quality: 0.85 }));
          } else {
            const cappedMax = Math.min(maxSize, 1080);
            const scale = Math.min(1, cappedMax / Math.max(img.width, img.height));
            const targetW = Math.max(1, Math.round(img.width * scale));
            const targetH = Math.max(1, Math.round(img.height * scale));
            canvas.width = targetW;
            canvas.height = targetH;
            ctx.drawImage(img, 0, 0, targetW, targetH);
            const mayHaveAlpha = file.type === 'image/png' || file.type === 'image/webp';
            resolve(encodeCanvasOptimized(canvas, { preserveTransparency: mayHaveAlpha, quality: 0.8 }));
          }
        } catch {
          resolve(src);
        }
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Resize full-width product showcase / infographic images while preserving sharp horizontal resolution
 * (up to maxWidth) and encoding as high-efficiency WebP (with JPEG fallback).
 */
export async function resizeDetailImageToDataUrl(
  file: File,
  maxWidth = 1200,
  maxHeight = 3200
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة الملف'));
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) {
        reject(new Error('ملف الصورة غير صالح'));
        return;
      }
      const img = new Image();
      img.onerror = () => resolve(src);
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(src);
            return;
          }
          const scaleW = img.width > maxWidth ? maxWidth / img.width : 1;
          const scaleH = img.height * scaleW > maxHeight ? maxHeight / img.height : scaleW;
          const scale = Math.min(1, scaleW, scaleH);
          const targetW = Math.max(1, Math.round(img.width * scale));
          const targetH = Math.max(1, Math.round(img.height * scale));
          canvas.width = targetW;
          canvas.height = targetH;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, targetW, targetH);
          ctx.drawImage(img, 0, 0, targetW, targetH);
          resolve(encodeCanvasOptimized(canvas, { preserveTransparency: false, quality: 0.78 }));
        } catch {
          resolve(src);
        }
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}
