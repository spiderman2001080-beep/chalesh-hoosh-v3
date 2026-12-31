import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import { CATEGORIES, DIFFICULTIES } from '../../data/categories';
import { buildCustomPracticeQuestions, getAllAvailableQuestions, getQuestionById } from '../../data/questions';
import { submitCommunityQuestion } from '../../lib/platform';
import {
  AppLanguage,
  CategoryId,
  Difficulty,
  Question,
  SelectionCategoryId,
} from '../../types/game';
import { toFa } from '../../utils/persian';
import {
  getFavoriteQuestionIds,
  getLocalizedQuestionFields,
  getSeenQuestionIds,
  getWrongQuestionIds,
  removeWrongQuestion,
  resetSeenQuestions,
  toggleFavoriteQuestion,
} from '../../utils/questionBank';
import { useI18n } from '../../i18n/I18nContext';

interface StudioScreenProps {
  language: AppLanguage;
  playerName: string;
  currentUid: string | null;
  onBack: () => void;
  onOpenAuth: () => void;
  onStartCustomQuiz: (questions: Question[], label: string) => void;
}

type StudioTab = 'practice' | 'mistakes' | 'favorites' | 'submit';

export function StudioScreen({
  language,
  playerName,
  currentUid,
  onBack,
  onOpenAuth,
  onStartCustomQuiz,
}: StudioScreenProps) {
  const { ui } = useI18n();
  const [tab, setTab] = useState<StudioTab>('practice');
  const [refreshTick, setRefreshTick] = useState(0);

  // Practice builder state
  const [selectedCats, setSelectedCats] = useState<SelectionCategoryId[]>(['mixed']);
  const [selectedDiffs, setSelectedDiffs] = useState<Difficulty[]>(['easy', 'medium', 'hard']);
  const [questionCount, setQuestionCount] = useState(10);

  // Submission form state
  const [subCategory, setSubCategory] = useState<CategoryId>('general');
  const [subDifficulty, setSubDifficulty] = useState<Difficulty>('medium');
  const [subQuestion, setSubQuestion] = useState('');
  const [subOptions, setSubOptions] = useState<[string, string, string, string]>(['', '', '', '']);
  const [subCorrect, setSubCorrect] = useState<0 | 1 | 2 | 3>(0);
  const [subExplanation, setSubExplanation] = useState('');
  const [subHint, setSubHint] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const totalQuestions = useMemo(() => getAllAvailableQuestions().length, [refreshTick]);
  const seenIds = useMemo(() => getSeenQuestionIds(), [refreshTick]);
  const wrongIds = useMemo(() => getWrongQuestionIds(), [refreshTick]);
  const favIds = useMemo(() => getFavoriteQuestionIds(), [refreshTick]);

  const wrongQuestions = useMemo(
    () => wrongIds.map((id) => getQuestionById(id)).filter(Boolean) as Question[],
    [wrongIds],
  );
  const favQuestions = useMemo(
    () => favIds.map((id) => getQuestionById(id)).filter(Boolean) as Question[],
    [favIds],
  );

  const toggleCat = (id: SelectionCategoryId) => {
    if (id === 'mixed') {
      setSelectedCats(['mixed']);
      return;
    }
    setSelectedCats((prev) => {
      const cleaned = prev.filter((x) => x !== 'mixed');
      const exists = cleaned.includes(id);
      const next = exists ? cleaned.filter((x) => x !== id) : [...cleaned, id];
      return next.length === 0 ? ['mixed'] : next;
    });
  };

  const toggleDiff = (d: Difficulty) => {
    setSelectedDiffs((prev) => {
      const next = prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d];
      return next.length === 0 ? [d] : next;
    });
  };

  const handleLaunchPractice = () => {
    const qs = buildCustomPracticeQuestions({
      categories: selectedCats,
      difficulties: selectedDiffs,
      count: questionCount,
    });
    if (qs.length > 0) {
      onStartCustomQuiz(qs, 'تمرین آزاد');
    }
  };

  const handleLaunchMistakes = () => {
    if (wrongIds.length === 0) return;
    const qs = buildCustomPracticeQuestions({
      categories: ['mixed'],
      difficulties: ['easy', 'medium', 'hard'],
      count: Math.min(20, wrongIds.length),
      onlyIds: wrongIds,
    });
    if (qs.length > 0) {
      onStartCustomQuiz(qs, 'مرور اشتباه‌ها');
    }
  };

  const handleLaunchFavorites = () => {
    if (favIds.length === 0) return;
    const qs = buildCustomPracticeQuestions({
      categories: ['mixed'],
      difficulties: ['easy', 'medium', 'hard'],
      count: Math.min(20, favIds.length),
      onlyIds: favIds,
    });
    if (qs.length > 0) {
      onStartCustomQuiz(qs, 'سؤالات ذخیره‌شده');
    }
  };

  const handleResetSeen = () => {
    resetSeenQuestions();
    setRefreshTick((t) => t + 1);
  };

  const handleSubmitQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUid) {
      onOpenAuth();
      return;
    }
    if (subQuestion.trim().length < 8 || subOptions.some((o) => o.trim().length < 1)) {
      setSubmitStatus({ type: 'err', text: 'لطفاً متن سؤال و هر ۴ گزینه را کامل بنویسید.' });
      return;
    }
    setSubmitting(true);
    setSubmitStatus(null);
    try {
      await submitCommunityQuestion({
        category: subCategory,
        difficulty: subDifficulty,
        language,
        question: subQuestion.trim(),
        options: [
          subOptions[0].trim(),
          subOptions[1].trim(),
          subOptions[2].trim(),
          subOptions[3].trim(),
        ],
        correctIndex: subCorrect,
        explanation: subExplanation.trim(),
        hint: subHint.trim() || undefined,
        authorName: playerName,
      });
      setSubQuestion('');
      setSubOptions(['', '', '', '']);
      setSubExplanation('');
      setSubHint('');
      setSubCorrect(0);
      setSubmitStatus({
        type: 'ok',
        text: 'سؤال شما ثبت شد و پس از بررسی و تأیید مالک به بانک اصلی سؤالات بازی اضافه می‌شود!',
      });
    } catch (err) {
      setSubmitStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'ثبت سؤال انجام نشد.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="animate-screen-enter mx-auto flex min-h-dvh w-full max-w-xl flex-col px-4 py-4 pb-24">
      <header className="mb-3 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          aria-label={ui.back}
          className="btn-3d btn-3d-purple flex h-11 w-11 items-center justify-center rounded-2xl"
        >
          <ArrowRight className="h-5 w-5" />
        </button>
        <div className="flex items-center gap-2 text-lg font-black text-white">
          <BookOpen className="h-5 w-5 text-cyan-300" />
          <span>استودیو تمرین و سؤال</span>
        </div>
        <div className="w-11" />
      </header>

      {/* Bank stats bar */}
      <div className="mb-3 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl border border-cyan-300/30 bg-indigo-950/70 p-2.5">
          <div className="text-lg font-black text-cyan-300 tabular-nums">{toFa(totalQuestions)}</div>
          <div className="text-[10px] font-bold text-violet-200">کل سؤالات فعال</div>
        </div>
        <div className="rounded-2xl border border-amber-300/30 bg-indigo-950/70 p-2.5">
          <div className="text-lg font-black text-amber-300 tabular-nums">{toFa(seenIds.length)}</div>
          <div className="text-[10px] font-bold text-violet-200">دیده شده</div>
        </div>
        <div className="rounded-2xl border border-rose-300/30 bg-indigo-950/70 p-2.5">
          <div className="text-lg font-black text-rose-300 tabular-nums">{toFa(wrongIds.length)}</div>
          <div className="text-[10px] font-bold text-violet-200">نیاز به مرور</div>
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-3 grid grid-cols-4 gap-1.5 rounded-2xl border border-white/15 bg-indigo-950/75 p-1">
        {(
          [
            { id: 'practice', label: 'تمرین آزاد' },
            { id: 'mistakes', label: 'اشتباه‌ها' },
            { id: 'favorites', label: 'ذخیره‌ها' },
            { id: 'submit', label: 'ارسال سؤال' },
          ] as { id: StudioTab; label: string }[]
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-xl py-2 text-[11px] sm:text-xs font-black transition-all ${
              tab === t.id
                ? 'bg-gradient-to-l from-cyan-400 to-violet-500 text-white shadow'
                : 'text-violet-200/80 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Practice Builder Tab */}
      {tab === 'practice' && (
        <section className="glass-stage flex flex-col gap-3 rounded-3xl p-4">
          <div>
            <div className="mb-2 text-xs font-black text-cyan-200">انتخاب دسته‌بندی‌ها</div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => toggleCat('mixed')}
                className={`rounded-xl border px-3 py-1.5 text-xs font-black ${
                  selectedCats.includes('mixed')
                    ? 'border-amber-200 bg-amber-400 text-indigo-950'
                    : 'border-white/20 bg-indigo-950/60 text-violet-100'
                }`}
              >
                همه دسته‌ها
              </button>
              {CATEGORIES.map((c) => {
                const active = selectedCats.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => toggleCat(c.id)}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-bold ${
                      active
                        ? 'border-cyan-200 bg-cyan-400 text-indigo-950'
                        : 'border-white/20 bg-indigo-950/60 text-violet-100'
                    }`}
                  >
                    {c.title}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-2 text-xs font-black text-amber-200">سطح دشواری</div>
            <div className="grid grid-cols-3 gap-2">
              {DIFFICULTIES.map((d) => {
                const active = selectedDiffs.includes(d.id);
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => toggleDiff(d.id)}
                    className={`rounded-xl border py-2 text-xs font-black ${
                      active
                        ? 'border-white bg-violet-500 text-white'
                        : 'border-white/20 bg-indigo-950/60 text-violet-200'
                    }`}
                  >
                    {d.title}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between text-xs font-black text-white">
              <span>تعداد سؤال</span>
              <span className="text-amber-300 tabular-nums">{toFa(questionCount)} سؤال</span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {[5, 10, 15, 25].map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => setQuestionCount(cnt)}
                  className={`rounded-xl border py-2 text-xs font-black tabular-nums ${
                    questionCount === cnt
                      ? 'border-cyan-200 bg-cyan-400 text-indigo-950'
                      : 'border-white/20 bg-indigo-950/60 text-violet-200'
                  }`}
                >
                  {toFa(cnt)}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={handleLaunchPractice}
            className="btn-3d btn-3d-gold flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl text-base font-black"
          >
            <Play className="h-5 w-5" />
            <span>شروع تمرین نامحدود</span>
          </button>

          {seenIds.length > 0 && (
            <button
              type="button"
              onClick={handleResetSeen}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-indigo-950/50 py-2 text-[11px] font-bold text-violet-200 hover:bg-indigo-900/60"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>بازنشانی سابقه سؤالات دیده شده ({toFa(seenIds.length)})</span>
            </button>
          )}
        </section>
      )}

      {/* Mistakes Tab */}
      {tab === 'mistakes' && (
        <section className="glass-stage flex flex-col gap-3 rounded-3xl p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-sm font-black text-rose-200">
              <XCircle className="h-4 w-4" />
              <span>بانک مرور اشتباه‌ها ({toFa(wrongQuestions.length)})</span>
            </div>
            {wrongQuestions.length > 0 && (
              <button
                type="button"
                onClick={handleLaunchMistakes}
                className="btn-3d btn-3d-green rounded-xl px-3 py-1.5 text-xs font-black"
              >
                مرور در مسابقه
              </button>
            )}
          </div>
          {wrongQuestions.length === 0 ? (
            <div className="rounded-2xl bg-indigo-950/50 p-5 text-center text-xs text-violet-200/80">
              فعلاً سؤال اشتباهی ثبت نشده! وقتی به سؤالی اشتباه پاسخ بدهی اینجا ذخیره می‌شود تا مرور کنی.
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {wrongQuestions.slice(0, 30).map((q) => {
                const loc = getLocalizedQuestionFields(q, language);
                return (
                  <div
                    key={q.id}
                    className="rounded-2xl border border-rose-300/25 bg-indigo-950/75 p-3 text-right"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-bold text-white leading-relaxed">{loc.question}</p>
                      <button
                        type="button"
                        onClick={() => {
                          removeWrongQuestion(q.id);
                          setRefreshTick((t) => t + 1);
                        }}
                        className="shrink-0 rounded-lg p-1 text-rose-300 hover:bg-rose-950/80"
                        aria-label="حذف از اشتباه‌ها"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="mt-1.5 text-[11px] font-black text-emerald-300">
                      پاسخ صحیح: {loc.options[q.correctIndex]}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Favorites Tab */}
      {tab === 'favorites' && (
        <section className="glass-stage flex flex-col gap-3 rounded-3xl p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-sm font-black text-amber-200">
              <Bookmark className="h-4 w-4 fill-amber-300 text-amber-300" />
              <span>سؤالات ذخیره‌شده ({toFa(favQuestions.length)})</span>
            </div>
            {favQuestions.length > 0 && (
              <button
                type="button"
                onClick={handleLaunchFavorites}
                className="btn-3d btn-3d-gold rounded-xl px-3 py-1.5 text-xs font-black"
              >
                بازی با ذخیره‌ها
              </button>
            )}
          </div>
          {favQuestions.length === 0 ? (
            <div className="rounded-2xl bg-indigo-950/50 p-5 text-center text-xs text-violet-200/80">
              در حین بازی روی دکمه «ذخیره» بزن تا سؤالات مهم این‌جا نگه داشته شوند.
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {favQuestions.map((q) => {
                const loc = getLocalizedQuestionFields(q, language);
                return (
                  <div
                    key={q.id}
                    className="rounded-2xl border border-amber-300/25 bg-indigo-950/75 p-3 text-right"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-bold text-white leading-relaxed">{loc.question}</p>
                      <button
                        type="button"
                        onClick={() => {
                          toggleFavoriteQuestion(q.id);
                          setRefreshTick((t) => t + 1);
                        }}
                        className="shrink-0 rounded-lg p-1 text-amber-300 hover:bg-amber-950/80"
                        aria-label="حذف از ذخیره‌شده‌ها"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="mt-1.5 text-[11px] font-bold text-cyan-200">
                      پاسخ: {loc.options[q.correctIndex]}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Submit Question Tab */}
      {tab === 'submit' && (
        <form onSubmit={handleSubmitQuestion} className="glass-stage flex flex-col gap-3 rounded-3xl p-4">
          <div className="flex items-center gap-2 text-sm font-black text-amber-200">
            <Sparkles className="h-4 w-4" />
            <span>پیشنهاد سؤال جدید برای بازی</span>
          </div>
          <p className="text-[11px] text-violet-200/90 leading-relaxed">
            سؤال‌های استاندارد و جذاب پس از بررسی و تأیید مالک، با نام شما به بانک سؤالات همه بازیکنان اضافه می‌شوند.
          </p>

          <div className="grid grid-cols-2 gap-2">
            <select
              value={subCategory}
              onChange={(e) => setSubCategory(e.target.value as CategoryId)}
              className="rounded-xl border border-violet-300/35 bg-indigo-950/85 px-3 py-2 text-xs font-bold text-white focus:border-cyan-300 focus:outline-none"
            >
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
            <select
              value={subDifficulty}
              onChange={(e) => setSubDifficulty(e.target.value as Difficulty)}
              className="rounded-xl border border-violet-300/35 bg-indigo-950/85 px-3 py-2 text-xs font-bold text-white focus:border-cyan-300 focus:outline-none"
            >
              {DIFFICULTIES.map((d) => (
                <option key={d.id} value={d.id}>
                  سطح {d.title}
                </option>
              ))}
            </select>
          </div>

          <textarea
            value={subQuestion}
            onChange={(e) => setSubQuestion(e.target.value)}
            rows={2}
            maxLength={240}
            placeholder="متن سؤال..."
            className="w-full rounded-xl border border-violet-300/35 bg-indigo-950/80 p-3 text-xs text-white placeholder:text-violet-300/50 focus:border-cyan-300 focus:outline-none"
          />

          <div className="flex flex-col gap-2">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSubCorrect(idx as 0 | 1 | 2 | 3)}
                  className={`shrink-0 rounded-xl border px-2.5 py-2 text-[11px] font-black ${
                    subCorrect === idx
                      ? 'border-emerald-200 bg-emerald-500 text-emerald-950'
                      : 'border-white/20 bg-indigo-950/70 text-violet-200'
                  }`}
                >
                  {subCorrect === idx ? 'درست ✓' : `گزینه ${toFa(idx + 1)}`}
                </button>
                <input
                  type="text"
                  value={subOptions[idx]}
                  onChange={(e) => {
                    const next = [...subOptions] as [string, string, string, string];
                    next[idx] = e.target.value;
                    setSubOptions(next);
                  }}
                  placeholder={`متن گزینه ${toFa(idx + 1)}`}
                  className="flex-1 rounded-xl border border-violet-300/35 bg-indigo-950/80 px-3 py-2 text-xs text-white placeholder:text-violet-300/50 focus:border-cyan-300 focus:outline-none"
                />
              </div>
            ))}
          </div>

          <input
            type="text"
            value={subHint}
            onChange={(e) => setSubHint(e.target.value)}
            placeholder="راهنمایی کوتاه (اختیاری)"
            className="rounded-xl border border-violet-300/35 bg-indigo-950/80 px-3 py-2 text-xs text-white placeholder:text-violet-300/50 focus:border-cyan-300 focus:outline-none"
          />

          <textarea
            value={subExplanation}
            onChange={(e) => setSubExplanation(e.target.value)}
            rows={2}
            maxLength={280}
            placeholder="توضیح کوتاه پاسخ صحیح (اختیاری)"
            className="w-full rounded-xl border border-violet-300/35 bg-indigo-950/80 p-3 text-xs text-white placeholder:text-violet-300/50 focus:border-cyan-300 focus:outline-none"
          />

          {submitStatus && (
            <div
              className={`rounded-xl border px-3 py-2 text-xs font-bold ${
                submitStatus.type === 'ok'
                  ? 'border-emerald-300/50 bg-emerald-950/80 text-emerald-200'
                  : 'border-rose-300/50 bg-rose-950/80 text-rose-200'
              }`}
            >
              {submitStatus.text}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="btn-3d btn-3d-green flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl text-sm font-black disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            <span>{submitting ? 'در حال ارسال...' : currentUid ? 'ارسال برای تأیید مالک' : 'ورود و ارسال سؤال'}</span>
          </button>
        </form>
      )}
    </div>
  );
}
