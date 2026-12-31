import { useState } from 'react';
import { ArrowRight, CalendarCheck, CheckCircle2, Coins, Crown, Gift, Infinity as InfinityIcon, Lock, Star } from 'lucide-react';
import { LOGIN_REWARDS, MISSIONS } from '../../data/missionsAndAchievements';
import { PlayerProgress } from '../../types/game';
import { soundEngine } from '../../utils/audio';
import { formatFaNumber, toFa } from '../../utils/persian';
import { getTodayKey } from '../../utils/storage';
import { ConfettiBurst } from '../ConfettiBurst';
import { VipBadge } from '../VipBadge';
import { useI18n } from '../../i18n/I18nContext';

interface MissionsScreenProps {
  progress: PlayerProgress;
  isOwnerVerified?: boolean;
  isVipActive?: boolean;
  onOpenVip?: () => void;
  onClaimLogin: () => { day: number; coins: number; chest?: boolean } | undefined;
  onClaimMission: (missionId: string) => void;
  onOpenChest: () => { coins: number; xp: number } | null;
  onBack: () => void;
}

export function MissionsScreen({
  progress,
  isOwnerVerified = false,
  isVipActive = false,
  onOpenVip,
  onClaimLogin,
  onClaimMission,
  onOpenChest,
  onBack,
}: MissionsScreenProps) {
  const { ui } = useI18n();
  const [period, setPeriod] = useState<'daily' | 'weekly'>('daily');
  const [confettiKey, setConfettiKey] = useState(0);
  const [rewardBanner, setRewardBanner] = useState<string | null>(null);

  const hasVipAccess = isOwnerVerified || isVipActive;
  const today = getTodayKey();
  const canClaimLogin = progress.loginLastClaimDay !== today;
  const displayStreak = canClaimLogin ? (progress.loginStreak % 7) + 1 : Math.max(1, progress.loginStreak);

  const filteredMissions = MISSIONS.filter((m) => m.period === period);

  const flashBanner = (text: string) => {
    setRewardBanner(text);
    setConfettiKey((k) => k + 1);
    window.setTimeout(() => setRewardBanner(null), 2600);
  };

  return (
    <div className="animate-screen-enter flex min-h-dvh w-full flex-col px-4 py-4 sm:px-6 max-w-2xl mx-auto pb-24">
      <ConfettiBurst triggerKey={confettiKey} count={26} />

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
          {ui.missionsTitle}
        </h2>

        <div className="flex items-center gap-1 rounded-2xl bg-indigo-950/85 border border-yellow-300/60 px-3 py-2 text-amber-300 font-black text-sm tabular-nums shrink-0">
          {isOwnerVerified ? (
            <>
              <InfinityIcon className="h-4 w-4" />
              <span className="text-xs">نامحدود</span>
            </>
          ) : (
            <>
              <Coins className="h-4 w-4" />
              <span>{formatFaNumber(progress.coins)}</span>
            </>
          )}
        </div>
      </header>

      {rewardBanner && (
        <div className="animate-pop-in mb-3 rounded-2xl border-2 border-yellow-200 bg-gradient-to-l from-amber-400 to-yellow-300 px-4 py-2.5 text-center text-sm font-black text-indigo-950 shadow-lg">
          {rewardBanner}
        </div>
      )}

      {/* Treasure Chest Section */}
      <section className="glass-stage rounded-3xl p-4 mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 to-orange-600 text-indigo-950 border-2 border-yellow-100 shadow-lg">
            <Gift className="h-8 w-8" />
          </span>
          <div>
            <h3 className="text-lg font-black text-white">صندوق جایزه</h3>
            <p className="text-xs text-cyan-200 font-bold tabular-nums">
              موجودی صندوق: {toFa(progress.chests)} عدد
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={progress.chests <= 0}
          onClick={() => {
            const res = onOpenChest();
            if (res) {
              soundEngine.playChestOpen();
              flashBanner(`صندوق باز شد! +${toFa(res.coins)} سکه و +${toFa(res.xp)} XP`);
            }
          }}
          className={`btn-3d min-h-[48px] rounded-2xl px-4 text-sm font-black whitespace-nowrap ${
            progress.chests > 0 ? 'btn-3d-gold' : 'bg-indigo-950/60 border border-white/15 text-white/35'
          }`}
        >
          باز کردن صندوق
        </button>
      </section>

      {/* 7-Day Login Reward Calendar */}
      <section className="glass-stage rounded-3xl p-4 mb-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-base font-black text-white flex items-center gap-2">
            <CalendarCheck className="h-5 w-5 text-emerald-300" />
            <span>جایزه ورود روزانه</span>
          </h3>
          <span className="text-xs font-bold text-amber-300">روز {toFa(displayStreak)} از ۷</span>
        </div>

        <div className="grid grid-cols-7 gap-1.5 mb-3">
          {LOGIN_REWARDS.map((r) => {
            const claimedPast = !canClaimLogin ? r.day <= progress.loginStreak : r.day < displayStreak;
            const isToday = canClaimLogin && r.day === displayStreak;
            return (
              <div
                key={r.day}
                className={`rounded-xl border p-1.5 text-center transition-all ${
                  isToday
                    ? 'bg-amber-400/30 border-yellow-200 ring-2 ring-yellow-300'
                    : claimedPast
                      ? 'bg-emerald-900/60 border-emerald-300/60'
                      : 'bg-indigo-950/65 border-white/15'
                }`}
              >
                <div className="text-[10px] font-bold text-indigo-100">روز {toFa(r.day)}</div>
                <div className="text-[11px] font-black text-amber-300 mt-0.5 tabular-nums">
                  {claimedPast ? '✓' : toFa(r.coins)}
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          disabled={!canClaimLogin}
          onClick={() => {
            const claimed = onClaimLogin();
            if (claimed) {
              soundEngine.playCoin();
              flashBanner(`جایزه روز ${toFa(claimed.day)} دریافت شد! +${toFa(claimed.coins)} سکه${claimed.chest ? ' + ۱ صندوق' : ''}`);
            }
          }}
          className={`btn-3d min-h-[48px] w-full rounded-2xl text-sm font-black ${
            canClaimLogin ? 'btn-3d-green' : 'bg-indigo-950/55 border border-white/20 text-white/50'
          }`}
        >
          {canClaimLogin ? 'دریافت جایزه امروز' : 'جایزه امروز دریافت شده ✓'}
        </button>
      </section>

      {/* Daily / Weekly Tabs */}
      <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-indigo-950/75 border border-violet-300/30 mb-3">
        <button
          type="button"
          onClick={() => setPeriod('daily')}
          className={`min-h-[42px] rounded-xl text-sm font-extrabold ${
            period === 'daily' ? 'bg-cyan-400 text-indigo-950' : 'text-indigo-200'
          }`}
        >
          مأموریت‌های روزانه
        </button>
        <button
          type="button"
          onClick={() => setPeriod('weekly')}
          className={`min-h-[42px] rounded-xl text-sm font-extrabold ${
            period === 'weekly' ? 'bg-cyan-400 text-indigo-950' : 'text-indigo-200'
          }`}
        >
          مأموریت‌های هفتگی
        </button>
      </div>

      <div className="space-y-3">
        {filteredMissions.map((m) => {
          const isDaily = m.period === 'daily';
          const isLocked = Boolean(m.vipOnly) && !hasVipAccess;
          const rawCount = (isDaily ? progress.missions.dailyCounts[m.metric] : progress.missions.weeklyCounts[m.metric]) ?? 0;
          const count = Math.min(m.target, rawCount);
          const pct = Math.round((count / m.target) * 100);
          const claimed = (isDaily ? progress.missions.dailyClaimed : progress.missions.weeklyClaimed).includes(m.id);
          const ready = !isLocked && count >= m.target && !claimed;

          return (
            <div
              key={m.id}
              className={`rounded-2xl p-4 border-2 ${
                m.vipOnly
                  ? 'border-amber-300/75 bg-gradient-to-br from-neutral-950 via-purple-950/90 to-amber-950/55 shadow-[0_0_20px_rgba(251,191,36,0.18)]'
                  : 'glass-stage border-transparent'
              }`}
            >
              <div className="flex items-start justify-between gap-2 mb-2">
                <div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h4 className="text-base font-black text-white">{m.title}</h4>
                    {m.vipOnly && <VipBadge size="xs" />}
                  </div>
                  <p className="text-xs text-indigo-200/90">{m.description}</p>
                </div>
                <div className="text-left text-xs font-extrabold text-amber-300 whitespace-nowrap tabular-nums">
                  +{toFa(m.rewardCoins)} سکه
                  <div className="text-cyan-200 flex items-center justify-end gap-0.5">
                    <Star className="h-3 w-3" />+{toFa(m.rewardXp)} XP
                  </div>
                </div>
              </div>

              {isLocked ? (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onOpenVip?.();
                  }}
                  className="btn-3d btn-3d-gold min-h-[40px] w-full rounded-xl text-xs font-black flex items-center justify-center gap-1.5"
                >
                  <Lock className="h-3.5 w-3.5" />
                  <Crown className="h-3.5 w-3.5" />
                  <span>فعال‌سازی VIP برای باز کردن</span>
                </button>
              ) : (
                <div className="flex items-center gap-3">
                  <div className="flex-1">
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-indigo-950/80">
                      <div
                        className={`h-full rounded-full transition-all ${
                          m.vipOnly
                            ? 'bg-gradient-to-l from-amber-300 via-yellow-300 to-purple-400'
                            : 'bg-gradient-to-l from-yellow-300 to-emerald-400'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                  <span className="text-xs font-black text-white tabular-nums shrink-0">
                    {toFa(count)}/{toFa(m.target)}
                  </span>

                  {claimed ? (
                    <CheckCircle2 className="h-6 w-6 text-emerald-300 shrink-0" />
                  ) : ready ? (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playCoin();
                        onClaimMission(m.id);
                        flashBanner(`جایزه مأموریت دریافت شد! +${toFa(m.rewardCoins)} سکه`);
                      }}
                      className="btn-3d btn-3d-gold min-h-[38px] rounded-xl px-3 text-xs font-black shrink-0"
                    >
                      دریافت
                    </button>
                  ) : null}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
