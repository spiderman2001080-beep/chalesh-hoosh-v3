import { ArrowRight, Clock, Flame, Play, ShieldCheck, Zap } from 'lucide-react';
import { DIFFICULTIES, getCategoryTitle } from '../../data/categories';
import { Difficulty, SelectionCategoryId } from '../../types/game';
import { toFa } from '../../utils/persian';
import { CategoryIcon } from '../CategoryIcon';
import { QuizzyMascot } from '../QuizzyMascot';
import { useI18n } from '../../i18n/I18nContext';

interface DifficultyScreenProps {
  category: SelectionCategoryId;
  questionsPerRound: 5 | 8 | 10;
  onSelectDifficulty: (difficulty: Difficulty) => void;
  onBack: () => void;
}

export function DifficultyScreen({
  category,
  questionsPerRound,
  onSelectDifficulty,
  onBack,
}: DifficultyScreenProps) {
  const { ui } = useI18n();
  const getIcon = (id: Difficulty) => {
    if (id === 'easy') return <ShieldCheck className="h-8 w-8" />;
    if (id === 'medium') return <Zap className="h-8 w-8" />;
    return <Flame className="h-8 w-8" />;
  };

  return (
    <div className="animate-screen-enter flex min-h-dvh w-full flex-col px-4 py-5 sm:px-6 max-w-md md:max-w-lg mx-auto">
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
          <h2 className="text-2xl font-black text-amber-300 drop-shadow-[0_3px_0_rgba(59,7,100,0.9)]">
            {ui.difficultyTitle}
          </h2>
          <div className="mt-1 inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-cyan-200">
            <CategoryIcon category={category} className="h-4 w-4" />
            <span>{getCategoryTitle(category)}</span>
            <span aria-hidden="true">·</span>
            <span>{toFa(questionsPerRound)} سؤال</span>
          </div>
        </div>

        <div className="w-12 shrink-0" />
      </header>

      {/* Quizzy encouragement */}
      <div className="flex justify-center my-2 sm:my-3">
        <QuizzyMascot
          mood="idle"
          size="md"
          speech="هر چی سخت‌تر باشه امتیاز و جایزه بیشتره!"
        />
      </div>

      {/* 3 Difficulty Cards */}
      <main className="flex flex-1 flex-col justify-center gap-4 py-3">
        {DIFFICULTIES.map((diff) => (
          <button
            key={diff.id}
            type="button"
            onClick={() => onSelectDifficulty(diff.id)}
            className={`btn-3d flex w-full items-center justify-between gap-4 rounded-3xl border-2 ${diff.borderColor} bg-gradient-to-l ${diff.gradient} p-5 text-right`}
            style={{
              boxShadow: `0 8px 0 ${diff.bevel}, 0 16px 30px -10px rgba(8, 4, 30, 0.65)`,
            }}
          >
            <div className="flex items-center gap-4">
              <span className="flex h-15 w-15 shrink-0 items-center justify-center rounded-2xl bg-white/25 border-2 border-white/50 text-white shadow-inner">
                {getIcon(diff.id)}
              </span>

              <div>
                <h3 className="text-2xl font-black text-white drop-shadow-sm leading-tight">
                  {diff.title}
                </h3>
                <p className="text-xs sm:text-sm font-semibold text-white/90 mt-0.5">
                  {diff.subtitle}
                </p>
                <div className="mt-2 flex items-center gap-3 text-xs font-extrabold text-yellow-200 tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    {toFa(diff.timeSeconds)} ثانیه
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>ضریب {toFa(diff.multiplier)}×</span>
                </div>
              </div>
            </div>

            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/25 border border-white/45 text-white">
              <Play className="h-5 w-5 fill-white rotate-180" />
            </span>
          </button>
        ))}
      </main>
    </div>
  );
}
