import { useState } from 'react';
import {
  ArrowRight,
  Brain,
  CheckCircle2,
  Coins,
  Crown,
  Flame,
  Gamepad2,
  Shield,
  Sparkles,
  Star,
  Trophy,
  Zap,
} from 'lucide-react';
import { ACHIEVEMENTS } from '../../data/missionsAndAchievements';
import { AchievementDefinition, PlayerProgress } from '../../types/game';
import { soundEngine } from '../../utils/audio';
import { getLevelInfo, toFa } from '../../utils/persian';
import { ConfettiBurst } from '../ConfettiBurst';
import { useI18n } from '../../i18n/I18nContext';

interface AchievementsScreenProps {
  progress: PlayerProgress;
  onClaimAchievement: (id: string, coins: number, xp: number) => void;
  onBack: () => void;
}

function AchIcon({ icon }: { icon: AchievementDefinition['icon'] }) {
  const c = 'h-6 w-6';
  switch (icon) {
    case 'trophy': return <Trophy className={c} />;
    case 'star': return <Star className={c} />;
    case 'flame': return <Flame className={c} />;
    case 'brain': return <Brain className={c} />;
    case 'crown': return <Crown className={c} />;
    case 'coins': return <Coins className={c} />;
    case 'shield': return <Shield className={c} />;
    case 'zap': return <Zap className={c} />;
    case 'sparkles': return <Sparkles className={c} />;
    case 'gamepad': return <Gamepad2 className={c} />;
  }
}

export function AchievementsScreen({
  progress,
  onClaimAchievement,
  onBack,
}: AchievementsScreenProps) {
  const { ui } = useI18n();
  const [confettiKey, setConfettiKey] = useState(0);
  const level = getLevelInfo(progress.xp).level;

  const getMetricValue = (metric: AchievementDefinition['metric']): number => {
    switch (metric) {
      case 'total_games': return progress.totalGames;
      case 'total_correct': return progress.totalCorrect;
      case 'best_streak': return progress.bestStreak;
      case 'level': return level;
      case 'high_score': return progress.highScore;
      case 'owned_items': return progress.ownedItems.length;
      case 'boss_defeated': return progress.bossesDefeated.length;
      case 'bot_wins': return progress.botWins;
      case 'memory_wins': return progress.memoryWins;
      case 'online_wins': return progress.onlineWins;
    }
  };

  return (
    <div className="animate-screen-enter flex min-h-dvh w-full flex-col px-4 py-4 sm:px-6 max-w-2xl mx-auto pb-24">
      <ConfettiBurst triggerKey={confettiKey} />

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
            دستاوردها و مدال‌ها
          </h2>
          <p className="text-xs font-bold text-cyan-200 tabular-nums">
            {toFa(progress.claimedAchievements.length)} از {toFa(ACHIEVEMENTS.length)} دریافت‌شده
          </p>
        </div>

        <div className="w-12" />
      </header>

      <div className="space-y-3">
        {ACHIEVEMENTS.map((ach) => {
          const val = Math.min(ach.target, getMetricValue(ach.metric));
          const pct = Math.round((val / ach.target) * 100);
          const claimed = progress.claimedAchievements.includes(ach.id);
          const ready = val >= ach.target && !claimed;

          return (
            <div
              key={ach.id}
              className={`rounded-3xl border-2 p-4 transition-all ${
                claimed
                  ? 'bg-emerald-950/75 border-emerald-300/65'
                  : ready
                    ? 'bg-amber-950/75 border-yellow-300 shadow-[0_0_20px_rgba(250,204,21,0.3)]'
                    : 'glass-stage'
              }`}
            >
              <div className="flex items-center gap-3">
                <span
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-2 ${
                    claimed || ready
                      ? 'bg-gradient-to-br from-yellow-300 to-amber-500 text-indigo-950 border-white'
                      : 'bg-indigo-950/80 text-cyan-300 border-cyan-300/30'
                  }`}
                >
                  <AchIcon icon={ach.icon} />
                </span>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-black text-white truncate">{ach.title}</h3>
                    <span className="text-xs font-black text-amber-300 whitespace-nowrap tabular-nums">
                      +{toFa(ach.rewardCoins)} سکه
                    </span>
                  </div>
                  <p className="text-xs text-indigo-200/90 mt-0.5">{ach.description}</p>

                  <div className="flex items-center gap-2 mt-2">
                    <div className="flex-1 h-2 overflow-hidden rounded-full bg-indigo-950/80">
                      <div
                        className="h-full rounded-full bg-gradient-to-l from-yellow-300 to-cyan-400"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-black text-cyan-200 tabular-nums shrink-0">
                      {toFa(val)}/{toFa(ach.target)}
                    </span>
                  </div>
                </div>

                {claimed ? (
                  <CheckCircle2 className="h-7 w-7 text-emerald-300 shrink-0" />
                ) : ready ? (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playChestOpen();
                      onClaimAchievement(ach.id, ach.rewardCoins, ach.rewardXp);
                      setConfettiKey((k) => k + 1);
                    }}
                    className="btn-3d btn-3d-gold min-h-[42px] rounded-xl px-3 text-xs font-black shrink-0"
                  >
                    دریافت
                  </button>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
