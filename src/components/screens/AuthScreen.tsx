import { FormEvent, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowRight,
  CheckCircle2,
  Cloud,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  UserPlus,
} from 'lucide-react';
import {
  mapAuthErrorFa,
  refreshCurrentUser,
  resendVerificationEmail,
  resetPasswordByEmail,
  signInWithEmail,
  signInWithGoogle,
  signOutAccount,
  signUpWithEmail,
} from '../../lib/firebase';
import { EquippedCosmetics, PlayerProgress, QuizzyMood } from '../../types/game';
import { soundEngine } from '../../utils/audio';
import { formatFaNumber, getLevelInfo, toFa } from '../../utils/persian';
import { QuizzyMascot } from '../QuizzyMascot';
import { VerifiedBadge } from '../VerifiedBadge';
import { OwnerBadge, VipBadge } from '../VipBadge';
import { useI18n } from '../../i18n/I18nContext';

interface AuthScreenProps {
  user: User | null;
  playerName: string;
  progress: PlayerProgress;
  equipped: EquippedCosmetics;
  isOwnerVerified?: boolean;
  isVipActive?: boolean;
  ownerNeedsVerification?: boolean;
  syncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  lastSyncedAt: string | null;
  onUserUpdated: (user: User | null) => void;
  onForceSync: () => Promise<void>;
  onContinueAsGuest: () => void;
  onBack: () => void;
}

type AuthTab = 'login' | 'signup' | 'reset';

