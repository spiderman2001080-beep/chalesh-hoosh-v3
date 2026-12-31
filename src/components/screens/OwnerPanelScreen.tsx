import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Ban,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Coins,
  Crown,
  Flag,
  History,
  Mail,
  MailWarning,
  MessageSquareReply,
  RefreshCw,
  Send,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import {
  DEFAULT_VIP_MONTHLY_DAYS,
  DEFAULT_VIP_PRICE_TOMAN,
  deleteOwnerReport,
  deleteSupportReportAsOwner,
  fetchAllCoinTransactionsAsOwner,
  fetchAllSubscriptionsForOwner,
  fetchAllSupportReportsForOwner,
  fetchAllVipRequestsForOwner,
  fetchAppConfig,
  fetchCloudLeaderboard,
  fetchOwnerReports,
  getEffectiveSubscriptionStatus,
  grantOrUpdateSubscriptionAsOwner,
  grantOwnerFreeCoins,
  refreshCurrentUser,
  resendVerificationEmail,
  reviewVipRequestAsOwner,
  revokeSubscriptionAsOwner,
  saveAppConfigAsOwner,
  updateOwnerReport,
  updateSupportReportAsOwner,
} from '../../lib/firebase';
import { COIN_PACKS, createEmptyCoinPackPrices, normalizeCoinPackPrices } from '../../data/coinPacks';
import {
  banUserAsOwner,
  fetchOwnerBans,
  fetchOwnerQuestionReports,
  fetchOwnerQuestionSubmissions,
  resolveOwnerQuestionReport,
  reviewOwnerQuestionSubmission,
  unbanUserAsOwner,
} from '../../lib/platform';
import {
  AppConfigSettings,
  BannedAccountRecord,
  CoinPackId,
  CoinTransactionRecord,
  QuestionReportItem,
  ServerLeaderboardEntry,
  SupportReportItem,
  SupportReportStatus,
  UserQuestionSubmission,
  UserSubscription,
  VipPaymentRequest,
} from '../../types/game';
import { soundEngine } from '../../utils/audio';
import { formatFaNumber, formatPersianDate, toFa } from '../../utils/persian';
import { ConfirmModal } from '../ConfirmModal';
import { VerifiedBadge } from '../VerifiedBadge';
import { OwnerBadge, VipBadge } from '../VipBadge';
import { useI18n } from '../../i18n/I18nContext';

interface OwnerPanelScreenProps {
  isOwnerVerified: boolean;
  ownerNeedsVerification?: boolean;
  ownerEmail?: string | null;
  playerName: string;
  onRefreshOwnerStatus?: () => Promise<void>;
  onAppConfigUpdated?: (cfg: AppConfigSettings) => void;
  onOwnerCoinsGranted?: (tx: CoinTransactionRecord) => void;
  onBack: () => void;
}

type OwnerTab = 'support' | 'vip' | 'users' | 'moderation' | 'settings';

const STATUS_LABELS: Record<SupportReportStatus, { label: string; cls: string }> = {
  new: { label: 'جدید', cls: 'bg-amber-400/20 text-amber-200 border-amber-300/60' },
  in_progress: { label: 'در حال بررسی', cls: 'bg-cyan-400/20 text-cyan-200 border-cyan-300/60' },
  resolved: { label: 'پاسخ داده شد', cls: 'bg-emerald-400/20 text-emerald-200 border-emerald-300/60' },
  archived: { label: 'بایگانی', cls: 'bg-slate-400/20 text-slate-200 border-slate-300/45' },
};

