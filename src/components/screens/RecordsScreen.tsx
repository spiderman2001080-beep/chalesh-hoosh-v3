import { useState } from 'react';
import { ArrowRight, Award, Flame, Star, Trash2, Trophy } from 'lucide-react';
import { CATEGORIES, DIFFICULTY_MAP, getCategoryTitle } from '../../data/categories';
import { PlayerProgress } from '../../types/game';
import { formatFaNumber, formatPersianDate, getLevelInfo, toFa } from '../../utils/persian';
import { CategoryIcon } from '../CategoryIcon';
import { ConfirmModal } from '../ConfirmModal';
import { ProgressChart } from '../ProgressChart';
import { VerifiedBadge } from '../VerifiedBadge';
import { OwnerBadge, VipBadge } from '../VipBadge';
import {
  getFavoriteQuestionIds,
  getSeenQuestionIds,
  getWrongQuestionIds,
} from '../../utils/questionBank';
import { useI18n } from '../../i18n/I18nContext';

interface RecordsScreenProps {
  playerName: string;
  progress: PlayerProgress;
  isOwnerVerified?: boolean;
  isVipActive?: boolean;
  onResetProgress: () => void;
  onBack: () => void;
}

const TROPHY_IMG = '/src/assets/images/trophy_golden_3d_1798481137395.jpg';

