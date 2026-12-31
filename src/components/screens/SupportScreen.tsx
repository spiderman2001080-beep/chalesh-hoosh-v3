import { FormEvent, useCallback, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowRight,
  Bug,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Headphones,
  Inbox,
  Lightbulb,
  Mail,
  MessageSquare,
  RefreshCw,
  Send,
  ShieldCheck,
} from 'lucide-react';
import {
  fetchMySupportReports,
  markSupportReplyRead,
  submitSupportReport,
  submitSupportTicket,
} from '../../lib/firebase';
import {
  EquippedCosmetics,
  QuizzyMood,
  SupportReportItem,
  SupportReportStatus,
} from '../../types/game';
import { soundEngine } from '../../utils/audio';
import { formatPersianDate, toFa } from '../../utils/persian';
import { QuizzyMascot } from '../QuizzyMascot';
import { VerifiedBadge } from '../VerifiedBadge';
import { useI18n } from '../../i18n/I18nContext';

interface SupportScreenProps {
  user: User | null;
  playerName: string;
  equipped: EquippedCosmetics;
  unreadRepliesCount?: number;
  onRepliesChanged?: (unreadCount: number) => void;
  onOpenAuth: () => void;
  onBack: () => void;
}

const SUPPORT_CATEGORIES = [
  { id: 'bug', label: 'گزارش خطا', Icon: Bug },
  { id: 'suggestion', label: 'پیشنهاد و ایده', Icon: Lightbulb },
  { id: 'feedback', label: 'انتقاد و بازخورد', Icon: MessageSquare },
  { id: 'account', label: 'مشکل حساب کاربری', Icon: ShieldCheck },
  { id: 'general', label: 'پیام عمومی', Icon: Headphones },
];

const STATUS_BADGES: Record<SupportReportStatus, { label: string; cls: string }> = {
  new: { label: 'جدید', cls: 'bg-amber-400/20 text-amber-200 border-amber-300/60' },
  in_progress: { label: 'در حال بررسی', cls: 'bg-cyan-400/20 text-cyan-200 border-cyan-300/60' },
  resolved: { label: 'پاسخ داده شد', cls: 'bg-emerald-400/20 text-emerald-200 border-emerald-300/60' },
  archived: { label: 'بایگانی', cls: 'bg-slate-400/20 text-slate-200 border-slate-300/45' },
};

