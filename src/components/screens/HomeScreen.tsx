import { useI18n } from '../../i18n/I18nContext';
import { useEffect, useState } from 'react';
import {
  Bell,
  BookOpen,
  Coins,
  Crown,
  HelpCircle,
  Infinity as InfinityIcon,
  LayoutGrid,
  Megaphone,
  Play,
  Settings,
  Shield,
  ShieldCheck,
  Star,
  Swords,
  User,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getUiStrings } from '../../i18n';
import { AppLanguage, PlayerProgress, QuizzyMood } from '../../types/game';
import { soundEngine } from '../../utils/audio';
import { isSafeAvatarDataUrl } from '../../utils/avatar';
import { formatFaNumber, getLevelInfo, toFa } from '../../utils/persian';
import { QuizzyMascot } from '../QuizzyMascot';
import { VerifiedBadge } from '../VerifiedBadge';
import { OwnerBadge, VipBadge } from '../VipBadge';
import { VazhehIcon } from '../vazheh/VazhehIcon';
import { GameHubSection, HubGameScreen } from '../GameHubSection';
import { GamesSuiteState } from '../../types/gamesSuite';

interface HomeScreenProps {
  playerName: string;
  progress: PlayerProgress;
  isOwnerVerified: boolean;
  isVipActive?: boolean;
  announcementText?: string;
  avatarDataUrl?: string | null;
  soundOn: boolean;
  onToggleSound: () => void;
  onOpenModes: () => void;
  onOpenCategories: () => void;
  onOpenProfile: () => void;
  onOpenSettings: () => void;
  onOpenHelp: () => void;
  onOpenRecords: () => void;
  onOpenVip: () => void;
  onOpenOwnerPanel: () => void;
  onOpenClans?: () => void;
  onOpenStudio?: () => void;
  onOpenFriends?: () => void;
  onOpenNotifications?: () => void;
  onOpenVazheh?: () => void;
  onOpenHubGame?: (id: HubGameScreen) => void;
  suiteState?: GamesSuiteState;
  vazhehCompletedCount?: number;
  vazhehStars?: number;
  unreadNotificationsCount?: number;
  language?: AppLanguage;
  navBgClass?: string;
}

const QUIZZY_GREETINGS = [
  'سلام قهرمان! ۱۵ تا حالت مسابقه منتظرمونه!',
  'بریم تالار مسابقات یا فروشگاه لباس؟',
  'هر روز وارد شو تا سکه و صندوق هدیه بگیری!',
  'امروز رکورد قبلی‌ت رو می‌شکنی، مطمئنم!',
];