export function RecordsScreen({
  playerName,
  progress,
  isOwnerVerified = false,
  isVipActive = false,
  onResetProgress,
  onBack,
}: RecordsScreenProps) {
  const { ui } = useI18n();
  const [tab, setTab] = useState<'categories' | 'history'>('categories');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [trophyFailed, setTrophyFailed] = useState(false);

  const levelInfo = getLevelInfo(progress.xp);
  const overallAccuracy =
    progress.totalAnswered > 0
      ? Math.round((progress.totalCorrect / progress.totalAnswered) * 100)
      : 0;

  return (
    <div className="animate-screen-enter flex min-h-dvh w-full flex-col px-4 py-4 sm:px-6 max-w-2xl mx-auto">
      {/* Header */}
      <header className="flex items-center justify-between gap-3 mb-4">
        <button
          type="button"
          onClick={onBack}
          aria-label={ui.back}
          className="btn-3d btn-3d-purple flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
        >
          <ArrowRight className="h-6 w-6" />
        </button>

        <h2 className="text-2xl sm:text-3xl font-black text-amber-300 drop-shadow-[0_3px_0_rgba(59,7,100,0.9)]">
          رکوردها و پیشرفت
        </h2>

        <button
          type="button"
          disabled={progress.totalGames === 0}
          onClick={() => setConfirmOpen(true)}
          aria-label={ui.clear}
          className={`btn-3d flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
            progress.totalGames === 0
              ? 'bg-indigo-950/50 border border-white/15 text-white/30 cursor-not-allowed'
              : 'btn-3d-red'
          }`}
        >
          <Trash2 className="h-5 w-5" />
        </button>
      </header>

      {/* Player Level & Trophy Banner */}
      <section className="glass-stage rounded-3xl p-4 sm:p-5 mb-4">
        <div className="flex items-center gap-4 mb-4">
          <div className="relative h-18 w-18 shrink-0 overflow-hidden rounded-full border-3 border-yellow-300 shadow-[0_6px_18px_rgba(250,204,21,0.4)] bg-indigo-900 flex items-center justify-center">
            {!trophyFailed ? (
              <img
                src={TROPHY_IMG}
                alt="جام بازیکن"
                referrerPolicy="no-referrer"
                onError={() => setTrophyFailed(true)}
                className="h-full w-full object-cover scale-115"
              />
            ) : (
              <Award className="h-9 w-9 text-yellow-300" />
            )}
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xl font-black text-white inline-flex items-center gap-1.5 flex-wrap min-w-0">
                <span className="truncate">{playerName}</span>
                {isOwnerVerified && (
                  <>
                    <VerifiedBadge size="sm" />
                    <OwnerBadge size="xs" />
                  </>
                )}
                {!isOwnerVerified && isVipActive && <VipBadge size="xs" />}
              </h3>
              <span className="text-xs font-extrabold text-amber-300 whitespace-nowrap">
                سطح {toFa(levelInfo.level)} · {levelInfo.title}
              </span>
            </div>

            <div className="mt-2">
              <div className="flex items-center justify-between text-xs font-bold text-cyan-200 mb-1 tabular-nums">
                <span>تجربه (XP)</span>
                <span>
                  {formatFaNumber(levelInfo.currentLevelXp)} / {formatFaNumber(levelInfo.nextLevelXp)}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-indigo-950/80 border border-cyan-300/30">
                <div
                  className="h-full rounded-full bg-gradient-to-l from-yellow-300 to-cyan-400 transition-all duration-300"
                  style={{ width: `${Math.max(4, levelInfo.progressPercent)}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* 4 Summary Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
          <div className="rounded-2xl bg-indigo-950/65 border border-amber-300/30 p-3">
            <Trophy className="h-4 w-4 text-amber-300 mx-auto mb-1" />
            <div className="text-lg font-black text-white tabular-nums">
              {formatFaNumber(progress.highScore)}
            </div>
            <div className="text-[11px] font-bold text-indigo-200">بالاترین امتیاز</div>
          </div>

          <div className="rounded-2xl bg-indigo-950/65 border border-cyan-300/30 p-3">
            <Star className="h-4 w-4 text-cyan-300 mx-auto mb-1" />
            <div className="text-lg font-black text-white tabular-nums">
              {toFa(overallAccuracy)}٪
            </div>
            <div className="text-[11px] font-bold text-indigo-200">دقت پاسخ‌ها</div>
          </div>

          <div className="rounded-2xl bg-indigo-950/65 border border-violet-300/30 p-3">
            <Award className="h-4 w-4 text-violet-300 mx-auto mb-1" />
            <div className="text-lg font-black text-white tabular-nums">
              {toFa(progress.totalGames)}
            </div>
            <div className="text-[11px] font-bold text-indigo-200">تعداد بازی</div>
          </div>

          <div className="rounded-2xl bg-indigo-950/65 border border-orange-300/30 p-3">
            <Flame className="h-4 w-4 text-orange-300 mx-auto mb-1" />
            <div className="text-lg font-black text-white tabular-nums">
              {toFa(progress.bestStreak)}
            </div>
            <div className="text-[11px] font-bold text-indigo-200">بیشترین زنجیره</div>
          </div>
        </div>

        {/* Real Progress Trend Chart & Bank Study Counters */}
        <div className="mt-3.5 space-y-2.5">
          <ProgressChart history={progress.history} />
          <div className="grid grid-cols-3 gap-2 text-center text-[11px] font-bold">
            <div className="rounded-xl border border-cyan-300/25 bg-indigo-950/55 py-2">
              <div className="text-sm font-black text-cyan-200 tabular-nums">{toFa(getSeenQuestionIds().length)}</div>
              <div className="text-violet-200/80">سؤال دیده شده</div>
            </div>
            <div className="rounded-xl border border-amber-300/25 bg-indigo-950/55 py-2">
              <div className="text-sm font-black text-amber-200 tabular-nums">{toFa(getFavoriteQuestionIds().length)}</div>
              <div className="text-violet-200/80">ذخیره‌شده</div>
            </div>
            <div className="rounded-xl border border-rose-300/25 bg-indigo-950/55 py-2">
              <div className="text-sm font-black text-rose-200 tabular-nums">{toFa(getWrongQuestionIds().length)}</div>
              <div className="text-violet-200/80">نیاز به مرور</div>
            </div>
          </div>
        </div>
      </section>

      {/* Segmented Tabs */}
      <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-indigo-950/70 border border-violet-300/30 mb-4">
        <button
          type="button"
          onClick={() => setTab('categories')}
          className={`min-h-[44px] rounded-xl text-sm font-extrabold transition-all ${
            tab === 'categories'
              ? 'bg-gradient-to-l from-cyan-400 to-blue-500 text-indigo-950 shadow-md'
              : 'text-indigo-200 hover:text-white'
          }`}
        >
          بهترین‌های دسته‌بندی
        </button>
        <button
          type="button"
          onClick={() => setTab('history')}
          className={`min-h-[44px] rounded-xl text-sm font-extrabold transition-all ${
            tab === 'history'
              ? 'bg-gradient-to-l from-cyan-400 to-blue-500 text-indigo-950 shadow-md'
              : 'text-indigo-200 hover:text-white'
          }`}
        >
          تاریخچه بازی‌ها
        </button>
      </div>

      {/* Content List */}
      <div className="flex-1 space-y-2.5 pb-6">
        {tab === 'categories' ? (
          CATEGORIES.map((cat) => {
            const best = progress.categoryBests[cat.id];
            return (
              <div
                key={cat.id}
                className="flex items-center justify-between gap-3 rounded-2xl bg-indigo-950/70 border border-violet-300/25 p-3.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${cat.gradient} text-white shadow-md`}
                  >
                    <CategoryIcon category={cat.id} className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <div className="font-extrabold text-white truncate">{cat.title}</div>
                    <div className="text-xs font-medium text-indigo-200/85 tabular-nums">
                      {best
                        ? `${toFa(best.gamesPlayed)} بازی · دقت ${toFa(best.bestAccuracy)}٪`
                        : 'هنوز بازی نشده'}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col items-end shrink-0 tabular-nums">
                  <span className="text-base font-black text-amber-300">
                    {best ? formatFaNumber(best.bestScore) : '—'}
                  </span>
                  <div className="flex items-center gap-0.5 mt-0.5">
                    {[1, 2, 3].map((s) => (
                      <Star
                        key={s}
                        className={`h-3.5 w-3.5 ${
                          best && s <= best.bestStars
                            ? 'fill-yellow-300 text-yellow-200'
                            : 'fill-indigo-950/40 text-white/20'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>
            );
          })
        ) : progress.history.length === 0 ? (
          <div className="glass-stage rounded-3xl p-8 text-center">
            <Trophy className="h-12 w-12 text-amber-300/70 mx-auto mb-3" />
            <p className="text-base font-bold text-white mb-1">هنوز مسابقه‌ای ثبت نشده</p>
            <p className="text-xs text-indigo-200/85">اولین دست بازی رو شروع کن تا رکوردت اینجا ذخیره بشه!</p>
          </div>
        ) : (
          progress.history.map((rec) => (
            <div
              key={rec.id}
              className="flex items-center justify-between gap-3 rounded-2xl bg-indigo-950/70 border border-violet-300/25 p-3.5"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-600/60 border border-violet-300/40 text-cyan-200">
                  <CategoryIcon category={rec.category} className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-white truncate">
                    {getCategoryTitle(rec.category)} · {DIFFICULTY_MAP[rec.difficulty].title}
                  </div>
                  <div className="text-xs font-medium text-indigo-200/80 tabular-nums">
                    {toFa(rec.correctCount)} از {toFa(rec.totalQuestions)} درست · {formatPersianDate(rec.date)}
                  </div>
                </div>
              </div>

              <div className="text-left shrink-0 tabular-nums">
                <div className="text-base font-black text-amber-300">
                  {formatFaNumber(rec.score)}
                </div>
                <div className="flex items-center justify-end gap-0.5">
                  {[1, 2, 3].map((s) => (
                    <Star
                      key={s}
                      className={`h-3 w-3 ${
                        s <= rec.stars ? 'fill-yellow-300 text-yellow-200' : 'text-white/20'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      <ConfirmModal
        open={confirmOpen}
        title="پاک کردن تمام رکوردها؟"
        message="با تأیید این گزینه تمام امتیازها، سطح، ستاره‌ها و تاریخچه بازی‌های ذخیره‌شده حذف می‌شود."
        confirmLabel="بله، پاک کن"
        onConfirm={() => {
          setConfirmOpen(false);
          onResetProgress();
        }}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
