import { useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Coins,
  Crown,
  Flame,
  Gift,
  Home,
  LayoutGrid,
  RotateCcw,
  Sparkles,
  Star,
  Zap,
} from 'lucide-react';
import { DIFFICULTY_MAP, getCategoryTitle } from '../../data/categories';
import { MODE_MAP } from '../../data/modes';
import { EquippedCosmetics, RoundSummary } from '../../types/game';
import { formatFaNumber, toFa } from '../../utils/persian';
import { ConfettiBurst } from '../ConfettiBurst';
import { QuizzyMascot } from '../QuizzyMascot';
import { VerifiedBadge } from '../VerifiedBadge';
import { OwnerBadge, VipBadge } from '../VipBadge';
import { useI18n } from '../../i18n/I18nContext';

interface ResultScreenProps {
  playerName: string;
  equipped: EquippedCosmetics;
  summary: RoundSummary;
  isOwnerVerified?: boolean;
  isVipActive?: boolean;
  onPlayAgain: () => void;
  onOpenModes: () => void;
  onGoHome: () => void;
}

const TROPHY_IMG = '/src/assets/images/trophy_golden_3d_1798481137395.jpg';

export function ResultScreen({
  playerName,
  equipped,
  summary,
  isOwnerVerified = false,
  isVipActive = false,
  onPlayAgain,
  onOpenModes,
  onGoHome,
}: ResultScreenProps) {
  const { ui } = useI18n();
  const [confettiKey, setConfettiKey] = useState(0);
  const [trophyFailed, setTrophyFailed] = useState(false);

  const accuracy =
    summary.totalQuestions > 0
      ? Math.round((summary.correctCount / summary.totalQuestions) * 100)
      : 0;

  const isGreat = summary.stars >= 2 || summary.won === true;
  const mood = summary.stars === 3 || summary.won ? 'laugh' : summary.stars === 2 ? 'happy' : summary.stars === 1 ? 'idle' : 'sad';

  const headline =
    summary.customHeadline ??
    (summary.stars === 3
      ? `درخشان بود، ${playerName}!`
      : summary.stars === 2
        ? `آفرین ${playerName}!`
        : summary.stars === 1
          ? `تلاش خوبی بود!`
          : `دور بعدی حتماً می‌ترکونی!`);

  const speech =
    summary.isNewHighScore
      ? 'وای! رکورد کل بازی رو شکستی!'
      : summary.won === true
        ? 'ایول! پیروزی معرکه‌ای بود!'
        : summary.stars >= 2
          ? 'عالی بازی کردی، سکه و جایزه گرفتی!'
          : 'دوباره بازی کن تا رکوردت بره بالا!';

  useEffect(() => {
    if (isGreat) setConfettiKey(1);
  }, [isGreat]);

  const modeTitle = MODE_MAP[summary.mode]?.title ?? getCategoryTitle(summary.category);

  return (
    <div className="animate-screen-enter flex min-h-dvh w-full flex-col justify-between px-4 py-5 sm:px-6 max-w-md md:max-w-lg mx-auto">
      <ConfettiBurst triggerKey={confettiKey} count={34} />

      <div className="flex flex-col items-center text-center">
        {(summary.isNewHighScore || summary.leveledUp || summary.chestsEarned > 0) && (
          <div className="animate-pop-in mb-3 inline-flex items-center gap-2 rounded-2xl border-2 border-yellow-200 bg-gradient-to-l from-amber-400 to-yellow-300 px-4 py-1.5 text-xs sm:text-sm font-black text-indigo-950 shadow-[0_4px_0_#92400e]">
            {summary.chestsEarned > 0 ? <Gift className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
            <span>
              {summary.isNewHighScore
                ? 'رکورد جدید ثبت شد!'
                : summary.leveledUp
                  ? `ارتقا به سطح ${toFa(summary.newLevel)} + صندوق!`
                  : `+${toFa(summary.chestsEarned)} صندوق جایزه گرفتی!`}
            </span>
          </div>
        )}

        <h2 className="title-3d text-3xl sm:text-5xl leading-tight mb-1">{headline}</h2>
        <p className="text-xs sm:text-sm font-bold text-cyan-200 mb-3">
          {modeTitle} · {DIFFICULTY_MAP[summary.difficulty].title}
        </p>

        {/* Opponent Verdict if Bot or Online Duel */}
        {summary.opponentLabel && typeof summary.opponentScore === 'number' && (
          <div className="mb-3 w-full rounded-2xl bg-indigo-950/80 border-2 border-cyan-300/45 p-3 grid grid-cols-2 gap-2 text-center">
            <div>
              <div className="text-xs text-cyan-200 font-bold inline-flex items-center justify-center gap-1 flex-wrap">
                <span>{playerName}</span>
                {isOwnerVerified && (
                  <>
                    <VerifiedBadge size="xs" />
                    <OwnerBadge size="xs" />
                  </>
                )}
                {!isOwnerVerified && isVipActive && <VipBadge size="xs" />}
              </div>
              <div className="text-2xl font-black text-amber-300 tabular-nums">
                {formatFaNumber(summary.score)}
              </div>
            </div>
            <div>
              <div className="text-xs text-fuchsia-200 font-bold truncate">{summary.opponentLabel}</div>
              <div className="text-2xl font-black text-white tabular-nums">
                {formatFaNumber(summary.opponentScore)}
              </div>
            </div>
          </div>
        )}

        {/* Stars */}
        <div className="flex items-center justify-center gap-2 mb-2">
          {[1, 2, 3].map((s) => (
            <Star
              key={s}
              className={`${s === 2 ? 'h-12 w-12 -translate-y-2' : 'h-9 w-9'} ${
                s <= summary.stars
                  ? 'fill-yellow-300 text-amber-100 drop-shadow-[0_4px_10px_rgba(250,204,21,0.75)]'
                  : 'fill-indigo-950/50 text-indigo-400/40'
              }`}
            />
          ))}
        </div>

        <div className="flex items-center justify-center gap-4 my-1.5">
          {summary.stars >= 2 && (
            <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-full border-4 border-yellow-300 shadow-[0_8px_24px_rgba(250,204,21,0.45)] bg-indigo-900 flex items-center justify-center">
              {!trophyFailed ? (
                <img
                  src={TROPHY_IMG}
                  alt="جام قهرمانی"
                  referrerPolicy="no-referrer"
                  onError={() => setTrophyFailed(true)}
                  className="h-full w-full object-cover scale-115"
                />
              ) : (
                <Award className="h-12 w-12 text-yellow-300" />
              )}
            </div>
          )}

          <QuizzyMascot mood={mood} size="md" equipped={equipped} speech={speech} />
        </div>

        {/* Score + Rewards Breakdown */}
        <div className="glass-stage w-full rounded-3xl p-4 sm:p-5 mt-3">
          <div className="text-xs font-bold text-cyan-200 mb-0.5">امتیاز نهایی</div>
          <div className="text-4xl sm:text-5xl font-black text-amber-300 tabular-nums">
            {formatFaNumber(summary.score)}
          </div>

          <div className="grid grid-cols-2 gap-2.5 mt-4 text-right">
            <div className="rounded-2xl bg-indigo-950/65 border border-yellow-300/35 p-2.5">
              <div className="flex items-center justify-between gap-1 text-xs font-bold text-amber-300 mb-0.5">
                <span className="flex items-center gap-1">
                  <Coins className="h-4 w-4" />
                  <span>سکه دریافتی</span>
                </span>
                {Boolean(summary.vipBonusCoins && summary.vipBonusCoins > 0) && (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-300/20 border border-amber-300/50 px-1.5 py-0.5 text-[10px] font-black text-amber-200 tabular-nums">
                    <Crown className="h-2.5 w-2.5" />+{toFa(summary.vipBonusCoins ?? 0)}
                  </span>
                )}
              </div>
              <div className="text-lg font-black text-white tabular-nums">
                +{formatFaNumber(summary.coinsEarned)}
              </div>
            </div>

            <div className="rounded-2xl bg-indigo-950/65 border border-violet-300/35 p-2.5">
              <div className="flex items-center justify-between gap-1 text-xs font-bold text-violet-300 mb-0.5">
                <span className="flex items-center gap-1">
                  <Star className="h-4 w-4" />
                  <span>تجربه (XP)</span>
                </span>
                {Boolean(summary.vipBonusXp && summary.vipBonusXp > 0) && (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-300/20 border border-amber-300/50 px-1.5 py-0.5 text-[10px] font-black text-amber-200 tabular-nums">
                    <Crown className="h-2.5 w-2.5" />+{toFa(summary.vipBonusXp ?? 0)}
                  </span>
                )}
              </div>
              <div className="text-lg font-black text-white tabular-nums">
                +{formatFaNumber(summary.xpEarned)}
              </div>
            </div>

            <div className="rounded-2xl bg-indigo-950/65 border border-emerald-300/30 p-2.5">
              <div className="flex items-center gap-1 text-xs font-bold text-emerald-300 mb-0.5">
                <CheckCircle2 className="h-4 w-4" />
                <span>دقت پاسخ</span>
              </div>
              <div className="text-base font-black text-white tabular-nums">
                {toFa(summary.correctCount)} از {toFa(summary.totalQuestions)} ({toFa(accuracy)}٪)
              </div>
            </div>

            <div className="rounded-2xl bg-indigo-950/65 border border-orange-300/30 p-2.5">
              <div className="flex items-center gap-1 text-xs font-bold text-orange-300 mb-0.5">
                {summary.speedBonusTotal > 0 ? <Zap className="h-4 w-4" /> : <Flame className="h-4 w-4" />}
                <span>بیشترین زنجیره</span>
              </div>
              <div className="text-base font-black text-white tabular-nums">
                {toFa(summary.maxStreak)} پیاپی
              </div>
            </div>
          </div>
        </div>
      </div>

      <footer className="flex flex-col gap-3 mt-4 pb-2">
        <button
          type="button"
          onClick={onPlayAgain}
          className="btn-3d btn-3d-gold flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-2xl px-5 text-xl font-black"
        >
          <RotateCcw className="h-6 w-6" />
          <span>بازی مجدد</span>
        </button>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onOpenModes}
            className="btn-3d btn-3d-cyan flex min-h-[50px] items-center justify-center gap-2 rounded-2xl px-3 text-sm sm:text-base font-extrabold whitespace-nowrap"
          >
            <LayoutGrid className="h-5 w-5" />
            <span>مسابقات دیگر</span>
          </button>

          <button
            type="button"
            onClick={onGoHome}
            className="btn-3d btn-3d-purple flex min-h-[50px] items-center justify-center gap-2 rounded-2xl px-3 text-sm sm:text-base font-extrabold whitespace-nowrap"
          >
            <Home className="h-5 w-5" />
            <span>صفحه اصلی</span>
          </button>
        </div>
      </footer>
    </div>
  );
}
