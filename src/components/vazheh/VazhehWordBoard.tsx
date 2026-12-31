import { Sparkles } from 'lucide-react';
import { VazhehChapterTheme } from '../../types/vazheh';
import { normalizePersianKey, splitWordCells } from '../../utils/persianWord';
import { toFa } from '../../utils/persian';

interface VazhehWordBoardProps {
  targetWords: string[];
  foundTargets: string[];
  revealedCells: Record<string, number[]>;
  highlightedWordKey: string | null;
  lastFoundWordKey: string | null;
  foundExtrasCount: number;
  totalExtrasAvailable: number;
  theme: VazhehChapterTheme;
  onOpenExtras: () => void;
}

export function VazhehWordBoard({
  targetWords,
  foundTargets,
  revealedCells,
  highlightedWordKey,
  lastFoundWordKey,
  foundExtrasCount,
  totalExtrasAvailable,
  theme,
  onOpenExtras,
}: VazhehWordBoardProps) {
  const maxLen = Math.max(3, ...targetWords.map((w) => splitWordCells(w).length));
  // Adaptive tile size so small phones (Galaxy A30s 360px) never overflow
  const tileClass =
    targetWords.length >= 6 || maxLen >= 6
      ? 'h-9 w-9 sm:h-10 sm:w-10 text-base sm:text-lg rounded-xl'
      : 'h-10 w-10 sm:h-11 sm:w-11 text-lg sm:text-xl rounded-xl';

  return (
    <div className="flex flex-col items-center justify-center gap-2.5 w-full px-1">
      <div
        className="w-full max-w-md rounded-3xl border px-3 py-3 sm:px-4 sm:py-3.5 backdrop-blur-md shadow-xl"
        style={{
          backgroundColor: theme.surfaceRgba,
          borderColor: theme.borderRgba,
        }}
      >
        <div className="flex flex-col gap-2 items-center w-full">
          {targetWords.map((displayWord) => {
            const key = normalizePersianKey(displayWord);
            const cells = splitWordCells(displayWord);
            const isFound = foundTargets.includes(key);
            const revealedIdx = revealedCells[key] ?? [];
            const isHighlighted = highlightedWordKey === key && !isFound;
            const justFound = lastFoundWordKey === key;

            return (
              <div
                key={key}
                dir="rtl"
                className={`flex max-w-full items-center justify-center gap-1.5 px-2 py-1 rounded-2xl transition-colors duration-200 ${
                  justFound ? 'vz-pop' : ''
                }`}
                style={{
                  border: isHighlighted
                    ? `1.5px solid ${theme.accentLightHex}`
                    : '1.5px solid transparent',
                  backgroundColor: isHighlighted ? 'rgba(255,255,255,0.08)' : 'transparent',
                }}
              >
                {cells.map((ch, idx) => {
                  const showLetter = isFound || revealedIdx.includes(idx);
                  return (
                    <div
                      key={`${key}-${idx}`}
                      className={`flex shrink-0 aspect-square items-center justify-center border-2 font-black leading-none shadow-sm transition-colors duration-200 ${tileClass}`}
                      style={
                        isFound
                          ? {
                              background: theme.tileFilledGradient,
                              borderColor: 'rgba(255,255,255,0.88)',
                              color: '#ffffff',
                              boxShadow: `0 3px 0 rgba(0,0,0,0.35), 0 0 10px ${theme.mapPathGlow}`,
                            }
                          : showLetter
                            ? {
                                backgroundColor: 'rgba(255,255,255,0.24)',
                                borderColor: theme.accentLightHex,
                                color: theme.accentLightHex,
                              }
                            : {
                                backgroundColor: theme.tileBgRgba,
                                borderColor: theme.borderRgba,
                                color: 'transparent',
                              }
                      }
                    >
                      <span className="block leading-none -mt-[1px]">
                        {showLetter ? ch : ''}
                      </span>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>

        {/* Subtle unboxed summary + interactive bonus-words trigger */}
        <div className="mt-2.5 pt-2 border-t border-white/15 flex items-center justify-between text-[11px] sm:text-xs font-bold">
          <span style={{ color: theme.textMuted }} className="tabular-nums">
            کلمات پیدا‌شده: {toFa(foundTargets.length)} از {toFa(targetWords.length)}
          </span>
          <button
            type="button"
            onClick={onOpenExtras}
            className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1 font-black border active:scale-95 transition-transform tabular-nums"
            style={{
              backgroundColor: 'rgba(255,255,255,0.12)',
              borderColor: theme.borderRgba,
              color: theme.accentLightHex,
            }}
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span>
              اضافی: {toFa(foundExtrasCount)}
              {totalExtrasAvailable > 0 ? ` / ${toFa(totalExtrasAvailable)}` : ''}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