export function AuthScreen({
  user,
  playerName,
  progress,
  equipped,
  isOwnerVerified = false,
  isVipActive = false,
  ownerNeedsVerification = false,
  syncStatus,
  lastSyncedAt,
  onUserUpdated,
  onForceSync,
  onContinueAsGuest,
  onBack,
}: AuthScreenProps) {
  const { ui } = useI18n();
  const [tab, setTab] = useState<AuthTab>('login');
  const [name, setName] = useState(playerName === 'بازیکن' ? '' : playerName);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);

  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err' | 'info'; text: string } | null>(
    null,
  );
  const [mood, setMood] = useState<QuizzyMood>('idle');

  const levelInfo = getLevelInfo(progress.xp);

  const triggerMood = (next: QuizzyMood) => {
    setMood(next);
    window.setTimeout(() => setMood('idle'), 1300);
  };

  const handleGoogle = async () => {
    soundEngine.playClick();
    setFeedback(null);
    setLoading(true);
    try {
      const signed = await signInWithGoogle();
      soundEngine.playVictory();
      triggerMood('happy');
      onUserUpdated(signed);
      setFeedback({
        type: 'ok',
        text: 'با موفقیت با حساب گوگل وارد شدی! اطلاعات بازی همگام‌سازی می‌شود.',
      });
    } catch (err) {
      soundEngine.playWrong();
      triggerMood('sad');
      setFeedback({ type: 'err', text: mapAuthErrorFa(err) });
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    soundEngine.playClick();
    setFeedback(null);

    if (!email.trim() || !email.includes('@')) {
      setFeedback({ type: 'err', text: 'لطفاً یک ایمیل معتبر وارد کن.' });
      triggerMood('surprised');
      return;
    }

    if (tab === 'reset') {
      setLoading(true);
      try {
        await resetPasswordByEmail(email);
        soundEngine.playCoin();
        triggerMood('happy');
        setFeedback({
          type: 'ok',
          text: 'لینک بازیابی رمز عبور به ایمیلت ارسال شد. پوشه اسپم را هم بررسی کن.',
        });
      } catch (err) {
        soundEngine.playWrong();
        triggerMood('sad');
        setFeedback({ type: 'err', text: mapAuthErrorFa(err) });
      } finally {
        setLoading(false);
      }
      return;
    }

    if (password.length < 6) {
      setFeedback({ type: 'err', text: 'رمز عبور باید حداقل ۶ کاراکتر باشد.' });
      triggerMood('surprised');
      return;
    }

    if (tab === 'signup' && password !== confirmPassword) {
      setFeedback({ type: 'err', text: 'تکرار رمز عبور با رمز عبور یکسان نیست.' });
      triggerMood('surprised');
      return;
    }

    setLoading(true);
    try {
      if (tab === 'signup') {
        const created = await signUpWithEmail(email, password, name.trim() || playerName);
        soundEngine.playVictory();
        triggerMood('laugh');
        onUserUpdated(created);
        setFeedback({
          type: 'ok',
          text: 'حساب کاربری با موفقیت ساخته شد! یک ایمیل تأیید برای تو ارسال شده است.',
        });
      } else {
        const signed = await signInWithEmail(email, password);
        soundEngine.playVictory();
        triggerMood('happy');
        onUserUpdated(signed);
        setFeedback({
          type: 'ok',
          text: 'خوش برگشتی قهرمان! اطلاعات ابری در حال بارگذاری است.',
        });
      }
    } catch (err) {
      soundEngine.playWrong();
      triggerMood('sad');
      setFeedback({ type: 'err', text: mapAuthErrorFa(err) });
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerify = async () => {
    soundEngine.playClick();
    setLoading(true);
    try {
      await resendVerificationEmail();
      soundEngine.playCoin();
      setFeedback({
        type: 'ok',
        text: 'ایمیل تأیید دوباره ارسال شد. صندوق ورودی و اسپم را چک کن.',
      });
    } catch (err) {
      setFeedback({ type: 'err', text: mapAuthErrorFa(err) });
    } finally {
      setLoading(false);
    }
  };

  const handleCheckVerify = async () => {
    soundEngine.playClick();
    setLoading(true);
    try {
      const updated = await refreshCurrentUser();
      if (updated) {
        onUserUpdated(updated);
      }
      if (updated?.emailVerified) {
        soundEngine.playVictory();
        triggerMood('happy');
        setFeedback({ type: 'ok', text: 'عالی! ایمیل تو با موفقیت تأیید شده است.' });
      } else {
        setFeedback({
          type: 'info',
          text: 'هنوز ایمیل تأیید نشده است. روی لینک داخل ایمیلت بزن و دوباره بررسی کن.',
        });
      }
    } catch (err) {
      setFeedback({ type: 'err', text: mapAuthErrorFa(err) });
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    soundEngine.playClick();
    setLoading(true);
    try {
      await signOutAccount();
      onUserUpdated(null);
      setFeedback({ type: 'info', text: 'از حساب کاربری خارج شدی. می‌توانی به‌صورت مهمان ادامه بدهی.' });
    } catch (err) {
      setFeedback({ type: 'err', text: mapAuthErrorFa(err) });
    } finally {
      setLoading(false);
    }
  };

  const syncLabel =
    syncStatus === 'syncing'
      ? 'در حال همگام‌سازی...'
      : syncStatus === 'synced'
        ? lastSyncedAt
          ? `همگام‌شده در ${lastSyncedAt}`
          : 'همگام‌شده با فضای ابری'
        : syncStatus === 'error'
          ? 'خطا در همگام‌سازی ابری'
          : 'آماده همگام‌سازی';

  return (
    <div className="animate-screen-enter flex min-h-dvh w-full flex-col px-4 py-4 sm:px-6 max-w-lg mx-auto pb-24">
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
          {ui.authTitle}
        </h2>

        <div className="w-12 shrink-0" />
      </header>

      <div className="flex justify-center mb-3">
        <QuizzyMascot
          mood={mood}
          size="md"
          equipped={equipped}
          speech={
            user
              ? 'حسابت متصله! پیشرفتت همیشه در امانه.'
              : 'با ساخت حساب، سکه‌ها و لباس‌هات رو روی هر گوشی بازیابی کن!'
          }
        />
      </div>

      {feedback && (
        <div
          className={`mb-3 rounded-2xl border-2 p-3 text-xs sm:text-sm font-bold leading-relaxed ${
            feedback.type === 'ok'
              ? 'border-emerald-300/60 bg-emerald-950/75 text-emerald-100'
              : feedback.type === 'err'
                ? 'border-rose-300/60 bg-rose-950/75 text-rose-100'
                : 'border-cyan-300/50 bg-indigo-950/85 text-cyan-100'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {user ? (
        <div className="space-y-4">
          <section className="glass-stage rounded-3xl p-5 space-y-3">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-400 to-indigo-600 border-2 border-cyan-200/70 text-white">
                <Cloud className="h-6 w-6" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-base font-black text-white inline-flex items-center gap-1.5 flex-wrap max-w-full">
                  <span className="truncate">{user.displayName || playerName}</span>
                  {isOwnerVerified && (
                    <>
                      <VerifiedBadge size="sm" showLabel />
                      <OwnerBadge size="xs" />
                    </>
                  )}
                  {!isOwnerVerified && isVipActive && <VipBadge size="xs" />}
                </div>
                <div className="text-xs font-bold text-cyan-200 truncate" dir="ltr">
                  {user.email}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-center">
              <div className="rounded-2xl bg-indigo-950/75 border border-violet-300/30 p-3">
                <div className="text-[11px] font-bold text-indigo-200">سطح و سکه</div>
                <div className="text-sm font-black text-amber-300 tabular-nums mt-0.5">
                  سطح {toFa(levelInfo.level)} · {isOwnerVerified ? '∞ نامحدود' : formatFaNumber(progress.coins)}
                </div>
              </div>
              <div className="rounded-2xl bg-indigo-950/75 border border-violet-300/30 p-3">
                <div className="text-[11px] font-bold text-indigo-200">وضعیت ابری</div>
                <div className="text-xs font-black text-emerald-300 mt-1">{syncLabel}</div>
              </div>
            </div>

            {user.emailVerified ? (
              <div className="flex items-center gap-2 rounded-2xl bg-emerald-950/60 border border-emerald-300/40 px-3 py-2 text-xs font-bold text-emerald-200">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  {isOwnerVerified
                    ? 'ایمیل مالک تأیید شده و پنل مدیریت + تیک آبی فعال است.'
                    : 'ایمیل شما تأیید شده است.'}
                </span>
              </div>
            ) : (
              <div className="rounded-2xl bg-amber-950/65 border border-amber-300/50 p-3 space-y-2">
                <div className="text-xs font-extrabold text-amber-200 leading-relaxed">
                  {ownerNeedsVerification
                    ? 'این حساب با ایمیل مالک اصلی تطابق دارد! برای فعال‌شدن امن پنل مدیریت و تیک آبی، ایمیل خود را تأیید کن (یا با گوگل وارد شو).'
                    : 'ایمیل شما هنوز تأیید نشده است. برای امنیت بیشتر، لینک تأیید داخل ایمیلت را بزن.'}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleResendVerify}
                    className="btn-3d btn-3d-gold min-h-[40px] rounded-xl text-xs font-black"
                  >
                    ارسال دوباره
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleCheckVerify}
                    className="btn-3d btn-3d-cyan min-h-[40px] rounded-xl text-xs font-black"
                  >
                    بررسی تأیید
                  </button>
                </div>
              </div>
            )}
          </section>

          <button
            type="button"
            disabled={loading || syncStatus === 'syncing'}
            onClick={() => {
              soundEngine.playClick();
              void onForceSync();
            }}
            className="btn-3d btn-3d-cyan flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl text-sm font-black"
          >
            <RefreshCw className={`h-4 w-4 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
            <span>همگام‌سازی دستی اطلاعات</span>
          </button>

          <div className="rounded-2xl bg-indigo-950/70 border border-cyan-300/30 p-3.5 text-xs text-cyan-100 flex items-start gap-2.5">
            <Smartphone className="h-5 w-5 text-cyan-300 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              اگر روی گوشی دیگری با همین ایمیل یا حساب گوگل وارد شوی، تمام سکه‌ها، سطح، لباس‌های کوئیزی، مأموریت‌ها و رکوردهایت به‌صورت خودکار بازیابی می‌شوند.
            </p>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={handleSignOut}
            className="btn-3d btn-3d-red flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl text-sm font-black"
          >
            <LogOut className="h-5 w-5" />
            <span>خروج از حساب کاربری</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3.5">
          {/* Tabs */}
          <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-indigo-950/80 border border-violet-300/30 p-1.5">
            {[
              { id: 'login' as const, label: 'ورود' },
              { id: 'signup' as const, label: 'ثبت‌نام' },
              { id: 'reset' as const, label: 'بازیابی رمز' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setFeedback(null);
                  setTab(item.id);
                }}
                className={`min-h-[42px] rounded-xl text-xs sm:text-sm font-extrabold transition-colors ${
                  tab === item.id
                    ? 'bg-gradient-to-l from-amber-300 to-yellow-400 text-indigo-950'
                    : 'text-indigo-200 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Auth Form */}
          <form onSubmit={handleSubmit} className="glass-stage rounded-3xl p-4 sm:p-5 space-y-3">
            {tab === 'signup' && (
              <div>
                <label className="block text-xs font-bold text-cyan-200 mb-1">
                  نام بازیکن
                </label>
                <input
                  type="text"
                  maxLength={24}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="مثلاً سارا"
                  className="w-full min-h-[46px] rounded-2xl border-2 border-violet-300/40 bg-indigo-950/80 px-3.5 text-sm font-bold text-white placeholder:text-indigo-300/50 focus:border-cyan-300 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-cyan-200 mb-1">
                ایمیل
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-cyan-300 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  dir="ltr"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full min-h-[46px] rounded-2xl border-2 border-violet-300/40 bg-indigo-950/80 pr-10 pl-3.5 text-sm font-bold text-white text-left placeholder:text-indigo-300/50 focus:border-cyan-300 focus:outline-none"
                />
              </div>
            </div>

            {tab !== 'reset' && (
              <div>
                <label className="block text-xs font-bold text-cyan-200 mb-1">
                  رمز عبور
                </label>
                <div className="relative">
                  <KeyRound className="h-4 w-4 text-cyan-300 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPass ? 'text' : 'password'}
                    dir="ltr"
                    autoComplete={tab === 'signup' ? 'new-password' : 'current-password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="حداقل ۶ کاراکتر"
                    className="w-full min-h-[46px] rounded-2xl border-2 border-violet-300/40 bg-indigo-950/80 pr-10 pl-11 text-sm font-bold text-white text-left placeholder:text-indigo-300/50 focus:border-cyan-300 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label={showPass ? 'مخفی کردن رمز' : 'نمایش رمز'}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-indigo-200 hover:text-white"
                  >
                    {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            )}

            {tab === 'signup' && (
              <div>
                <label className="block text-xs font-bold text-cyan-200 mb-1">
                  تکرار رمز عبور
                </label>
                <input
                  type={showPass ? 'text' : 'password'}
                  dir="ltr"
                  autoComplete="new-password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="دوباره وارد کن"
                  className="w-full min-h-[46px] rounded-2xl border-2 border-violet-300/40 bg-indigo-950/80 px-3.5 text-sm font-bold text-white text-left placeholder:text-indigo-300/50 focus:border-cyan-300 focus:outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-3d btn-3d-gold flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl text-base font-black"
            >
              {tab === 'signup' ? (
                <>
                  <UserPlus className="h-5 w-5" />
                  <span>{loading ? 'در حال ثبت‌نام...' : 'ساخت حساب کاربری'}</span>
                </>
              ) : tab === 'reset' ? (
                <>
                  <Mail className="h-5 w-5" />
                  <span>{loading ? 'در حال ارسال...' : 'ارسال لینک بازیابی'}</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="h-5 w-5" />
                  <span>{loading ? 'در حال ورود...' : 'ورود به حساب'}</span>
                </>
              )}
            </button>
          </form>

          {/* Google Sign-In */}
          <button
            type="button"
            disabled={loading}
            onClick={handleGoogle}
            className="btn-3d btn-3d-cyan flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-2xl text-sm sm:text-base font-black"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M12 5.4c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 2.1 14.9 1 12 1 7.4 1 3.5 3.6 1.6 7.4l3.7 2.8C6.2 7.3 8.9 5.4 12 5.4z"
              />
              <path
                fill="#4285F4"
                d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.7-2.4 3.6l3.7 2.8c2.2-2 3.7-5 3.7-8.6z"
              />
              <path
                fill="#FBBC05"
                d="M5.3 14.8c-.2-.7-.4-1.5-.4-2.3s.2-1.6.4-2.3L1.6 7.4C.6 9.3 0 11.5 0 12.5s.6 3.2 1.6 5.1l3.7-2.8z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.2 0 6-1.1 8-2.9l-3.7-2.8c-1.1.7-2.5 1.2-4.3 1.2-3.1 0-5.8-1.9-6.7-4.7l-3.7 2.8C3.5 21.4 7.4 24 12 24z"
              />
            </svg>
            <span>ورود یا ثبت‌نام با گوگل</span>
          </button>

          {/* Guest Play */}
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              soundEngine.playClick();
              onContinueAsGuest();
            }}
            className="btn-3d btn-3d-purple flex min-h-[48px] w-full items-center justify-center rounded-2xl text-sm font-extrabold"
          >
            ادامه به‌صورت مهمان (بدون نیاز به ورود)
          </button>

          <p className="text-center text-[11px] font-bold text-indigo-200/85 leading-relaxed px-2">
            رمز عبور شما به‌صورت امن توسط سیستم احراز هویت مدیریت می‌شود و هرگز به‌صورت متن ساده ذخیره نمی‌گردد.
          </p>
        </div>
      )}
    </div>
  );
}
