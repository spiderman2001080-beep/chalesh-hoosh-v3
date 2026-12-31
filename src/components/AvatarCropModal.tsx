import React, { useEffect, useRef, useState } from 'react';
import { Check, Loader2, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';
import {
  AvatarPayload,
  CROP_VIEWPORT_SIZE,
  CropState,
  clampCropOffsets,
  computeCoverScale,
  renderCroppedAvatar,
} from '../utils/avatar';

interface AvatarCropModalProps {
  imageSrc: string;
  frameClass: string;
  saving?: boolean;
  onCancel: () => void;
  onConfirm: (avatar: AvatarPayload) => Promise<void> | void;
}

export function AvatarCropModal({
  imageSrc,
  frameClass,
  saving = false,
  onCancel,
  onConfirm,
}: AvatarCropModalProps) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const [crop, setCrop] = useState<CropState>({ offsetX: 0, offsetY: 0, zoom: 1 });
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setNaturalSize(null);
    setCrop({ offsetX: 0, offsetY: 0, zoom: 1 });
    setError(null);
  }, [imageSrc]);

  const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const el = e.currentTarget;
    setNaturalSize({
      w: el.naturalWidth || el.width || 1,
      h: el.naturalHeight || el.height || 1,
    });
    setCrop({ offsetX: 0, offsetY: 0, zoom: 1 });
    setError(null);
  };

  const handleImageError = () => {
    setError('بارگذاری این تصویر ناموفق بود. لطفاً عکس دیگری از گالری انتخاب کن.');
  };

  const updateZoom = (nextZoom: number) => {
    if (!naturalSize) return;
    setCrop((prev) =>
      clampCropOffsets(
        prev.offsetX,
        prev.offsetY,
        nextZoom,
        naturalSize.w,
        naturalSize.h,
        CROP_VIEWPORT_SIZE,
      ),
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
      clampCropOffsets(
        dragRef.current!.originX + dx,
        dragRef.current!.originY + dy,
        prev.zoom,
        naturalSize.w,
        naturalSize.h,
        CROP_VIEWPORT_SIZE,
      ),
    );
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId === e.pointerId) {
      dragRef.current = null;
    }
  };

  const handleReset = () => {
    setCrop({ offsetX: 0, offsetY: 0, zoom: 1 });
  };

  const busy = processing || saving;

  const handleSave = async () => {
    if (!imgRef.current || !naturalSize || busy) return;
    setError(null);
    setProcessing(true);
    try {
      const optimized = renderCroppedAvatar(
        imgRef.current,
        crop,
        CROP_VIEWPORT_SIZE,
      );
      await onConfirm(optimized);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'خطا در بهینه‌سازی یا ذخیره تصویر پروفایل.',
      );
    } finally {
      setProcessing(false);
    }
  };

  const coverScale = naturalSize
    ? computeCoverScale(naturalSize.w, naturalSize.h, CROP_VIEWPORT_SIZE)
    : 1;
  const displayW = naturalSize ? naturalSize.w * coverScale * crop.zoom : CROP_VIEWPORT_SIZE;
  const displayH = naturalSize ? naturalSize.h * coverScale * crop.zoom : CROP_VIEWPORT_SIZE;
  const imgLeft = (CROP_VIEWPORT_SIZE - displayW) / 2 + crop.offsetX;
  const imgTop = (CROP_VIEWPORT_SIZE - displayH) / 2 + crop.offsetY;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-indigo-950/90 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="برش و تنظیم عکس پروفایل"
    >
      <div className="glass-stage w-full max-w-sm rounded-3xl p-5 text-center space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-lg font-black text-amber-300">برش و تنظیم کادر</h3>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label="بستن"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-indigo-100 hover:bg-white/20 disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="text-xs font-bold text-cyan-200">
          عکس را با انگشت جابه‌جا کن و با نوار بزرگ‌نمایی داخل دایره تنظیم کن.
        </p>

        {/* Circular Interactive Crop Viewport */}
        <div className="flex justify-center py-1">
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            className={`relative overflow-hidden rounded-full border-4 bg-indigo-950 select-none touch-none cursor-grab active:cursor-grabbing shadow-[0_0_28px_rgba(34,211,238,0.28)] ${frameClass}`}
            style={{ width: CROP_VIEWPORT_SIZE, height: CROP_VIEWPORT_SIZE }}
          >
            {!naturalSize && !error && (
              <div className="flex h-full w-full items-center justify-center text-cyan-200">
                <Loader2 className="h-8 w-8 animate-spin" />
              </div>
            )}
            <img
              ref={imgRef}
              src={imageSrc}
              alt="پیش‌نمایش عکس پروفایل"
              draggable={false}
              onLoad={handleImageLoad}
              onError={handleImageError}
              className="pointer-events-none absolute max-w-none max-h-none"
              style={{
                width: displayW,
                height: displayH,
                left: imgLeft,
                top: imgTop,
                opacity: naturalSize ? 1 : 0,
              }}
            />
            {/* Subtle framing ring */}
            <div className="pointer-events-none absolute inset-0 rounded-full ring-2 ring-inset ring-white/30" />
          </div>
        </div>

        {/* Zoom Controls */}
        <div className="flex items-center gap-2 px-1" dir="ltr">
          <button
            type="button"
            onClick={() => updateZoom(crop.zoom - 0.15)}
            disabled={!naturalSize || busy || crop.zoom <= 1}
            aria-label="کوچک‌نمایی"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-950/90 border border-cyan-300/35 text-cyan-200 disabled:opacity-40"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <input
            type="range"
            min={1}
            max={3}
            step={0.02}
            value={crop.zoom}
            onChange={(e) => updateZoom(Number(e.target.value))}
            disabled={!naturalSize || busy}
            aria-label="بزرگ‌نمایی عکس"
            className="w-full accent-amber-300 cursor-pointer"
          />
          <button
            type="button"
            onClick={() => updateZoom(crop.zoom + 0.15)}
            disabled={!naturalSize || busy || crop.zoom >= 3}
            aria-label="بزرگ‌نمایی"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-950/90 border border-cyan-300/35 text-cyan-200 disabled:opacity-40"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleReset}
            disabled={!naturalSize || busy}
            aria-label="بازنشانی کادر"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-950/90 border border-violet-300/35 text-violet-200 disabled:opacity-40"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>

        <div className="text-[11px] font-bold text-indigo-200/90">
          تصویر به‌صورت خودکار برای سرعت بالای بازی بهینه‌سازی می‌شود (۲۵۶×۲۵۶).
        </div>

        {error && (
          <div className="rounded-2xl border border-rose-400/50 bg-rose-500/20 px-3 py-2 text-xs font-bold text-rose-100">
            {error}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="btn-3d btn-3d-purple min-h-[46px] rounded-2xl text-sm font-black disabled:opacity-50"
          >
            انصراف
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={!naturalSize || busy || Boolean(error)}
            className="btn-3d btn-3d-green flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl text-sm font-black disabled:opacity-50"
          >
            {busy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>در حال ذخیره...</span>
              </>
            ) : (
              <>
                <Check className="h-4 w-4" />
                <span>ذخیره عکس</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
