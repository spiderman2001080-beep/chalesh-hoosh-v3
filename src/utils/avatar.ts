export type AvatarMimeType = 'image/webp' | 'image/jpeg' | 'image/png';

export interface AvatarPayload {
  dataUrl: string;
  mimeType: AvatarMimeType;
  width: number;
  height: number;
  sizeBytes: number;
  updatedAt: string;
}

export interface CropState {
  /** Normalized horizontal offset in viewport pixels relative to center */
  offsetX: number;
  /** Normalized vertical offset in viewport pixels relative to center */
  offsetY: number;
  /** Extra zoom multiplier >= 1.0 */
  zoom: number;
}

export const AVATAR_STORAGE_KEY = 'chalesh_hoosh_avatar_v1';
export const GUEST_AVATAR_STORAGE_KEY = 'chalesh_hoosh_guest_avatar_v1';
export const AVATAR_DATA_URL_REGEX =
  /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/;
export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB input guard
export const MAX_AVATAR_DATA_URL_LEN = 140000;
export const MAX_AVATAR_BYTES = 110000;
export const SAFE_AVATAR_DATA_URL_LEN = 135000;
export const SAFE_AVATAR_BYTES = 105000;
export const AVATAR_OUTPUT_SIZE = 256;
export const CROP_VIEWPORT_SIZE = 240;

const ALLOWED_INPUT_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
  'image/bmp',
  'image/avif',
]);

export function isSafeAvatarDataUrl(val: unknown): val is string {
  if (typeof val !== 'string') return false;
  if (val.length < 30 || val.length > MAX_AVATAR_DATA_URL_LEN) return false;
  return AVATAR_DATA_URL_REGEX.test(val);
}

export function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return 0;
  const b64 = dataUrl.slice(commaIdx + 1);
  if (!b64.length) return 0;
  let padding = 0;
  if (b64.endsWith('==')) padding = 2;
  else if (b64.endsWith('=')) padding = 1;
  return Math.max(0, Math.floor((b64.length * 3) / 4) - padding);
}

export function extractAvatarMime(dataUrl: string): AvatarMimeType | null {
  if (dataUrl.startsWith('data:image/webp;base64,')) return 'image/webp';
  if (dataUrl.startsWith('data:image/jpeg;base64,')) return 'image/jpeg';
  if (dataUrl.startsWith('data:image/png;base64,')) return 'image/png';
  return null;
}

export function isValidAvatarPayload(val: unknown): val is AvatarPayload {
  if (!val || typeof val !== 'object') return false;
  const v = val as Record<string, unknown>;
  if (!isSafeAvatarDataUrl(v.dataUrl)) return false;
  const mime = extractAvatarMime(v.dataUrl);
  if (!mime || v.mimeType !== mime) return false;
  if (
    typeof v.width !== 'number' ||
    !Number.isFinite(v.width) ||
    v.width < 32 ||
    v.width > 512
  ) {
    return false;
  }
  if (
    typeof v.height !== 'number' ||
    !Number.isFinite(v.height) ||
    v.height < 32 ||
    v.height > 512
  ) {
    return false;
  }
  const bytes = estimateDataUrlBytes(v.dataUrl);
  if (bytes < 10 || bytes > MAX_AVATAR_BYTES) return false;
  if (typeof v.updatedAt !== 'string' || !v.updatedAt) return false;
  return true;
}

function readAvatarKey(key: string): AvatarPayload | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isValidAvatarPayload(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function writeAvatarKey(key: string, avatar: AvatarPayload | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!avatar) {
      window.localStorage.removeItem(key);
      return;
    }
    if (!isValidAvatarPayload(avatar)) return;
    window.localStorage.setItem(key, JSON.stringify(avatar));
  } catch {
    // Ignore storage quota or restricted WebView errors cleanly
  }
}

export function loadLocalAvatar(scope: 'active' | 'guest' = 'active'): AvatarPayload | null {
  return readAvatarKey(scope === 'guest' ? GUEST_AVATAR_STORAGE_KEY : AVATAR_STORAGE_KEY);
}

export function saveLocalAvatar(
  avatar: AvatarPayload | null,
  scope: 'active' | 'guest' = 'active',
): void {
  writeAvatarKey(scope === 'guest' ? GUEST_AVATAR_STORAGE_KEY : AVATAR_STORAGE_KEY, avatar);
}

export function validateAvatarFile(file: File | null | undefined): string | null {
  if (!file) return 'فایلی انتخاب نشد.';
  const type = (file.type || '').toLowerCase();
  const name = (file.name || '').toLowerCase();

  // Explicitly block SVG for security (no embedded script risk)
  if (type === 'image/svg+xml' || name.endsWith('.svg')) {
    return 'فرمت SVG پشتیبانی نمی‌شود. لطفاً تصویر JPG، PNG یا WebP انتخاب کن.';
  }

  // Some Android gallery pickers omit MIME type; fallback to extension check.
  const hasAllowedExt = /\.(jpe?g|png|webp|gif|bmp|heic|heif|avif)$/.test(name);
  if (type && !type.startsWith('image/')) {
    return 'فایل انتخاب‌شده تصویر نیست. لطفاً یک عکس از گالری انتخاب کن.';
  }
  if (type && !ALLOWED_INPUT_TYPES.has(type) && !type.startsWith('image/')) {
    return 'فرمت این تصویر پشتیبانی نمی‌شود. لطفاً JPG، PNG یا WebP انتخاب کن.';
  }
  if (!type && !hasAllowedExt) {
    return 'فرمت فایل ناشناخته است. لطفاً یک تصویر JPG، PNG یا WebP انتخاب کن.';
  }

  if (file.size <= 0) {
    return 'این فایل تصویر خالی است. لطفاً عکس دیگری انتخاب کن.';
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return 'حجم تصویر انتخاب‌شده بیشتر از ۱۵ مگابایت است. لطفاً عکس سبک‌تری انتخاب کن.';
  }
  return null;
}

