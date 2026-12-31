import { MouseEvent, useEffect, useState } from 'react';
import { Clock, Eye, Heart, Lightbulb, RotateCcw } from 'lucide-react';
import { DiffPoint, SPOT_DIFF_LEVELS, SpotDiffLevelSpec } from '../../data/spotDiffLevels';
import { GamesSuiteState } from '../../types/gamesSuite';
import { toFa } from '../../utils/persian';
import { suiteAudio } from '../../utils/suiteAudio';
import { SuiteCompleteModal, SuiteLevelMap, SuiteTopBar } from '../games/SuiteChrome';

interface SpotDiffScreenProps {
  suiteState: GamesSuiteState;
  coins: number;
  isOwnerVerified?: boolean;
  syncStatus: 'offline' | 'syncing' | 'synced';
  onSpendCoins: (amount: number) => boolean;
  onCompleteLevel: (
    gameId: 'spot_diff',
    levelId: string,
    levelIndex: number,
    totalLevels: number,
    result: { score: number; stars: 1 | 2 | 3; coinsEarned: number; xpEarned: number; moves?: number; timeSec?: number },
  ) => void;
  onExit: () => void;
  registerBackHandler?: (fn: (() => boolean) | null) => void;
}

const HINT_COST = 20;

function renderDiffItem(d: DiffPoint, alt: boolean, palette: SpotDiffLevelSpec['palette']) {
  const show = d.kind === 'extra' ? alt : d.kind === 'missing' ? !alt : true;
  if (!show) return null;
  const fill = d.kind === 'color' && alt ? d.colorAlt || '#f43f5e' : palette.accent2;

  // Render crisp recognizable object for each diff location
  if (d.y < 60) {
    return (
      <g key={d.id}>
        <circle cx={d.x} cy={d.y} r="13" fill={fill} stroke="#fff" strokeWidth="1.5" opacity="0.95" />
        <circle cx={d.x - 4} cy={d.y - 4} r="3.5" fill="#fff" opacity="0.45" />
      </g>
    );
  }
  if (d.y > 140) {
    return (
      <g key={d.id}>
        <polygon points={`${d.x},${d.y - 12} ${d.x + 12},${d.y} ${d.x},${d.y + 12} ${d.x - 12},${d.y}`} fill={fill} stroke="#fff" strokeWidth="1.5" />
      </g>
    );
  }
  return (
    <g key={d.id}>
      <rect x={d.x - 12} y={d.y - 12} width="24" height="24" rx="7" fill={fill} stroke="#fff" strokeWidth="1.5" />
      <circle cx={d.x} cy={d.y} r="5" fill="#fff" opacity="0.7" />
    </g>
  );
}