export function HomeScreen({
  playerName,
  progress,
  isOwnerVerified,
  isVipActive = false,
  announcementText = '',
  avatarDataUrl = null,
  soundOn,
  onToggleSound,
  onOpenModes,
  onOpenCategories,
  onOpenProfile,
  onOpenSettings,
  onOpenHelp,
  onOpenRecords,
  onOpenVip,
  onOpenOwnerPanel,
  onOpenClans,
  onOpenStudio,
  onOpenFriends,
  onOpenNotifications,
  onOpenVazheh,
  onOpenHubGame,
  suiteState,
  vazhehCompletedCount = 0,
  vazhehStars = 0,
  unreadNotificationsCount = 0,
  language = 'fa',
  navBgClass = 'bg-[#1a1045]/95',
}: HomeScreenProps) {
  const { ui } = useI18n();
  const [mood, setMood] = useState<QuizzyMood>('idle');
  const [speechIdx, setSpeechIdx] = useState(0);
  const [thumbFailed, setThumbFailed] = useState(false);

  useEffect(() => {
    setThumbFailed(false);
  }, [avatarDataUrl]);

  const showAvatar = Boolean(avatarDataUrl && isSafeAvatarDataUrl(avatarDataUrl) && !thumbFailed);
  const levelInfo = getLevelInfo(progress.xp);

  const handleTapQuizzy = () => {
    soundEngine.unlock();
    const nextMood: QuizzyMood = speechIdx % 2 === 0 ? 'laugh' : 'happy';
    if (nextMood === 'laugh') soundEngine.playLaugh();
    else soundEngine.playQuizzyTap();
    setMood(nextMood);
    setSpeechIdx((prev) => (prev + 1) % QUIZZY_GREETINGS.length);
    window.setTimeout(() => setMood('idle'), 950);
  };

  return (
    <div className="animate-screen-enter flex min-h-dvh w-full flex-col justify-between pb-24">
      {/* Top HUD tray */}
      <header className="w-full shrink-0 pt-[max(0.75rem,env(safe-area-inset-top))]">
        {/* Compact profile summary + uniform action icon strip */}
        <div className="mx-auto w-full max-w-md md:max-w-lg px-3 sm:px-6">
          <div className="themed-top-bar rounded-2xl border transition-all duration-200">
            {/* Profile summary bar */}
            <button
              type="button"
              onClick={onOpenProfile}
              className="flex w-full items-center justify-between gap-2.5 px-3 py-2 text-right rounded-t-2xl hover:bg-white/5 active:bg-white/10 transition-colors min-w-0"
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                {showAvatar ? (
                  <img
                    src={avatarDataUrl!}
                    alt="عکس پروفایل"
                    onError={() => setThumbFailed(true)}
                    className="h-9 w-9 shrink-0 rounded-full object-cover border-2 border-cyan-300/60 shadow-sm"
                  />
                ) : (
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-amber-300 to-orange-500 text-indigo-950 border-2 border-amber-200/70 shadow-sm">
                    <Star className="h-4 w-4 fill-indigo-950" />
                  </span>
                )}
                <div className="min-w-0 flex-1 leading-tight">
                  <div className="flex items-center gap-1 min-w-0">
                    <span className="truncate text-xs sm:text-sm font-black text-white">
                      {playerName}
                    </span>
                    {isOwnerVerified ? (
                      <span className="inline-flex items-center gap-1 shrink-0">
                        <OwnerBadge size="xs" />
                        <VerifiedBadge size="xs" />
                      </span>
                    ) : isVipActive ? (
                      <span className="shrink-0">
                        <VipBadge size="xs" compact />
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-0.5 text-[11px] font-bold text-cyan-200/90 tabular-nums">
                    سطح {toFa(levelInfo.level)}
                  </div>
                </div>
              </div>

              <span className="shrink-0 inline-flex items-center gap-1 rounded-xl border border-amber-300/35 bg-amber-400/15 px-2.5 py-1 text-[11px] sm:text-xs font-black text-amber-200 tabular-nums whitespace-nowrap">
                {isOwnerVerified ? (
                  <>
                    <InfinityIcon className="h-3.5 w-3.5 shrink-0" />
                    <span>سکه نامحدود</span>
                  </>
                ) : (
                  <>
                    <Coins className="h-3.5 w-3.5 shrink-0" />
                    <span>{formatFaNumber(progress.coins)}</span>
                  </>
                )}
              </span>
            </button>

            <div className="h-px w-full bg-white/10" />

            {/* Uniform evenly-spaced action icon bar */}
            <div className="grid grid-flow-col auto-cols-fr gap-1.5 p-1.5">
              <button
                type="button"
                onClick={onToggleSound}
                aria-label={soundOn ? ui.soundMute : ui.soundUnmute}
                title={soundOn ? 'قطع صدا' : 'وصل صدا'}
                className={`flex h-9 sm:h-10 w-full min-w-0 items-center justify-center rounded-xl border active:translate-y-0.5 transition-all ${
                  soundOn
                    ? 'border-purple-300/35 bg-purple-600/35 text-purple-100 hover:bg-purple-500/45'
                    : 'border-rose-300/45 bg-rose-500/25 text-rose-200 hover:bg-rose-500/35'
                }`}
              >
                {soundOn ? (
                  <Volume2 className="h-[18px] w-[18px] sm:h-5 sm:w-5" strokeWidth={2.15} />
                ) : (
                  <VolumeX className="h-[18px] w-[18px] sm:h-5 sm:w-5" strokeWidth={2.15} />
                )}
              </button>

              <button
                type="button"
                onClick={onOpenSettings}
                aria-label="تنظیمات"
                title="تنظیمات"
                className="flex h-9 sm:h-10 w-full min-w-0 items-center justify-center rounded-xl border border-indigo-300/35 bg-indigo-500/30 text-indigo-100 hover:bg-indigo-500/45 active:translate-y-0.5 transition-all"
              >
                <Settings className="h-[18px] w-[18px] sm:h-5 sm:w-5" strokeWidth={2.15} />
              </button>

              <button
                type="button"
                onClick={onOpenHelp}
                aria-label="راهنما"
                title="راهنما"
                className="flex h-9 sm:h-10 w-full min-w-0 items-center justify-center rounded-xl border border-sky-300/35 bg-sky-500/30 text-sky-100 hover:bg-sky-500/45 active:translate-y-0.5 transition-all"
              >
                <HelpCircle className="h-[18px] w-[18px] sm:h-5 sm:w-5" strokeWidth={2.15} />
              </button>

              {isOwnerVerified && (
                <button
                  type="button"
                  onClick={onOpenOwnerPanel}
                  aria-label="پنل مدیریت و امنیت"
                  title="پنل مدیریت و امنیت"
                  className="flex h-9 sm:h-10 w-full min-w-0 items-center justify-center rounded-xl border border-emerald-300/50 bg-emerald-500/25 text-emerald-200 hover:bg-emerald-500/40 active:translate-y-0.5 transition-all"
                >
                  <ShieldCheck className="h-[18px] w-[18px] sm:h-5 sm:w-5" strokeWidth={2.15} />
                </button>
              )}

              <button
                type="button"
                onClick={onOpenVip}
                aria-label="اشتراک VIP"
                title="اشتراک VIP"
                className="flex h-9 sm:h-10 w-full min-w-0 items-center justify-center rounded-xl border border-amber-300/60 bg-gradient-to-br from-amber-500/30 via-purple-700/45 to-amber-600/30 text-amber-300 hover:brightness-110 active:translate-y-0.5 transition-all"
              >
                <Crown className="h-[18px] w-[18px] sm:h-5 sm:w-5" strokeWidth={2.15} />
              </button>

              {onOpenNotifications && (
                <button
                  type="button"
                  onClick={onOpenNotifications}
                  aria-label="اعلان‌ها"
                  title="اعلان‌ها"
                  className="relative flex h-9 sm:h-10 w-full min-w-0 items-center justify-center rounded-xl border border-amber-200/35 bg-purple-600/35 text-amber-200 hover:bg-purple-500/45 active:translate-y-0.5 transition-all"
                >
                  <Bell className="h-[18px] w-[18px] sm:h-5 sm:w-5" strokeWidth={2.15} />
                  {unreadNotificationsCount > 0 && (
                    <span className="absolute -top-1 -left-1 min-w-[16px] h-[16px] px-1 rounded-full bg-rose-500 text-[9px] font-black text-white ring-2 ring-[#1a1045] flex items-center justify-center tabular-nums leading-none">
                      {toFa(Math.min(99, unreadNotificationsCount))}
                    </span>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={onOpenProfile}
                aria-label="پروفایل"
                title="پروفایل"
                className="flex h-9 sm:h-10 w-full min-w-0 items-center justify-center rounded-xl border border-cyan-300/40 bg-cyan-500/25 text-cyan-100 hover:bg-cyan-500/40 active:translate-y-0.5 transition-all"
              >
                <User className="h-[18px] w-[18px] sm:h-5 sm:w-5" strokeWidth={2.15} />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main content container (unchanged layout & spacing) */}
      <div className="flex flex-1 flex-col justify-between px-4 sm:px-6 max-w-md md:max-w-lg mx-auto w-full">
        {announcementText && (
          <div className="mt-2.5 rounded-2xl border border-amber-300/60 bg-gradient-to-l from-amber-500/20 via-purple-900/70 to-amber-500/20 px-3 py-2 text-center text-xs font-black text-amber-100 flex items-center justify-center gap-1.5 shadow-md">
            <Megaphone className="h-4 w-4 text-amber-300 shrink-0" />
            <span className="line-clamp-2">{announcementText}</span>
          </div>
        )}

      {/* Center Hero */}
      <main className="flex flex-1 flex-col items-center justify-center py-3 text-center">
        <div className="mb-1">
          <div className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-cyan-200 mb-1">
            <span>{ui.homeSubtitle}</span>
          </div>
          <h1 className="title-3d text-6xl sm:text-7xl leading-none tracking-tight select-none">
            {ui.appName}
          </h1>
        </div>

        <div className="my-2 sm:my-3">
          <QuizzyMascot
            mood={mood}
            size="xl"
            equipped={progress.equipped}
            onTap={handleTapQuizzy}
            speech={QUIZZY_GREETINGS[speechIdx]}
          />
        </div>
      </main>

      {/* Primary Action Buttons */}
      <footer className="flex flex-col gap-2.5">
        <button
          type="button"
          onClick={onOpenModes}
          className="btn-3d btn-3d-gold flex min-h-[60px] w-full items-center justify-center gap-3 rounded-3xl px-6 text-xl sm:text-2xl font-black tracking-tight"
        >
          <Play className="h-7 w-7 fill-amber-950" />
          <span>{ui.homeStartBtn}</span>
        </button>

        {onOpenHubGame && suiteState ? (
          <GameHubSection
            suiteState={suiteState}
            vazhehCompletedCount={vazhehCompletedCount}
            vazhehStars={vazhehStars}
            onOpenGame={onOpenHubGame}
          />
        ) : onOpenVazheh ? (
          <button
            type="button"
            onClick={onOpenVazheh}
            className="btn-3d flex min-h-[58px] w-full items-center justify-between gap-3 rounded-3xl border-2 border-teal-200/75 bg-gradient-to-l from-teal-600 via-emerald-600 to-cyan-700 px-4 py-2 text-right text-white shadow-xl"
            style={{ boxShadow: '0 6px 0 #0f4c4c, 0 14px 26px -12px rgba(0,0,0,0.6)' }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <VazhehIcon className="h-11 w-11 shrink-0 drop-shadow-md" />
              <div className="min-w-0 leading-tight">
                <div className="text-base sm:text-lg font-black text-amber-200 truncate">
                  بازی واژه‌چین
                </div>
                <div className="text-[11px] font-bold text-white/90 truncate">
                  ۸ فصل · ۲۴۰ مرحله کلمه‌سازی فارسی
                </div>
              </div>
            </div>
            <span className="shrink-0 rounded-2xl bg-amber-300 px-3 py-1.5 text-xs font-black text-slate-950">
              بازی کن
            </span>
          </button>
        ) : null}

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onOpenCategories}
            className="btn-3d btn-3d-cyan flex min-h-[48px] items-center justify-center gap-2 rounded-2xl px-3 text-sm font-extrabold whitespace-nowrap"
          >
            <LayoutGrid className="h-5 w-5" />
            <span>{ui.homeCategories}</span>
          </button>

          <button
            type="button"
            onClick={onOpenRecords}
            className="btn-3d btn-3d-purple flex min-h-[48px] items-center justify-center gap-2 rounded-2xl px-3 text-sm font-extrabold whitespace-nowrap"
          >
            <Swords className="h-5 w-5" />
            <span>{ui.homeRecords}</span>
          </button>
        </div>

        {(onOpenStudio || onOpenFriends) && (
          <div className="grid grid-cols-2 gap-2.5">
            {onOpenStudio && (
              <button
                type="button"
                onClick={onOpenStudio}
                className="btn-3d btn-3d-green flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl px-3 text-xs sm:text-sm font-black whitespace-nowrap"
              >
                <BookOpen className="h-4 w-4 shrink-0" />
                <span className="truncate">{ui.homeStudio}</span>
              </button>
            )}
            {onOpenFriends && (
              <button
                type="button"
                onClick={onOpenFriends}
                className="btn-3d btn-3d-purple flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl px-3 text-xs sm:text-sm font-black whitespace-nowrap"
              >
                <Users className="h-4 w-4 shrink-0 text-cyan-200" />
                <span className="truncate">{ui.homeFriends}</span>
              </button>
            )}
          </div>
        )}

        {onOpenClans && (
          <button
            type="button"
            onClick={onOpenClans}
            className="btn-3d btn-3d-blue flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-black whitespace-nowrap"
          >
            <Shield className="h-5 w-5 text-amber-300" />
            <span>{ui.homeClans}</span>
          </button>
        )}
      </footer>
      </div>
    </div>
  );
}
