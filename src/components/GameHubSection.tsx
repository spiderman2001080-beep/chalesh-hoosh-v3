import { useState } from 'react';
import { Brain, Calculator, Eye, KeyRound, Play, Shapes, Sparkles, Star } from 'lucide-react';
import { GamesSuiteState, SUITE_TOTAL_LEVELS } from '../types/gamesSuite';
import { toFa } from '../utils/persian';
import { getSuiteGameStats } from '../utils/gamesSuiteStorage';

export type HubGameScreen = 'vazheh' | 'escape' | 'numbers' | 'memory_pro' | 'shapes' | 'spot_diff';

interface HubCardDef {
  id: HubGameScreen;
  title: string;
  subtitle: string;
  image: string;
  gradient: string;
  totalLevels: number;
  icon: typeof Sparkles;
}

const HUB_GAMES: HubCardDef[] = [
  {
    id: 'vazheh',
    title: 'واژه‌چین',
    subtitle: 'اتصال حروف و کلمه‌سازی',
    image: '/src/assets/images/vazheh_garden_1798739958436.jpg',
    gradient: 'linear-gradient(135deg, #0d9488, #0284c7)',
    totalLevels: 240,
    icon: Sparkles,
  },
  {
    id: 'escape',
    title: 'اتاق فرار',
    subtitle: 'سرنخ، ابزار و قفل‌های رازآلود',
    image: '/src/assets/images/hub_escape_art_1798742282833.jpg',
    gradient: 'linear-gradient(135deg, #d97706, #92400e)',
    totalLevels: SUITE_TOTAL_LEVELS.escape,
    icon: KeyRound,
  },
  {
    id: 'numbers',
    title: 'عددباز',
    subtitle: 'لغزنده، الگو و محاسبه هدف',
    image: '/src/assets/images/hub_numbers_art_1798742281713.jpg',
    gradient: 'linear-gradient(135deg, #0891b2, #2563eb)',
    totalLevels: SUITE_TOTAL_LEVELS.numbers,
    icon: Calculator,
  },
  {
    id: 'memory_pro',
    title: 'حافظه‌چی',
    subtitle: '۴ حالت کلاسیک، سرعتی و نوری',
    image: '/src/assets/images/hub_memory_art_1798742282356.jpg',
    gradient: 'linear-gradient(135deg, #db2777, #7c3aed)',
    totalLevels: SUITE_TOTAL_LEVELS.memory_pro,
    icon: Brain,
  },
  {
    id: 'shapes',
    title: 'شکل‌ساز',
    subtitle: 'چیدمان و چرخش قطعات هندسی',
    image: '/src/assets/images/hub_shapes_art_1798742282461.jpg',
    gradient: 'linear-gradient(135deg, #059669, #0f766e)',
    totalLevels: SUITE_TOTAL_LEVELS.shapes,
    icon: Shapes,
  },
  {
    id: 'spot_diff',
    title: 'تفاوت‌یاب',
    subtitle: 'پیداکردن تفاوت‌های دو صحنه',
    image: '/src/assets/images/hub_diff_art_1798742282873.jpg',
    gradient: 'linear-gradient(135deg, #ea580c, #be123c)',
    totalLevels: SUITE_TOTAL_LEVELS.spot_diff,
    icon: Eye,
  },
];

interface GameHubSectionProps {
  suiteState: GamesSuiteState;
  vazhehCompletedCount?: number;
  vazhehStars?: number;
  onOpenGame: (id: HubGameScreen) => void;
}

export function GameHubSection({
  suiteState,
  vazhehCompletedCount = 0,
  vazhehStars = 0,
  onOpenGame,
}: GameHubSectionProps) {
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  return (
    <section className="space-y-2.5 pt-2">
      <div className="flex items-center justify-between px-1">
        <h2 className="text-sm sm:text-base font-black themed-accent-text">
          بازی‌های مستقل چالش هوش
        </h2>
        <span className="text-[11px] font-bold themed-muted">
          ۶ بازی واقعی و مرحله‌ای
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {HUB_GAMES.map((game) => {
          const Icon = game.icon;
          const stats =
            game.id === 'vazheh'
              ? { completedCount: vazhehCompletedCount, totalStars: vazhehStars }
              : getSuiteGameStats(suiteState.games[game.id]);
          const imgFailed = failedImages[game.id];

          return (
            <button
              key={game.id}
              type="button"
              onClick={() => onOpenGame(game.id)}
              className="group relative flex flex-col overflow-hidden rounded-3xl border border-white/25 text-right shadow-xl active:scale-[0.97] transition-transform min-h-[144px]"
              style={{ background: game.gradient }}
            >
              {!imgFailed && (
                <img
                  src={game.image}
                  alt={game.title}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  onError={() => setFailedImages((p) => ({ ...p, [game.id]: true }))}
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-80 transition-transform duration-300 group-hover:scale-105"
                />
              )}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(10,10,28,0.2) 0%, rgba(10,10,28,0.68) 58%, rgba(8,8,22,0.92) 100%)',
                }}
              />

              <div className="relative z-10 flex flex-1 flex-col justify-between p-2.5">
                <div className="flex items-start justify-between gap-1">
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/40 text-white shadow-md"
                    style={{ background: game.gradient }}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-amber-300 text-slate-950 shadow">
                    <Play className="h-3.5 w-3.5 fill-slate-950" />
                  </span>
                </div>

                <div className="space-y-0.5 pt-4">
                  <div className="text-sm sm:text-base font-black text-white leading-tight drop-shadow">
                    {game.title}
                  </div>
                  <div className="text-[10px] font-bold text-white/85 leading-snug line-clamp-1">
                    {game.subtitle}
                  </div>
                  <div className="flex items-center justify-between pt-0.5 text-[10px] font-extrabold text-amber-200 tabular-nums">
                    <span>
                      {toFa(stats.completedCount)} / {toFa(game.totalLevels)}
                    </span>
                    <span className="inline-flex items-center gap-0.5">
                      <Star className="h-3 w-3 fill-amber-300 text-amber-300" />
                      {toFa(stats.totalStars)}
                    </span>
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