function SceneSvg({
  level,
  isModified,
  foundIds,
  hintId,
  wrongRipple,
  onTap,
}: {
  level: SpotDiffLevelSpec;
  isModified: boolean;
  foundIds: string[];
  hintId: string | null;
  wrongRipple: { x: number; y: number } | null;
  onTap: (x: number, y: number) => void;
}) {
  const { palette } = level;

  const handleClick = (e: MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 320;
    const y = ((e.clientY - rect.top) / rect.height) * 200;
    onTap(x, y);
  };

  return (
    <div className="relative overflow-hidden rounded-2xl border-2 border-white/30 shadow-xl select-none">
      <svg viewBox="0 0 320 200" onClick={handleClick} className="block h-auto w-full cursor-crosshair">
        <defs>
          <linearGradient id={`sky-${level.id}-${isModified ? 'b' : 'a'}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={palette.skyTop} />
            <stop offset="100%" stopColor={palette.skyBottom} />
          </linearGradient>
        </defs>

        {/* Backdrop & Ground */}
        <rect x="0" y="0" width="320" height="128" fill={`url(#sky-${level.id}-${isModified ? 'b' : 'a'})`} />
        <rect x="0" y="128" width="320" height="72" fill={palette.ground} />

        {/* Architectural / Nature Base Layers for depth */}
        <path d="M0,128 Q80,88 160,118 T320,108 L320,128 Z" fill={palette.accent1} opacity="0.28" />
        <rect x="26" y="88" width="46" height="42" rx="4" fill={palette.accent3} opacity="0.32" />
        <rect x="132" y="82" width="58" height="48" rx="8" fill={palette.accent1} opacity="0.3" />
        <path d="M226,128 L256,82 L286,128 Z" fill={palette.accent3} opacity="0.4" />
        <ellipse cx="160" cy="158" rx="58" ry="18" fill={palette.accent1} opacity="0.35" />

        {/* Difference Objects */}
        {level.diffs.map((d) => renderDiffItem(d, isModified, palette))}

        {/* Decorative subtle grid dots so scenes feel rich & crafted */}
        <circle cx="34" cy="166" r="4" fill="#fff" opacity="0.2" />
        <circle cx="290" cy="166" r="5" fill="#fff" opacity="0.18" />

        {/* Found Green Lock-On Rings */}
        {level.diffs
          .filter((d) => foundIds.includes(d.id))
          .map((d) => (
            <circle
              key={`ok-${d.id}`}
              cx={d.x}
              cy={d.y}
              r={d.r - 2}
              fill="none"
              stroke="#34d399"
              strokeWidth="4"
            />
          ))}

        {/* Active Hint Ring */}
        {hintId &&
          level.diffs
            .filter((d) => d.id === hintId)
            .map((d) => (
              <circle
                key={`hint-${d.id}`}
                cx={d.x}
                cy={d.y}
                r={d.r}
                fill="none"
                stroke="#fde047"
                strokeWidth="3.5"
                strokeDasharray="6 4"
                className="animate-pulse"
              />
            ))}

        {/* Wrong Tap Ripple */}
        {wrongRipple && (
          <g>
            <circle cx={wrongRipple.x} cy={wrongRipple.y} r="14" fill="none" stroke="#fb7185" strokeWidth="3.5" />
            <line x1={wrongRipple.x - 6} y1={wrongRipple.y - 6} x2={wrongRipple.x + 6} y2={wrongRipple.y + 6} stroke="#fb7185" strokeWidth="3" />
            <line x1={wrongRipple.x + 6} y1={wrongRipple.y - 6} x2={wrongRipple.x - 6} y2={wrongRipple.y + 6} stroke="#fb7185" strokeWidth="3" />
          </g>
        )}
      </svg>
    </div>
  );
}

export function SpotDiffScreen({
  suiteState,
  coins,
  isOwnerVerified,
  syncStatus,
  onSpendCoins,
  onCompleteLevel,
  onExit,
  registerBackHandler,
}: SpotDiffScreenProps) {
  const [view, setView] = useState<'map' | 'play'>('map');
  const [idx, setIdx] = useState(0);
  const [foundIds, setFoundIds] = useState<string[]>([]);
  const [lives, setLives] = useState(4);
  const [timeLeft, setTimeLeft] = useState(75);
  const [hintId, setHintId] = useState<string | null>(null);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [wrongRipple, setWrongRipple] = useState<{ x: number; y: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [completeData, setCompleteData] = useState<{ score: number; stars: 1 | 2 | 3; coinsEarned: number; xpEarned: number } | null>(null);

  const level = SPOT_DIFF_LEVELS[idx];
  const progress = suiteState.games.spot_diff;

  useEffect(() => {
    if (!registerBackHandler) return;
    const h = () => {
      if (view === 'play') {
        setView('map');
        return true;
      }
      onExit();
      return true;
    };
    registerBackHandler(h);
    return () => registerBackHandler(null);
  }, [registerBackHandler, view, onExit]);

  const startLevel = (nextIdx: number) => {
    suiteAudio.tap();
    const spec = SPOT_DIFF_LEVELS[nextIdx];
    setIdx(nextIdx);
    setFoundIds([]);
    setLives(4);
    setTimeLeft(spec.timeLimitSec);
    setHintId(null);
    setHintsUsed(0);
    setWrongRipple(null);
    setFailed(false);
    setCompleteData(null);
    setView('play');
  };

  useEffect(() => {
    if (view !== 'play' || completeData || failed) return;
    if (timeLeft <= 0) {
      suiteAudio.wrong();
      setFailed(true);
      return;
    }
    const t = window.setTimeout(() => setTimeLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [view, timeLeft, completeData, failed]);

  const handleTapScene = (x: number, y: number) => {
    if (completeData || failed) return;
    const hit = level.diffs.find(
      (d) => !foundIds.includes(d.id) && Math.hypot(x - d.x, y - d.y) <= d.r + 4,
    );
    if (hit) {
      suiteAudio.match();
      const nextFound = [...foundIds, hit.id];
      setFoundIds(nextFound);
      if (hintId === hit.id) setHintId(null);
      if (nextFound.length >= level.diffs.length) {
        window.setTimeout(() => {
          suiteAudio.complete();
          const stars: 1 | 2 | 3 = hintsUsed === 0 && lives >= 3 ? 3 : lives >= 2 ? 2 : 1;
          const score = Math.max(220, 620 + timeLeft * 7 + lives * 45 - hintsUsed * 100);
          onCompleteLevel('spot_diff', level.id, idx, SPOT_DIFF_LEVELS.length, {
            score,
            stars,
            coinsEarned: level.rewardCoins,
            xpEarned: level.rewardXp,
            timeSec: level.timeLimitSec - timeLeft,
          });
          setCompleteData({
            score,
            stars,
            coinsEarned: level.rewardCoins,
            xpEarned: level.rewardXp,
          });
        }, 300);
      }
      return;
    }

    suiteAudio.wrong();
    setWrongRipple({ x, y });
    window.setTimeout(() => setWrongRipple(null), 500);
    setTimeLeft((t) => Math.max(0, t - 4));
    setLives((l) => {
      const next = l - 1;
      if (next <= 0) setFailed(true);
      return next;
    });
  };

  const handleHint = () => {
    if (completeData || failed) return;
    const rem = level.diffs.find((d) => !foundIds.includes(d.id));
    if (!rem) return;
    if (!isOwnerVerified && coins < HINT_COST) {
      suiteAudio.wrong();
      return;
    }
    if (!isOwnerVerified && !onSpendCoins(HINT_COST)) return;
    suiteAudio.hint();
    setHintsUsed((h) => h + 1);
    setHintId(rem.id);
  };

  return (
    <div className="animate-screen-enter flex min-h-dvh w-full flex-col">
      <SuiteTopBar
        title={view === 'play' ? `تفاوت‌یاب · ${level.title}` : 'تفاوت‌یاب'}
        subtitle={
          view === 'play'
            ? `پیداشده: ${toFa(foundIds.length)} از ${toFa(level.diffs.length)}`
            : '۱۲ صحنه دقیق و متفاوت برای تقویت تمرکز'
        }
        coins={coins}
        isOwnerVerified={isOwnerVerified}
        syncStatus={syncStatus}
        onBack={() => (view === 'play' ? setView('map') : onExit())}
        rightExtra={
          view === 'play' ? (
            <span className={`inline-flex h-9 items-center gap-1 rounded-xl border border-white/20 bg-black/25 px-2 text-xs font-black tabular-nums ${timeLeft <= 12 ? 'text-rose-300 animate-pulse' : 'text-cyan-200'}`}>
              <Clock className="h-3.5 w-3.5" />
              {toFa(timeLeft)}
            </span>
          ) : null
        }
      />

      {view === 'map' ? (
        <SuiteLevelMap
          gameTitle="تفاوت‌یاب"
          gameDescription="دو تصویر تقریباً یکسان را دقیق بررسی کن و تمام تفاوت‌ها (رنگ، حذف و اضافه‌شدن اشیا) را لمس کن."
          accentGradient="linear-gradient(135deg, #f97316, #e11d48)"
          icon={<Eye className="h-8 w-8" />}
          items={SPOT_DIFF_LEVELS.map((l) => ({
            id: l.id,
            number: l.number,
            title: l.title,
            tag: `${toFa(l.diffs.length)} تفاوت`,
          }))}
          progress={progress}
          onSelectLevel={startLevel}
          onResume={() => startLevel(Math.min(progress.lastLevelIndex, SPOT_DIFF_LEVELS.length - 1))}
        />
      ) : (
        <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-3 px-3 sm:px-4 pb-8">
          <div className="glass-stage flex items-center justify-between rounded-2xl px-3 py-2 text-xs font-black">
            <div className="flex items-center gap-1 text-rose-300">
              {Array.from({ length: 4 }, (_, i) => (
                <Heart key={i} className={`h-4 w-4 ${i < lives ? 'fill-rose-400 text-rose-300' : 'opacity-25'}`} />
              ))}
            </div>
            <span className="themed-accent-text tabular-nums">
              {toFa(foundIds.length)} / {toFa(level.diffs.length)} تفاوت پیدا شد
            </span>
          </div>

          {/* Responsive: stacked cleanly on 360px phone, side-by-side on wider screens */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            <SceneSvg
              level={level}
              isModified={false}
              foundIds={foundIds}
              hintId={hintId}
              wrongRipple={wrongRipple}
              onTap={handleTapScene}
            />
            <SceneSvg
              level={level}
              isModified={true}
              foundIds={foundIds}
              hintId={hintId}
              wrongRipple={wrongRipple}
              onTap={handleTapScene}
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleHint}
              className="btn-3d btn-3d-gold flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl text-xs sm:text-sm font-black"
            >
              <Lightbulb className="h-4 w-4" />
              <span>راهنمایی ({isOwnerVerified ? 'رایگان' : toFa(HINT_COST)})</span>
            </button>
            <button
              type="button"
              onClick={() => startLevel(idx)}
              className="btn-3d btn-3d-option flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl text-xs sm:text-sm font-black"
            >
              <RotateCcw className="h-4 w-4" />
              <span>شروع دوباره</span>
            </button>
          </div>
        </main>
      )}

      {failed && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="glass-stage animate-pop-in w-full max-w-sm rounded-3xl p-6 text-center space-y-4">
            <h3 className="text-xl font-black themed-text">
              {timeLeft <= 0 ? 'زمان تمام شد!' : 'فرصت‌ها به پایان رسید!'}
            </h3>
            <p className="text-xs themed-muted">
              {toFa(foundIds.length)} از {toFa(level.diffs.length)} تفاوت را پیدا کردی. دوباره امتحان کن!
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => startLevel(idx)}
                className="btn-3d btn-3d-gold min-h-[48px] rounded-2xl text-sm font-black"
              >
                تکرار مرحله
              </button>
              <button
                type="button"
                onClick={() => {
                  setFailed(false);
                  setView('map');
                }}
                className="btn-3d btn-3d-option min-h-[48px] rounded-2xl text-sm font-black"
              >
                نقشه مراحل
              </button>
            </div>
          </div>
        </div>
      )}

      <SuiteCompleteModal
        open={Boolean(completeData)}
        title={`آفرین! تمام تفاوت‌های «${level.title}» پیدا شد`}
        score={completeData?.score ?? 0}
        stars={completeData?.stars ?? 3}
        coinsEarned={completeData?.coinsEarned ?? 0}
        xpEarned={completeData?.xpEarned ?? 0}
        hasNext={idx < SPOT_DIFF_LEVELS.length - 1}
        onNext={() => startLevel(idx + 1)}
        onReplay={() => startLevel(idx)}
        onMap={() => {
          setCompleteData(null);
          setView('map');
        }}
      />
    </div>
  );
}
