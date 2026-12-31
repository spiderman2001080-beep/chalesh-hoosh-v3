import { useState } from 'react';
import {
  ArrowRight,
  Atom,
  Bot,
  Brain,
  Calendar,
  Clapperboard,
  Coins,
  Crown,
  Flame,
  Gamepad2,
  Globe2,
  Image as ImageIcon,
  Infinity as InfinityIcon,
  Landmark,
  Lightbulb,
  Skull,
  Swords,
  Timer,
  Users,
} from 'lucide-react';
import { BOSS_STAGES, BOT_OPPONENTS, GAME_MODES } from '../../data/modes';
import {
  BossStage,
  BotOpponent,
  GameModeId,
  GameModeInfo,
  PlayerProgress,
} from '../../types/game';
import { formatFaNumber, toFa } from '../../utils/persian';
import { getTodayKey } from '../../utils/storage';
import { QuizzyMascot } from '../QuizzyMascot';
import { VazhehIcon } from '../vazheh/VazhehIcon';
import { useI18n } from '../../i18n/I18nContext';

interface ModesScreenProps {
  progress: PlayerProgress;
  onSelectMode: (mode: GameModeId) => void;
  onStartBot: (bot: BotOpponent) => void;
  onStartBoss: (boss: BossStage) => void;
  onOpenVazheh?: () => void;
  onBack: () => void;
}

function ModeIcon({ id }: { id: GameModeId }) {
  const cls = 'h-6 w-6';
  switch (id) {
    case 'general_mode': return <Lightbulb className={cls} />;
    case 'logic_mode': return <Brain className={cls} />;
    case 'speed_mode': return <Timer className={cls} />;
    case 'memory_mode': return <ImageIcon className={cls} />;
    case 'visual_mode': return <ImageIcon className={cls} />;
    case 'science_mode': return <Atom className={cls} />;
    case 'geography_mode': return <Globe2 className={cls} />;
    case 'history_mode': return <Landmark className={cls} />;
    case 'movies_mode': return <Clapperboard className={cls} />;
    case 'games_mode': return <Gamepad2 className={cls} />;
    case 'daily_mode': return <Calendar className={cls} />;
    case 'endless_mode': return <InfinityIcon className={cls} />;
    case 'bot_mode': return <Bot className={cls} />;
    case 'online_mode': return <Users className={cls} />;
    case 'boss_mode': return <Skull className={cls} />;
  }
}

