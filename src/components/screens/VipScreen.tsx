import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock,
  Crown,
  Infinity as InfinityIcon,
  Lock,
  Palette,
  Send,
  ShieldCheck,
  Sparkles,
  Target,
  Trophy,
  XCircle,
  Zap,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { CATEGORIES } from '../../data/categories';
import {
  DEFAULT_VIP_MONTHLY_DAYS,
  DEFAULT_VIP_PRICE_TOMAN,
  fetchMyVipRequests,
  fetchVipGatewayConfig,
  getEffectiveSubscriptionStatus,
  submitVipPaymentRequest,
} from '../../lib/firebase';
import {
  AppConfigSettings,
  GameSettings,
  PlayerProgress,
  UserSubscription,
  VipPaymentRequest,
} from '../../types/game';
import { soundEngine } from '../../utils/audio';
import { formatFaNumber, toFa } from '../../utils/persian';
import { QuizzyMascot } from '../QuizzyMascot';
import { VerifiedBadge } from '../VerifiedBadge';
import { OwnerBadge, VipBadge } from '../VipBadge';
import { useI18n } from '../../i18n/I18nContext';

interface VipScreenProps {
  user: User | null;
  progress: PlayerProgress;
  settings: GameSettings;
  isOwnerVerified: boolean;
  isVipActive: boolean;
  subscription: UserSubscription | null;
  appConfig: AppConfigSettings;
  onOpenAuth: () => void;
  onOpenShop: () => void;
  onOpenMissions: () => void;
  onBack: () => void;
}

const VIP_PERKS = [
  {
    icon: Crown,
    title: 'نشان طلایی VIP کنار نام',
    desc: 'نمایش نشان درخشان VIP در پروفایل، جدول رتبه‌بندی و نتایج مسابقه.',
  },
  {
    icon: Palette,
    title: 'لباس‌ها، پوسته‌ها و قاب‌های اختصاصی',
    desc: 'دسترسی رایگان به بال‌های طلایی، ردای سلطنتی، پوسته‌های مشکی‌طلایی و پس‌زمینه تالار VIP.',
  },
  {
    icon: Sparkles,
    title: 'افکت‌های ویژه پاسخ درست',
    desc: 'بارش ذرات طلایی و هاله سلطنتی هنگام پاسخ درست در مسابقات.',
  },
  {
    icon: Target,
    title: 'مأموریت‌های ویژه با جایزه بالاتر',
    desc: 'باز شدن مأموریت‌های روزانه و هفتگی VIP با سکه و تجربه بیشتر.',
  },
  {
    icon: Zap,
    title: 'پاداش اضافی +۲۵٪ سکه و XP',
    desc: 'در پایان هر مسابقه، ۲۵٪ سکه و امتیاز تجربه اضافه دریافت کن.',
  },
  {
    icon: BarChart3,
    title: 'آمار و تحلیل پیشرفته عملکرد',
    desc: 'بررسی دقیق درصد دقت در هر دسته‌بندی و شناسایی نقاط قوت و ضعف.',
  },
];

function formatFaDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(d);
  } catch {
    return iso.slice(0, 10);
  }
}

function getRemainingDays(expiresAtMs: number | null | undefined): number {
  if (!expiresAtMs) return 0;
  return Math.max(0, Math.ceil((expiresAtMs - Date.now()) / (24 * 60 * 60 * 1000)));
}

