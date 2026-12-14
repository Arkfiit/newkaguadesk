export type ImageUploadPreset = 'avatar' | 'logo' | 'product' | 'banner' | 'proof';

interface PresetConfig {
  maxWidth: number;
  maxHeight: number;
  quality: number;
  cropSquare: boolean;
  preserveAlpha: boolean;
}

const PRESETS: Record<ImageUploadPreset, PresetConfig> = {
  avatar: { maxWidth: 256, maxHeight: 256, quality: 0.82, cropSquare: true, preserveAlpha: false },
  logo: { maxWidth: 360, maxHeight: 360, quality: 0.86, cropSquare: false, preserveAlpha: true },
  product: { maxWidth: 720, maxHeight: 720, quality: 0.82, cropSquare: false, preserveAlpha: false },
  banner: { maxWidth: 1280, maxHeight: 720, quality: 0.82, cropSquare: false, preserveAlpha: false },
  proof: { maxWidth: 1024, maxHeight: 1024, quality: 0.8, cropSquare: false, preserveAlpha: false },
};

export interface OptimizedUploadResult {
  url: string;
  previewDataUrl: string;
  base64: string;
  mimeType: string;
  originalBytes: number;
  optimizedBytes: number;
}

export function formatFileBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

function dataUrlToParts(dataUrl: string): { mimeType: string; base64: string } {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) {
    return { mimeType: 'image/jpeg', base64: dataUrl };
  }
  return { mimeType: match[1], base64: match[2] };
}

function approxBytesFromBase64(base64: string): number {
  return Math.floor((base64.length * 3) / 4);
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not decode image file.'));
    };
    img.src = objectUrl;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
}

export async function compressImageFile(
  file: File,
  preset: ImageUploadPreset,
): Promise<{
  dataUrl: string;
  base64: string;
  mimeType: string;
  originalBytes: number;
  optimizedBytes: number;
}> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (JPG, PNG, or WebP).');
  }

  const cfg = PRESETS[preset];
  const img = await loadImageElement(file);
  const srcW = img.naturalWidth || img.width || cfg.maxWidth;
  const srcH = img.naturalHeight || img.height || cfg.maxHeight;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Image processing is not supported in this browser.');
  }

  if (cfg.cropSquare) {
    const side = Math.min(srcW, srcH);
    const sx = Math.floor((srcW - side) / 2);
    const sy = Math.floor((srcH - side) / 2);
    const targetSide = Math.min(side, cfg.maxWidth);
    canvas.width = targetSide;
    canvas.height = targetSide;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, side, side, 0, 0, targetSide, targetSide);
  } else {
    const scale = Math.min(1, cfg.maxWidth / srcW, cfg.maxHeight / srcH);
    const dstW = Math.max(1, Math.round(srcW * scale));
    const dstH = Math.max(1, Math.round(srcH * scale));
    canvas.width = dstW;
    canvas.height = dstH;
    if (!cfg.preserveAlpha) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, dstW, dstH);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, dstW, dstH);
  }

  let dataUrl = canvas.toDataURL('image/webp', cfg.quality);
  if (!dataUrl.startsWith('data:image/webp')) {
    const fallbackMime = cfg.preserveAlpha ? 'image/png' : 'image/jpeg';
    dataUrl = canvas.toDataURL(fallbackMime, cfg.quality);
  }

  const parts = dataUrlToParts(dataUrl);
  return {
    dataUrl,
    base64: parts.base64,
    mimeType: parts.mimeType,
    originalBytes: file.size,
    optimizedBytes: approxBytesFromBase64(parts.base64),
  };
}

export async function optimizeAndUploadImage(
  file: File,
  preset: ImageUploadPreset,
): Promise<OptimizedUploadResult> {
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

  let dataUrl: string;
  let base64: string;
  let mimeType: string;
  let optimizedBytes: number;

  if (isPdf && preset === 'proof') {
    if (file.size > 5 * 1024 * 1024) {
      throw new Error('PDF attachment must be under 5 MB.');
    }
    dataUrl = await readFileAsDataUrl(file);
    const parts = dataUrlToParts(dataUrl);
    base64 = parts.base64;
    mimeType = 'application/pdf';
    optimizedBytes = file.size;
  } else {
    const compressed = await compressImageFile(file, preset);
    dataUrl = compressed.dataUrl;
    base64 = compressed.base64;
    mimeType = compressed.mimeType;
    optimizedBytes = compressed.optimizedBytes;
  }

  const res = await fetch('/api/media/upload', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      dataUrl,
      mimeType,
      kind: preset,
    }),
  });

  const json = (await res.json()) as {
    ok?: boolean;
    url?: string;
    mimeType?: string;
    bytes?: number;
    error?: string;
  };

  if (!res.ok || !json.url) {
    throw new Error(json.error || 'Failed to upload compressed media.');
  }

  return {
    url: json.url,
    previewDataUrl: dataUrl,
    base64,
    mimeType: json.mimeType || mimeType,
    originalBytes: file.size,
    optimizedBytes: typeof json.bytes === 'number' ? json.bytes : optimizedBytes,
  };
}
