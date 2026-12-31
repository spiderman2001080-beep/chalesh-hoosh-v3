import React, { useEffect, useRef, useState } from 'react';
import { Check, Loader2, Move, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';
import {
  WallpaperCropState,
  WallpaperRecord,
  clampWallpaperCrop,
  computeCoverRectScale,
  renderCroppedWallpaper,
} from '../utils/wallpaperDb';

interface WallpaperCropModalProps {
  imageSrc: string;
  saving?: boolean;
  onCancel: () => void;
  onConfirm: (wallpaper: WallpaperRecord) => Promise<void> | void;
}

const VIEW_W = 216;
const VIEW_H = 384;

export function WallpaperCropModal({
  imageSrc,
  saving = false,
  onCancel,
  onConfirm,
}: WallpaperCropModalProps) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const [crop, setCrop] = useState<WallpaperCropState>({ offsetX: 0, offsetY: 0, zoom: 1 });
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setNaturalSize(null);
    setCrop({ offsetX: 0, offsetY: 0, zoom: 1 });
    setError(null);
  }, [imageSrc]);

  const busy = processing || saving;

  const handleLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const el = e.currentTarget;
    setNaturalSize({
      w: el.naturalWidth || el.width || 1,
      h: el.naturalHeight || el.height || 1,
    });
    setCrop({ offsetX: 0, offsetY: 0, zoom: 1 });
    setError(null);
  };

  const handleError = () => {
    setError('بارگذاری این تصویر ناموفق بود. لطفاً تصویر دیگری انتخاب کنید.');
  };

  const updateZoom = (nextZoom: number) => {
    if (!naturalSize) return;
    setCrop((prev) =>
      clampWallpaperCrop(prev.offsetX, prev.offsetY, nextZoom, naturalSize.w, naturalSize.h, VIEW_W, VIEW_H),
    );
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!naturalSize || busy) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: crop.offsetX,
      originY: crop.offsetY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current || !naturalSize || dragRef.current.pointerId !== e.pointerId) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setCrop((prev) =>
      clampWallpaperCrop(
        dragRef.current!.originX + dx,
        dragRef.current!.originY + dy,
        prev.zoom,
        naturalSize.w,
        naturalSize.h,
        VIEW_W,
        VIEW_H,
      ),
    );
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId === e.pointerId) {
      dragRef.current = null;
    }
  };

  const handleSave = async () => {
    if (!imgRef.current || !naturalSize || busy) return;
    setError(null);
    setProcessing(true);
    try {
      const rendered = renderCroppedWallpaper(imgRef.current, crop, VIEW_W, VIEW_H, 900, 1600);
      await onConfirm(rendered);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در برش و ذخیره تصویر.');
    } finally {
      setProcessing(false);
    }
  };

  const coverScale = naturalSize
    ? computeCoverRectScale(naturalSize.w, naturalSize.h, VIEW_W, VIEW_H)
    : 1;
  const displayW = naturalSize ? naturalSize.w * coverScale * crop.zoom : VIEW_W;
  const displayH = naturalSize ? naturalSize.h * coverScale * crop.zoom : VIEW_H;
  const imgLeft = (VIEW_W - displayW) / 2 + crop.offsetX;
  const imgTop = (VIEW_H - displayH) / 2 + crop.offsetY;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="برش و تنظیم کادر تصویر پس‌زمینه"
    >
      <div className="glass-stage w-full max-w-sm rounded-3xl p-4 sm:p-5 space-y-3.5 my-auto">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base sm:text-lg font-black themed-text">برش و تنظیم کادر تصویر</h3>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label="بستن"
            className="flex h-10 w-10 items-center justify-center rounded-xl border themed-border themed-text hover:opacity-80 disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="flex items-center justify-center gap-1.5 text-xs font-bold themed-muted">
          <Move className="h-3.5 w-3.5 shrink-0" />
          <span>تصویر را جابه‌جا کنید و بزرگ‌نمایی را تنظیم نمایید.</span>
        </p>

        <div className="flex justify-center">
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            className="relative overflow-hidden rounded-2xl border-2 border-white/40 bg-black/60 select-none touch-none cursor-grab active:cursor-grabbing shadow-2xl"
            style={{ width: VIEW_W, height: VIEW_H }}
          >
            {!naturalSize && !error && (
              <div className="flex h-full w-full items-center justify-center text-white/80">
                <Loader2 className="h-8 w-8 animate-spin" />
              </div>
            )}
            <img
              ref={imgRef}
              src={imageSrc}
              alt="پیش‌نمایش پس‌زمینه"
              draggable={false}
              onLoad={handleLoad}
              onError={handleError}
              className="pointer-events-none absolute max-w-none max-h-none"
              style={{
                width: displayW,
                height: displayH,
                left: imgLeft,
                top: imgTop,
                opacity: naturalSize ? 1 : 0,
              }}
            />
            {/* Safe UI zone wireframe overlay */}
            <div className="pointer-events-none absolute inset-x-2.5 top-2.5 h-9 rounded-xl border border-dashed border-white/45 bg-black/20" />
            <div className="pointer-events-none absolute inset-x-2.5 bottom-2.5 h-8 rounded-xl border border-dashed border-white/45 bg-black/20" />
          </div>
        </div>

        <div className="flex items-center gap-2" dir="ltr">
          <button
            type="button"
            onClick={() => updateZoom(crop.zoom - 0.2)}
            disabled={!naturalSize || busy || crop.zoom <= 1}
            aria-label="کوچک‌نمایی"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border themed-border themed-text disabled:opacity-40"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <input
            type="range"
            min={1}
            max={3.5}
            step={0.02}
            value={crop.zoom}
            onChange={(e) => updateZoom(Number(e.target.value))}
            disabled={!naturalSize || busy}
            aria-label="میزان بزرگ‌نمایی"
            className="quiz-slider w-full"
          />
          <button
            type="button"
            onClick={() => updateZoom(crop.zoom + 0.2)}
            disabled={!naturalSize || busy || crop.zoom >= 3.5}
            aria-label="بزرگ‌نمایی"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border themed-border themed-text disabled:opacity-40"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setCrop({ offsetX: 0, offsetY: 0, zoom: 1 })}
            disabled={!naturalSize || busy}
            aria-label="بازنشانی کادر"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border themed-border themed-text disabled:opacity-40"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>

        <p className="text-center text-[11px] font-medium themed-muted">
          خروجی با کیفیت بالا (۹۰۰×۱۶۰۰) فقط روی حساب همین کاربر ذخیره می‌شود.
        </p>

        {error && (
          <div className="rounded-xl border border-rose-400/50 bg-rose-500/20 px-3 py-2 text-xs font-bold text-rose-100 text-center">
            {error}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="btn-3d btn-3d-option min-h-[46px] rounded-2xl text-sm font-black disabled:opacity-50"
          >
            انصراف
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={!naturalSize || busy || Boolean(error)}
            className="btn-3d btn-3d-gold flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl text-sm font-black disabled:opacity-50"
          >
            {busy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>در حال ذخیره...</span>
              </>
            ) : (
              <>
                <Check className="h-4 w-4" />
                <span>تأیید و انتخاب</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
