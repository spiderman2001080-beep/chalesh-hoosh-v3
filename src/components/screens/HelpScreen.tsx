import { FormEvent, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Coins,
  Copy,
  Gift,
  HelpCircle,
  MessageSquarePlus,
  Search,
  Send,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Swords,
  Trophy,
  User as UserIcon,
  X,
} from 'lucide-react';
import { GAME_MODES } from '../../data/modes';
import { submitSupportReport } from '../../lib/firebase';
import { EquippedCosmetics, GameModeId, QuizzyMood } from '../../types/game';
import { soundEngine } from '../../utils/audio';
import { toFa } from '../../utils/persian';
import { QuizzyMascot } from '../QuizzyMascot';
import { useI18n } from '../../i18n/I18nContext';

interface HelpScreenProps {
  user: User | null;
  playerName: string;
  equipped: EquippedCosmetics;
  onOpenAuth: () => void;
  onOpenSupport: () => void;
  onBack: () => void;
}

type HelpTab = 'start' | 'modes' | 'economy' | 'missions' | 'faq' | 'support';

const TABS: { id: HelpTab; label: string; Icon: typeof BookOpen }[] = [
  { id: 'start', label: 'شروع بازی', Icon: Sparkles },
  { id: 'modes', label: '۱۵ حالت مسابقه', Icon: Swords },
  { id: 'economy', label: 'سکه و فروشگاه', Icon: ShoppingBag },
  { id: 'missions', label: 'مأموریت و رتبه', Icon: Trophy },
  { id: 'faq', label: 'سؤالات متداول', Icon: HelpCircle },
  { id: 'support', label: 'پشتیبانی', Icon: MessageSquarePlus },
];

const START_STEPS = [
  {
    step: 1,
    title: 'انتخاب حالت مسابقه',
    desc: 'از صفحه اصلی روی «شروع مسابقات» بزن و یکی از ۱۵ حالت متنوع (موضوعی، سرعتی، حافظه، آنلاین یا رئیس نهایی) را انتخاب کن.',
    badgeColor: 'from-amber-400 to-orange-500',
  },
  {
    step: 2,
    title: 'تنظیم سطح سختی',
    desc: 'در مسابقات موضوعی بین سطح آسان، متوسط و سخت یکی را انتخاب کن. سطح سخت‌تر امتیاز و سکه بیشتری دارد!',
    badgeColor: 'from-cyan-400 to-blue-600',
  },
  {
    step: 3,
    title: 'پاسخ سریع و دقیق',
    desc: 'قبل از تمام شدن زمان، گزینه درست را لمس کن (یا در کامپیوتر از کلیدهای ۱ تا ۴ استفاده کن). زنجیره پاسخ درست ضریب امتیازت را بالا می‌برد.',
    badgeColor: 'from-emerald-400 to-teal-600',
  },
  {
    step: 4,
    title: 'جمع‌آوری سکه و ارتقای کوئیزی',
    desc: 'با سکه‌ها و صندوق‌هایی که می‌گیری، به فروشگاه برو و لباس، پوسته، رنگ چشم و افکت‌های جدید برای کوئیزی بخر!',
    badgeColor: 'from-purple-400 to-fuchsia-600',
  },
];