export function OwnerPanelScreen({
  isOwnerVerified,
  ownerNeedsVerification = false,
  ownerEmail = null,
  playerName,
  onRefreshOwnerStatus,
  onAppConfigUpdated,
  onOwnerCoinsGranted,
  onBack,
}: OwnerPanelScreenProps) {
  const { ui } = useI18n();
  const [activeTab, setActiveTab] = useState<OwnerTab>('support');
  const [reports, setReports] = useState<SupportReportItem[]>([]);
  const [vipRequests, setVipRequests] = useState<VipPaymentRequest[]>([]);
  const [subscriptions, setSubscriptions] = useState<UserSubscription[]>([]);
  const [coinTransactions, setCoinTransactions] = useState<CoinTransactionRecord[]>([]);
  const [players, setPlayers] = useState<ServerLeaderboardEntry[]>([]);
  const [configDraft, setConfigDraft] = useState<AppConfigSettings>({
    announcementText: '',
    vipPriceToman: DEFAULT_VIP_PRICE_TOMAN,
    vipMonthlyDays: DEFAULT_VIP_MONTHLY_DAYS,
    maintenanceNotice: '',
    coinPackPrices: createEmptyCoinPackPrices(),
    updatedAt: '',
  });

  const [emailConfigured, setEmailConfigured] = useState(false);
  const [emailProvider, setEmailProvider] = useState<'smtp' | 'resend' | 'none'>('none');
  const [filter, setFilter] = useState<'all' | SupportReportStatus>('all');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [vipResponseDrafts, setVipResponseDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SupportReportItem | null>(null);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyMsg, setVerifyMsg] = useState('');

  // Manual VIP grant form
  const [grantUid, setGrantUid] = useState('');
  const [grantName, setGrantName] = useState('');
  const [grantDays, setGrantDays] = useState(30);
  const [grantPermanent, setGrantPermanent] = useState(false);
  const [grantBusy, setGrantBusy] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [ownerGrantCoins, setOwnerGrantCoins] = useState(5000);
  const [ownerGrantBusy, setOwnerGrantBusy] = useState(false);

  // Moderation state
  const [qSubmissions, setQSubmissions] = useState<UserQuestionSubmission[]>([]);
  const [qReports, setQReports] = useState<QuestionReportItem[]>([]);
  const [bans, setBans] = useState<BannedAccountRecord[]>([]);
  const [banUid, setBanUid] = useState('');
  const [banName, setBanName] = useState('');
  const [banReason, setBanReason] = useState('');
  const [modBusy, setModBusy] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    if (!isOwnerVerified) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const [fsReports, serverRes, vipReqs, subs, lbRows, cfg, coinTxs, modSubs, modReps, modBans] = await Promise.all([
        fetchAllSupportReportsForOwner().catch(() => [] as SupportReportItem[]),
        fetchOwnerReports().catch(() => null),
        fetchAllVipRequestsForOwner().catch(() => [] as VipPaymentRequest[]),
        fetchAllSubscriptionsForOwner().catch(() => [] as UserSubscription[]),
        fetchCloudLeaderboard(50).catch(() => [] as ServerLeaderboardEntry[]),
        fetchAppConfig(),
        fetchAllCoinTransactionsAsOwner().catch(() => [] as CoinTransactionRecord[]),
        fetchOwnerQuestionSubmissions().catch(() => [] as UserQuestionSubmission[]),
        fetchOwnerQuestionReports().catch(() => [] as QuestionReportItem[]),
        fetchOwnerBans().catch(() => [] as BannedAccountRecord[]),
      ]);
      setQSubmissions(modSubs);
      setQReports(modReps);
      setBans(modBans);

      const map = new Map<string, SupportReportItem>();
      for (const r of fsReports) {
        map.set(r.id, { ...r, source: 'firestore' });
      }
      if (serverRes) {
        setEmailConfigured(serverRes.emailConfigured);
        setEmailProvider(serverRes.emailProvider);
        for (const sr of serverRes.reports) {
          const existing = map.get(sr.id);
          if (existing) {
            map.set(sr.id, {
              ...existing,
              emailSent: existing.emailSent || sr.emailSent,
              emailProvider: sr.emailProvider || existing.emailProvider,
            });
          } else {
            map.set(sr.id, { ...sr, source: 'server' });
          }
        }
      }

      const merged = Array.from(map.values()).sort((a, b) =>
        a.createdAt < b.createdAt ? 1 : -1,
      );
      setReports(merged);
      setVipRequests(vipReqs);
      setSubscriptions(subs);
      setPlayers(lbRows);
      setConfigDraft({
        ...cfg,
        coinPackPrices: normalizeCoinPackPrices(cfg.coinPackPrices),
      });
      setCoinTransactions(coinTxs);

      const nextReplies: Record<string, string> = {};
      const nextNotes: Record<string, string> = {};
      for (const r of merged) {
        nextReplies[r.id] = r.ownerReply || '';
        nextNotes[r.id] = r.ownerNote || '';
      }
      setReplyDrafts(nextReplies);
      setNoteDrafts(nextNotes);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'دریافت اطلاعات پنل مدیریت انجام نشد.');
    } finally {
      setLoading(false);
    }
  }, [isOwnerVerified]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSendReply = async (report: SupportReportItem) => {
    const replyText = (replyDrafts[report.id] ?? '').trim();
    if (replyText.length < 2) {
      setErrorMsg('لطفاً متن پاسخ به کاربر را بنویس.');
      return;
    }

    setSavingId(report.id);
    setErrorMsg('');
    setSuccessMsg('');
    soundEngine.playClick();
    try {
      const nowIso = new Date().toISOString();
      if (report.source !== 'server') {
        await updateSupportReportAsOwner(report.id, {
          status: 'resolved',
          ownerReply: replyText,
          ownerNote: noteDrafts[report.id] ?? '',
          repliedByName: playerName,
        });
      }

      try {
        await updateOwnerReport(report.id, {
          status: 'resolved',
          ownerReply: replyText,
          ownerNote: noteDrafts[report.id] ?? '',
          repliedAt: nowIso,
          repliedByName: playerName,
        });
      } catch {
        // Primary Firestore update already succeeded
      }

      setReports((prev) =>
        prev.map((r) =>
          r.id === report.id
            ? {
                ...r,
                status: 'resolved',
                ownerReply: replyText,
                ownerNote: noteDrafts[report.id] ?? '',
                repliedAt: nowIso,
                repliedByName: playerName,
                userReadReply: false,
                updatedAt: nowIso,
              }
            : r,
        ),
      );
      soundEngine.playVictory();
      setSuccessMsg('پاسخ شما با موفقیت ثبت شد و برای کاربر نمایش داده می‌شود.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ثبت پاسخ انجام نشد.');
    } finally {
      setSavingId(null);
    }
  };

  const handleSaveStatus = async (report: SupportReportItem, status: SupportReportStatus) => {
    setSavingId(report.id);
    setErrorMsg('');
    setSuccessMsg('');
    soundEngine.playClick();
    try {
      const noteText = noteDrafts[report.id] ?? '';
      if (report.source !== 'server') {
        await updateSupportReportAsOwner(report.id, { status, ownerNote: noteText });
      }
      try {
        await updateOwnerReport(report.id, { status, ownerNote: noteText });
      } catch {
        // Ignore mirror failure
      }
      setReports((prev) =>
        prev.map((r) =>
          r.id === report.id
            ? { ...r, status, ownerNote: noteText, updatedAt: new Date().toISOString() }
            : r,
        ),
      );
      soundEngine.playCoin();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'به‌روزرسانی وضعیت انجام نشد.');
    } finally {
      setSavingId(null);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    setSavingId(target.id);
    soundEngine.playClick();
    try {
      if (target.source !== 'server') {
        await deleteSupportReportAsOwner(target.id);
      }
      try {
        await deleteOwnerReport(target.id);
      } catch {
        // Ignore mirror miss
      }
      setReports((prev) => prev.filter((r) => r.id !== target.id));
      if (expandedId === target.id) setExpandedId(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'حذف گزارش انجام نشد.');
    } finally {
      setSavingId(null);
    }
  };

  const handleReviewVipRequest = async (
    req: VipPaymentRequest,
    decision: 'approved' | 'rejected',
  ) => {
    setSavingId(req.id);
    setErrorMsg('');
    setSuccessMsg('');
    soundEngine.playClick();
    try {
      const responseText =
        (vipResponseDrafts[req.id] ?? '').trim() ||
        (decision === 'approved'
          ? 'پرداخت شما تأیید شد و اشتراک VIP به مدت ۳۰ روز فعال گردید.'
          : 'درخواست شما تأیید نشد. لطفاً کد پیگیری را بررسی کرده و دوباره ارسال کنید.');

      await reviewVipRequestAsOwner(
        req,
        decision,
        responseText,
        configDraft.vipMonthlyDays || DEFAULT_VIP_MONTHLY_DAYS,
      );
      soundEngine.playVictory();
      setSuccessMsg(
        decision === 'approved'
          ? `اشتراک VIP برای «${req.playerName}» فعال شد.`
          : `درخواست «${req.playerName}» رد شد.`,
      );
      await loadAll();
    } catch {
      soundEngine.playWrong();
      setErrorMsg('بررسی درخواست VIP انجام نشد. اتصال را بررسی کن.');
    } finally {
      setSavingId(null);
    }
  };

  const handleGrantManualVip = async (e: FormEvent) => {
    e.preventDefault();
    const uid = grantUid.trim();
    if (!uid) {
      setErrorMsg('لطفاً شناسه کاربر (UID) را وارد کن یا از تب کاربران انتخاب کن.');
      return;
    }
    setGrantBusy(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      await grantOrUpdateSubscriptionAsOwner(uid, {
        playerName: grantName.trim() || undefined,
        durationDays: grantDays,
        isPermanent: grantPermanent,
        priceToman: grantPermanent ? 0 : configDraft.vipPriceToman || DEFAULT_VIP_PRICE_TOMAN,
        source: 'owner_grant',
        status: 'active',
      });
      setGrantUid('');
      setGrantName('');
      setGrantPermanent(false);
      soundEngine.playVictory();
      setSuccessMsg('اشتراک VIP با موفقیت برای کاربر فعال شد.');
      await loadAll();
    } catch {
      soundEngine.playWrong();
      setErrorMsg('فعال‌سازی اشتراک VIP ناموفق بود. شناسه کاربر را بررسی کن.');
    } finally {
      setGrantBusy(false);
    }
  };

  const handleRevokeVip = async (userId: string) => {
    setSavingId(userId);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      await revokeSubscriptionAsOwner(userId);
      soundEngine.playClick();
      setSuccessMsg('اشتراک VIP کاربر لغو شد.');
      await loadAll();
    } catch {
      setErrorMsg('لغو اشتراک انجام نشد.');
    } finally {
      setSavingId(null);
    }
  };

  const handleSaveConfig = async (e: FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const saved = await saveAppConfigAsOwner({
        announcementText: configDraft.announcementText,
        vipPriceToman: Number(configDraft.vipPriceToman) || DEFAULT_VIP_PRICE_TOMAN,
        vipMonthlyDays: Number(configDraft.vipMonthlyDays) || DEFAULT_VIP_MONTHLY_DAYS,
        maintenanceNotice: configDraft.maintenanceNotice,
        coinPackPrices: normalizeCoinPackPrices(configDraft.coinPackPrices),
      });
      setConfigDraft(saved);
      onAppConfigUpdated?.(saved);
      soundEngine.playVictory();
      setSuccessMsg('تنظیمات بازی و قیمت بسته‌های سکه ذخیره و برای تمام بازیکنان اعمال شد.');
    } catch {
      setErrorMsg('ذخیره تنظیمات بازی انجام نشد.');
    } finally {
      setSavingConfig(false);
    }
  };

  const updatePackPrice = (packId: CoinPackId, rawValue: string) => {
    const trimmed = rawValue.trim();
    const num = trimmed === '' ? null : Math.round(Number(trimmed));
    setConfigDraft((prev) => ({
      ...prev,
      coinPackPrices: {
        ...normalizeCoinPackPrices(prev.coinPackPrices),
        [packId]: num && Number.isFinite(num) && num > 0 ? Math.min(100_000_000, num) : null,
      },
    }));
  };

  const handleOwnerGrantCustomCoins = async (e: FormEvent) => {
    e.preventDefault();
    const amount = Math.floor(Number(ownerGrantCoins));
    if (!Number.isFinite(amount) || amount < 1 || amount > 1_000_000) {
      setErrorMsg('تعداد سکه باید عددی بین ۱ تا ۱٬۰۰۰٬۰۰۰ باشد.');
      return;
    }
    setOwnerGrantBusy(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const res = await grantOwnerFreeCoins({ coins: amount, playerName });
      if (res.ok && res.transaction) {
        soundEngine.playVictory();
        setCoinTransactions((prev) => [res.transaction!, ...prev]);
        onOwnerCoinsGranted?.(res.transaction);
        setSuccessMsg(
          `${formatFaNumber(res.transaction.coins)} سکه رایگان به حساب مالک اضافه و در تاریخچه ثبت شد.`,
        );
      } else {
        setErrorMsg(res.error || 'افزودن رایگان سکه انجام نشد.');
      }
    } finally {
      setOwnerGrantBusy(false);
    }
  };

  const handleSendVerifyEmail = async () => {
    setVerifyBusy(true);
    setVerifyMsg('');
    try {
      await resendVerificationEmail();
      setVerifyMsg('لینک تأیید به ایمیل شما ارسال شد. پس از کلیک روی لینک، دکمه «بررسی مجدد تأیید» را بزن.');
    } catch {
      setVerifyMsg('ارسال ایمیل تأیید ممکن نشد. چند لحظه دیگر دوباره تلاش کن یا با گوگل وارد شو.');
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleRecheckVerify = async () => {
    setVerifyBusy(true);
    setVerifyMsg('');
    try {
      const refreshed = await refreshCurrentUser();
      await onRefreshOwnerStatus?.();
      if (refreshed?.emailVerified) {
        setVerifyMsg('عالی! ایمیل تأیید شد و دسترسی مالک فعال می‌گردد.');
      } else {
        setVerifyMsg('ایمیل هنوز تأیید نشده است. روی لینک داخل ایمیلت بزن و دوباره امتحان کن.');
      }
    } catch {
      setVerifyMsg('بررسی وضعیت ایمیل ناموفق بود.');
    } finally {
      setVerifyBusy(false);
    }
  };

  if (!isOwnerVerified) {
    return (
      <div className="animate-screen-enter flex min-h-dvh w-full flex-col items-center justify-center px-4 py-8 max-w-md mx-auto text-center">
        <div className="glass-stage rounded-3xl p-6 space-y-4">
          {ownerNeedsVerification ? (
            <>
              <MailWarning className="h-14 w-14 text-amber-300 mx-auto" />
              <h2 className="text-2xl font-black text-amber-300">نیاز به تأیید ایمیل مالک</h2>
              <p className="text-sm text-indigo-100 leading-relaxed">
                حساب <span dir="ltr" className="font-black text-cyan-200">{ownerEmail}</span> با ایمیل مالک اصلی تطابق دارد، اما برای امنیت و جلوگیری از سوءاستفاده، ابتدا باید مالکیت این ایمیل تأیید شود (یا مستقیم با حساب گوگل وارد شوی).
              </p>
              {verifyMsg && (
                <div className="rounded-2xl border border-cyan-300/50 bg-indigo-950/80 p-3 text-xs font-bold text-cyan-100">
                  {verifyMsg}
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={verifyBusy}
                  onClick={() => void handleSendVerifyEmail()}
                  className="btn-3d btn-3d-gold min-h-[46px] rounded-2xl text-xs font-black"
                >
                  ارسال ایمیل تأیید
                </button>
                <button
                  type="button"
                  disabled={verifyBusy}
                  onClick={() => void handleRecheckVerify()}
                  className="btn-3d btn-3d-cyan min-h-[46px] rounded-2xl text-xs font-black"
                >
                  بررسی مجدد تأیید
                </button>
              </div>
              <button
                type="button"
                onClick={onBack}
                className="btn-3d btn-3d-purple min-h-[46px] w-full rounded-2xl text-sm font-black"
              >
                بازگشت به خانه
              </button>
            </>
          ) : (
            <>
              <ShieldAlert className="h-14 w-14 text-rose-300 mx-auto" />
              <h2 className="text-2xl font-black text-white">دسترسی غیرمجاز</h2>
              <p className="text-sm text-indigo-100 leading-relaxed">
                پنل مدیریت فقط با حساب تأییدشده مالک اصلی بازی قابل مشاهده و استفاده است.
              </p>
              <button
                type="button"
                onClick={onBack}
                className="btn-3d btn-3d-purple min-h-[48px] w-full rounded-2xl text-sm font-black"
              >
                بازگشت به خانه
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  const pendingVipCount = vipRequests.filter((r) => r.status === 'pending').length;
  const activeSubCount = subscriptions.filter(
    (s) => getEffectiveSubscriptionStatus(s, false) === 'active',
  ).length;
  const newSupportCount = reports.filter((r) => r.status === 'new').length;
  const pendingModCount =
    qSubmissions.filter((s) => s.status === 'pending').length +
    qReports.filter((r) => r.status === 'open').length;

  const visibleReports =
    filter === 'all' ? reports : reports.filter((r) => r.status === filter);

  const subByUid = new Map<string, UserSubscription>();
  for (const s of subscriptions) subByUid.set(s.userId, s);

  return (
    <div className="animate-screen-enter flex min-h-dvh w-full flex-col px-4 py-4 sm:px-6 max-w-3xl mx-auto pb-24">
      <header className="flex items-center justify-between gap-3 mb-4">
        <button
          type="button"
          onClick={onBack}
          aria-label={ui.back}
          className="btn-3d btn-3d-purple flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
        >
          <ArrowRight className="h-6 w-6" />
        </button>

        <div className="text-center min-w-0">
          <h2 className="text-xl sm:text-2xl font-black text-amber-300 drop-shadow-[0_3px_0_rgba(59,7,100,0.9)] flex items-center justify-center gap-1.5">
            <ShieldCheck className="h-6 w-6 text-sky-300 shrink-0" />
            <span className="truncate">پنل مدیریت مالک</span>
          </h2>
          <div className="text-xs font-bold text-cyan-200 inline-flex items-center gap-1.5 mt-0.5">
            <span>{playerName}</span>
            <OwnerBadge size="xs" />
            <VerifiedBadge size="xs" />
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadAll()}
          aria-label={ui.refresh}
          className="btn-3d btn-3d-cyan flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
        >
          <RefreshCw className={`h-5 w-5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </header>

      {/* Tab Navigation */}
      <nav className="grid grid-cols-5 gap-1 mb-4">
        {(
          [
            { id: 'support', label: 'پشتیبانی', icon: MessageSquareReply, badge: newSupportCount },
            { id: 'vip', label: 'VIP', icon: Crown, badge: pendingVipCount },
            { id: 'users', label: 'کاربران', icon: Users, badge: 0 },
            { id: 'moderation', label: 'نظارت', icon: Flag, badge: pendingModCount },
            { id: 'settings', label: 'تنظیمات', icon: Settings, badge: 0 },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const isActive = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setActiveTab(t.id);
                setErrorMsg('');
                setSuccessMsg('');
              }}
              className={`relative min-h-[48px] rounded-2xl border-2 px-1.5 py-2 flex flex-col sm:flex-row items-center justify-center gap-1 text-[11px] sm:text-xs font-black transition-all ${
                isActive
                  ? 'border-amber-300 bg-gradient-to-l from-amber-400 to-yellow-300 text-neutral-950 shadow-lg'
                  : 'border-violet-300/30 bg-indigo-950/80 text-indigo-100'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{t.label}</span>
              {t.badge > 0 && (
                <span className="absolute -top-1.5 -left-1.5 min-w-[20px] h-5 px-1 rounded-full bg-rose-500 border border-white text-[10px] font-black text-white flex items-center justify-center tabular-nums">
                  {toFa(t.badge)}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {errorMsg && (
        <div className="mb-3 rounded-2xl border-2 border-rose-300/60 bg-rose-950/75 p-3 text-xs font-bold text-rose-100">
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div className="mb-3 rounded-2xl border-2 border-emerald-300/60 bg-emerald-950/75 p-3 text-xs font-bold text-emerald-100">
          {successMsg}
        </div>
      )}

      {/* --- TAB 1: SUPPORT INBOX (Preserved 100%) --- */}
      {activeTab === 'support' && (
        <div>
          <div
            className={`rounded-2xl border-2 p-3 mb-3.5 flex items-center gap-2.5 text-xs font-bold ${
              emailConfigured
                ? 'border-emerald-300/50 bg-emerald-950/65 text-emerald-100'
                : 'border-amber-300/50 bg-amber-950/65 text-amber-100'
            }`}
          >
            {emailConfigured ? (
              <>
                <Mail className="h-5 w-5 text-emerald-300 shrink-0" />
                <span>
                  سرویس ایمیل فعال است ({emailProvider.toUpperCase()}). گزارش‌ها اینجا و در ایمیل پشتیبانی ثبت می‌شوند.
                </span>
              </>
            ) : (
              <>
                <MailWarning className="h-5 w-5 text-amber-300 shrink-0" />
                <span>
                  گزارش‌ها و پاسخ‌ها در Firebase ذخیره و برای کاربران نمایش داده می‌شوند. برای ارسال ایمیل بیرونی، متغیرهای SMTP یا Resend را تنظیم کنید.
                </span>
              </>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5 mb-4">
            {[
              { id: 'all' as const, label: `همه (${toFa(reports.length)})` },
              { id: 'new' as const, label: `جدید (${toFa(newSupportCount)})` },
              { id: 'in_progress' as const, label: 'در حال بررسی' },
              { id: 'resolved' as const, label: 'پاسخ داده شد' },
              { id: 'archived' as const, label: 'بایگانی' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`min-h-[38px] rounded-xl px-3 text-xs font-extrabold border-2 transition-colors ${
                  filter === f.id
                    ? 'bg-cyan-400 border-cyan-100 text-indigo-950'
                    : 'bg-indigo-950/75 border-violet-300/30 text-indigo-100'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {visibleReports.length === 0 ? (
            <div className="glass-stage rounded-3xl p-8 text-center">
              <CheckCircle2 className="h-12 w-12 text-cyan-300/70 mx-auto mb-2" />
              <div className="text-base font-black text-white">هیچ گزارشی در این بخش نیست</div>
            </div>
          ) : (
            <div className="space-y-3">
              {visibleReports.map((r) => {
                const st = STATUS_LABELS[r.status] ?? STATUS_LABELS.new;
                const busy = savingId === r.id;
                const isOpen = expandedId === r.id;
                const hasReply = Boolean(r.ownerReply && r.ownerReply.trim());

                return (
                  <article key={r.id} className="glass-stage rounded-3xl overflow-hidden">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setExpandedId(isOpen ? null : r.id);
                        setErrorMsg('');
                        setSuccessMsg('');
                      }}
                      className="w-full p-4 text-right flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-sm sm:text-base font-black text-white truncate">
                          {r.subject}
                        </div>
                        <div className="text-[11px] font-bold text-cyan-200 mt-0.5 flex items-center gap-1.5 flex-wrap">
                          <span>{r.category}</span>
                          <span>·</span>
                          <span>{r.playerName}</span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Clock className="h-3 w-3" />
                            {formatPersianDate(r.createdAt)}
                          </span>
                        </div>
                        {r.senderEmail && (
                          <div className="text-[11px] text-indigo-200/85 mt-0.5 truncate" dir="ltr">
                            {r.senderEmail}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className={`rounded-xl border px-2.5 py-1 text-[11px] font-black ${st.cls}`}>
                          {st.label}
                        </span>
                        {isOpen ? (
                          <ChevronUp className="h-4 w-4 text-cyan-200" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-cyan-200" />
                        )}
                      </div>
                    </button>

                    {isOpen && (
                      <div className="px-4 pb-4 pt-3 border-t border-white/10 space-y-3">
                        <p className="rounded-2xl bg-indigo-950/80 border border-violet-300/25 p-3 text-xs sm:text-sm text-indigo-100 leading-relaxed whitespace-pre-wrap">
                          {r.message}
                        </p>

                        <div className="flex items-center justify-between text-[11px] font-bold text-indigo-200/85 flex-wrap gap-1">
                          <span dir="ltr">{r.id}</span>
                          <span>
                            منبع: {r.source === 'server' ? 'سرور (مهمان/قدیمی)' : 'Firebase (همگام)'}
                          </span>
                        </div>

                        {hasReply && (
                          <div className="rounded-2xl bg-sky-950/75 border border-sky-300/50 p-3 space-y-1">
                            <div className="flex items-center justify-between gap-2 text-[11px] font-black text-sky-200">
                              <span>آخرین پاسخ ارسال‌شده</span>
                              {r.repliedAt && (
                                <span className="tabular-nums">{formatPersianDate(r.repliedAt)}</span>
                              )}
                            </div>
                            <p className="text-xs text-white leading-relaxed whitespace-pre-wrap">
                              {r.ownerReply}
                            </p>
                          </div>
                        )}

                        <div className="rounded-2xl bg-indigo-950/65 border border-cyan-300/35 p-3 space-y-2.5">
                          <label className="flex items-center gap-1.5 text-xs font-black text-cyan-200">
                            <MessageSquareReply className="h-4 w-4" />
                            <span>پاسخ مالک به کاربر</span>
                          </label>
                          <textarea
                            rows={3}
                            maxLength={2000}
                            value={replyDrafts[r.id] ?? ''}
                            onChange={(e) => setReplyDrafts((d) => ({ ...d, [r.id]: e.target.value }))}
                            placeholder="پاسخ خود را برای کاربر بنویس..."
                            className="w-full rounded-xl border border-cyan-300/35 bg-indigo-950/90 p-2.5 text-xs sm:text-sm font-bold text-white placeholder:text-indigo-300/50 focus:border-cyan-300 focus:outline-none resize-none"
                          />
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleSendReply(r)}
                            className="btn-3d btn-3d-gold flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl text-xs sm:text-sm font-black disabled:opacity-60"
                          >
                            <Send className="h-4 w-4" />
                            <span>
                              {busy ? 'در حال ارسال...' : hasReply ? 'به‌روزرسانی و ارسال مجدد پاسخ' : 'ارسال پاسخ به کاربر'}
                            </span>
                          </button>
                        </div>

                        <textarea
                          rows={2}
                          maxLength={1000}
                          value={noteDrafts[r.id] ?? ''}
                          onChange={(e) => setNoteDrafts((d) => ({ ...d, [r.id]: e.target.value }))}
                          placeholder="یادداشت داخلی مالک (فقط برای شما)..."
                          className="w-full rounded-xl border border-violet-300/30 bg-indigo-950/85 p-2.5 text-xs font-bold text-white placeholder:text-indigo-300/50 focus:border-cyan-300 focus:outline-none resize-none"
                        />

                        <div className="flex flex-wrap items-center gap-2">
                          {(['new', 'in_progress', 'resolved', 'archived'] as SupportReportStatus[]).map((sKey) => (
                            <button
                              key={sKey}
                              type="button"
                              disabled={busy}
                              onClick={() => void handleSaveStatus(r, sKey)}
                              className={`btn-3d min-h-[38px] rounded-xl px-3 text-[11px] font-black ${
                                r.status === sKey ? 'btn-3d-cyan' : 'btn-3d-purple'
                              }`}
                            >
                              {STATUS_LABELS[sKey].label}
                            </button>
                          ))}

                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setDeleteTarget(r)}
                            aria-label="حذف گزارش"
                            className="btn-3d btn-3d-red mr-auto flex h-[38px] w-[38px] items-center justify-center rounded-xl"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* --- TAB 2: VIP SUBSCRIPTIONS & REQUESTS --- */}
      {activeTab === 'vip' && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-2xl border border-amber-300/40 bg-neutral-950/80 p-3 text-center">
              <div className="text-xl font-black text-amber-300 tabular-nums">{toFa(activeSubCount)}</div>
              <div className="text-[10px] font-bold text-purple-200">VIP فعال</div>
            </div>
            <div className="rounded-2xl border border-rose-300/40 bg-neutral-950/80 p-3 text-center">
              <div className="text-xl font-black text-rose-300 tabular-nums">{toFa(pendingVipCount)}</div>
              <div className="text-[10px] font-bold text-purple-200">در انتظار بررسی</div>
            </div>
            <div className="rounded-2xl border border-purple-300/40 bg-neutral-950/80 p-3 text-center">
              <div className="text-xl font-black text-purple-200 tabular-nums">
                {formatFaNumber(configDraft.vipPriceToman)}
              </div>
              <div className="text-[10px] font-bold text-purple-200">تعرفه (تومان)</div>
            </div>
          </div>

          {/* Pending Requests Queue */}
          <section className="rounded-3xl border-2 border-amber-300/50 bg-neutral-950/85 p-4 space-y-3">
            <h3 className="text-sm sm:text-base font-black text-amber-200 flex items-center gap-2">
              <Crown className="h-5 w-5 text-amber-300" />
              <span>درخواست‌های خرید و تأیید پرداخت VIP</span>
            </h3>

            {vipRequests.length === 0 ? (
              <p className="text-xs text-purple-200/75 text-center py-3">
                هنوز هیچ درخواست خرید VIP ثبت نشده است.
              </p>
            ) : (
              <div className="space-y-3">
                {vipRequests.map((req) => {
                  const busy = savingId === req.id;
                  return (
                    <div
                      key={req.id}
                      className="rounded-2xl border border-purple-300/30 bg-purple-950/40 p-3.5 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-black text-white">{req.playerName}</div>
                          <div className="text-[11px] text-amber-200 font-bold mt-0.5">
                            کد پیگیری: <span dir="ltr">{req.trackingCode}</span> · {formatFaNumber(req.amountToman)} تومان
                          </div>
                          {req.userEmail && (
                            <div className="text-[11px] text-purple-200/80" dir="ltr">
                              {req.userEmail}
                            </div>
                          )}
                          <div className="text-[10px] text-purple-300/75 mt-0.5" dir="ltr">
                            UID: {req.ownerId}
                          </div>
                        </div>

                        <span
                          className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-black border ${
                            req.status === 'approved'
                              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50'
                              : req.status === 'rejected'
                                ? 'bg-rose-500/20 text-rose-300 border-rose-400/50'
                                : 'bg-amber-500/20 text-amber-200 border-amber-400/50'
                          }`}
                        >
                          {req.status === 'approved'
                            ? 'تأیید شده'
                            : req.status === 'rejected'
                              ? 'رد شده'
                              : 'در انتظار'}
                        </span>
                      </div>

                      {req.note && (
                        <p className="rounded-xl bg-neutral-900/70 p-2 text-xs text-indigo-100">
                          {req.note}
                        </p>
                      )}

                      {req.status === 'pending' && (
                        <div className="space-y-2 pt-1">
                          <input
                            type="text"
                            value={vipResponseDrafts[req.id] ?? ''}
                            onChange={(e) =>
                              setVipResponseDrafts((prev) => ({ ...prev, [req.id]: e.target.value }))
                            }
                            maxLength={600}
                            placeholder="پاسخ به کاربر (اختیاری)..."
                            className="w-full rounded-xl border border-purple-300/30 bg-neutral-900/90 px-3 py-2 text-xs text-white focus:border-amber-300 focus:outline-none"
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleReviewVipRequest(req, 'approved')}
                              className="btn-3d btn-3d-green min-h-[42px] rounded-xl text-xs font-black flex items-center justify-center gap-1"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                              <span>تأیید و فعال‌سازی</span>
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleReviewVipRequest(req, 'rejected')}
                              className="btn-3d btn-3d-red min-h-[42px] rounded-xl text-xs font-black flex items-center justify-center gap-1"
                            >
                              <XCircle className="h-4 w-4" />
                              <span>رد درخواست</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Manual Grant VIP Form */}
          <form
            onSubmit={handleGrantManualVip}
            className="rounded-3xl border-2 border-purple-400/45 bg-neutral-950/85 p-4 space-y-3"
          >
            <h3 className="text-sm sm:text-base font-black text-amber-200">
              اعطای دستی یا تمدید اشتراک VIP
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={grantUid}
                onChange={(e) => setGrantUid(e.target.value)}
                placeholder="شناسه کاربر (UID)"
                dir="ltr"
                className="rounded-xl border border-purple-300/35 bg-neutral-900 px-3 py-2.5 text-xs text-white focus:border-amber-300 focus:outline-none"
              />
              <input
                type="text"
                value={grantName}
                onChange={(e) => setGrantName(e.target.value)}
                placeholder="نام نمایشی (اختیاری)"
                className="rounded-xl border border-purple-300/35 bg-neutral-900 px-3 py-2.5 text-xs text-white focus:border-amber-300 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-xs font-bold text-amber-100">
                <span>مدت (روز):</span>
                <input
                  type="number"
                  min={1}
                  max={3650}
                  disabled={grantPermanent}
                  value={grantDays}
                  onChange={(e) => setGrantDays(Number(e.target.value) || 30)}
                  className="w-20 rounded-xl border border-amber-300/40 bg-neutral-900 px-2.5 py-1.5 text-xs text-white text-center disabled:opacity-40"
                />
              </label>

              <label className="flex items-center gap-2 text-xs font-bold text-purple-100 cursor-pointer">
                <input
                  type="checkbox"
                  checked={grantPermanent}
                  onChange={(e) => setGrantPermanent(e.target.checked)}
                  className="accent-amber-400 h-4 w-4"
                />
                <span>دائمی (بدون انقضا)</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={grantBusy}
              className="btn-3d btn-3d-gold min-h-[44px] w-full rounded-2xl text-xs sm:text-sm font-black disabled:opacity-60"
            >
              {grantBusy ? 'در حال فعال‌سازی...' : 'فعال‌سازی اشتراک VIP'}
            </button>
          </form>

          {/* Existing Subscriptions List */}
          <section className="glass-stage rounded-3xl p-4 space-y-2.5">
            <h3 className="text-sm font-black text-white">
              فهرست اشتراک‌های ثبت‌شده ({toFa(subscriptions.length)})
            </h3>
            {subscriptions.length === 0 ? (
              <p className="text-xs text-indigo-200/75 text-center py-3">
                هنوز اشتراک VIP برای کاربری ثبت نشده است.
              </p>
            ) : (
              <div className="space-y-2">
                {subscriptions.map((sub) => {
                  const st = getEffectiveSubscriptionStatus(sub, false);
                  return (
                    <div
                      key={sub.userId}
                      className="rounded-2xl border border-white/15 bg-indigo-950/75 p-3 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-black text-white truncate">
                            {sub.playerName || 'بازیکن'}
                          </span>
                          {st === 'active' && <VipBadge size="xs" />}
                        </div>
                        <div className="text-[10px] text-cyan-200 truncate" dir="ltr">
                          {sub.userId}
                        </div>
                        <div className="text-[11px] font-bold text-indigo-200 mt-0.5">
                          وضعیت:{' '}
                          <span
                            className={
                              st === 'active' ? 'text-emerald-300' : 'text-rose-300'
                            }
                          >
                            {st === 'active'
                              ? sub.isPermanent
                                ? 'فعال (دائمی)'
                                : `فعال تا ${formatPersianDate(sub.expiresAt || '')}`
                              : st === 'revoked'
                                ? 'لغو شده'
                                : 'منقضی شده'}
                          </span>
                        </div>
                      </div>

                      {st === 'active' && (
                        <button
                          type="button"
                          disabled={savingId === sub.userId}
                          onClick={() => void handleRevokeVip(sub.userId)}
                          className="btn-3d btn-3d-red shrink-0 min-h-[36px] rounded-xl px-3 text-[11px] font-black"
                        >
                          لغو
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* --- TAB 3: USERS OVERVIEW --- */}
      {activeTab === 'users' && (
        <section className="glass-stage rounded-3xl p-4 space-y-3">
          <h3 className="text-sm sm:text-base font-black text-amber-200">
            بازیکنان ثبت‌شده در جدول ابری ({toFa(players.length)})
          </h3>
          {players.length === 0 ? (
            <p className="text-xs text-indigo-200/80 text-center py-6">
              هنوز بازیکنی در جدول ابری ثبت نشده است.
            </p>
          ) : (
            <div className="space-y-2">
              {players.map((p) => {
                const sub = subByUid.get(p.playerId);
                const vipOn =
                  Boolean(p.isVerifiedOwner) ||
                  Boolean(p.isVip) ||
                  getEffectiveSubscriptionStatus(sub, false) === 'active';
                return (
                  <div
                    key={p.playerId}
                    className="rounded-2xl border border-white/15 bg-indigo-950/75 p-3 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm font-black text-white truncate">
                          {p.playerName}
                        </span>
                        {p.isVerifiedOwner && (
                          <>
                            <OwnerBadge size="xs" />
                            <VerifiedBadge size="xs" />
                          </>
                        )}
                        {!p.isVerifiedOwner && vipOn && <VipBadge size="xs" />}
                      </div>
                      <div className="text-[11px] text-indigo-200 mt-0.5 tabular-nums">
                        سطح {toFa(p.level)} · امتیاز {formatFaNumber(p.score)} · دقت {toFa(p.accuracy)}٪
                      </div>
                    </div>

                    {!p.isVerifiedOwner && (
                      <button
                        type="button"
                        onClick={() => {
                          setGrantUid(p.playerId);
                          setGrantName(p.playerName);
                          setActiveTab('vip');
                          soundEngine.playClick();
                        }}
                        className="btn-3d btn-3d-gold shrink-0 min-h-[36px] rounded-xl px-3 text-[11px] font-black"
                      >
                        مدیریت VIP
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* --- TAB 4: GLOBAL GAME SETTINGS & COIN PACK PRICING --- */}
      {activeTab === 'settings' && (
        <div className="space-y-4">
          <form onSubmit={handleSaveConfig} className="glass-stage rounded-3xl p-4 sm:p-5 space-y-3.5">
            <h3 className="text-sm sm:text-base font-black text-amber-200">
              تنظیمات عمومی بازی و قیمت بسته‌های سکه
            </h3>

            <div>
              <label className="block text-xs font-bold text-indigo-100 mb-1">
                اعلان عمومی صفحه اصلی (اختیاری)
              </label>
              <input
                type="text"
                maxLength={240}
                value={configDraft.announcementText}
                onChange={(e) =>
                  setConfigDraft((c) => ({ ...c, announcementText: e.target.value }))
                }
                placeholder="مثلاً: مسابقه ویژه آخر هفته شروع شد!"
                className="w-full rounded-2xl border border-violet-300/35 bg-indigo-950/85 px-3.5 py-2.5 text-sm text-white focus:border-cyan-300 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-indigo-100 mb-1">
                  قیمت نمایشی VIP (تومان)
                </label>
                <input
                  type="number"
                  min={0}
                  max={10000000}
                  value={configDraft.vipPriceToman}
                  onChange={(e) =>
                    setConfigDraft((c) => ({
                      ...c,
                      vipPriceToman: Number(e.target.value) || 0,
                    }))
                  }
                  className="w-full rounded-2xl border border-amber-300/40 bg-indigo-950/85 px-3.5 py-2.5 text-sm text-white tabular-nums focus:border-amber-300 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-indigo-100 mb-1">
                  مدت اشتراک (روز)
                </label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={configDraft.vipMonthlyDays}
                  onChange={(e) =>
                    setConfigDraft((c) => ({
                      ...c,
                      vipMonthlyDays: Number(e.target.value) || 30,
                    }))
                  }
                  className="w-full rounded-2xl border border-amber-300/40 bg-indigo-950/85 px-3.5 py-2.5 text-sm text-white tabular-nums focus:border-amber-300 focus:outline-none"
                />
              </div>
            </div>

            {/* Coin Pack Pricing (blank = unset, no fake prices) */}
            <div className="rounded-2xl border border-amber-300/35 bg-indigo-950/60 p-3.5 space-y-2.5">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-black text-amber-200">
                <Coins className="h-4 w-4" />
                <span>قیمت‌گذاری بسته‌های سکه (تومان)</span>
              </div>
              <p className="text-[11px] text-indigo-200/85 leading-relaxed">
                اگر فیلد قیمتی را خالی بگذاری، در فروشگاه عبارت «قیمت هنوز تعیین نشده» نمایش داده می‌شود و هیچ قیمت ساختگی نشان داده نخواهد شد.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {COIN_PACKS.map((pack) => {
                  const val = configDraft.coinPackPrices?.[pack.id] ?? '';
                  return (
                    <div key={pack.id}>
                      <label className="block text-[11px] font-bold text-indigo-100 mb-1">
                        {pack.title} ({formatFaNumber(pack.coins)} سکه)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={100000000}
                        value={val === null ? '' : val}
                        onChange={(e) => updatePackPrice(pack.id, e.target.value)}
                        placeholder="خالی = تعیین‌نشده"
                        className="w-full rounded-xl border border-amber-300/35 bg-indigo-950/90 px-3 py-2 text-sm text-white tabular-nums placeholder:text-indigo-300/45 focus:border-amber-300 focus:outline-none"
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-indigo-100 mb-1">
                پیام تعمیرات / نگهداری (اختیاری)
              </label>
              <input
                type="text"
                maxLength={240}
                value={configDraft.maintenanceNotice}
                onChange={(e) =>
                  setConfigDraft((c) => ({ ...c, maintenanceNotice: e.target.value }))
                }
                placeholder="در صورت نیاز پیام کوتاه وضعیت سرور را بنویس..."
                className="w-full rounded-2xl border border-violet-300/35 bg-indigo-950/85 px-3.5 py-2.5 text-sm text-white focus:border-cyan-300 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={savingConfig}
              className="btn-3d btn-3d-gold min-h-[48px] w-full rounded-2xl text-sm font-black disabled:opacity-60"
            >
              {savingConfig ? 'در حال ذخیره...' : 'ذخیره و انتشار تنظیمات و قیمت‌ها'}
            </button>
          </form>

          {/* Owner Free Custom Coin Grant */}
          <form
            onSubmit={handleOwnerGrantCustomCoins}
            className="glass-stage rounded-3xl p-4 sm:p-5 space-y-3 border border-amber-300/50"
          >
            <div className="flex items-center gap-2 text-sm font-black text-amber-200">
              <Crown className="h-4 w-4" />
              <span>دریافت رایگان سکه برای مالک (هر مقدار دلخواه)</span>
            </div>
            <p className="text-[11px] text-indigo-200/85 leading-relaxed">
              حساب مالک به‌صورت پیش‌فرض دارای سکه نامحدود (∞) است. با این بخش می‌توانی هر مقدار سکه را رایگان و با ثبت رسید رسمی در تاریخچه به حساب خودت اضافه کنی.
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="number"
                min={1}
                max={1000000}
                value={ownerGrantCoins}
                onChange={(e) => setOwnerGrantCoins(Number(e.target.value) || 0)}
                className="flex-1 rounded-2xl border border-amber-300/45 bg-indigo-950/90 px-3.5 py-2.5 text-sm font-bold text-white tabular-nums focus:border-amber-300 focus:outline-none"
              />
              <button
                type="submit"
                disabled={ownerGrantBusy}
                className="btn-3d btn-3d-gold min-h-[46px] rounded-2xl px-5 text-sm font-black disabled:opacity-60 shrink-0"
              >
                {ownerGrantBusy ? 'در حال ثبت...' : 'افزودن رایگان سکه'}
              </button>
            </div>
          </form>

          {/* All Coin Transactions Audit List */}
          <section className="glass-stage rounded-3xl p-4 sm:p-5 space-y-3">
            <h3 className="text-sm font-black text-cyan-200 flex items-center gap-2">
              <History className="h-4 w-4" />
              <span>تاریخچه تمام تراکنش‌های سکه ({toFa(coinTransactions.length)})</span>
            </h3>
            {coinTransactions.length === 0 ? (
              <p className="text-xs text-indigo-200/80 text-center py-4">
                هنوز هیچ تراکنش سکه‌ای ثبت نشده است.
              </p>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto pl-1">
                {coinTransactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="rounded-2xl border border-white/15 bg-indigo-950/80 p-3 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-black text-white flex items-center gap-1.5 flex-wrap">
                        <span>{tx.playerName || 'بازیکن'}</span>
                        <span className="text-indigo-200/85 font-bold">· {tx.packTitle}</span>
                      </div>
                      <div className="text-[11px] text-indigo-200/80 tabular-nums mt-0.5 truncate">
                        {tx.id} · {tx.status === 'verified' ? 'تأییدشده' : tx.status === 'owner_grant' ? 'اعطای مالک' : tx.status === 'pending' ? 'در انتظار' : 'ناموفق'} · {formatPersianDate(tx.createdAt)}
                      </div>
                    </div>
                    <div className="text-left shrink-0 tabular-nums">
                      <div className="font-black text-amber-300">+{formatFaNumber(tx.coins)} سکه</div>
                      <div className="text-[10px] text-indigo-200">
                        {tx.amountToman === 0 ? 'رایگان' : `${formatFaNumber(tx.amountToman)} تومان`}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* --- TAB 5: MODERATION (Community Questions, Question Reports, User Bans) --- */}
      {activeTab === 'moderation' && (
        <div className="space-y-4">
          {/* Submitted Questions */}
          <section className="glass-stage rounded-3xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-black text-amber-200 flex items-center gap-1.5">
                <Sparkles className="h-4 w-4" />
                <span>سؤالات ارسالی کاربران ({toFa(qSubmissions.length)})</span>
              </h3>
            </div>
            {qSubmissions.length === 0 ? (
              <p className="text-xs text-violet-200/80 text-center py-3">هنوز سؤالی ارسال نشده است.</p>
            ) : (
              <div className="space-y-2.5">
                {qSubmissions.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-2xl border border-white/15 bg-indigo-950/75 p-3 space-y-2 text-right"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-cyan-200">
                      <span>{s.authorName} · {s.category} · {s.difficulty}</span>
                      <span
                        className={`rounded-lg px-2 py-0.5 text-[10px] font-black ${
                          s.status === 'approved'
                            ? 'bg-emerald-500/25 text-emerald-200'
                            : s.status === 'rejected'
                              ? 'bg-rose-500/25 text-rose-200'
                              : 'bg-amber-500/25 text-amber-200'
                        }`}
                      >
                        {s.status === 'approved' ? 'تأییدشده' : s.status === 'rejected' ? 'ردشده' : 'در انتظار'}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm font-black text-white">{s.question}</p>
                    <div className="grid grid-cols-2 gap-1 text-[11px]">
                      {s.options.map((o, idx) => (
                        <div
                          key={idx}
                          className={`rounded-lg px-2 py-1 ${
                            idx === s.correctIndex
                              ? 'bg-emerald-500/25 border border-emerald-300/40 text-emerald-100 font-black'
                              : 'bg-indigo-900/60 text-violet-100/80'
                          }`}
                        >
                          {o}
                        </div>
                      ))}
                    </div>
                    {s.status === 'pending' && (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={modBusy === s.id}
                          onClick={async () => {
                            setModBusy(s.id);
                            try {
                              await reviewOwnerQuestionSubmission(s.id, 'approve');
                              setQSubmissions((prev) =>
                                prev.map((x) => (x.id === s.id ? { ...x, status: 'approved' } : x)),
                              );
                              setSuccessMsg('سؤال تأیید و به بانک زنده بازی اضافه شد.');
                            } catch (err) {
                              setErrorMsg(err instanceof Error ? err.message : 'خطا در تأیید سؤال.');
                            } finally {
                              setModBusy(null);
                            }
                          }}
                          className="btn-3d btn-3d-green flex-1 rounded-xl py-2 text-xs font-black"
                        >
                          تأیید و انتشار
                        </button>
                        <button
                          type="button"
                          disabled={modBusy === s.id}
                          onClick={async () => {
                            setModBusy(s.id);
                            try {
                              await reviewOwnerQuestionSubmission(s.id, 'reject', 'عدم تطابق با معیارهای کیفیت');
                              setQSubmissions((prev) =>
                                prev.map((x) => (x.id === s.id ? { ...x, status: 'rejected' } : x)),
                              );
                            } finally {
                              setModBusy(null);
                            }
                          }}
                          className="btn-3d btn-3d-red flex-1 rounded-xl py-2 text-xs font-black"
                        >
                          رد کردن
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Question Error Reports */}
          <section className="glass-stage rounded-3xl p-4 space-y-3">
            <h3 className="text-sm font-black text-rose-200 flex items-center gap-1.5">
              <Flag className="h-4 w-4" />
              <span>گزارش‌های خطای سؤال ({toFa(qReports.length)})</span>
            </h3>
            {qReports.length === 0 ? (
              <p className="text-xs text-violet-200/80 text-center py-3">گزارش خطایی ثبت نشده است.</p>
            ) : (
              <div className="space-y-2">
                {qReports.map((rep) => (
                  <div
                    key={rep.id}
                    className="rounded-2xl border border-rose-300/25 bg-indigo-950/75 p-3 space-y-1.5 text-right"
                  >
                    <div className="flex items-center justify-between text-[11px] font-bold text-rose-200">
                      <span>{rep.reporterName} · {rep.questionId}</span>
                      <span>{rep.status === 'open' ? 'باز' : rep.status === 'resolved' ? 'بررسی شد' : 'رد شد'}</span>
                    </div>
                    <p className="text-xs font-bold text-white">{rep.questionText}</p>
                    <p className="text-[11px] text-amber-200">علت: {rep.reason}</p>
                    {rep.status === 'open' && (
                      <div className="flex gap-2 pt-1">
                        <button
                          type="button"
                          disabled={modBusy === rep.id}
                          onClick={async () => {
                            setModBusy(rep.id);
                            try {
                              await resolveOwnerQuestionReport(rep.id, 'resolve');
                              setQReports((prev) =>
                                prev.map((x) => (x.id === rep.id ? { ...x, status: 'resolved' } : x)),
                              );
                            } finally {
                              setModBusy(null);
                            }
                          }}
                          className="btn-3d btn-3d-green flex-1 rounded-xl py-1.5 text-xs font-black"
                        >
                          حل شد
                        </button>
                        <button
                          type="button"
                          disabled={modBusy === rep.id}
                          onClick={async () => {
                            setModBusy(rep.id);
                            try {
                              await resolveOwnerQuestionReport(rep.id, 'dismiss');
                              setQReports((prev) =>
                                prev.map((x) => (x.id === rep.id ? { ...x, status: 'dismissed' } : x)),
                              );
                            } finally {
                              setModBusy(null);
                            }
                          }}
                          className="btn-3d btn-3d-purple flex-1 rounded-xl py-1.5 text-xs font-black"
                        >
                          رد گزارش
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Banned Accounts Management */}
          <section className="glass-stage rounded-3xl p-4 space-y-3">
            <h3 className="text-sm font-black text-rose-300 flex items-center gap-1.5">
              <Ban className="h-4 w-4" />
              <span>مسدودسازی حساب‌های متخلف ({toFa(bans.length)})</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={banUid}
                onChange={(e) => setBanUid(e.target.value)}
                placeholder="شناسه کاربر (UID)"
                className="rounded-xl border border-rose-300/35 bg-indigo-950/85 px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                value={banName}
                onChange={(e) => setBanName(e.target.value)}
                placeholder="نام کاربر"
                className="rounded-xl border border-white/20 bg-indigo-950/85 px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                value={banReason}
                onChange={(e) => setBanReason(e.target.value)}
                placeholder="دلیل مسدودسازی"
                className="rounded-xl border border-white/20 bg-indigo-950/85 px-3 py-2 text-xs text-white"
              />
            </div>
            <button
              type="button"
              disabled={!banUid.trim() || modBusy === 'ban'}
              onClick={async () => {
                setModBusy('ban');
                try {
                  await banUserAsOwner(banUid.trim(), banName.trim() || 'کاربر', banReason.trim() || 'تخلف');
                  setBanUid('');
                  setBanName('');
                  setBanReason('');
                  setBans(await fetchOwnerBans());
                  setSuccessMsg('کاربر مسدود شد.');
                } catch (err) {
                  setErrorMsg(err instanceof Error ? err.message : 'مسدودسازی ناموفق بود.');
                } finally {
                  setModBusy(null);
                }
              }}
              className="btn-3d btn-3d-red w-full rounded-xl py-2 text-xs font-black disabled:opacity-50"
            >
              مسدود کردن حساب
            </button>

            {bans.length > 0 && (
              <div className="space-y-1.5">
                {bans.map((b) => (
                  <div
                    key={b.userId}
                    className="flex items-center justify-between gap-2 rounded-xl border border-rose-300/30 bg-rose-950/40 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-black text-white truncate">{b.playerName} ({b.userId})</div>
                      <div className="text-[10px] text-rose-200">{b.reason}</div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await unbanUserAsOwner(b.userId);
                        setBans((prev) => prev.filter((x) => x.userId !== b.userId));
                      }}
                      className="btn-3d btn-3d-green rounded-lg px-2.5 py-1 text-[10px] font-black shrink-0"
                    >
                      رفع مسدودیت
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="حذف این گزارش؟"
        message="این پیام و پاسخ آن برای همیشه حذف می‌شوند."
        confirmLabel="بله، حذف شود"
        onConfirm={() => void handleDeleteConfirm()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
