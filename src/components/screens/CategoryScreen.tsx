import { ArrowRight, Shuffle, Star } from 'lucide-react';
import { CATEGORIES } from '../../data/categories';
import { getQuestionCountByCategory } from '../../data/questions';
import { PlayerProgress, SelectionCategoryId } from '../../types/game';
import { formatFaNumber, toFa } from '../../utils/persian';
import { CategoryIcon } from '../CategoryIcon';
import { QuizzyMascot } from '../QuizzyMascot';
import { useI18n } from '../../i18n/I18nContext';

interface CategoryScreenProps {
  progress: PlayerProgress;
  onSelect: (category: SelectionCategoryId) => void;
  onBack: () => void;
}

export function CategoryScreen({ progress, onSelect, onBack }: CategoryScreenProps) {
  const { ui } = useI18n();
  const mixedBest = progress.categoryBests.mixed;

  return (
    <div className="animate-screen-enter flex min-h-dvh w-full flex-col px-4 py-4 sm:px-6 max-w-2xl lg:max-w-4xl mx-auto">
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

        <div className="text-center flex-1">
          <h2 className="text-2xl sm:text-3xl font-black text-amber-300 drop-shadow-[0_3px_0_rgba(59,7,100,0.9)]">
            {ui.categoriesTitle}
          </h2>
          <p className="text-xs sm:text-sm font-medium text-cyan-200/90">
            موضوع مورد علاقه‌ات رو انتخاب کن
          </p>
        </div>

        <div className="w-12 h-12 flex items-center justify-center shrink-0">
          <QuizzyMascot mood="thinking" size="sm" className="scale-75" />
        </div>
      </header>

      {/* Featured Mixed Challenge Bar */}
      <button
        type="button"
        onClick={() => onSelect('mixed')}
        className="btn-3d mb-4 flex w-full items-center justify-between gap-3 rounded-3xl border-2 border-yellow-200/90 bg-gradient-to-l from-amber-400 via-purple-600 to-cyan-500 p-4 text-right shadow-[0_7px_0_#3b0764,0_14px_28px_-8px_rgba(250,204,21,0.45)]"
      >
        <div className="flex items-center gap-3.5">
          <span className="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl bg-white/20 border-2 border-white/50 text-yellow-200 shadow-inner">
            <Shuffle className="h-7 w-7" />
          </span>
          <div>
            <div className="text-lg sm:text-xl font-black text-white drop-shadow-sm">
              چالش ترکیبی (همه موضوع‌ها)
            </div>
            <div className="text-xs sm:text-sm font-medium text-white/90">
              {toFa(getQuestionCountByCategory('mixed'))} سؤال متنوع از تمام دسته‌ها
            </div>
          </div>
        </div>
        {mixedBest && mixedBest.bestScore > 0 && (
          <div className="hidden sm:flex flex-col items-end shrink-0 text-yellow-200 font-extrabold text-sm tabular-nums">
            <span>بهترین رکورد</span>
            <span className="text-lg">{formatFaNumber(mixedBest.bestScore)}</span>
          </div>
        )}
      </button>

      {/* 8 Categories Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4 pb-6 flex-1 content-start">
        {CATEGORIES.map((cat) => {
          const best = progress.categoryBests[cat.id];
          const stars = best?.bestStars ?? 0;
          const accuracy = best?.bestAccuracy ?? 0;
          const qCount = getQuestionCountByCategory(cat.id);

          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelect(cat.id)}
              className={`btn-3d group flex flex-col justify-between rounded-3xl border-2 border-white/45 bg-gradient-to-br ${cat.gradient} p-3.5 sm:p-4 text-right min-h-[146px] sm:min-h-[164px]`}
              style={{
                boxShadow: `0 7px 0 ${cat.bevel}, 0 14px 26px -10px ${cat.glow}`,
              }}
            >
              <div className="flex items-start justify-between gap-2 w-full">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/25 border border-white/45 text-white shadow-inner transition-transform duration-150 group-hover:scale-105">
                  <CategoryIcon category={cat.id} className="h-6 w-6 sm:h-7 sm:w-7" />
                </span>

                <div className="flex items-center gap-0.5 pt-1" aria-label={`ستاره: ${toFa(stars)}`}>
                  {[1, 2, 3].map((s) => (
                    <Star
                      key={s}
                      className={`h-4 w-4 ${
                        s <= stars
                          ? 'fill-yellow-300 text-yellow-100 drop-shadow-sm'
                          : 'fill-indigo-950/35 text-white/30'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="mt-3 w-full">
                <h3 className="text-base sm:text-lg font-black text-white leading-tight drop-shadow-[0_2px_2px_rgba(0,0,0,0.28)]">
                  {cat.title}
                </h3>
                <p className="text-[11px] sm:text-xs font-medium text-white/90 mt-0.5 leading-snug">
                  {cat.shortDesc}
                </p>

                {/* Progress bar */}
                <div className="mt-2.5">
                  <div className="flex items-center justify-between text-[11px] font-bold text-white/90 mb-1 tabular-nums">
                    <span>{toFa(qCount)} سؤال</span>
                    <span>{best ? `${toFa(accuracy)}٪` : 'جدید'}</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-indigo-950/40">
                    <div
                      className="h-full rounded-full bg-yellow-300 transition-all duration-300"
                      style={{ width: `${best ? Math.max(8, accuracy) : 0}%` }}
                    />
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