const MODE_RULES: Record<GameModeId, string> = {
  general_mode: 'سؤال‌های چهارگزینه‌ای متنوع از دانستنی‌های روز در سطح دلخواه با زمان‌سنج و توضیح آموزشی.',
  logic_mode: 'معماهای منطقی، الگوهای فکری و چیستان‌های جذاب؛ عالی برای تقویت تمرکز.',
  speed_mode: '۴۵ ثانیه فرصت کلی داری! هرچه سریع‌تر جواب درست بدهی امتیاز و رکورد بالاتری ثبت می‌کنی.',
  memory_mode: 'مینی‌گیم جفت‌یابی کارت‌های تصویری در ۳ سطح سختی؛ تعداد حرکت کمتر و زمان باقی‌مانده بیشتر ستاره بیشتری می‌دهد.',
  visual_mode: 'ترکیب معماهای گرافیکی و سؤال‌های صوتی اختصاصی؛ برای سؤال صوتی روی دکمه پخش صدا بزن.',
  science_mode: 'مجموعه سؤال‌های فیزیک، شیمی، زیست‌شناسی و نجوم با توضیح علمی پس از هر پاسخ.',
  geography_mode: 'پایتخت‌ها، قاره‌ها، پدیده‌های طبیعی و کشورهای جهان در سه سطح سختی.',
  history_mode: 'رویدادهای مهم ایران و جهان، تمدن‌های کهن و شخصیت‌های تاریخی.',
  movies_mode: 'سینما، انیمیشن، کارگردانان و سریال‌های محبوب دنیای فیلم.',
  games_mode: 'کنسول‌ها، کاراکترها و تاریخچه بازی‌های ویدیویی مشهور.',
  daily_mode: 'هر روز یک دست سؤال مشترک و ثابت برای همه بازیکنان با پاداش دو‌برابری سکه و تجربه.',
  endless_mode: '۳ جان داری! تا زمانی که جان‌هایت تمام نشده سؤال‌ها ادامه دارند و رکوردت ثبت می‌شود.',
  bot_mode: 'رقابت تمرینی با یکی از ۳ ربات هوش مصنوعی (بیتو، نوا و آلفا)؛ دقت و سرعت بالا کلید پیروزی است.',
  online_mode: 'یک اتاق واقعی بساز و کد ۴ رقمی را به دوستت بده تا هم‌زمان روی یک سرور با سؤال‌های یکسان رقابت کنید.',
  boss_mode: 'نبرد ۳ مرحله‌ای با غول‌ها (نگهبان کریستال، اسفینکس زمان و فرمانروای کهکشان). هر پاسخ درست به رئیس آسیب می‌زند!',
};

const FAQ_ITEMS = [
  {
    q: 'آیا برای بازی کردن حتماً باید حساب کاربری بسازم؟',
    a: 'خیر! می‌توانی بدون ورود و به‌صورت مهمان بازی کنی. اما اگر حساب کاربری بسازی، تمام پیشرفت، سکه‌ها، لباس‌ها و رکوردهایت در فضای ابری ذخیره می‌شوند و روی هر گوشی دیگری قابل بازیابی خواهند بود.',
  },
  {
    q: 'چطور پیشرفت مهمان را به حساب کاربری منتقل کنم؟',
    a: 'کافی است از بخش پروفایل یا تنظیمات وارد صفحه «حساب کاربری» شوی و ثبت‌نام یا ورود کنی. اگر حساب قبلاً اطلاعات داشته باشد، از تو پرسیده می‌شود که پیشرفت مهمان را با حساب ادغام کنی یا اطلاعات ابری را بارگذاری نمایی.',
  },
  {
    q: 'چطور رمز عبورم را بازیابی کنم؟',
    a: 'در صفحه حساب کاربری تب «بازیابی رمز» را انتخاب کن، ایمیلت را بنویس و دکمه ارسال لینک را بزن تا ایمیل تغییر رمز برایت ارسال شود.',
  },
  {
    q: 'آیا خریدهای فروشگاه نیاز به پرداخت پول واقعی دارند؟',
    a: 'اصلاً! تمام آیتم‌های فروشگاه فقط با سکه‌های داخل بازی خریداری می‌شوند که از طریق مسابقات، مأموریت‌ها، صندوق‌ها و ورود روزانه به دست می‌آیند.',
  },
  {
    q: 'چرا در جدول رتبه‌بندی فقط چند بازیکن دیده می‌شود؟',
    a: 'جدول رتبه‌بندی «چالش هوش» کاملاً واقعی و صادقانه است و هیچ بازیکن ساختگی ندارد. فقط رکوردهایی نمایش داده می‌شوند که بازیکنان واقعی ثبت کرده‌اند.',
  },
  {
    q: 'اگر دوئل دونفره آنلاین باز نشد چه کار کنم؟',
    a: 'مطمئن شو که هر دو بازیکن به اینترنت متصل هستید و کد اتاق ۴ رقمی را بدون فاصله وارد کرده‌اید. در صورت قطع لحظه‌ای، یک اتاق جدید بسازید.',
  },
  {
    q: 'قابلیت‌های کمکی در مسابقات چه هستند؟',
    a: 'در مسابقات چهارگزینه‌ای می‌توانی از «حذف دو گزینه» (۵۰/۵۰) و «زمان اضافه (+۸ ثانیه)» یک‌بار در هر دست استفاده کنی.',
  },
];

