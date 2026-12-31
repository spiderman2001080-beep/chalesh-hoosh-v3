import {
  FormEvent,
  PointerEvent as ReactPointerEvent,
  TouchEvent as ReactTouchEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  EyeOff,
  MapPin,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Minus,
  Plus,
  RotateCcw,
  Send,
  X,
} from 'lucide-react';
import { GUIDE_SCREEN_INFO, resolveGuideQuery } from '../data/guideKnowledge';
import { EquippedCosmetics, QuizzyMood, Screen } from '../types/game';
import { soundEngine } from '../utils/audio';
import {
  COMPACT_MINIMIZED_SIZE,
  DEFAULT_GUIDE_SIZE,
  GAME_SCREENS,
  GUIDE_BOT_RESET_EVENT,
  GuideBotPrefs,
  MAX_GUIDE_SIZE,
  MIN_GUIDE_SIZE,
  clampGuideSize,
  getDefaultGuideNormalizedPos,
  getGuideSafeBounds,
  loadGuideBotPrefs,
  normalizedToPx,
  pxToNormalized,
  saveGuideBotPrefs,
} from '../utils/guideBotPrefs';
import { toFa } from '../utils/persian';
import { QuizzyMascot } from './QuizzyMascot';

interface ChatMsg {
  id: string;
  role: 'bot' | 'user';
  text: string;
}

interface SmartGuideBotProps {
  currentScreen: Screen;
  hidden: boolean;
  equipped?: Partial<EquippedCosmetics>;
  onHideTemporary: () => void;
  onNavigate: (screen: Screen) => void;
}

const QUICK_CHIPS: { label: string; query: string }[] = [
  { label: 'الان کجام؟', query: 'الان کجام؟' },
  { label: 'اتاق فرار', query: 'اتاق فرار' },
  { label: 'واژه‌چین', query: 'واژه‌چین' },
  { label: 'عددباز', query: 'عددباز' },
  { label: 'حافظه‌چی', query: 'حافظه‌چی' },
  { label: 'شکل‌ساز', query: 'شکل‌ساز' },
  { label: 'تفاوت‌یاب', query: 'تفاوت‌یاب' },
  { label: 'شخصی‌سازی ظاهر', query: 'شخصی‌سازی ظاهر' },
];