export function SupportScreen({
  user,
  playerName,
  equipped,
  unreadRepliesCount = 0,
  onRepliesChanged,
  onOpenAuth,
  onBack,
}: SupportScreenProps) {
  const { ui } = useI18n();
  const [tab, setTab] = useState<'send' | 'inbox'>(unreadRepliesCount > 0 ? 'inbox' : 'send');
  const [category, setCategory] = useState(SUPPORT_CATEGORIES[0].label);
  const [subject, setSubject] = useState('');
  const [senderEmail, setSenderEmail] = useState(user?.email ?? '');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [mood, setMood] = useState<QuizzyMood>('happy');
  const [result, setResult] = useState<{
    type: 'sent' | 'saved_only' | 'error';
    text: string;
    ticketId?: string;
    detail?: string;
  } | null>(null);

  const [myReports, setMyReports] = useState<SupportReportItem[]>([]);
  const [loadingInbox, setLoadingInbox] = useState(false);
  const [inboxError, setInboxError] = useState('');
  const [openReportId, setOpenReportId] = useState<string | null>(null);

  const countUnread = (items: SupportReportItem[]) =>
    items.filter((r) => Boolean(r.ownerReply && r.ownerReply.trim()) && r.userReadReply === false).length;

  const loadMyReports = useCallback(async () => {
    if (!user) {
      setMyReports([]);
      return;
    }
    setLoadingInbox(true);
    setInboxError('');
    try {
      const items = await fetchMySupportReports(user.uid);
      setMyReports(items);
      onRepliesChanged?.(countUnread(items));
    } catch {
      setInboxError('دریافت گزارش‌های شما انجام نشد. اتصال اینترنت را بررسی کن.');
    } finally {
      setLoadingInbox(false);
    }
  }, [user, onRepliesChanged]);

  useEffect(() => {
    void loadMyReports();
  }, [loadMyReports]);

  const handleToggleReport = async (report: SupportReportItem) => {
    soundEngine.playClick();
    const opening = openReportId !== report.id;
    setOpenReportId(opening ? report.id : null);

    if (opening && report.ownerReply?.trim() && report.userReadReply === false) {
      try {
        await markSupportReplyRead(report.id);
        setMyReports((prev) => {
          const next = prev.map((r) =>
            r.id === report.id ? { ...r, userReadReply: true } : r,
          );
          onRepliesChanged?.(countUnread(next));
          return next;
        });
      } catch {
        // Non-blocking read receipt
      }
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    soundEngine.playClick();
    setResult(null);

    if (subject.trim().length < 2) {
      setMood('surprised');
      setResult({ type: 'error', text: 'لطفاً موضوع پیام را وارد کن.' });
      return;
    }
    if (message.trim().length < 5) {
      setMood('surprised');
      setResult({ type: 'error', text: 'متن پیام باید حداقل ۵ کاراکتر باشد.' });
      return;
    }

    setSubmitting(true);
    const sharedReportId = `SUP-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const cleanEmail = user?.email || senderEmail.trim();
    const cleanSubject = subject.trim();
    const cleanMessage = message.trim();

    try {
      let savedInFirestore = false;
      if (user) {
        await submitSupportReport(
          user.uid,
          playerName,
          `${category}: ${cleanSubject}`,
          cleanMessage,
          {
            reportId: sharedReportId,
            category,
            subject: cleanSubject,
            senderEmail: cleanEmail,
          },
        );
        savedInFirestore = true;
      }

      let apiRes: Awaited<ReturnType<typeof submitSupportTicket>> | null = null;
      try {
        apiRes = await submitSupportTicket({
          reportId: sharedReportId,
          category,
          subject: cleanSubject,
          message: cleanMessage,
          playerName,
          senderEmail: cleanEmail,
        });
      } catch (err) {
        if (!savedInFirestore) throw err;
      }

      if (apiRes?.emailSent) {
        soundEngine.playVictory();
        setMood('laugh');
        setResult({
          type: 'sent',
          ticketId: sharedReportId,
          text: 'پیامت در سیستم پشتیبانی ثبت شد و ایمیل آن نیز برای مالک ارسال گردید.',
        });
      } else {
        soundEngine.playCoin();
        setMood('happy');
        setResult({
          type: 'saved_only',
          ticketId: sharedReportId,
          text: savedInFirestore
            ? 'پیامت با موفقیت ثبت شد و برای مالک قابل مشاهده است. پاسخ مالک در تب «گزارش‌های من» نمایش داده می‌شود.'
            : apiRes?.message || 'پیامت با موفقیت ثبت شد.',
          detail: apiRes?.emailError,
        });
      }

      setSubject('');
      setMessage('');
      if (user) {
        await loadMyReports();
      }
      window.setTimeout(() => setMood('happy'), 1400);
    } catch (err) {
      soundEngine.playWrong();
      setMood('sad');
      setResult({
        type: 'error',
        text: err instanceof Error ? err.message : 'ارسال پیام انجام نشد. دوباره امتحان کن.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const localUnread = countUnread(myReports);
  const badgeCount = Math.max(localUnread, user ? unreadRepliesCount : 0);

  return (
    <div className="animate-screen-enter flex min-h-dvh w-full flex-col px-4 py-4 sm:px-6 max-w-2xl mx-auto pb-24">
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
          {ui.supportTitle}
        </h2>

        <button
          type="button"
          onClick={() => void loadMyReports()}
          aria-label={ui.refresh}
          className="btn-3d btn-3d-cyan flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
        >
          <RefreshCw className={`h-5 w-5 ${loadingInbox ? 'animate-spin' : ''}`} />
        </button>
      </header>

      <div className="glass-stage rounded-3xl p-4 mb-4 flex items-center gap-3">
        <QuizzyMascot mood={mood} size="sm" equipped={equipped} />
        <div className="min-w-0">
          <div className="text-sm sm:text-base font-black text-amber-300">
            پشتیبانی و پیگیری پیام‌ها
          </div>
          <p className="text-xs sm:text-sm text-indigo-100 leading-relaxed mt-0.5">
            پیامت را بفرست تا مستقیم در پنل مالک ثبت شود و پاسخ مالک را همین‌جا ببینی.
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-indigo-950/75 border border-violet-300/30 mb-4">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setTab('send');
          }}
          className={`min-h-[44px] rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 transition-colors ${
            tab === 'send' ? 'bg-cyan-400 text-indigo-950' : 'text-indigo-200'
          }`}
        >
          <Send className="h-4 w-4" />
          <span>ارسال پیام</span>
        </button>
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setTab('inbox');
            void loadMyReports();
          }}
          className={`relative min-h-[44px] rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 transition-colors ${
            tab === 'inbox' ? 'bg-cyan-400 text-indigo-950' : 'text-indigo-200'
          }`}
        >
          <Inbox className="h-4 w-4" />
          <span>گزارش‌های من</span>
          {badgeCount > 0 && (
            <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-500 px-1.5 text-[11px] font-black text-white shadow">
              {toFa(badgeCount)}
            </span>
          )}
        </button>
      </div>

      {tab === 'send' ? (
        <>
          {!user && (
            <div className="mb-4 rounded-3xl border-2 border-cyan-300/40 bg-indigo-950/80 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <span className="text-xs font-bold text-cyan-100 leading-relaxed">
                می‌توانی مهمان پیام بفرستی، اما برای دیدن پاسخ مالک درون بازی باید وارد حسابت شوی.
              </span>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onOpenAuth();
                }}
                className="btn-3d btn-3d-cyan min-h-[40px] rounded-2xl px-4 text-xs font-black shrink-0"
              >
                ورود به حساب
              </button>
            </div>
          )}

          {result && (
            <div
              className={`mb-4 rounded-3xl border-2 p-4 space-y-2 ${
                result.type === 'sent'
                  ? 'border-emerald-300/70 bg-emerald-950/80 text-emerald-100'
                  : result.type === 'saved_only'
                    ? 'border-amber-300/70 bg-amber-950/75 text-amber-100'
                    : 'border-rose-300/70 bg-rose-950/80 text-rose-100'
              }`}
            >
              <div className="flex items-center gap-2 text-sm font-black">
                {result.type === 'sent' ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-300 shrink-0" />
                ) : (
                  <AlertTriangle className="h-5 w-5 text-amber-300 shrink-0" />
                )}
                <span>
                  {result.type === 'sent'
                    ? 'پیام و ایمیل با موفقیت ارسال شد!'
                    : result.type === 'saved_only'
                      ? 'پیام با موفقیت ثبت شد'
                      : 'ارسال انجام نشد'}
                </span>
              </div>
              <p className="text-xs sm:text-sm leading-relaxed">{result.text}</p>
              {result.ticketId && (
                <div className="text-xs font-black" dir="ltr">
                  کد پیگیری: {result.ticketId}
                </div>
              )}
              {user && result.type !== 'error' && (
                <button
                  type="button"
                  onClick={() => setTab('inbox')}
                  className="btn-3d btn-3d-cyan mt-1 min-h-[38px] rounded-xl px-3.5 text-xs font-black"
                >
                  مشاهده در گزارش‌های من
                </button>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="glass-stage rounded-3xl p-4 sm:p-5 space-y-4">
            <div>
              <label className="block text-xs font-extrabold text-cyan-200 mb-2">
                دسته‌بندی پیام
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {SUPPORT_CATEGORIES.map((c) => {
                  const active = category === c.label;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setCategory(c.label);
                      }}
                      className={`min-h-[44px] rounded-2xl border-2 px-2.5 flex items-center justify-center gap-1.5 text-xs font-extrabold transition-all ${
                        active
                          ? 'bg-gradient-to-l from-amber-300 to-yellow-400 border-amber-100 text-indigo-950 shadow-[0_3px_0_rgba(146,64,14,0.8)]'
                          : 'bg-indigo-950/80 border-violet-300/30 text-indigo-100 hover:border-cyan-300/60'
                      }`}
                    >
                      <c.Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{c.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor="support-subject" className="block text-xs font-extrabold text-cyan-200 mb-1.5">
                موضوع پیام
              </label>
              <input
                id="support-subject"
                type="text"
                maxLength={120}
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="مثلاً: خطا در سؤال جغرافیا یا پیشنهاد حالت جدید"
                className="w-full min-h-[48px] rounded-2xl border-2 border-violet-300/40 bg-indigo-950/85 px-4 text-sm font-bold text-white placeholder:text-indigo-300/55 focus:border-cyan-300 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="support-email" className="block text-xs font-extrabold text-cyan-200 mb-1.5">
                ایمیل پاسخ‌دهی (اختیاری)
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-cyan-300 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="support-email"
                  type="email"
                  dir="ltr"
                  maxLength={180}
                  disabled={Boolean(user?.email)}
                  value={user?.email ?? senderEmail}
                  onChange={(e) => setSenderEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full min-h-[48px] rounded-2xl border-2 border-violet-300/40 bg-indigo-950/85 pr-10 pl-4 text-sm font-bold text-white text-left placeholder:text-indigo-300/55 focus:border-cyan-300 focus:outline-none disabled:opacity-75"
                />
              </div>
            </div>

            <div>
              <label htmlFor="support-message" className="block text-xs font-extrabold text-cyan-200 mb-1.5">
                متن پیام ({toFa(message.length)} / ۲۰۰۰)
              </label>
              <textarea
                id="support-message"
                rows={5}
                maxLength={2000}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="جزئیات مشکل، پیشنهاد یا انتقادت را کامل بنویس..."
                className="w-full rounded-2xl border-2 border-violet-300/40 bg-indigo-950/85 p-3.5 text-sm font-bold text-white placeholder:text-indigo-300/55 focus:border-cyan-300 focus:outline-none resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-3d btn-3d-gold flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl text-base font-black"
            >
              <Send className="h-5 w-5" />
              <span>{submitting ? 'در حال ارسال...' : 'ارسال پیام به پشتیبانی'}</span>
            </button>
          </form>
        </>
      ) : !user ? (
        <div className="glass-stage rounded-3xl p-6 text-center space-y-3">
          <Inbox className="h-12 w-12 text-cyan-300/80 mx-auto" />
          <div className="text-base font-black text-white">
            برای دیدن گزارش‌ها و پاسخ‌های مالک وارد حسابت شو
          </div>
          <p className="text-xs text-indigo-200 leading-relaxed">
            هر کاربر فقط گزارش‌های خودش و پاسخ‌های مربوط به خودش را مشاهده می‌کند.
          </p>
          <button
            type="button"
            onClick={onOpenAuth}
            className="btn-3d btn-3d-gold min-h-[48px] rounded-2xl px-6 text-sm font-black"
          >
            ورود / ثبت‌نام
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {inboxError && (
            <div className="rounded-2xl border-2 border-rose-300/60 bg-rose-950/75 p-3 text-xs font-bold text-rose-100">
              {inboxError}
            </div>
          )}

          {loadingInbox && myReports.length === 0 ? (
            <div className="glass-stage rounded-3xl p-8 text-center text-sm font-bold text-cyan-200">
              در حال دریافت گزارش‌های شما...
            </div>
          ) : myReports.length === 0 ? (
            <div className="glass-stage rounded-3xl p-8 text-center space-y-2">
              <CheckCircle2 className="h-12 w-12 text-cyan-300/70 mx-auto" />
              <div className="text-base font-black text-white">هنوز گزارشی ارسال نکردی</div>
              <p className="text-xs text-indigo-200">
                هر پیام یا گزارش خطایی که ارسال کنی همین‌جا ذخیره و پاسخ مالک برایت نمایش داده می‌شود.
              </p>
            </div>
          ) : (
            myReports.map((r) => {
              const st = STATUS_BADGES[r.status] ?? STATUS_BADGES.new;
              const isOpen = openReportId === r.id;
              const hasReply = Boolean(r.ownerReply && r.ownerReply.trim());
              const hasUnread = hasReply && r.userReadReply === false;

              return (
                <article
                  key={r.id}
                  className={`glass-stage rounded-3xl overflow-hidden transition-all ${
                    hasUnread ? 'ring-2 ring-amber-300' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => void handleToggleReport(r)}
                    className="w-full p-4 text-right flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm sm:text-base font-black text-white">
                          {r.subject}
                        </span>
                        {hasUnread && (
                          <span className="rounded-lg bg-rose-500 px-2 py-0.5 text-[10px] font-black text-white">
                            پاسخ جدید!
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-[11px] font-bold text-cyan-200 flex-wrap">
                        <span>{r.category}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock className="h-3 w-3" />
                          {formatPersianDate(r.createdAt)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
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
                    <div className="px-4 pb-4 space-y-3 border-t border-white/10 pt-3">
                      <div>
                        <div className="text-[11px] font-extrabold text-indigo-200 mb-1">
                          متن گزارش شما:
                        </div>
                        <p className="rounded-2xl bg-indigo-950/75 border border-violet-300/25 p-3 text-xs sm:text-sm text-indigo-100 leading-relaxed whitespace-pre-wrap">
                          {r.message}
                        </p>
                      </div>

                      {hasReply ? (
                        <div className="rounded-2xl bg-sky-950/80 border-2 border-sky-300/60 p-3.5 space-y-2">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="text-xs font-black text-sky-200 inline-flex items-center gap-1.5">
                              <span>پاسخ مالک بازی ({r.repliedByName || 'مالک'})</span>
                              <VerifiedBadge size="xs" />
                            </div>
                            {r.repliedAt && (
                              <span className="text-[11px] font-bold text-sky-200/85 inline-flex items-center gap-1 tabular-nums">
                                <Clock className="h-3 w-3" />
                                {formatPersianDate(r.repliedAt)}
                              </span>
                            )}
                          </div>
                          <p className="text-xs sm:text-sm font-bold text-white leading-relaxed whitespace-pre-wrap">
                            {r.ownerReply}
                          </p>
                        </div>
                      ) : (
                        <div className="rounded-2xl bg-indigo-950/60 border border-white/15 p-3 text-xs font-bold text-indigo-200/90">
                          هنوز پاسخی ثبت نشده است. به‌محض بررسی توسط مالک بازی، پاسخ همین‌جا نمایش داده می‌شود.
                        </div>
                      )}

                      <div className="text-[10px] font-bold text-indigo-300/75 text-left" dir="ltr">
                        کد پیگیری: {r.id}
                      </div>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
