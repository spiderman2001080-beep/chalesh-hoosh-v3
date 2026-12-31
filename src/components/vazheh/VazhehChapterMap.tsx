import { useMemo } from 'react';
import { Gift, Lock, Star } from 'lucide-react';
import { VazhehChapterTheme, VazhehLevelSpec, VazhehProgressState } from '../../types/vazheh';
import { toFa } from '../../utils/persian';

interface VazhehChapterMapProps {
  theme: VazhehChapterTheme;
  levels: VazhehLevelSpec[];
  progress: VazhehProgressState;
  onSelectLevel: (level: VazhehLevelSpec) => void;
}

const ROW_GAP = 86;
const TOP_PAD = 54;
const BOT_PAD = 72;
const MAP_WIDTH = 340;

/**
 * Interactive winding progression map for a chapter's 30 levels.
 * Renders a smooth SVG Bézier trail styled uniquely per chapter theme.
 */
export function VazhehChapterMap({
  theme,
  levels,
  progress,
  onSelectLevel,
}: VazhehChapterMapProps) {
  const { points, totalHeight, pathD, completedPathD, nextLevelNum } = useMemo(() => {
    // Each chapter uses a slightly distinct horizontal sway rhythm for unique map identity
    const phase = theme.order * 0.85;
    const pts = levels.map((lvl, idx) => {
      const sway = Math.sin(idx * 0.72 + phase);
      const x = MAP_WIDTH / 2 + sway * 102;
      const y = TOP_PAD + idx * ROW_GAP;
      return { lvl, x, y };
    });

    const buildPath = (slice: typeof pts) => {
      if (slice.length < 2) return '';
      let d = `M ${slice[0].x} ${slice[0].y}`;
      for (let i = 1; i < slice.length; i++) {
        const prev = slice[i - 1];
        const curr = slice[i];
        const midY = (prev.y + curr.y) / 2;
        d += ` C ${prev.x} ${midY}, ${curr.x} ${midY}, ${curr.x} ${curr.y}`;
      }
      return d;
    };

    let firstUnfinished = levels.length + 1;
    for (const l of levels) {
      if (!progress.completedLevels[l.id]) {
        firstUnfinished = l.levelNumber;
        break;
      }
    }

    const doneSlice = pts.filter((p) => p.lvl.levelNumber <= Math.min(firstUnfinished, levels.length));

    return {
      points: pts,
      totalHeight: TOP_PAD + (levels.length - 1) * ROW_GAP + BOT_PAD,
      pathD: buildPath(pts),
      completedPathD: buildPath(doneSlice),
      nextLevelNum: firstUnfinished > levels.length ? levels.length : firstUnfinished,
    };
  }, [levels, theme.order, progress.completedLevels]);

  return (
    <div className="w-full flex justify-center pb-8">
      <div
        className="relative w-full max-w-[360px]"
        style={{ height: `${totalHeight}px` }}
      >
        <svg
          viewBox={`0 0 ${MAP_WIDTH} ${totalHeight}`}
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          {/* Dimmed full track */}
          <path
            d={pathD}
            fill="none"
            stroke="rgba(255,255,255,0.22)"
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray="10 14"
          />
          {/* Illuminated completed trail */}
          {completedPathD && (
            <>
              <path
                d={completedPathD}
                fill="none"
                stroke={theme.mapPathGlow}
                strokeWidth="16"
                strokeLinecap="round"
                opacity="0.7"
              />
              <path
                d={completedPathD}
                fill="none"
                stroke={theme.mapPathColor}
                strokeWidth="6"
                strokeLinecap="round"
              />
            </>
          )}
        </svg>

        {points.map(({ lvl, x, y }) => {
          const rec = progress.completedLevels[lvl.id];
          const isCompleted = Boolean(rec);
          const isCurrent = !isCompleted && lvl.levelNumber === nextLevelNum;
          const isUnlocked = isCompleted || isCurrent || lvl.levelNumber <= nextLevelNum;
          const leftPct = (x / MAP_WIDTH) * 100;

          return (
            <button
              key={lvl.id}
              type="button"
              disabled={!isUnlocked}
              onClick={() => onSelectLevel(lvl)}
              aria-label={`مرحله ${toFa(lvl.levelNumber)}${isCompleted ? '، تکمیل‌شده' : isCurrent ? '، مرحله فعلی' : '، قفل‌شده'}`}
              className={`absolute flex flex-col items-center justify-center transition-opacity duration-150 ${
                isUnlocked ? 'hover:opacity-95 active:opacity-85' : 'opacity-70 cursor-not-allowed'
              }`}
              style={{
                left: `${leftPct}%`,
                top: `${y}px`,
                transform: 'translate(-50%, -50%)',
              }}
            >
              <div
                className={`relative flex items-center justify-center rounded-full border-2 shadow-xl ${
                  lvl.isMilestone ? 'h-16 w-16' : 'h-14 w-14'
                } ${isCurrent ? 'vz-pulse-ring ring-4' : ''}`}
                style={{
                  background: isCompleted
                    ? theme.nodeBg
                    : isCurrent
                      ? theme.nodeActiveBg
                      : theme.nodeLockedBg,
                  borderColor: isCompleted || isCurrent ? theme.accentLightHex : 'rgba(255,255,255,0.28)',
                  boxShadow: isCurrent
                    ? `0 0 22px ${theme.mapPathGlow}, 0 5px 0 rgba(0,0,0,0.45)`
                    : '0 5px 0 rgba(0,0,0,0.4)',
                  ['--tw-ring-color' as string]: theme.accentLightHex,
                }}
              >
                {!isUnlocked ? (
                  <Lock className="h-5 w-5 text-white/60" />
                ) : (
                  <span
                    className={`text-lg font-black tabular-nums ${
                      isCurrent ? 'text-slate-950' : 'text-white'
                    }`}
                  >
                    {toFa(lvl.levelNumber)}
                  </span>
                )}

                {lvl.isMilestone && (
                  <span
                    className="absolute -top-2 -right-2 flex h-6 w-6 items-center justify-center rounded-full border border-white/80 bg-amber-400 text-amber-950 shadow-md"
                    title="صندوق جایزه ویژه"
                  >
                    <Gift className="h-3.5 w-3.5" />
                  </span>
                )}
              </div>

              {/* Stars row for completed stages */}
              {isCompleted && rec && (
                <div className="mt-1 flex items-center gap-0.5 drop-shadow">
                  {[1, 2, 3].map((s) => (
                    <Star
                      key={s}
                      className={`h-3.5 w-3.5 ${
                        s <= rec.stars
                          ? 'fill-amber-300 text-amber-200'
                          : 'fill-black/35 text-white/35'
                      }`}
                    />
                  ))}
                </div>
              )}

              {isCurrent && (
                <span
                  className="mt-1 rounded-full px-2 py-0.5 text-[10px] font-black shadow"
                  style={{
                    backgroundColor: theme.accentLightHex,
                    color: '#1e1b2e',
                  }}
                >
                  ادامه
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