type SpeechRecCtor = new () => {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

function getViewportSize(): { w: number; h: number } {
  if (typeof window === 'undefined') return { w: 390, h: 760 };
  const w = window.innerWidth > 0 ? window.innerWidth : 390;
  const h = window.innerHeight > 0 ? window.innerHeight : 760;
  return { w, h };
}

function getTouchDistance(a: { clientX: number; clientY: number }, b: { clientX: number; clientY: number }): number {
  const dx = a.clientX - b.clientX;
  const dy = a.clientY - b.clientY;
  return Math.hypot(dx, dy);
}

export function SmartGuideBot({
  currentScreen,
  hidden,
  equipped,
  onHideTemporary,
  onNavigate,
}: SmartGuideBotProps) {
  const isGameScreen = GAME_SCREENS.has(currentScreen);

  const [prefs, setPrefs] = useState<GuideBotPrefs>(() => loadGuideBotPrefs());
  const [viewport, setViewport] = useState<{ w: number; h: number }>(() => getViewportSize());
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [gliding, setGliding] = useState(false);
  const [listening, setListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [botMood, setBotMood] = useState<QuizzyMood>('idle');
  const [isDragging, setIsDragging] = useState(false);
  const [isPinching, setIsPinching] = useState(false);
  const [dragPx, setDragPx] = useState<{ x: number; y: number } | null>(null);
  const [messages, setMessages] = useState<ChatMsg[]>(() => [
    {
      id: 'init',
      role: 'bot',
      text: 'سلام! من کوئیزی، دستیار هوشمند چالش هوش هستم. هر وقت خواستی بپرس «الان کجام؟» یا بگو کجا ببرمت! می‌تونی با کشیدن منو جابه‌جا کنی یا با دو انگشت (و نوار داخل پنل) اندازه‌م رو عوض کنی.',
    },
  ]);

  const moodTimerRef = useRef<number | null>(null);
  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
    moved: false,
  });
  const pinchRef = useRef<{
    active: boolean;
    startDist: number;
    startSize: number;
  }>({
    active: false,
    startDist: 0,
    startSize: DEFAULT_GUIDE_SIZE,
  });
  const prefsRef = useRef<GuideBotPrefs>(prefs);
  const dragPxRef = useRef<{ x: number; y: number } | null>(null);
  const listEndRef = useRef<HTMLDivElement | null>(null);
  const recRef = useRef<InstanceType<SpeechRecCtor> | null>(null);

  useEffect(() => {
    prefsRef.current = prefs;
  }, [prefs]);

  const updatePrefs = useCallback((updater: (prev: GuideBotPrefs) => GuideBotPrefs) => {
    setPrefs((prev) => {
      const next = updater(prev);
      prefsRef.current = next;
      saveGuideBotPrefs(next);
      return next;
    });
  }, []);

  const flashMood = useCallback((mood: QuizzyMood, durationMs = 900) => {
    if (moodTimerRef.current !== null) {
      window.clearTimeout(moodTimerRef.current);
      moodTimerRef.current = null;
    }
    setBotMood(mood);
    if (durationMs > 0) {
      moodTimerRef.current = window.setTimeout(() => {
        setBotMood('idle');
        moodTimerRef.current = null;
      }, durationMs);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (moodTimerRef.current !== null) {
        window.clearTimeout(moodTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const w = window as unknown as { SpeechRecognition?: SpeechRecCtor; webkitSpeechRecognition?: SpeechRecCtor };
    setSpeechSupported(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
  }, []);

  useEffect(() => {
    const onResize = () => setViewport(getViewportSize());
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  useEffect(() => {
    const onReset = () => {
      const fresh = loadGuideBotPrefs();
      prefsRef.current = fresh;
      setPrefs(fresh);
      dragPxRef.current = null;
      setDragPx(null);
      flashMood('surprised', 750);
    };
    window.addEventListener(GUIDE_BOT_RESET_EVENT, onReset);
    return () => window.removeEventListener(GUIDE_BOT_RESET_EVENT, onReset);
  }, [flashMood]);

  useEffect(() => {
    if (open) {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, open]);

  // Clear active drag when switching screens so robot settles in the right safe zone
  useEffect(() => {
    dragRef.current.active = false;
    dragPxRef.current = null;
    setIsDragging(false);
    setDragPx(null);
  }, [currentScreen]);

  if (hidden) return null;

  const displaySize = prefs.minimized ? COMPACT_MINIMIZED_SIZE : prefs.sizePx;
  const safeBounds = getGuideSafeBounds(viewport.w, viewport.h, displaySize, isGameScreen);
  const storedNormPos = isGameScreen ? prefs.gamePos : prefs.menuPos;
  const effectiveNormPos = storedNormPos ?? getDefaultGuideNormalizedPos(isGameScreen);
  const basePx = normalizedToPx(effectiveNormPos, safeBounds);
  const currentPx = dragPx ?? basePx;

  // Keep edge-tucked feel when minimized without obscuring gameplay
  const isNearRight = currentPx.x + displaySize / 2 > viewport.w / 2;
  const minimizedOffset = prefs.minimized ? (isNearRight ? 4 : -4) : 0;

  const pushReply = (text: string) => {
    setMessages((m) => [
      ...m.slice(-24),
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, role: 'bot', text },
    ]);
  };

  const handleQuery = (raw: string) => {
    const q = raw.trim();
    if (!q) return;
    setMessages((m) => [...m.slice(-24), { id: `u-${Date.now()}`, role: 'user', text: q }]);
    flashMood('thinking', 0);
    const reply = resolveGuideQuery(q, currentScreen);
    pushReply(reply.text);

    if (reply.navigateTo) {
      const target = reply.navigateTo;
      setGliding(true);
      flashMood('happy', 1200);
      window.setTimeout(() => {
        onNavigate(target);
        setGliding(false);
        flashMood('happy', 1000);
        if (reply.followUp) {
          pushReply(reply.followUp);
        }
      }, 420);
    } else {
      flashMood('happy', 850);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const q = input;
    setInput('');
    handleQuery(q);
  };

  const toggleVoice = () => {
    if (listening && recRef.current) {
      recRef.current.stop();
      setListening(false);
      return;
    }
    const w = window as unknown as { SpeechRecognition?: SpeechRecCtor; webkitSpeechRecognition?: SpeechRecCtor };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return;
    try {
      const rec = new Ctor();
      rec.lang = 'fa-IR';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (ev) => {
        const transcript = ev.results?.[0]?.[0]?.transcript || '';
        if (transcript) {
          handleQuery(transcript);
        }
      };
      rec.onerror = () => setListening(false);
      rec.onend = () => setListening(false);
      recRef.current = rec;
      setListening(true);
      flashMood('thinking', 0);
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const handleSizeChange = (nextSize: number) => {
    const clamped = clampGuideSize(nextSize);
    updatePrefs((prev) => ({
      ...prev,
      sizePx: clamped,
      minimized: false,
    }));
  };

  const handleResetDefaults = () => {
    updatePrefs(() => ({
      sizePx: DEFAULT_GUIDE_SIZE,
      menuPos: null,
      gamePos: null,
      minimized: false,
    }));
    setDragPx(null);
    flashMood('surprised', 800);
    soundEngine.playClick();
  };

  const onOrbPointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (pinchRef.current.active) return;
    if (dragRef.current.active) return;
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: basePx.x,
      origY: basePx.y,
      moved: false,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture issues on older WebViews
    }
  };

  const onOrbPointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (pinchRef.current.active) return;
    const d = dragRef.current;
    if (!d.active || d.pointerId !== e.pointerId) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (!d.moved && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) {
      d.moved = true;
      setIsDragging(true);
      flashMood('surprised', 0);
    }
    if (!d.moved) return;
    const nextX = Math.min(Math.max(safeBounds.minX, d.origX + dx), safeBounds.maxX);
    const nextY = Math.min(Math.max(safeBounds.minY, d.origY + dy), safeBounds.maxY);
    dragPxRef.current = { x: nextX, y: nextY };
    setDragPx({ x: nextX, y: nextY });
  };

  const onOrbPointerUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d.active || d.pointerId !== e.pointerId) return;
    const wasMoved = d.moved;
    const wasPinch = pinchRef.current.active;
    const finalPx = dragPxRef.current;
    d.active = false;
    dragPxRef.current = null;
    setIsDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }

    if (wasPinch) {
      setDragPx(null);
      return;
    }

    if (wasMoved && finalPx) {
      const norm = pxToNormalized(finalPx.x, finalPx.y, safeBounds);
      updatePrefs((prev) =>
        isGameScreen ? { ...prev, gamePos: norm } : { ...prev, menuPos: norm },
      );
      setDragPx(null);
      flashMood('happy', 650);
    } else {
      setDragPx(null);
      soundEngine.unlock();
      soundEngine.playQuizzyTap();
      flashMood('happy', 850);
      if (prefs.minimized) {
        updatePrefs((prev) => ({ ...prev, minimized: false }));
      } else {
        setOpen((o) => !o);
      }
    }
  };

  const onOrbPointerCancel = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (dragRef.current.pointerId === e.pointerId) {
      dragRef.current.active = false;
      dragPxRef.current = null;
      setIsDragging(false);
      setDragPx(null);
      setBotMood('idle');
    }
  };

  const onOrbTouchStart = (e: ReactTouchEvent<HTMLButtonElement>) => {
    if (e.touches.length === 2) {
      dragRef.current.active = false;
      dragRef.current.moved = true;
      dragPxRef.current = null;
      setIsDragging(false);
      setDragPx(null);
      pinchRef.current = {
        active: true,
        startDist: Math.max(12, getTouchDistance(e.touches[0], e.touches[1])),
        startSize: prefsRef.current.minimized ? COMPACT_MINIMIZED_SIZE : prefsRef.current.sizePx,
      };
      setIsPinching(true);
      flashMood('surprised', 0);
    }
  };

  const onOrbTouchMove = (e: ReactTouchEvent<HTMLButtonElement>) => {
    if (pinchRef.current.active && e.touches.length === 2) {
      const dist = getTouchDistance(e.touches[0], e.touches[1]);
      const ratio = dist / pinchRef.current.startDist;
      const nextSize = clampGuideSize(pinchRef.current.startSize * ratio);
      if (nextSize !== prefsRef.current.sizePx || prefsRef.current.minimized) {
        updatePrefs((prev) => ({ ...prev, sizePx: nextSize, minimized: false }));
      }
    }
  };

  const onOrbTouchEnd = (e: ReactTouchEvent<HTMLButtonElement>) => {
    if (pinchRef.current.active && e.touches.length < 2) {
      pinchRef.current.active = false;
      setIsPinching(false);
      flashMood('happy', 700);
    }
  };

  const curInfo = GUIDE_SCREEN_INFO[currentScreen];
  const sizePercent = Math.round((prefs.sizePx / DEFAULT_GUIDE_SIZE) * 100);

  return (
    <>
      {/* Travel Glide Overlay using the exact Quizzy mascot */}
      {gliding && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[70] flex items-center justify-center bg-black/25"
        >
          <div className="guide-glide-orb flex items-center justify-center">
            <QuizzyMascot
              asDiv
              hideShadow
              lite
              pixelSize={80}
              mood="happy"
              equipped={equipped}
            />
          </div>
        </div>
      )}

      {/* Floating Draggable & Pinch-Resizable Quizzy Mascot */}
      {!open && (
        <button
          type="button"
          onPointerDown={onOrbPointerDown}
          onPointerMove={onOrbPointerMove}
          onPointerUp={onOrbPointerUp}
          onPointerCancel={onOrbPointerCancel}
          onTouchStart={onOrbTouchStart}
          onTouchMove={onOrbTouchMove}
          onTouchEnd={onOrbTouchEnd}
          aria-label="بازکردن دستیار هوشمند کوئیزی"
          style={{
            width: `${displaySize}px`,
            height: `${displaySize}px`,
            left: 0,
            top: 0,
            transform: `translate3d(${Math.round(currentPx.x + minimizedOffset)}px, ${Math.round(currentPx.y)}px, 0)`,
            willChange: isDragging || isPinching ? 'transform' : 'auto',
          }}
          className={`fixed z-[45] flex items-center justify-center rounded-full bg-transparent p-0 border-0 touch-none select-none cursor-grab active:cursor-grabbing focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/80 ${
            isDragging || isPinching ? 'scale-105' : 'transition-opacity duration-200 active:scale-95'
          } ${prefs.minimized ? 'opacity-80' : isGameScreen ? 'opacity-[0.94]' : 'opacity-100'}`}
        >
          <QuizzyMascot
            asDiv
            hideShadow
            lite
            pixelSize={displaySize}
            mood={botMood}
            equipped={equipped}
          />
          {isPinching && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-indigo-950/90 px-2 py-0.5 text-[10px] font-black text-cyan-200 border border-cyan-300/45 tabular-nums"
            >
              {toFa(sizePercent)}٪
            </span>
          )}
        </button>
      )}

      {/* Smart Guide Chat Panel */}
      {open && (
        <div className="fixed bottom-[max(0.85rem,env(safe-area-inset-bottom))] inset-x-3 z-[60] mx-auto max-w-sm">
          <div className="glass-stage animate-pop-in flex max-h-[72dvh] flex-col overflow-hidden rounded-3xl shadow-2xl">
            {/* Header with exact Quizzy avatar */}
            <div className="flex items-center justify-between gap-2 border-b border-white/15 px-3 py-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center">
                  <QuizzyMascot
                    asDiv
                    hideShadow
                    lite
                    disableAura
                    pixelSize={40}
                    mood={botMood}
                    equipped={equipped}
                  />
                </span>
                <div className="min-w-0 leading-tight">
                  <div className="truncate text-xs font-black themed-text">دستیار هوشمند کوئیزی</div>
                  <div className="truncate text-[10px] font-bold themed-muted flex items-center gap-1">
                    <MapPin className="h-3 w-3 shrink-0" />
                    <span>{curInfo.title}</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const nextMin = !prefs.minimized;
                    updatePrefs((prev) => ({ ...prev, minimized: nextMin }));
                    if (nextMin) setOpen(false);
                  }}
                  title={prefs.minimized ? 'بازگرداندن اندازه عادی' : 'جمع‌وجور کردن در کنار صفحه'}
                  aria-label={prefs.minimized ? 'اندازه عادی' : 'کوچک‌کردن'}
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 hover:bg-white/20"
                >
                  {prefs.minimized ? <Maximize2 className="h-4 w-4" /> : <Minimize2 className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onHideTemporary();
                  }}
                  title="مخفی‌سازی موقت (بازگردانی از تنظیمات)"
                  aria-label="مخفی‌سازی"
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 hover:bg-white/20"
                >
                  <EyeOff className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    flashMood('happy', 600);
                  }}
                  aria-label="بستن"
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 hover:bg-white/20"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Touch-Friendly Size & Reset Strip */}
            <div className="flex items-center gap-2 border-b border-white/10 bg-black/15 px-3 py-2">
              <button
                type="button"
                onClick={() => handleSizeChange(prefs.sizePx - 8)}
                disabled={prefs.sizePx <= MIN_GUIDE_SIZE}
                aria-label="کوچک‌تر کردن کوئیزی"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 themed-text hover:bg-white/20 disabled:opacity-40 active:scale-95"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <div className="flex flex-1 flex-col gap-0.5 min-w-0">
                <div className="flex items-center justify-between text-[10px] font-bold themed-muted">
                  <span>اندازه کوئیزی</span>
                  <span className="tabular-nums text-cyan-200">{toFa(sizePercent)}٪</span>
                </div>
                <input
                  type="range"
                  min={MIN_GUIDE_SIZE}
                  max={MAX_GUIDE_SIZE}
                  step={2}
                  value={prefs.sizePx}
                  onChange={(e) => handleSizeChange(Number(e.target.value))}
                  aria-label="تنظیم اندازه دستیار رباتیک کوئیزی"
                  className="quiz-slider w-full cursor-pointer"
                />
              </div>
              <button
                type="button"
                onClick={() => handleSizeChange(prefs.sizePx + 8)}
                disabled={prefs.sizePx >= MAX_GUIDE_SIZE}
                aria-label="بزرگ‌تر کردن کوئیزی"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 themed-text hover:bg-white/20 disabled:opacity-40 active:scale-95"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleResetDefaults}
                title="بازنشانی اندازه و موقعیت پیش‌فرض"
                aria-label="بازنشانی اندازه و موقعیت"
                className="flex h-8 shrink-0 items-center gap-1 rounded-xl border border-amber-300/35 bg-amber-400/15 px-2 text-[10px] font-black text-amber-200 hover:bg-amber-400/25 active:scale-95"
              >
                <RotateCcw className="h-3 w-3" />
                <span>پیش‌فرض</span>
              </button>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-3 py-2.5 space-y-2 text-xs">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`max-w-[88%] whitespace-pre-line rounded-2xl px-3 py-2 leading-relaxed font-medium ${
                    m.role === 'user'
                      ? 'mr-auto bg-amber-400/25 border border-amber-300/40 text-amber-100'
                      : 'ml-auto bg-white/10 border border-white/15 themed-text'
                  }`}
                >
                  {m.text}
                </div>
              ))}
              <div ref={listEndRef} />
            </div>

            {/* Quick Navigation Chips */}
            <div className="flex gap-1.5 overflow-x-auto px-3 pb-2">
              {QUICK_CHIPS.map((c) => (
                <button
                  key={c.label}
                  type="button"
                  onClick={() => handleQuery(c.query)}
                  className="shrink-0 whitespace-nowrap rounded-xl border border-white/20 bg-white/10 px-2.5 py-1 text-[10px] font-black themed-text hover:bg-white/20 active:scale-95"
                >
                  {c.label}
                </button>
              ))}
            </div>

            {/* Input Form */}
            <form onSubmit={handleSubmit} className="flex items-center gap-1.5 border-t border-white/15 p-2.5">
              {speechSupported && (
                <button
                  type="button"
                  onClick={toggleVoice}
                  aria-label={listening ? 'توقف ضبط صدا' : 'ورودی صوتی'}
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                    listening
                      ? 'border-rose-300 bg-rose-500 text-white animate-pulse'
                      : 'border-white/20 bg-white/10 themed-text'
                  }`}
                >
                  {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                </button>
              )}
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="بپرس الان کجام یا کجا ببرمت..."
                className="min-h-[40px] flex-1 rounded-xl border border-white/20 bg-black/30 px-3 text-xs font-bold themed-text placeholder:opacity-65 focus:outline-none focus:border-cyan-300"
              />
              <button
                type="submit"
                aria-label="ارسال"
                className="btn-3d btn-3d-gold flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
