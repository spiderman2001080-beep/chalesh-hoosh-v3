import { Capacitor, registerPlugin } from '@capacitor/core';

interface NativePhotoPickerResult {
  dataUrl: string;
  mimeType?: string;
  width?: number;
  height?: number;
}

interface PhotoPickerPluginInterface {
  pickImage(): Promise<NativePhotoPickerResult>;
}

const NativePhotoPicker = registerPlugin<PhotoPickerPluginInterface>('PhotoPicker');

export interface PickedImageResult {
  dataUrl: string;
  source: 'android_photo_picker' | 'web_file_input';
}

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

const MAX_INPUT_BYTES = 18 * 1024 * 1024; // 18 MB raw limit before high-quality crop

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && reader.result.startsWith('data:image/')) {
        resolve(reader.result);
      } else {
        reject(new Error('خواندن فایل تصویر ناموفق بود.'));
      }
    };
    reader.onerror = () => reject(new Error('خواندن فایل تصویر ناموفق بود.'));
    reader.readAsDataURL(file);
  });
}

function pickViaWebInput(): Promise<PickedImageResult | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.style.position = 'fixed';
    input.style.left = '-9999px';
    input.style.opacity = '0';
    document.body.appendChild(input);

    let settled = false;
    const cleanup = () => {
      window.removeEventListener('focus', onFocus);
      if (input.parentNode) input.parentNode.removeChild(input);
    };

    const onFocus = () => {
      window.setTimeout(() => {
        if (!settled) {
          settled = true;
          cleanup();
          resolve(null);
        }
      }, 600);
    };

    input.onchange = async () => {
      settled = true;
      const file = input.files?.[0];
      cleanup();
      if (!file) {
        resolve(null);
        return;
      }
      if (file.type && !ALLOWED_IMAGE_TYPES.has(file.type.toLowerCase()) && !file.type.startsWith('image/')) {
        reject(new Error('لطفاً یک فایل تصویری معتبر انتخاب کنید.'));
        return;
      }
      if (file.size > MAX_INPUT_BYTES) {
        reject(new Error('حجم تصویر انتخاب‌شده بیش از حد مجاز است (حداکثر ۱۸ مگابایت).'));
        return;
      }
      try {
        const dataUrl = await readFileAsDataUrl(file);
        resolve({ dataUrl, source: 'web_file_input' });
      } catch (err) {
        reject(err instanceof Error ? err : new Error('بارگذاری تصویر ناموفق بود.'));
      }
    };

    window.addEventListener('focus', onFocus, { once: true });
    input.click();
  });
}

/**
 * Picks a single image from the device gallery using the official Android Photo Picker
 * (ActivityResultContracts.PickVisualMedia — zero broad storage permissions required!)
 * when running inside the Capacitor Android APK, and falls back gracefully to a standard
 * file picker on web browsers.
 */
export async function pickImageFromGallery(): Promise<PickedImageResult | null> {
  if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android') {
    try {
      const res = await NativePhotoPicker.pickImage();
      if (res && typeof res.dataUrl === 'string' && res.dataUrl.startsWith('data:image/')) {
        return { dataUrl: res.dataUrl, source: 'android_photo_picker' };
      }
      return null;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err ?? '');
      if (msg.toLowerCase().includes('cancel')) {
        return null;
      }
      // Graceful fallback to WebView <input type="file"> if native picker plugin is unavailable
      return pickViaWebInput();
    }
  }
  return pickViaWebInput();
}