export function ModesScreen({
  progress,
  onSelectMode,
  onStartBot,
  onStartBoss,
  onOpenVazheh,
  onBack,
}: ModesScreenProps) {
  const { ui } = useI18n();
  const [subPanel, setSubPanel] = useState<'none' | 'bot' | 'boss'>('none');
  const dailyDone = progress.dailyLastCompletedDay === getTodayKey();

  const handleModeClick = (m: GameModeInfo) => {
    if (m.id === 'bot_mode') {
      setSubPanel('bot');
      return;
    }
    if (m.id === 'boss_mode') {
      setSubPanel('boss');
      return;
    }
    onSelectMode(m.id);
  };

  if (subPanel === 'bot') {
    return (
      <div className="animate-screen-enter flex min-h-dvh w-full flex-col px-4 py-4 sm:px-6 max-w-lg mx-auto">
        <header className="flex items-center justify-between gap-3 mb-5">
          <button
            type="button"
            onClick={() => setSubPanel('none')}
            aria-label={ui.back}
            className="btn-3d btn-3d-purple flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
          >
            <ArrowRight className="h-6 w-6" />
          </button>
          <div className="text-center flex-1">
            <h2 className="text-2xl font-black text-amber-300">رقابت با ربات‌های بازی</h2>
            <p className="text-xs font-medium text-cyan-200">
              ربات‌های هوش مصنوعی تمرینی (بدون بازیکن جعلی)
            </p>
          </div>
          <div className="w-12" />
        </header>

        <div className="space-y-4">
          {BOT_OPPONENTS.map((bot) => (
            <button
              key={bot.id}
              type="button"
              onClick={() => onStartBot(bot)}
              className={`btn-3d flex w-full items-center justify-between gap-3 rounded-3xl border-2 border-white/45 bg-gradient-to-l ${bot.gradient} p-4 text-right`}
              style={{ boxShadow: '0 7px 0 #1e1b4b, 0 14px 26px -10px rgba(0,0,0,0.6)' }}
            >
              <div className="flex items-center gap-3">
                <div className="pointer-events-none shrink-0">
                  <QuizzyMascot
                    size="xs"
                    mood={bot.difficulty === 'hard' ? 'laugh' : 'idle'}
                    equipped={{ skin: bot.skinId, outfit: bot.outfitId }}
                  />
                </div>
                <div>
                  <h3 className="text-lg font-black text-white">{bot.name}</h3>
                  <p className="text-xs font-bold text-white/90">{bot.title}</p>
                  <div className="mt-1 inline-flex items-center gap-1 text-xs font-black text-yellow-200 tabular-nums">
                    <Coins className="h-3.5 w-3.5" />
                    <span>جایزه برد: {toFa(bot.rewardCoins)} سکه</span>
                  </div>
                </div>
              </div>
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/25 text-white">
                <Swords className="h-5 w-5" />
              </span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (subPanel === 'boss') {
    return (
      <div className="animate-screen-enter flex min-h-dvh w-full flex-col px-4 py-4 sm:px-6 max-w-lg mx-auto">
        <header className="flex items-center justify-between gap-3 mb-5">
          <button
            type="button"
            onClick={() => setSubPanel('none')}
            aria-label={ui.back}
            className="btn-3d btn-3d-purple flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
          >
            <ArrowRight className="h-6 w-6" />
          </button>
          <div className="text-center flex-1">
            <h2 className="text-2xl font-black text-amber-300">مراحل رئیس نهایی</h2>
            <p className="text-xs font-medium text-cyan-200">
              شکست‌داده‌شده: {toFa(progress.bossesDefeated.length)} از ۳
            </p>
          </div>
          <div className="w-12" />
        </header>

        <div className="space-y-4">
          {BOSS_STAGES.map((boss) => {
            const defeated = progress.bossesDefeated.includes(boss.id);
            return (
              <button
                key={boss.id}
                type="button"
                onClick={() => onStartBoss(boss)}
                className={`btn-3d flex w-full items-center justify-between gap-3 rounded-3xl border-2 border-yellow-200/70 bg-gradient-to-l ${boss.skinColor} p-4 text-right`}
                style={{ boxShadow: '0 7px 0 #1e1b4b, 0 14px 26px -10px rgba(0,0,0,0.65)' }}
              >
                <div className="flex items-center gap-3.5">
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-indigo-950/45 border-2 border-white/40 text-yellow-200">
                    {defeated ? <Crown className="h-8 w-8 fill-yellow-300" /> : <Skull className="h-8 w-8" />}
                  </span>
                  <div>
                    <div className="text-xs font-extrabold text-yellow-200">
                      {boss.title} {defeated ? '· شکست‌خورده' : ''}
                    </div>
                    <h3 className="text-xl font-black text-white">{boss.name}</h3>
                    <p className="text-xs font-medium text-white/90 mt-0.5">{boss.description}</p>
                    <div className="mt-1.5 flex items-center gap-3 text-xs font-extrabold text-yellow-200 tabular-nums">
                      <span>جان رئیس: {toFa(boss.maxHp)}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {toFa(boss.rewardCoins)} سکه{boss.rewardChest ? ' + صندوق' : ''}
                      </span>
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

  const sections: { key: GameModeInfo['group']; title: string }[] = [
    { key: 'core', title: 'حالت‌های ویژه و مهارتی' },
    { key: 'compete', title: 'رقابت و چندنفره' },
    { key: 'challenge', title: 'چالش‌های روزانه و رئیس نهایی' },
    { key: 'knowledge', title: 'مسابقات موضوعی' },
  ];

  return (
    <div className="animate-screen-enter flex min-h-dvh w-full flex-col px-4 py-4 sm:px-6 max-w-4xl mx-auto pb-24">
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
            تالار مسابقات
          </h2>
          <p className="text-xs sm:text-sm font-medium text-cyan-200">
            ۱۵ حالت واقعی و قابل بازی
          </p>
        </div>

        <div className="flex items-center gap-1.5 rounded-2xl bg-indigo-950/80 border border-amber-300/45 px-3 py-2 text-amber-300 font-black text-sm tabular-nums shrink-0">
          <Coins className="h-4 w-4" />
          <span>{formatFaNumber(progress.coins)}</span>
        </div>
      </header>

      <div className="space-y-6">
        {onOpenVazheh && (
          <button
            type="button"
            onClick={onOpenVazheh}
            className="btn-3d flex w-full items-center justify-between gap-3 rounded-3xl border-2 border-teal-200/80 bg-gradient-to-l from-teal-700 via-emerald-600 to-cyan-700 p-4 text-right text-white shadow-xl"
            style={{ boxShadow: '0 7px 0 #0f4c4c, 0 14px 26px -10px rgba(0,0,0,0.65)' }}
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <VazhehIcon className="h-14 w-14 shrink-0" />
              <div className="min-w-0">
                <div className="text-[11px] font-black text-amber-200">
                  بازی مستقل کلمه‌سازی فارسی
                </div>
                <h3 className="text-xl font-black text-white">واژه‌چین</h3>
                <p className="text-xs font-medium text-white/90 mt-0.5">
                  ۸ دنیای اختصاصی · ۲۴۰ مرحله · نقشه پیشرفت و چالش روزانه
                </p>
              </div>
            </div>
            <span className="shrink-0 rounded-2xl bg-amber-300 px-3.5 py-2 text-xs font-black text-slate-950">
              ورود
            </span>
          </button>
        )}

        {sections.map((section) => {
          const items = GAME_MODES.filter((m) => m.group === section.key);
          return (
            <section key={section.key}>
              <h3 className="text-sm sm:text-base font-extrabold text-cyan-200 mb-3 flex items-center gap-2">
                <Flame className="h-4 w-4 text-amber-300" />
                <span>{section.title}</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {items.map((mode) => {
                  const best = progress.modeBestScores[mode.id];
                  const isDailyCompleted = mode.id === 'daily_mode' && dailyDone;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => handleModeClick(mode)}
                      className={`btn-3d group flex flex-col justify-between rounded-3xl border-2 border-white/45 bg-gradient-to-br ${mode.gradient} p-4 text-right min-h-[126px]`}
                      style={{
                        boxShadow: `0 6px 0 ${mode.bevel}, 0 12px 24px -10px rgba(8,4,30,0.65)`,
                      }}
                    >
                      <div className="flex items-start justify-between gap-2 w-full">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/25 border border-white/45 text-white shadow-inner">
                          <ModeIcon id={mode.id} />
                        </span>
                        <span className="text-[11px] font-black text-yellow-200 tabular-nums">
                          {isDailyCompleted
                            ? 'انجام‌شده'
                            : mode.badgeText
                              ? mode.badgeText
                              : `+${toFa(mode.coinRewardBase)} سکه`}
                        </span>
                      </div>

                      <div className="mt-2.5 w-full">
                        <div className="text-base sm:text-lg font-black text-white leading-tight drop-shadow-sm">
                          {toFa(mode.order)}. {mode.title}
                        </div>
                        <p className="text-xs font-medium text-white/90 mt-0.5 leading-snug">
                          {mode.subtitle}
                        </p>
                        {best && best > 0 && (
                          <div className="mt-1.5 text-[11px] font-extrabold text-yellow-200 tabular-nums">
                            رکورد تو: {formatFaNumber(best)}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