const REPORT_TOPICS = [
  'خطا در سؤال یا پاسخ',
  'مشکل حساب کاربری و ورود',
  'مشکل فروشگاه و سکه‌ها',
  'مشکل مسابقه آنلاین',
  'پیشنهاد ویژگی جدید',
  'گزارش سایر مشکلات',
];

export function HelpScreen({
  user,
  playerName,
  equipped,
  onOpenAuth,
  onOpenSupport,
  onBack,
}: HelpScreenProps) {
  const { ui } = useI18n();
  const [tab, setTab] = useState<HelpTab>('start');
  const [search, setSearch] = useState('');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [mood, setMood] = useState<QuizzyMood>('happy');

  const [reportTopic, setReportTopic] = useState(REPORT_TOPICS[0]);
  const [reportMessage, setReportMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [reportFeedback, setReportFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );

  const normalizedQuery = search.trim().toLowerCase();

  const searchResults = useMemo(() => {
    if (!normalizedQuery) return null;

    const modes = GAME_MODES.filter(
      (m) =>
        m.title.toLowerCase().includes(normalizedQuery) ||
        m.subtitle.toLowerCase().includes(normalizedQuery) ||
        MODE_RULES[m.id].toLowerCase().includes(normalizedQuery),
    );

    const faqs = FAQ_ITEMS.filter(
      (f) =>
        f.q.toLowerCase().includes(normalizedQuery) ||
        f.a.toLowerCase().includes(normalizedQuery),
    );

    const guides = [
      {
        title: 'شروع بازی و کنترل‌ها',
        tab: 'start' as HelpTab,
        text: 'آموزش ۴ مرحله‌ای شروع مسابقه، کلیدهای ۱ تا ۴ در کیبورد، دکمه Enter، قابلیت حذف دو گزینه و زمان اضافه.',
      },
      {
        title: 'سیستم سکه، امتیاز، XP و ارتقای سطح',
        tab: 'economy' as HelpTab,
        text: 'کسب سکه و تجربه از مسابقات، صندوق‌های جایزه با ارتقای سطح و خرید لباس، پوسته، رنگ چشم و افکت کوئیزی در فروشگاه.',
      },
      {
        title: 'مأموریت‌ها، جایزه روزانه و دستاوردها',
        tab: 'missions' as HelpTab,
        text: 'مأموریت‌های روزانه و هفتگی، جایزه ۷ روزه ورود پیاپی، دستاوردها و جدول رتبه‌بندی واقعی.',
      },
      {
        title: 'حساب کاربری، ایمیل و همگام‌سازی ابری',
        tab: 'missions' as HelpTab,
        text: 'ورود و ثبت‌نام با ایمیل یا گوگل، تأیید ایمیل، بازیابی رمز عبور و بازیابی حساب روی گوشی دیگر.',
      },
    ].filter(
      (g) =>
        g.title.toLowerCase().includes(normalizedQuery) ||
        g.text.toLowerCase().includes(normalizedQuery),
    );

    return { modes, faqs, guides, total: modes.length + faqs.length + guides.length };
  }, [normalizedQuery]);

  const handleSubmitReport = async (e: FormEvent) => {
    e.preventDefault();
    soundEngine.playClick();
    setReportFeedback(null);

    if (!user) {
      setReportFeedback({
        type: 'err',
        text: 'برای ارسال مستقیم گزارش به پشتیبانی ابری، ابتدا وارد حساب کاربری شو.',
      });
      return;
    }

    if (reportMessage.trim().length < 5) {
      setReportFeedback({
        type: 'err',
        text: 'لطفاً توضیح مشکل یا پیشنهاد را حداقل در ۵ حرف بنویس.',
      });
      return;
    }

    setSending(true);
    try {
      const id = await submitSupportReport(user.uid, playerName, reportTopic, reportMessage);
      soundEngine.playVictory();
      setMood('laugh');
      window.setTimeout(() => setMood('happy'), 1200);
      setReportMessage('');
      setReportFeedback({
        type: 'ok',
        text: `گزارش تو با کد پیگیری ${id.slice(-6).toUpperCase()} با موفقیت ثبت شد. ممنون از همراهیت!`,
      });
    } catch {
      soundEngine.playWrong();
      setMood('sad');
      window.setTimeout(() => setMood('happy'), 1200);
      setReportFeedback({
        type: 'err',
        text: 'ارسال گزارش انجام نشد. اتصال اینترنت را بررسی کن و دوباره امتحان کن.',
      });
    } finally {
      setSending(false);
    }
  };

  const handleCopyReport = async () => {
    soundEngine.playClick();
    const content = `موضوع: ${reportTopic}\nبازیکن: ${playerName}\nتوضیح: ${reportMessage}`;
    try {
      await navigator.clipboard.writeText(content);
      setReportFeedback({ type: 'ok', text: 'متن گزارش کپی شد.' });
    } catch {
      setReportFeedback({ type: 'err', text: 'کپی کردن متن در این مرورگر در دسترس نیست.' });
    }
  };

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
          راهنمای چالش هوش
        </h2>

        <div className="w-12 shrink-0" />
      </header>

      {/* Mascot Header */}
      <div className="glass-stage rounded-3xl p-3.5 mb-3.5 flex items-center gap-3">
        <div className="shrink-0">
          <QuizzyMascot
            mood={mood}
            size="sm"
            equipped={equipped}
            onTap={() => {
              soundEngine.playQuizzyTap();
              setMood('laugh');
              window.setTimeout(() => setMood('happy'), 900);
            }}
          />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-sm sm:text-base font-black text-amber-300">
            سلام {playerName}! من کوئیزی‌ام
          </div>
          <p className="text-xs sm:text-sm text-indigo-100 leading-relaxed mt-0.5">
            هرچی درباره ۱۵ حالت مسابقه، سکه‌ها، فروشگاه، حساب کاربری یا پشتیبانی نیاز داری اینجاست.
          </p>
        </div>
      </div>

      {/* Live Persian Search */}
      <div className="relative mb-3.5">
        <Search className="h-4 w-4 text-cyan-300 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="جست‌وجو در راهنما، حالت‌ها یا سؤالات متداول..."
          className="w-full min-h-[48px] rounded-2xl border-2 border-cyan-300/45 bg-indigo-950/85 pr-10 pl-10 text-sm font-bold text-white placeholder:text-indigo-300/60 focus:border-amber-300 focus:outline-none"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch('')}
            aria-label="پاک کردن جست‌وجو"
            className="absolute left-3 top-1/2 -translate-y-1/2 rounded-lg bg-white/10 p-1 text-indigo-100 hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {searchResults ? (
        <div className="space-y-3">
          <div className="text-xs font-extrabold text-cyan-200 px-1">
            {searchResults.total > 0
              ? `${toFa(searchResults.total)} نتیجه برای «${search.trim()}» پیدا شد:`
              : `نتیجه‌ای برای «${search.trim()}» پیدا نشد.`}
          </div>

          {searchResults.guides.map((g) => (
            <button
              key={g.title}
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setSearch('');
                setTab(g.tab);
              }}
              className="glass-stage w-full text-right rounded-2xl p-4 hover:border-amber-300/60 transition-colors"
            >
              <div className="text-sm font-black text-amber-300 mb-1">{g.title}</div>
              <div className="text-xs text-indigo-100 leading-relaxed">{g.text}</div>
            </button>
          ))}

          {searchResults.modes.map((m) => (
            <div key={m.id} className="glass-stage rounded-2xl p-4">
              <div className="text-sm font-black text-cyan-200 mb-1">
                {toFa(m.order)}. {m.title}
              </div>
              <div className="text-xs text-indigo-100 leading-relaxed">{MODE_RULES[m.id]}</div>
            </div>
          ))}

          {searchResults.faqs.map((f) => (
            <div key={f.q} className="glass-stage rounded-2xl p-4">
              <div className="text-sm font-black text-white mb-1">{f.q}</div>
              <div className="text-xs text-indigo-100 leading-relaxed">{f.a}</div>
            </div>
          ))}

          {searchResults.total === 0 && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setTab('support');
              }}
              className="btn-3d btn-3d-cyan min-h-[48px] w-full rounded-2xl text-sm font-black"
            >
              سؤالت را در بخش پشتیبانی بپرس
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Section Navigation Tabs */}
          <div className="grid grid-cols-3 gap-2 mb-4">
            {TABS.map((t) => {
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setTab(t.id);
                    setMood(t.id === 'support' ? 'thinking' : 'happy');
                  }}
                  className={`min-h-[46px] rounded-2xl border-2 px-2 py-2 flex items-center justify-center gap-1.5 text-[11px] sm:text-xs font-extrabold transition-all ${
                    active
                      ? 'bg-gradient-to-l from-amber-300 to-yellow-400 border-amber-100 text-indigo-950 shadow-[0_3px_0_rgba(146,64,14,0.85)]'
                      : 'bg-indigo-950/75 border-violet-300/30 text-indigo-100 hover:border-cyan-300/60'
                  }`}
                >
                  <t.Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{t.label}</span>
                </button>
              );
            })}
          </div>

          {/* Tab Content */}
          {tab === 'start' && (
            <div className="space-y-3">
              {START_STEPS.map((item) => (
                <section key={item.step} className="glass-stage rounded-3xl p-4 flex items-start gap-3.5">
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${item.badgeColor} text-indigo-950 text-lg font-black shadow-md`}
                  >
                    {toFa(item.step)}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm sm:text-base font-black text-white mb-1">{item.title}</h3>
                    <p className="text-xs sm:text-sm text-indigo-100/90 leading-relaxed">{item.desc}</p>
                  </div>
                </section>
              ))}

              <section className="rounded-3xl border-2 border-cyan-300/35 bg-indigo-950/80 p-4">
                <h3 className="text-sm font-black text-cyan-200 flex items-center gap-2 mb-2">
                  <ShieldCheck className="h-5 w-5 text-amber-300" />
                  <span>ابزارهای کمکی و میان‌برها</span>
                </h3>
                <ul className="space-y-1.5 text-xs sm:text-sm text-indigo-100 leading-relaxed list-disc pr-5">
                  <li>در هر مسابقه می‌توانی از «حذف دو گزینه» و «زمان اضافه (+۸ ثانیه)» استفاده کنی.</li>
                  <li>در کامپیوتر با کلیدهای ۱ تا ۴ گزینه را انتخاب کن و با Enter به سؤال بعدی برو.</li>
                  <li>با لمس کردن کوئیزی در صفحه اصلی، واکنش خنده‌دار و بامزه‌اش را ببین!</li>
                </ul>
              </section>
            </div>
          )}

          {tab === 'modes' && (
            <div className="space-y-2.5">
              {GAME_MODES.map((m) => (
                <section key={m.id} className="glass-stage rounded-2xl p-3.5 sm:p-4">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-indigo-900 border border-cyan-300/40 text-xs font-black text-amber-300 tabular-nums">
                        {toFa(m.order)}
                      </span>
                      <span>{m.title}</span>
                    </h3>
                    <span className="text-[11px] font-black text-amber-300 shrink-0 tabular-nums">
                      پاداش پایه {toFa(m.coinRewardBase)} سکه
                    </span>
                  </div>
                  <p className="text-xs text-indigo-100/90 leading-relaxed">{MODE_RULES[m.id]}</p>
                </section>
              ))}
            </div>
          )}

          {tab === 'economy' && (
            <div className="space-y-3">
              <section className="glass-stage rounded-3xl p-4 sm:p-5 space-y-2">
                <h3 className="text-base font-black text-amber-300 flex items-center gap-2">
                  <Coins className="h-5 w-5" />
                  <span>سیستم سکه، امتیاز، تجربه (XP) و سطح</span>
                </h3>
                <p className="text-xs sm:text-sm text-indigo-100/95 leading-relaxed">
                  هر پاسخ درست، سرعت بالا و حفظ زنجیره پاسخ صحیح، امتیاز نهایی مسابقه را بیشتر می‌کند. پایان هر مسابقه هم سکه و امتیاز تجربه (XP) دریافت می‌کنی.
                </p>
                <p className="text-xs sm:text-sm text-indigo-100/95 leading-relaxed">
                  با پر شدن نوار تجربه، سطحت ارتقا پیدا می‌کند، لقب جدیدی می‌گیری و یک <strong>صندوق جایزه</strong> رایگان هدیه دریافت می‌کنی!
                </p>
              </section>

              <section className="glass-stage rounded-3xl p-4 sm:p-5 space-y-2">
                <h3 className="text-base font-black text-cyan-200 flex items-center gap-2">
                  <ShoppingBag className="h-5 w-5 text-amber-300" />
                  <span>فروشگاه و شخصی‌سازی کوئیزی</span>
                </h3>
                <p className="text-xs sm:text-sm text-indigo-100/95 leading-relaxed">
                  در فروشگاه می‌توانی با سکه‌های بازی، لباس و کلاه، پوسته بدن، رنگ چشم نورانی، افکت‌های ویژه، پس‌زمینه صحنه، قاب پروفایل و نشان‌های خاص بخری.
                </p>
                <p className="text-xs sm:text-sm text-indigo-100/95 leading-relaxed">
                  آیتم‌های خریداری‌شده برای همیشه در حسابت می‌مانند و هر زمان می‌توانی بین آن‌ها جابه‌جا شوی.
                </p>
              </section>

              <section className="rounded-3xl border-2 border-amber-300/40 bg-indigo-950/80 p-4 flex items-start gap-3">
                <Gift className="h-6 w-6 text-amber-300 shrink-0 mt-0.5" />
                <p className="text-xs sm:text-sm text-indigo-100 leading-relaxed">
                  بسته‌های تخفیفی فروشگاه چندین آیتم هماهنگ را با هزینه کمتر نسبت به خرید تکی در اختیارت می‌گذارند!
                </p>
              </section>
            </div>
          )}

          {tab === 'missions' && (
            <div className="space-y-3">
              <section className="glass-stage rounded-3xl p-4 sm:p-5 space-y-2">
                <h3 className="text-base font-black text-amber-300 flex items-center gap-2">
                  <Gift className="h-5 w-5" />
                  <span>مأموریت‌ها، ورود روزانه و دستاوردها</span>
                </h3>
                <p className="text-xs sm:text-sm text-indigo-100/95 leading-relaxed">
                  هر روز با سر زدن به بخش مأموریت‌ها می‌توانی جایزه ورود روزانه (زنجیره ۷ روزه) را دریافت کنی. روز هفتم حتی صندوق طلایی هدیه دارد!
                </p>
                <p className="text-xs sm:text-sm text-indigo-100/95 leading-relaxed">
                  مأموریت‌های روزانه و هفتگی و دستاوردهای بلندمدت با تکمیل مسابقات، پاسخ‌های صحیح و شکست دادن ربات‌ها و رئیس‌ها باز می‌شوند و سکه و XP اضافه می‌دهند.
                </p>
              </section>

              <section className="glass-stage rounded-3xl p-4 sm:p-5 space-y-2">
                <h3 className="text-base font-black text-cyan-200 flex items-center gap-2">
                  <UserIcon className="h-5 w-5 text-amber-300" />
                  <span>پروفایل و حساب کاربری ابری</span>
                </h3>
                <p className="text-xs sm:text-sm text-indigo-100/95 leading-relaxed">
                  در صفحه پروفایل می‌توانی نام، قاب، نشان، آمار دقیق و تاریخچه مسابقاتت را ببینی. با اتصال ایمیل یا حساب گوگل، تمام اطلاعاتت به‌صورت امن روی فضای ابری ذخیره و روی هر دستگاه دیگر بازیابی می‌شود.
                </p>
              </section>

              <section className="glass-stage rounded-3xl p-4 sm:p-5 space-y-2">
                <h3 className="text-base font-black text-emerald-300 flex items-center gap-2">
                  <Trophy className="h-5 w-5 text-amber-300" />
                  <span>جدول رتبه‌بندی واقعی</span>
                </h3>
                <p className="text-xs sm:text-sm text-indigo-100/95 leading-relaxed">
                  در جدول رتبه‌بندی، فقط رکوردهای واقعی ثبت‌شده توسط بازیکنان نمایش داده می‌شود و هیچ حساب یا امتیاز ساختگی وجود ندارد. معیار ربات‌های تمرینی هم در تب جداگانه قرار دارد.
                </p>
              </section>
            </div>
          )}

          {tab === 'faq' && (
            <div className="space-y-2.5">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.q} className="glass-stage rounded-2xl overflow-hidden">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setOpenFaq(isOpen ? null : idx);
                      }}
                      className="flex w-full items-center justify-between gap-3 p-4 text-right text-sm font-black text-white"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={`h-5 w-5 shrink-0 text-cyan-300 transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-4 pb-4 text-xs sm:text-sm text-indigo-100/90 leading-relaxed border-t border-white/10 pt-3">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'support' && (
            <div className="space-y-3.5">
              <div className="glass-stage rounded-3xl p-4 sm:p-5 space-y-3 text-center">
                <h3 className="text-base font-black text-amber-300">
                  صفحه اختصاصی پشتیبانی
                </h3>
                <p className="text-xs sm:text-sm text-indigo-100 leading-relaxed">
                  برای ارسال گزارش خطا، پیشنهاد یا انتقاد از طریق ایمیل و پیگیری مستقیم در پنل مالک، وارد صفحه اختصاصی «پشتیبانی» شو.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onOpenSupport();
                  }}
                  className="btn-3d btn-3d-gold min-h-[50px] w-full rounded-2xl text-sm font-black"
                >
                  باز کردن صفحه پشتیبانی
                </button>
              </div>
              {!user && (
                <div className="rounded-3xl border-2 border-amber-300/50 bg-amber-950/60 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <p className="text-xs sm:text-sm font-bold text-amber-100 leading-relaxed">
                    برای ثبت مستقیم تیکت در پشتیبانی، ابتدا وارد حساب کاربری شو یا متن گزارش را کپی کن.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onOpenAuth();
                    }}
                    className="btn-3d btn-3d-gold min-h-[44px] rounded-2xl px-4 text-xs font-black shrink-0"
                  >
                    ورود به حساب
                  </button>
                </div>
              )}

              {reportFeedback && (
                <div
                  className={`rounded-2xl border-2 p-3 text-xs sm:text-sm font-bold flex items-center gap-2 ${
                    reportFeedback.type === 'ok'
                      ? 'border-emerald-300/60 bg-emerald-950/75 text-emerald-100'
                      : 'border-rose-300/60 bg-rose-950/75 text-rose-100'
                  }`}
                >
                  {reportFeedback.type === 'ok' && <CheckCircle2 className="h-5 w-5 shrink-0" />}
                  <span>{reportFeedback.text}</span>
                </div>
              )}

              <form onSubmit={handleSubmitReport} className="glass-stage rounded-3xl p-4 sm:p-5 space-y-3.5">
                <h3 className="text-base font-black text-amber-300 flex items-center gap-2">
                  <MessageSquarePlus className="h-5 w-5" />
                  <span>ارسال گزارش مشکل یا پیشنهاد</span>
                </h3>

                <div>
                  <label className="block text-xs font-bold text-cyan-200 mb-1.5">
                    موضوع گزارش
                  </label>
                  <select
                    value={reportTopic}
                    onChange={(e) => setReportTopic(e.target.value)}
                    className="w-full min-h-[46px] rounded-2xl border-2 border-violet-300/40 bg-indigo-950/90 px-3.5 text-sm font-bold text-white focus:border-cyan-300 focus:outline-none"
                  >
                    {REPORT_TOPICS.map((t) => (
                      <option key={t} value={t} className="bg-indigo-950 text-white">
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-cyan-200 mb-1.5">
                    توضیح دقیق ({toFa(reportMessage.length)} / ۱۰۰۰)
                  </label>
                  <textarea
                    rows={4}
                    maxLength={1000}
                    value={reportMessage}
                    onChange={(e) => setReportMessage(e.target.value)}
                    placeholder="توضیح بده چه اتفاقی افتاد یا چه پیشنهادی داری..."
                    className="w-full rounded-2xl border-2 border-violet-300/40 bg-indigo-950/85 p-3.5 text-sm font-bold text-white placeholder:text-indigo-300/50 focus:border-cyan-300 focus:outline-none resize-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="submit"
                    disabled={sending || !user}
                    className="btn-3d btn-3d-green flex min-h-[50px] items-center justify-center gap-2 rounded-2xl text-sm font-black disabled:opacity-55"
                  >
                    <Send className="h-4 w-4" />
                    <span>{sending ? 'در حال ارسال...' : 'ارسال گزارش'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyReport}
                    className="btn-3d btn-3d-purple flex min-h-[50px] items-center justify-center gap-2 rounded-2xl text-sm font-extrabold"
                  >
                    <Copy className="h-4 w-4" />
                    <span>کپی متن گزارش</span>
                  </button>
                </div>
              </form>
            </div>
          )}
        </>
      )}
    </div>
  );
}
