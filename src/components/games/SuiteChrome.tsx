import { ReactNode } from 'react';
import {
  ArrowRight,
  Cloud,
  Coins,
  Lock,
  Play,
  RotateCcw,
  Star,
  Trophy,
  WifiOff,
} from 'lucide-react';
import { SuiteGameProgress } from '../../types/gamesSuite';
import { formatFaNumber, toFa } from '../../utils/persian';
import { getSuiteGameStats, isSuiteLevelUnlocked } from '../../utils/gamesSuiteStorage';

interface SuiteTopBarProps {
  title: string;
  subtitle?: string;
  coins: number;
  isOwnerVerified?: boolean;
  syncStatus?: 'offline' | 'syncing' | 'synced';
  onBack: () => void;
  rightExtra?: ReactNode;
}

export function SuiteTopBar({
  title,
  subtitle,
  coins,
  isOwnerVerified,
  syncStatus,
  onBack,
  rightExtra,
}: SuiteTopBarProps) {
  return (
    <header className="w-full shrink-0 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2">
      <div className="themed-top-bar mx-auto flex max-w-2xl items-center justify-between gap-2 rounded-2xl border px-2.5 py-2">
        <button
          type="button"
          onClick={onBack}
          aria-label="بازگشت"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10 active:scale-95 transition-transform"
        >
          <ArrowRight className="h-5 w-5" />
        </button>

        <div className="min-w-0 flex-1 text-center">
          <h1 className="truncate text-sm sm:text-base font-black themed-accent-text leading-tight">
            {title}
          </h1>
          {subtitle && (
            <div className="truncate text-[11px] font-bold themed-muted tabular-nums">
              {subtitle}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {rightExtra}
          {syncStatus && (
            <span
              className="hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-white/5"
              title={syncStatus === 'synced' ? 'ذخیره ابری' : syncStatus === 'syncing' ? 'در حال همگام‌سازی' : 'حالت آفلاین'}
            >
              {syncStatus === 'offline' ? (
                <WifiOff className="h-3.5 w-3.5 themed-muted" />
              ) : (
                <Cloud className={`h-3.5 w-3.5 ${syncStatus === 'synced' ? 'text-emerald-300' : 'text-amber-300 animate-pulse'}`} />
              )}
            </span>
          )}
          <div className="flex h-9 items-center gap-1 rounded-xl border border-amber-300/35 bg-amber-400/15 px-2 text-xs font-black text-amber-200 tabular-nums">
            <Coins className="h-3.5 w-3.5 shrink-0" />
            <span>{isOwnerVerified ? '∞' : formatFaNumber(coins)}</span>
          </div>
        </div>
      </div>
    </header>
  );
}

export interface SuiteMapItem {
  id: string;
  number: number;
  title: string;
  tag?: string;
}

interface SuiteLevelMapProps {
  gameTitle: string;
  gameDescription: string;
  accentGradient: string;
  items: SuiteMapItem[];
  progress: SuiteGameProgress;
  icon: ReactNode;
  onSelectLevel: (index: number) => void;
  onResume: () => void;
}

export function SuiteLevelMap({
  gameTitle,
  gameDescription,
  accentGradient,
  items,
  progress,
  icon,
  onSelectLevel,
  onResume,
}: SuiteLevelMapProps) {
  const stats = getSuiteGameStats(progress);
  const maxStars = items.length * 3;
  const levelIds = items.map((i) => i.id);

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-3 sm:px-4 pb-10 space-y-4">
      {/* Hero Banner */}
      <section className="glass-stage relative overflow-hidden rounded-3xl p-4 sm:p-5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-12 -left-12 h-36 w-36 rounded-full opacity-35 blur-2xl"
          style={{ background: accentGradient }}
        />
        <div className="relative flex items-center gap-3.5">
          <div
            className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-white/40 text-white shadow-xl"
            style={{ background: accentGradient }}
          >
            {icon}
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-xl sm:text-2xl font-black themed-text leading-tight">{gameTitle}</h2>
            <p className="mt-1 text-xs sm:text-sm font-medium themed-muted leading-snug">
              {gameDescription}
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 text-center tabular-nums">
          <div className="rounded-2xl border border-white/15 bg-black/20 p-2">
            <div className="text-[10px] font-bold themed-muted">مراحل</div>
            <div className="text-sm sm:text-base font-black themed-text">
              {toFa(stats.completedCount)} / {toFa(items.length)}
            </div>
          </div>
          <div className="rounded-2xl border border-white/15 bg-black/20 p-2">
            <div className="text-[10px] font-bold themed-muted">ستاره‌ها</div>
            <div className="text-sm sm:text-base font-black text-amber-300">
              {toFa(stats.totalStars)} / {toFa(maxStars)}
            </div>
          </div>
          <div className="rounded-2xl border border-white/15 bg-black/20 p-2">
            <div className="text-[10px] font-bold themed-muted">رکورد کل</div>
            <div className="text-sm sm:text-base font-black text-cyan-200">
              {formatFaNumber(stats.totalScore)}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onResume}
          className="btn-3d btn-3d-gold mt-4 flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl text-base font-black"
        >
          <Play className="h-5 w-5 fill-current" />
          <span>{stats.completedCount > 0 ? 'ادامه از آخرین مرحله' : 'شروع بازی'}</span>
        </button>
      </section>

      {/* Level Grid */}
      <section className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        {items.map((item, idx) => {
          const unlocked = isSuiteLevelUnlocked(progress, idx, levelIds);
          const rec = progress.completedLevels[item.id];
          return (
            <button
              key={item.id}
              type="button"
              disabled={!unlocked}
              onClick={() => onSelectLevel(idx)}
              className={`relative flex flex-col justify-between rounded-2xl border p-3 text-right transition-transform ${
                unlocked
                  ? 'glass-stage active:scale-[0.97]'
                  : 'border-white/15 bg-black/30 opacity-60 cursor-not-allowed'
              }`}
              style={
                rec
                  ? { borderColor: 'rgba(251, 191, 36, 0.65)' }
                  : undefined
              }
            >
              <div className="flex items-start justify-between gap-1.5">
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-black text-white tabular-nums"
                  style={{ background: unlocked ? accentGradient : 'rgba(255,255,255,0.12)' }}
                >
                  {unlocked ? toFa(item.number) : <Lock className="h-3.5 w-3.5" />}
                </span>
                <div className="flex items-center gap-0.5 pt-1">
                  {[1, 2, 3].map((s) => (
                    <Star
                      key={s}
                      className={`h-3.5 w-3.5 ${
                        rec && s <= rec.stars
                          ? 'fill-amber-300 text-amber-300'
                          : 'text-white/25'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="mt-2.5 min-w-0">
                {item.tag && (
                  <div className="text-[10px] font-bold themed-secondary-text truncate">
                    {item.tag}
                  </div>
                )}
                <div className="truncate text-xs sm:text-sm font-black themed-text">
                  {item.title}
                </div>
                <div className="mt-0.5 text-[10px] font-bold themed-muted tabular-nums">
                  {rec
                    ? `بهترین: ${formatFaNumber(rec.bestScore)}`
                    : unlocked
                      ? 'آماده بازی'
                      : 'قفل'}
                </div>
              </div>
            </button>
          );
        })}
      </section>
    </main>
  );
}

interface SuiteCompleteModalProps {
  open: boolean;
  title: string;
  score: number;
  stars: 1 | 2 | 3;
  coinsEarned: number;
  xpEarned: number;
  detailLine?: string;
  hasNext: boolean;
  onNext: () => void;
  onReplay: () => void;
  onMap: () => void;
}

export function SuiteCompleteModal({
  open,
  title,
  score,
  stars,
  coinsEarned,
  xpEarned,
  detailLine,
  hasNext,
  onNext,
  onReplay,
  onMap,
}: SuiteCompleteModalProps) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="glass-stage animate-pop-in w-full max-w-sm rounded-3xl p-6 text-center space-y-4">
        <div className="flex justify-center gap-2">
          {[1, 2, 3].map((s) => (
            <Star
              key={s}
              className={`h-11 w-11 ${
                s <= stars
                  ? 'fill-amber-300 text-yellow-100 drop-shadow-[0_0_12px_rgba(253,224,71,0.85)]'
                  : 'fill-black/30 text-white/25'
              }`}
            />
          ))}
        </div>

        <div>
          <div className="inline-flex items-center gap-1 text-xs font-black text-emerald-300 mb-1">
            <Trophy className="h-4 w-4" />
            <span>مرحله با موفقیت تمام شد</span>
          </div>
          <h3 className="text-xl sm:text-2xl font-black themed-text">{title}</h3>
          {detailLine && <p className="mt-1 text-xs font-bold themed-muted">{detailLine}</p>}
        </div>

        <div className="rounded-2xl border border-white/15 bg-black/25 p-3 space-y-1.5 text-xs font-extrabold tabular-nums">
          <div className="flex justify-between">
            <span className="themed-muted">امتیاز مرحله</span>
            <span className="text-cyan-200">{formatFaNumber(score)}</span>
          </div>
          <div className="flex justify-between">
            <span className="themed-muted">جایزه</span>
            <span className="text-amber-300">
              +{toFa(coinsEarned)} سکه · +{toFa(xpEarned)} XP
            </span>
          </div>
        </div>

        <div className="space-y-2">
          {hasNext && (
            <button
              type="button"
              onClick={onNext}
              className="btn-3d btn-3d-gold flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl text-base font-black"
            >
              <Play className="h-5 w-5 fill-current" />
              <span>مرحله بعد</span>
            </button>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onReplay}
              className="btn-3d btn-3d-option flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl text-xs font-black"
            >
              <RotateCcw className="h-4 w-4" />
              <span>تکرار</span>
            </button>
            <button
              type="button"
              onClick={onMap}
              className="btn-3d btn-3d-purple flex min-h-[44px] items-center justify-center rounded-2xl text-xs font-black"
            >
              نقشه مراحل
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