export function VipScreen({
  user,
  progress,
  settings,
  isOwnerVerified,
  isVipActive,
  subscription,
  appConfig,
  onOpenAuth,
  onOpenShop,
  onOpenMissions,
  onBack,
}: VipScreenProps) {
  const { ui } = useI18n();
  const [trackingCode, setTrackingCode] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; isError?: boolean } | null>(null);
  const [myRequests, setMyRequests] = useState<VipPaymentRequest[]>([]);
  const [loadingRequests, setLoadingRequests] = useState(false);
  const [gatewayConfigured, setGatewayConfigured] = useState(false);

  const effectiveStatus = getEffectiveSubscriptionStatus(subscription, isOwnerVerified);
  const priceToman = appConfig.vipPriceToman || DEFAULT_VIP_PRICE_TOMAN;
  const monthlyDays = appConfig.vipMonthlyDays || DEFAULT_VIP_MONTHLY_DAYS;
  const remainingDays = isOwnerVerified ? null : getRemainingDays(subscription?.expiresAtMs);

  useEffect(() => {
    void fetchVipGatewayConfig().then((cfg) => {
      setGatewayConfigured(cfg.gatewayConfigured);
    });
  }, []);

  useEffect(() => {
    if (!user || isOwnerVerified) {
      setMyRequests([]);
      return;
    }
    let active = true;
    setLoadingRequests(true);
    void fetchMyVipRequests(user.uid)
      .then((list) => {
        if (active) setMyRequests(list);
      })
      .catch(() => {
        if (active) setMyRequests([]);
      })
      .finally(() => {
        if (active) setLoadingRequests(false);
      });
    return () => {
      active = false;
    };
  }, [user, isOwnerVerified]);

  const categoryAnalytics = useMemo(() => {
    const rows = CATEGORIES.map((cat) => {
      const best = progress.categoryBests[cat.id];
      const total = best?.questionsTotal ?? 0;
      const correct = best?.correctTotal ?? 0;
      const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;
      return {
        id: cat.id,
        title: cat.title,
        games: best?.gamesPlayed ?? 0,
        bestScore: best?.bestScore ?? 0,
        total,
        correct,
        accuracy,
      };
    });
    const played = rows.filter((r) => r.total > 0);
    const strongest = played.length
      ? played.reduce((a, b) => (b.accuracy > a.accuracy ? b : a))
      : null;
    const weakest = played.length
      ? played.reduce((a, b) => (b.accuracy < a.accuracy ? b : a))
      : null;
    return { rows, strongest, weakest, playedCount: played.length };
  }, [progress.categoryBests]);

  const handleSubmitRequest = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth();
      return;
    }
    const cleanCode = trackingCode.trim();
    if (cleanCode.length < 3) {
      soundEngine.playWrong();
      setFeedback({ text: 'لطفاً کد پیگیری یا شماره مرجع پرداخت را وارد کن (حداقل ۳ کاراکتر).', isError: true });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      const created = await submitVipPaymentRequest(user.uid, {
        playerName: settings.playerName || user.displayName || 'بازیکن',
        userEmail: user.email || '',
        trackingCode: cleanCode,
        note: note.trim(),
      });
      setMyRequests((prev) => [created, ...prev]);
      setTrackingCode('');
      setNote('');
      soundEngine.playCorrect();
      setFeedback({
        text: 'درخواست فعال‌سازی VIP با موفقیت ثبت شد و پس از بررسی پرداخت توسط مالک، اشتراکت فعال می‌شود.',
      });
    } catch {
      soundEngine.playWrong();
      setFeedback({
        text: 'ثبت درخواست انجام نشد. اتصال اینترنت را بررسی کن و دوباره تلاش کن.',
        isError: true,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const overallAccuracy =
    progress.totalAnswered > 0
      ? Math.round((progress.totalCorrect / progress.totalAnswered) * 100)
      : 0;

  return (
    <div className="animate-screen-enter relative flex min-h-dvh w-full flex-col px-4 py-4 sm:px-6 max-w-3xl mx-auto pb-24">
      {/* Luxury Obsidian / Purple / Gold Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background:
            'radial-gradient(circle at 50% 0%, rgba(245,158,11,0.28) 0%, rgba(88,28,135,0.58) 42%, rgba(9,9,11,0.96) 100%)',
        }}
      />

      {/* Header */}
      <header className="flex items-center justify-between gap-3 mb-4">
        <button
          type="button"
          onClick={onBack}
          aria-label={ui.back}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-2 border-amber-300/60 bg-neutral-950/90 text-amber-300 shadow-[0_4px_0_rgba(120,53,15,0.7)] active:translate-y-0.5 transition-all"
        >
          <ArrowRight className="h-6 w-6" />
        </button>

        <div className="text-center flex-1">
          <h2 className="text-2xl sm:text-3xl font-black bg-gradient-to-l from-amber-200 via-yellow-400 to-amber-300 bg-clip-text text-transparent drop-shadow-[0_2px_10px_rgba(251,191,36,0.4)]">
            اشتراک ویژه VIP
          </h2>
        </div>

        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-2 border-amber-300/70 bg-gradient-to-br from-amber-500/30 to-purple-900/70 text-amber-300 shadow-[0_0_20px_rgba(251,191,36,0.35)]">
          <Crown className="h-6 w-6" />
        </div>
      </header>

      {/* Hero Status Card */}
      <section className="relative overflow-hidden rounded-3xl border-2 border-amber-300/80 bg-gradient-to-br from-neutral-950 via-purple-950/90 to-neutral-950 p-5 mb-4 shadow-[0_0_38px_rgba(251,191,36,0.28),0_12px_28px_rgba(0,0,0,0.65)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-12 -left-12 h-40 w-40 rounded-full bg-amber-400/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-14 -right-10 h-44 w-44 rounded-full bg-purple-600/30 blur-3xl"
        />

        <div className="relative flex flex-col sm:flex-row items-center gap-4">
          <QuizzyMascot
            mood={isVipActive ? 'laugh' : 'happy'}
            size="md"
            equipped={
              isVipActive
                ? progress.equipped
                : {
                    ...progress.equipped,
                    outfit: 'vip_imperial_cloak',
                    skin: 'vip_obsidian_gold',
                    effect: 'fx_vip_crown_aura',
                    eyeColor: 'eye_vip_solar',
                  }
            }
          />

          <div className="flex-1 text-center sm:text-right">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mb-2">
              {isOwnerVerified ? (
                <>
                  <OwnerBadge size="md" />
                  <VerifiedBadge size="md" showLabel />
                </>
              ) : isVipActive ? (
                <VipBadge size="md" />
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/60 bg-amber-500/15 px-3 py-1 text-xs font-black text-amber-200">
                  <Crown className="h-3.5 w-3.5" />
                  <span>طرح ویژه ماهانه</span>
                </span>
              )}
            </div>

            {isOwnerVerified ? (
              <>
                <h3 className="text-xl font-black text-amber-200 mb-1">
                  اشتراک VIP دائمی و رایگان مالک
                </h3>
                <p className="text-xs sm:text-sm text-purple-100/90 leading-relaxed mb-3">
                  تمام امکانات VIP، سکه نامحدود، همه آیتم‌های فروشگاه و کمک‌های نامحدود به‌صورت دائمی و بدون نیاز به پرداخت برای حساب مالک فعال است.
                </p>
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-xs font-black">
                  <span className="inline-flex items-center gap-1 rounded-xl border border-amber-300/70 bg-amber-400/15 px-3 py-1.5 text-amber-200">
                    <InfinityIcon className="h-4 w-4" />
                    <span>سکه نامحدود</span>
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-xl border border-emerald-300/60 bg-emerald-500/15 px-3 py-1.5 text-emerald-200">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>دائمی · بدون تاریخ انقضا</span>
                  </span>
                </div>
              </>
            ) : isVipActive ? (
              <>
                <h3 className="text-xl font-black text-amber-200 mb-1">
                  اشتراک VIP تو فعال است!
                </h3>
                <p className="text-xs sm:text-sm text-purple-100/90 leading-relaxed mb-2">
                  از تمام لباس‌های سلطنتی، افکت‌های ویژه، مأموریت‌های VIP و +۲۵٪ پاداش اضافی لذت ببر.
                </p>
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-xs font-bold">
                  <span className="inline-flex items-center gap-1 rounded-xl border border-amber-300/60 bg-amber-500/15 px-3 py-1.5 text-amber-200">
                    <Clock className="h-3.5 w-3.5" />
                    <span>
                      {subscription?.isPermanent
                        ? 'دائمی'
                        : `${toFa(remainingDays ?? 0)} روز باقی‌مانده`}
                    </span>
                  </span>
                  {subscription?.expiresAt && !subscription.isPermanent && (
                    <span className="rounded-xl border border-purple-300/40 bg-purple-900/50 px-3 py-1.5 text-purple-100">
                      انقضا: {formatFaDate(subscription.expiresAt)}
                    </span>
                  )}
                </div>
              </>
            ) : (
              <>
                <h3 className="text-xl sm:text-2xl font-black text-white mb-1">
                  چالش هوش را حرفه‌ای تجربه کن
                </h3>
                <p className="text-xs sm:text-sm text-purple-100/85 leading-relaxed mb-3">
                  ظاهر سلطنتی کوئیزی، نشان طلایی، مأموریت‌های پرجایزه و تحلیل کامل عملکردت را فعال کن.
                </p>
                <div className="inline-flex items-baseline gap-2 rounded-2xl border-2 border-amber-300/80 bg-gradient-to-l from-amber-500/20 via-yellow-400/15 to-purple-900/40 px-4 py-2">
                  <span className="text-2xl sm:text-3xl font-black text-amber-300 tabular-nums">
                    {formatFaNumber(priceToman)}
                  </span>
                  <span className="text-xs font-black text-amber-100">
                    تومان / {toFa(monthlyDays)} روز
                  </span>
                </div>
                {effectiveStatus === 'expired' && (
                  <p className="mt-2 text-xs font-bold text-rose-300">
                    اشتراک قبلی تو منقضی شده است ({formatFaDate(subscription?.expiresAt)}).
                  </p>
                )}
                {effectiveStatus === 'revoked' && (
                  <p className="mt-2 text-xs font-bold text-rose-300">
                    اشتراک قبلی تو توسط مدیریت لغو شده است.
                  </p>
                )}
              </>
            )}
          </div>
        </div>

        {(isVipActive || isOwnerVerified) && (
          <div className="relative mt-4 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onOpenShop();
              }}
              className="btn-3d btn-3d-gold min-h-[44px] rounded-2xl text-xs sm:text-sm font-black flex items-center justify-center gap-1.5"
            >
              <Palette className="h-4 w-4" />
              <span>آیتم‌های VIP فروشگاه</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onOpenMissions();
              }}
              className="btn-3d btn-3d-purple min-h-[44px] rounded-2xl text-xs sm:text-sm font-black flex items-center justify-center gap-1.5"
            >
              <Target className="h-4 w-4" />
              <span>مأموریت‌های ویژه</span>
            </button>
          </div>
        )}
      </section>

      {/* Perks Grid */}
      <section className="mb-4">
        <h3 className="text-base font-black text-amber-200 mb-2.5 flex items-center gap-1.5">
          <Sparkles className="h-4 w-4 text-amber-300" />
          <span>امکانات اشتراک VIP</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {VIP_PERKS.map((perk) => {
            const Icon = perk.icon;
            return (
              <div
                key={perk.title}
                className="rounded-2xl border border-amber-300/35 bg-neutral-950/80 p-3.5 flex items-start gap-3 shadow-lg"
              >
                <span className="h-10 w-10 shrink-0 rounded-xl border border-amber-300/50 bg-gradient-to-br from-amber-500/25 to-purple-800/50 text-amber-300 flex items-center justify-center">
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <h4 className="text-sm font-black text-amber-100">{perk.title}</h4>
                  <p className="text-[11px] text-purple-100/80 leading-relaxed mt-0.5">
                    {perk.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Real Payment Verification Request Form (Regular Users) */}
      {!isOwnerVerified && (
        <section className="rounded-3xl border-2 border-purple-400/50 bg-neutral-950/85 p-4 sm:p-5 mb-4 shadow-xl">
          <h3 className="text-base font-black text-amber-200 mb-1 flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-300" />
            <span>{isVipActive ? 'تمدید اشتراک VIP' : 'درخواست خرید و فعال‌سازی VIP'}</span>
          </h3>
          <p className="text-xs text-purple-100/85 leading-relaxed mb-3">
            {gatewayConfigured
              ? 'درگاه پرداخت متصل است. پس از پرداخت، کد پیگیری را ثبت کن تا اشتراکت فعال شود.'
              : 'برای حفظ امنیت حساب‌ها، فعال‌سازی VIP بدون تأیید واقعی پرداخت انجام نمی‌شود. درگاه پرداخت بانکی هنوز به سرور متصل نشده؛ پس از پرداخت مبلغ ۴۰٬۰۰۰ تومان، کد پیگیری پرداخت را اینجا ثبت کن تا مالک بازی آن را تأیید و اشتراکت را فعال کند.'}
          </p>

          {!user ? (
            <button
              type="button"
              onClick={onOpenAuth}
              className="btn-3d btn-3d-gold min-h-[48px] w-full rounded-2xl text-sm font-black flex items-center justify-center gap-2"
            >
              <Crown className="h-4 w-4" />
              <span>ورود به حساب برای ثبت درخواست VIP</span>
            </button>
          ) : (
            <form onSubmit={handleSubmitRequest} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-amber-100 mb-1">
                  کد پیگیری / شماره مرجع پرداخت ({formatFaNumber(priceToman)} تومان)
                </label>
                <input
                  type="text"
                  value={trackingCode}
                  onChange={(e) => setTrackingCode(e.target.value)}
                  maxLength={80}
                  placeholder="مثلاً: 1234567890"
                  dir="ltr"
                  className="w-full rounded-2xl border border-amber-300/40 bg-neutral-900/90 px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:border-amber-300 focus:outline-none text-right"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-amber-100 mb-1">
                  توضیحات تکمیلی (اختیاری)
                </label>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={500}
                  rows={2}
                  placeholder="زمان پرداخت یا توضیح کوتاه..."
                  className="w-full rounded-2xl border border-purple-300/35 bg-neutral-900/90 px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:border-amber-300 focus:outline-none resize-none"
                />
              </div>

              {feedback && (
                <div
                  className={`rounded-2xl border px-3.5 py-2.5 text-xs font-bold ${
                    feedback.isError
                      ? 'border-rose-400/70 bg-rose-950/70 text-rose-100'
                      : 'border-emerald-400/70 bg-emerald-950/70 text-emerald-100'
                  }`}
                >
                  {feedback.text}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="btn-3d btn-3d-gold min-h-[48px] w-full rounded-2xl text-sm font-black flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                <span>
                  {submitting
                    ? 'در حال ثبت درخواست...'
                    : `ثبت درخواست فعال‌سازی (${formatFaNumber(priceToman)} تومان)`}
                </span>
              </button>
            </form>
          )}

          {/* User's Submitted VIP Requests */}
          {user && (loadingRequests || myRequests.length > 0) && (
            <div className="mt-4 pt-4 border-t border-purple-300/20">
              <h4 className="text-xs font-black text-amber-200 mb-2">وضعیت درخواست‌های من</h4>
              {loadingRequests ? (
                <p className="text-xs text-purple-200/70">در حال بارگذاری...</p>
              ) : (
                <div className="space-y-2">
                  {myRequests.map((req) => (
                    <div
                      key={req.id}
                      className="rounded-2xl border border-purple-300/25 bg-neutral-900/80 p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-black text-white">
                          کد پیگیری: <span dir="ltr">{req.trackingCode}</span>
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-black ${
                            req.status === 'approved'
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/50'
                              : req.status === 'rejected'
                                ? 'bg-rose-500/20 text-rose-300 border border-rose-400/50'
                                : 'bg-amber-500/20 text-amber-200 border border-amber-400/50'
                          }`}
                        >
                          {req.status === 'approved' ? (
                            <>
                              <CheckCircle2 className="h-3 w-3" />
                              <span>تأیید شده</span>
                            </>
                          ) : req.status === 'rejected' ? (
                            <>
                              <XCircle className="h-3 w-3" />
                              <span>رد شده</span>
                            </>
                          ) : (
                            <>
                              <Clock className="h-3 w-3" />
                              <span>در انتظار بررسی</span>
                            </>
                          )}
                        </span>
                      </div>
                      <div className="text-[11px] text-purple-200/75">
                        {formatFaDate(req.createdAt)} · {formatFaNumber(req.amountToman)} تومان
                      </div>
                      {req.ownerResponse && (
                        <div className="mt-2 rounded-xl border border-amber-300/35 bg-amber-950/35 px-2.5 py-1.5 text-[11px] text-amber-100">
                          پاسخ مالک: {req.ownerResponse}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Advanced VIP Performance Analytics */}
      <section className="rounded-3xl border-2 border-amber-300/45 bg-neutral-950/85 p-4 sm:p-5 shadow-xl">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="text-base font-black text-amber-200 flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-amber-300" />
            <span>تحلیل پیشرفته عملکرد</span>
          </h3>
          {isVipActive ? (
            <VipBadge size="xs" />
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-black text-amber-200">
              <Lock className="h-3 w-3" />
              <span>ویژه VIP</span>
            </span>
          )}
        </div>

        {isVipActive ? (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-2xl border border-purple-300/25 bg-purple-950/50 p-2.5">
                <div className="text-lg font-black text-amber-300 tabular-nums">
                  {toFa(overallAccuracy)}٪
                </div>
                <div className="text-[10px] font-bold text-purple-200">دقت کل</div>
              </div>
              <div className="rounded-2xl border border-purple-300/25 bg-purple-950/50 p-2.5">
                <div className="text-xs font-black text-emerald-300 truncate">
                  {categoryAnalytics.strongest?.title ?? '—'}
                </div>
                <div className="text-[10px] font-bold text-purple-200 mt-1">قوی‌ترین موضوع</div>
              </div>
              <div className="rounded-2xl border border-purple-300/25 bg-purple-950/50 p-2.5">
                <div className="text-xs font-black text-rose-300 truncate">
                  {categoryAnalytics.weakest?.title ?? '—'}
                </div>
                <div className="text-[10px] font-bold text-purple-200 mt-1">نیاز به تمرین</div>
              </div>
            </div>

            {categoryAnalytics.playedCount === 0 ? (
              <div className="rounded-2xl border border-purple-300/20 bg-neutral-900/60 p-4 text-center text-xs text-purple-200/80">
                <Trophy className="h-5 w-5 mx-auto mb-1 text-amber-300" />
                هنوز مسابقه‌ای ثبت نشده است. بعد از چند مسابقه، تحلیل کامل هر موضوع اینجا نمایش داده می‌شود.
              </div>
            ) : (
              <div className="space-y-2">
                {categoryAnalytics.rows.map((row) => (
                  <div key={row.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-purple-100">{row.title}</span>
                      <span className="text-amber-200 tabular-nums">
                        {row.total > 0
                          ? `${toFa(row.accuracy)}٪ (${toFa(row.correct)}/${toFa(row.total)})`
                          : 'بازی نشده'}
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-neutral-800 border border-purple-300/20">
                      <div
                        className="h-full rounded-full bg-gradient-to-l from-amber-400 via-yellow-300 to-purple-500 transition-all duration-500"
                        style={{ width: `${row.accuracy}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-2xl border border-amber-300/30 bg-gradient-to-l from-neutral-900 via-purple-950/60 to-neutral-900 p-4 text-center">
            <Lock className="h-7 w-7 mx-auto mb-2 text-amber-300" />
            <p className="text-xs text-purple-100/85 leading-relaxed">
              با فعال‌سازی اشتراک VIP، نمودار درصد دقت در تک‌تک دسته‌بندی‌ها، نقاط قوت و ضعف و آمار پیشرفته مسابقه‌هایت باز می‌شود.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
