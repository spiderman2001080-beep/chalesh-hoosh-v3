export interface WallpaperRecord {
  dataUrl: string;
  mimeType: 'image/webp' | 'image/jpeg' | 'image/png';
  width: number;
  height: number;
  sizeBytes: number;
  updatedAt: string;
}

export interface WallpaperCropState {
  offsetX: number;
  offsetY: number;
  zoom: number;
}

const DB_NAME = 'chalesh_hoosh_wallpapers_v1';
const DB_VERSION = 1;
const STORE_NAME = 'wallpapers';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB open error'));
  });
}

function makeKey(accountKey: string): string {
  const safe = (accountKey || 'guest').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  return `wallpaper:${safe || 'guest'}`;
}

export function isSafeWallpaperDataUrl(url: unknown): url is string {
  return (
    typeof url === 'string' &&
    url.length > 32 &&
    url.length <= 6_500_000 &&
    /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(url)
  );
}

export async function loadWallpaperForAccount(accountKey: string): Promise<WallpaperRecord | null> {
  try {
    const db = await openDb();
    return await new Promise<WallpaperRecord | null>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(makeKey(accountKey));
      req.onsuccess = () => {
        const val = req.result as WallpaperRecord | undefined;
        if (val && isSafeWallpaperDataUrl(val.dataUrl)) {
          resolve(val);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
      tx.oncomplete = () => db.close();
    });
  } catch {
    return null;
  }
}

export async function saveWallpaperForAccount(
  accountKey: string,
  record: WallpaperRecord,
): Promise<boolean> {
  if (!isSafeWallpaperDataUrl(record.dataUrl)) {
    throw new Error('فرمت تصویر پس‌زمینه معتبر نیست.');
  }
  try {
    const db = await openDb();
    return await new Promise<boolean>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(record, makeKey(accountKey));
      req.onerror = () => reject(req.error || new Error('Failed to store wallpaper'));
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error || new Error('Wallpaper transaction failed'));
      };
    });
  } catch {
    throw new Error('فضای ذخیره‌سازی دستگاه برای این تصویر کافی نیست یا مسدود شده است.');
  }
}

export async function deleteWallpaperForAccount(accountKey: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(makeKey(accountKey));
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // Non-blocking
  }
}

export function computeCoverRectScale(
  natW: number,
  natH: number,
  viewW: number,
  viewH: number,
): number {
  return Math.max(viewW / Math.max(1, natW), viewH / Math.max(1, natH));
}

export function clampWallpaperCrop(
  offsetX: number,
  offsetY: number,
  zoom: number,
  natW: number,
  natH: number,
  viewW: number,
  viewH: number,
): WallpaperCropState {
  const safeZoom = Math.min(3.5, Math.max(1, zoom));
  const baseScale = computeCoverRectScale(natW, natH, viewW, viewH);
  const drawW = natW * baseScale * safeZoom;
  const drawH = natH * baseScale * safeZoom;
  const maxX = Math.max(0, (drawW - viewW) / 2);
  const maxY = Math.max(0, (drawH - viewH) / 2);
  return {
    offsetX: Math.max(-maxX, Math.min(maxX, offsetX)),
    offsetY: Math.max(-maxY, Math.min(maxY, offsetY)),
    zoom: safeZoom,
  };
}

export function renderCroppedWallpaper(
  img: HTMLImageElement,
  crop: WallpaperCropState,
  viewW: number,
  viewH: number,
  outW = 900,
  outH = 1600,
): WallpaperRecord {
  const natW = img.naturalWidth || img.width || 1;
  const natH = img.naturalHeight || img.height || 1;
  const clamped = clampWallpaperCrop(crop.offsetX, crop.offsetY, crop.zoom, natW, natH, viewW, viewH);
  const coverScale = computeCoverRectScale(natW, natH, viewW, viewH);
  const drawW = natW * coverScale * clamped.zoom;
  const drawH = natH * coverScale * clamped.zoom;
  const imgLeft = (viewW - drawW) / 2 + clamped.offsetX;
  const imgTop = (viewH - drawH) / 2 + clamped.offsetY;

  // Map viewport rectangle back to source image coordinates
  const sx = (-imgLeft) / (coverScale * clamped.zoom);
  const sy = (-imgTop) / (coverScale * clamped.zoom);
  const sw = viewW / (coverScale * clamped.zoom);
  const sh = viewH / (coverScale * clamped.zoom);

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('پردازش تصویر در این دستگاه پشتیبانی نمی‌شود.');
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);

  let dataUrl = '';
  let mimeType: WallpaperRecord['mimeType'] = 'image/webp';
  try {
    dataUrl = canvas.toDataURL('image/webp', 0.88);
    if (!dataUrl.startsWith('data:image/webp;base64,')) {
      mimeType = 'image/jpeg';
      dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    }
  } catch {
    mimeType = 'image/jpeg';
    dataUrl = canvas.toDataURL('image/jpeg', 0.86);
  }

  // Fallback downscale if image exceeds storage budget
  if (dataUrl.length > 4_000_000) {
    mimeType = 'image/jpeg';
    dataUrl = canvas.toDataURL('image/jpeg', 0.72);
  }

  const base64Part = dataUrl.split(',')[1] || '';
  const sizeBytes = Math.round((base64Part.length * 3) / 4);

  return {
    dataUrl,
    mimeType,
    width: outW,
    height: outH,
    sizeBytes,
    updatedAt: new Date().toISOString(),
  };
}