export function computeCoverScale(
  naturalWidth: number,
  naturalHeight: number,
  viewportSize: number,
): number {
  const safeW = Math.max(1, naturalWidth);
  const safeH = Math.max(1, naturalHeight);
  return Math.max(viewportSize / safeW, viewportSize / safeH);
}

export function clampCropOffsets(
  offsetX: number,
  offsetY: number,
  zoom: number,
  naturalWidth: number,
  naturalHeight: number,
  viewportSize: number,
): { offsetX: number; offsetY: number; zoom: number } {
  const safeZoom = Math.min(3, Math.max(1, Number.isFinite(zoom) ? zoom : 1));
  const scale = computeCoverScale(naturalWidth, naturalHeight, viewportSize) * safeZoom;
  const renderedW = naturalWidth * scale;
  const renderedH = naturalHeight * scale;
  const maxX = Math.max(0, (renderedW - viewportSize) / 2);
  const maxY = Math.max(0, (renderedH - viewportSize) / 2);
  return {
    offsetX: Math.min(maxX, Math.max(-maxX, Number.isFinite(offsetX) ? offsetX : 0)),
    offsetY: Math.min(maxY, Math.max(-maxY, Number.isFinite(offsetY) ? offsetY : 0)),
    zoom: safeZoom,
  };
}

export function computeSourceCropRect(
  naturalWidth: number,
  naturalHeight: number,
  crop: CropState,
  viewportSize: number,
): { sx: number; sy: number; sw: number; sh: number } {
  const clamped = clampCropOffsets(
    crop.offsetX,
    crop.offsetY,
    crop.zoom,
    naturalWidth,
    naturalHeight,
    viewportSize,
  );
  const scale = computeCoverScale(naturalWidth, naturalHeight, viewportSize) * clamped.zoom;
  const renderedW = naturalWidth * scale;
  const renderedH = naturalHeight * scale;

  // Top-left of image in viewport coordinate space
  const imgLeft = (viewportSize - renderedW) / 2 + clamped.offsetX;
  const imgTop = (viewportSize - renderedH) / 2 + clamped.offsetY;

  const sx = Math.max(0, Math.min(naturalWidth, -imgLeft / scale));
  const sy = Math.max(0, Math.min(naturalHeight, -imgTop / scale));
  const sw = Math.max(1, Math.min(naturalWidth - sx, viewportSize / scale));
  const sh = Math.max(1, Math.min(naturalHeight - sy, viewportSize / scale));

  return { sx, sy, sw, sh };
}

export function renderCroppedAvatar(
  image: HTMLImageElement,
  crop: CropState,
  viewportSize: number = CROP_VIEWPORT_SIZE,
  initialOutputSize: number = AVATAR_OUTPUT_SIZE,
): AvatarPayload {
  const naturalWidth = image.naturalWidth || image.width;
  const naturalHeight = image.naturalHeight || image.height;
  if (!naturalWidth || !naturalHeight) {
    throw new Error('ابعاد تصویر قابل خواندن نیست.');
  }

  const { sx, sy, sw, sh } = computeSourceCropRect(
    naturalWidth,
    naturalHeight,
    crop,
    viewportSize,
  );

  const sizeSteps = [initialOutputSize, 192, 160, 128];
  const qualitySteps = [0.84, 0.74, 0.64, 0.52, 0.42];

  for (const outSize of sizeSteps) {
    const canvas = document.createElement('canvas');
    canvas.width = outSize;
    canvas.height = outSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('مرورگر از پردازش تصویر پشتیبانی نمی‌کند.');
    }

    // Fill with deep indigo behind transparent PNG corners so JPEG fallback looks clean
    ctx.fillStyle = '#1e114d';
    ctx.fillRect(0, 0, outSize, outSize);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, sx, sy, sw, sh, 0, 0, outSize, outSize);

    for (const q of qualitySteps) {
      let dataUrl = canvas.toDataURL('image/webp', q);
      let mimeType: AvatarMimeType = 'image/webp';
      if (!dataUrl.startsWith('data:image/webp;base64,')) {
        dataUrl = canvas.toDataURL('image/jpeg', q);
        mimeType = 'image/jpeg';
      }
      const sizeBytes = estimateDataUrlBytes(dataUrl);
      if (
        isSafeAvatarDataUrl(dataUrl) &&
        dataUrl.length <= SAFE_AVATAR_DATA_URL_LEN &&
        sizeBytes <= SAFE_AVATAR_BYTES
      ) {
        return {
          dataUrl,
          mimeType,
          width: outSize,
          height: outSize,
          sizeBytes,
          updatedAt: new Date().toISOString(),
        };
      }
    }
  }

  throw new Error('حجم تصویر پس از فشرده‌سازی همچنان زیاد است. لطفاً عکس دیگری انتخاب کن.');
}

export function formatAvatarSizeKb(bytes: number): string {
  const kb = Math.max(1, Math.round(bytes / 1024));
  return `${kb.toLocaleString('fa-IR')} کیلوبایت`;
}
