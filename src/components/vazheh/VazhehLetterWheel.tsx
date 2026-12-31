import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Delete, Shuffle } from 'lucide-react';
import { VazhehChapterTheme } from '../../types/vazheh';
import { vazhehAudio } from '../../utils/vazhehAudio';

export type WheelFeedback = 'none' | 'correct' | 'extra' | 'already' | 'wrong';

interface VazhehLetterWheelProps {
  letters: string[];
  theme: VazhehChapterTheme;
  feedback: WheelFeedback;
  disabled?: boolean;
  onWordSubmit: (word: string) => void;
  onShuffle: () => void;
  onSelectionChange?: (word: string) => void;
}

interface NodePos {
  x: number;
  y: number;
}

const WHEEL_SIZE = 248;
const CENTER = WHEEL_SIZE / 2;

export function VazhehLetterWheel({
  letters,
  theme,
  feedback,
  disabled = false,
  onWordSubmit,
  onShuffle,
  onSelectionChange,
}: VazhehLetterWheelProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [pointerTip, setPointerTip] = useState<NodePos | null>(null);
  const [shuffleSpin, setShuffleSpin] = useState(false);

  const selectedRef = useRef<number[]>([]);
  selectedRef.current = selectedIndices;

  // Radius adapts gracefully to letter count (3..7 letters)
  const ringRadius = letters.length >= 6 ? 86 : 80;
  const nodeRadius = letters.length >= 7 ? 23 : letters.length >= 6 ? 25 : 28;
  const hitRadius = nodeRadius + 11;

  const positions = useMemo<NodePos[]>(() => {
    const count = Math.max(1, letters.length);
    return letters.map((_, idx) => {
      // Start at top (-90°) going clockwise
      const angle = (Math.PI * 2 * idx) / count - Math.PI / 2;
      return {
        x: CENTER + Math.cos(angle) * ringRadius,
        y: CENTER + Math.sin(angle) * ringRadius,
      };
    });
  }, [letters, ringRadius]);

  const currentWord = useMemo(
    () => selectedIndices.map((i) => letters[i] ?? '').join(''),
    [selectedIndices, letters],
  );

  useEffect(() => {
    onSelectionChange?.(currentWord);
  }, [currentWord, onSelectionChange]);

  // Reset active selection when letters change (new level)
  useEffect(() => {
    setSelectedIndices([]);
    setIsDragging(false);
    setPointerTip(null);
  }, [letters]);

  const toLocalCoords = useCallback((clientX: number, clientY: number): NodePos | null => {
    const el = containerRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * WHEEL_SIZE,
      y: ((clientY - rect.top) / rect.height) * WHEEL_SIZE,
    };
  }, []);

  const hitTestNode = useCallback(
    (pt: NodePos): number => {
      for (let i = 0; i < positions.length; i++) {
        const dx = pt.x - positions[i].x;
        const dy = pt.y - positions[i].y;
        if (dx * dx + dy * dy <= hitRadius * hitRadius) {
          return i;
        }
      }
      return -1;
    },
    [positions, hitRadius],
  );

  const commitSelection = useCallback(() => {
    const indices = selectedRef.current;
    const word = indices.map((i) => letters[i] ?? '').join('');
    setIsDragging(false);
    setPointerTip(null);
    setSelectedIndices([]);
    if (word.length >= 2) {
      onWordSubmit(word);
    }
  }, [letters, onWordSubmit]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    const pt = toLocalCoords(e.clientX, e.clientY);
    if (!pt) return;
    const hit = hitTestNode(pt);
    if (hit < 0) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // safe on devices lacking capture support
    }
    setIsDragging(true);
    setPointerTip(pt);
    setSelectedIndices([hit]);
    vazhehAudio.playLetterSelect(0);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || disabled) return;
    const pt = toLocalCoords(e.clientX, e.clientY);
    if (!pt) return;
    setPointerTip(pt);
    const hit = hitTestNode(pt);
    if (hit < 0) return;

    const prev = selectedRef.current;
    if (prev.length >= 2 && prev[prev.length - 2] === hit) {
      // Backtracking onto the previous letter undoes the last step cleanly
      setSelectedIndices(prev.slice(0, -1));
      vazhehAudio.playLetterSelect(Math.max(0, prev.length - 2));
      return;
    }
    if (!prev.includes(hit)) {
      const next = [...prev, hit];
      setSelectedIndices(next);
      vazhehAudio.playLetterSelect(next.length - 1);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    commitSelection();
  };

  const handleShuffleClick = () => {
    if (disabled) return;
    setShuffleSpin(true);
    setSelectedIndices([]);
    vazhehAudio.playShuffle();
    onShuffle();
    window.setTimeout(() => setShuffleSpin(false), 320);
  };

  const handleClearClick = () => {
    if (disabled) return;
    setSelectedIndices([]);
    setIsDragging(false);
    setPointerTip(null);
  };

  const linePoints = useMemo(() => {
    const pts = selectedIndices.map((i) => positions[i]).filter(Boolean);
    if (isDragging && pointerTip && pts.length > 0) {
      pts.push(pointerTip);
    }
    return pts.map((p) => `${p.x},${p.y}`).join(' ');
  }, [selectedIndices, positions, isDragging, pointerTip]);

  const previewClass =
    feedback === 'wrong'
      ? 'vz-shake bg-rose-600/90 border-rose-300 text-white'
      : feedback === 'correct'
        ? 'vz-pop bg-emerald-600/90 border-emerald-200 text-white'
        : feedback === 'extra'
          ? 'vz-pop bg-amber-500/95 border-yellow-100 text-amber-950'
          : feedback === 'already'
            ? 'bg-sky-600/85 border-sky-200 text-white'
            : 'text-white';

  return (
    <div className="flex flex-col items-center gap-2 select-none w-full">
      {/* Live formed-word preview indicator */}
      <div className="min-h-[38px] flex items-center justify-center">
        {(currentWord || feedback !== 'none') && (
          <div
            className={`inline-flex items-center justify-center rounded-2xl border-2 px-5 py-1.5 text-lg sm:text-xl font-black tracking-wide shadow-lg transition-all duration-150 min-w-[84px] ${previewClass}`}
            style={
              feedback === 'none'
                ? {
                    backgroundColor: theme.surfaceRgba,
                    borderColor: theme.accentHex,
                    color: theme.textPrimary,
                  }
                : undefined
            }
            dir="rtl"
          >
            {feedback === 'correct'
              ? 'آفرین!'
              : feedback === 'extra'
                ? 'کلمه اضافی!'
                : feedback === 'already'
                  ? 'قبلاً پیدا شده'
                  : feedback === 'wrong'
                    ? 'کلمه نامعتبر'
                    : currentWord}
          </div>
        )}
      </div>

      {/* Wheel + Shuffle & Clear flanking controls */}
      <div className="relative flex items-center justify-center w-full max-w-[360px]">
        {/* Shuffle Button */}
        <button
          type="button"
          onClick={handleShuffleClick}
          disabled={disabled}
          aria-label="مخلوط‌کردن حروف"
          title="مخلوط‌کردن حروف"
          className="absolute right-2 sm:right-3 bottom-3 z-20 flex h-12 w-12 items-center justify-center rounded-2xl border-2 text-white shadow-lg active:scale-95 transition-transform"
          style={{
            backgroundColor: theme.surfaceRgba,
            borderColor: theme.borderRgba,
            color: theme.accentLightHex,
          }}
        >
          <Shuffle
            className={`h-5 w-5 transition-transform duration-300 ${shuffleSpin ? 'rotate-180' : ''}`}
          />
        </button>

        {/* Clear Selection Button */}
        <button
          type="button"
          onClick={handleClearClick}
          disabled={disabled}
          aria-label="پاک‌کردن انتخاب"
          title="پاک‌کردن انتخاب"
          className="absolute left-2 sm:left-3 bottom-3 z-20 flex h-12 w-12 items-center justify-center rounded-2xl border-2 text-white shadow-lg active:scale-95 transition-transform"
          style={{
            backgroundColor: theme.surfaceRgba,
            borderColor: theme.borderRgba,
            color: theme.textPrimary,
            opacity: selectedIndices.length > 0 ? 1 : 0.7,
          }}
        >
          <Delete className="h-5 w-5" />
        </button>

        {/* Circular Interactive Letter Disc */}
        <div
          ref={containerRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="relative rounded-full border-2 shadow-2xl backdrop-blur-md touch-none"
          style={{
            width: 'min(70vw, 248px)',
            height: 'min(70vw, 248px)',
            maxWidth: `${WHEEL_SIZE}px`,
            maxHeight: `${WHEEL_SIZE}px`,
            backgroundColor: theme.wheelRingRgba,
            borderColor: theme.borderRgba,
            boxShadow: `0 18px 40px -14px rgba(0,0,0,0.75), inset 0 0 24px ${theme.mapPathGlow}`,
          }}
        >
          {/* SVG swipe connector line */}
          <svg
            viewBox={`0 0 ${WHEEL_SIZE} ${WHEEL_SIZE}`}
            className="pointer-events-none absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            <circle
              cx={CENTER}
              cy={CENTER}
              r={ringRadius}
              fill="none"
              stroke={theme.borderRgba}
              strokeWidth="1.5"
              strokeDasharray="5 6"
              opacity="0.55"
            />
            {linePoints && (
              <>
                <polyline
                  points={linePoints}
                  fill="none"
                  stroke={theme.wheelLineHex}
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity="0.32"
                />
                <polyline
                  points={linePoints}
                  fill="none"
                  stroke={theme.wheelLineHex}
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </>
            )}
          </svg>

          {/* Letter Nodes — single canonical transform so nodes align 100% with SVG connector coordinates */}
          {letters.map((letter, idx) => {
            const pos = positions[idx];
            const isSelected = selectedIndices.includes(idx);
            const leftPct = (pos.x / WHEEL_SIZE) * 100;
            const topPct = (pos.y / WHEEL_SIZE) * 100;
            const sizePct = ((nodeRadius * 2) / WHEEL_SIZE) * 100;

            return (
              <div
                key={`${idx}-${letter}`}
                className="pointer-events-none absolute flex items-center justify-center rounded-full border-2 font-black leading-none transition-transform duration-100 select-none"
                style={{
                  left: `${leftPct}%`,
                  top: `${topPct}%`,
                  width: `${sizePct}%`,
                  height: `${sizePct}%`,
                  fontSize: letters.length >= 7 ? '1.15rem' : letters.length >= 6 ? '1.3rem' : '1.55rem',
                  transform: `translate(-50%, -50%) scale(${isSelected ? 1.12 : 1})`,
                  transformOrigin: 'center center',
                  background: isSelected ? theme.tileFilledGradient : 'rgba(255,255,255,0.96)',
                  borderColor: isSelected ? '#ffffff' : theme.accentHex,
                  color: isSelected ? '#ffffff' : '#1e1b2e',
                  boxShadow: isSelected
                    ? `0 0 18px ${theme.mapPathGlow}, 0 4px 0 rgba(0,0,0,0.32)`
                    : '0 4px 0 rgba(0,0,0,0.26), 0 8px 14px -6px rgba(0,0,0,0.45)',
                  willChange: 'transform',
                }}
              >
                <span className="block leading-none -mt-[2px]">{letter}</span>
              </div>
            );
          })}

          {/* Center decorative compass emblem — single canonical transform */}
          <div
            className="pointer-events-none absolute left-1/2 top-1/2 flex h-9 w-9 items-center justify-center rounded-full opacity-55"
            style={{
              transform: 'translate(-50%, -50%)',
              backgroundColor: 'rgba(255,255,255,0.08)',
              border: `1px solid ${theme.borderRgba}`,
            }}
          >
            <Shuffle className="h-3.5 w-3.5" style={{ color: theme.accentLightHex }} />
          </div>
        </div>
      </div>
    </div>
  );
}
