import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Atom,
  Brain,
  Clock,
  Crown,
  Flame,
  Gamepad2,
  Globe2,
  Heart,
  Landmark,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Star,
  Trophy,
} from 'lucide-react';
import { Difficulty, EquippedCosmetics, QuizzyMood } from '../../types/game';
import { soundEngine } from '../../utils/audio';
import { formatFaNumber, shuffleArray, toFa } from '../../utils/persian';
import { ConfettiBurst } from '../ConfettiBurst';
import { QuizzyMascot } from '../QuizzyMascot';
import { useI18n } from '../../i18n/I18nContext';

interface MemoryCard {
  uid: string;
  pairId: number;
  flipped: boolean;
  matched: boolean;
}

interface MemoryScreenProps {
  equipped: EquippedCosmetics;
  onComplete: (result: {
    difficulty: Difficulty;
    score: number;
    pairsCount: number;
    moves: number;
    timeLeft: number;
    stars: number;
    xpEarned: number;
    coinsEarned: number;
    won: boolean;
  }) => void;
  onBack: () => void;
}

const CARD_ICONS = [
  { id: 0, Icon: Star, color: 'text-yellow-300' },
  { id: 1, Icon: Flame, color: 'text-orange-400' },
  { id: 2, Icon: Atom, color: 'text-cyan-300' },
  { id: 3, Icon: Crown, color: 'text-amber-300' },
  { id: 4, Icon: Heart, color: 'text-rose-400' },
  { id: 5, Icon: Brain, color: 'text-fuchsia-300' },
  { id: 6, Icon: Trophy, color: 'text-yellow-400' },
  { id: 7, Icon: Gamepad2, color: 'text-sky-300' },
  { id: 8, Icon: Globe2, color: 'text-emerald-300' },
  { id: 9, Icon: Lightbulb, color: 'text-lime-300' },
  { id: 10, Icon: Landmark, color: 'text-amber-200' },
  { id: 11, Icon: Sparkles, color: 'text-violet-300' },
];

const LEVEL_CFG: Record<Difficulty, { pairs: number; time: number; cols: string; label: string; coins: number }> = {
  easy: { pairs: 6, time: 55, cols: 'grid-cols-3', label: 'آسان (۱۲ کارت)', coins: 40 },
  medium: { pairs: 8, time: 65, cols: 'grid-cols-4', label: 'متوسط (۱۶ کارت)', coins: 65 },
  hard: { pairs: 10, time: 75, cols: 'grid-cols-4 sm:grid-cols-5', label: 'سخت (۲۰ کارت)', coins: 95 },
};

export function MemoryScreen({ equipped, onComplete, onBack }: MemoryScreenProps) {
  const { ui } = useI18n();
  const [difficulty, setDifficulty] = useState<Difficulty | null>(null);
  const [cards, setCards] = useState<MemoryCard[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [timeLeft, setTimeLeft] = useState(60);
  const [previewing, setPreviewing] = useState(false);
  const [mood, setMood] = useState<QuizzyMood>('idle');
  const [speech, setSpeech] = useState('کارت‌ها رو خوب به خاطر بسپار!');
  const [confettiKey, setConfettiKey] = useState(0);
  const [locked, setLocked] = useState(false);
  const [finished, setFinished] = useState(false);

  const startMemory = (diff: Difficulty) => {
    soundEngine.playClick();
    const cfg = LEVEL_CFG[diff];
    const pairs = Array.from({ length: cfg.pairs }, (_, i) => i);
    const deck: MemoryCard[] = shuffleArray([...pairs, ...pairs]).map((pairId, idx) => ({
      uid: `${pairId}-${idx}`,
      pairId,
      flipped: true,
      matched: false,
    }));
    setDifficulty(diff);
    setCards(deck);
    setSelected([]);
    setMoves(0);
    setTimeLeft(cfg.time);
    setFinished(false);
    setLocked(true);
    setPreviewing(true);
    setMood('surprised');
    setSpeech('۳ ثانیه نگاه کن و جای جفت‌ها رو حفظ شو!');

    window.setTimeout(() => {
      setCards((prev) => prev.map((c) => ({ ...c, flipped: false })));
      setPreviewing(false);
      setLocked(false);
      setMood('thinking');
      setSpeech('حالا جفت‌های مشابه رو پیدا کن!');
    }, 2400);
  };

  useEffect(() => {
    if (!difficulty || previewing || finished) return;
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          setFinished(true);
          soundEngine.playWrong();
          setMood('sad');
          const matchedCount = cards.filter((c) => c.matched).length / 2;
          onComplete({
            difficulty,
            score: Math.round(matchedCount * 90),
            pairsCount: matchedCount,
            moves,
            timeLeft: 0,
            stars: matchedCount >= 3 ? 1 : 0,
            xpEarned: matchedCount * 15,
            coinsEarned: Math.max(10, matchedCount * 6),
            won: false,
          });
          return 0;
        }
        if (prev <= 6) soundEngine.playTick(true);
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [difficulty, previewing, finished, cards, moves, onComplete]);

  const handleCardClick = (index: number) => {
    if (locked || finished || !difficulty) return;
    const card = cards[index];
    if (!card || card.flipped || card.matched || selected.includes(index)) return;

    soundEngine.playClick();
    const nextCards = cards.map((c, i) => (i === index ? { ...c, flipped: true } : c));
    const nextSelected = [...selected, index];
    setCards(nextCards);
    setSelected(nextSelected);

    if (nextSelected.length === 2) {
      setMoves((m) => m + 1);
      setLocked(true);
      const [a, b] = nextSelected;
      if (nextCards[a].pairId === nextCards[b].pairId) {
        soundEngine.playCorrect(2);
        setMood('happy');
        setSpeech('عالی! یه جفت درست پیدا کردی!');
        setConfettiKey((k) => k + 1);

        window.setTimeout(() => {
          setCards((prev) => {
            const updated = prev.map((c, i) => (i === a || i === b ? { ...c, matched: true } : c));
            const allMatched = updated.every((c) => c.matched);
            if (allMatched && !finished) {
              setFinished(true);
              const cfg = LEVEL_CFG[difficulty];
              const score = Math.round(cfg.pairs * 140 + timeLeft * 12 - moves * 8);
              const safeScore = Math.max(200, score);
              const stars = moves <= cfg.pairs + 4 ? 3 : moves <= cfg.pairs + 8 ? 2 : 1;
              onComplete({
                difficulty,
                score: safeScore,
                pairsCount: cfg.pairs,
                moves: moves + 1,
                timeLeft,
                stars,
                xpEarned: 60 + stars * 35,
                coinsEarned: cfg.coins + stars * 15,
                won: true,
              });
            }
            return updated;
          });
          setSelected([]);
          setLocked(false);
          setMood('thinking');
        }, 380);
      } else {
        soundEngine.playWrong();
        setMood('sad');
        setSpeech('این دوتا همسان نبودن، دوباره امتحان کن!');
        window.setTimeout(() => {
          setCards((prev) =>
            prev.map((c, i) => (i === a || i === b ? { ...c, flipped: false } : c)),
          );
          setSelected([]);
          setLocked(false);
          setMood('thinking');
        }, 680);
      }
    }
  };

  if (!difficulty) {
    return (
      <div className="animate-screen-enter flex min-h-dvh w-full flex-col px-4 py-5 sm:px-6 max-w-md mx-auto">
        <header className="flex items-center justify-between gap-3 mb-5">
          <button
            type="button"
            onClick={onBack}
            aria-label={ui.back}
            className="btn-3d btn-3d-purple flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
          >
            <ArrowRight className="h-6 w-6" />
          </button>
          <div className="text-center flex-1">
            <h2 className="text-2xl font-black text-amber-300">{ui.memoryTitle}</h2>
            <p className="text-xs font-medium text-cyan-200">سطح بازی کارت‌های جفتی را انتخاب کن</p>
          </div>
          <div className="w-12" />
        </header>

        <div className="flex justify-center my-3">
          <QuizzyMascot mood="idle" size="md" equipped={equipped} speech="ببینیم حافظه تصویری‌ت چقدر قویه!" />
        </div>

        <div className="space-y-3.5 mt-4">
          {(['easy', 'medium', 'hard'] as Difficulty[]).map((d) => {
            const cfg = LEVEL_CFG[d];
            return (
              <button
                key={d}
                type="button"
                onClick={() => startMemory(d)}
                className={`btn-3d flex w-full items-center justify-between rounded-3xl p-5 text-right ${
                  d === 'easy' ? 'btn-3d-green' : d === 'medium' ? 'btn-3d-blue' : 'btn-3d-purple'
                }`}
              >
                <div>
                  <div className="text-xl font-black">{cfg.label}</div>
                  <div className="text-xs font-bold opacity-90 tabular-nums mt-0.5">
                    زمان: {toFa(cfg.time)} ثانیه · جایزه تا {toFa(cfg.coins + 45)} سکه
                  </div>
                </div>
                <Sparkles className="h-7 w-7 shrink-0" />
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  const cfg = LEVEL_CFG[difficulty];
  const matchedPairs = cards.filter((c) => c.matched).length / 2;

  return (
    <div className="animate-screen-enter flex min-h-dvh w-full flex-col px-3.5 py-3.5 sm:px-6 max-w-lg mx-auto">
      <ConfettiBurst triggerKey={confettiKey} count={18} />

      <header className="flex items-center justify-between gap-2 mb-3">
        <button
          type="button"
          onClick={onBack}
          aria-label={ui.back}
          className="btn-3d btn-3d-purple flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
        >
          <ArrowRight className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-3 rounded-2xl bg-indigo-950/75 border border-cyan-300/40 px-3 py-1.5 text-xs font-black tabular-nums">
          <span className="text-emerald-300">جفت: {toFa(matchedPairs)}/{toFa(cfg.pairs)}</span>
          <span aria-hidden="true" className="text-white/30">|</span>
          <span className="text-amber-300">حرکت: {toFa(moves)}</span>
        </div>

        <button
          type="button"
          onClick={() => startMemory(difficulty)}
          aria-label={ui.retry}
          className="btn-3d btn-3d-cyan flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
        >
          <RotateCcw className="h-5 w-5" />
        </button>
      </header>

      <div className="flex items-center justify-between gap-2 mb-2 px-1">
        <QuizzyMascot mood={mood} size="xs" equipped={equipped} />
        <div className="flex-1 rounded-2xl bg-white/95 px-3 py-2 text-xs font-bold text-indigo-950 text-right shadow-md">
          {speech}
        </div>
        <div className={`flex items-center gap-1 rounded-2xl border-2 px-3 py-2 font-black tabular-nums shrink-0 ${
          timeLeft <= 10 ? 'animate-timer-pulse bg-rose-600 border-rose-200 text-white' : 'bg-indigo-950/80 border-cyan-300/45 text-cyan-200'
        }`}>
          <Clock className="h-4 w-4" />
          <span>{toFa(timeLeft)}</span>
        </div>
      </div>

      <div className={`grid ${cfg.cols} gap-2.5 flex-1 content-center py-2`}>
        {cards.map((card, idx) => {
          const item = CARD_ICONS[card.pairId % CARD_ICONS.length];
          const IconComp = item.Icon;
          const isOpen = card.flipped || card.matched;
          return (
            <button
              key={card.uid}
              type="button"
              onClick={() => handleCardClick(idx)}
              className={`btn-3d flex aspect-square min-h-[68px] items-center justify-center rounded-2xl border-2 transition-all duration-200 ${
                card.matched
                  ? 'bg-gradient-to-br from-emerald-500/80 to-teal-700/80 border-emerald-200 scale-95'
                  : isOpen
                    ? 'bg-gradient-to-br from-indigo-800 to-purple-900 border-yellow-300'
                    : 'bg-gradient-to-br from-violet-600 to-indigo-800 border-cyan-300/50'
              }`}
              style={{ boxShadow: isOpen ? '0 4px 0 #1e1b4b' : '0 6px 0 #1e1b4b' }}
            >
              {isOpen ? (
                <IconComp className={`h-8 w-8 sm:h-10 sm:w-10 ${item.color} drop-shadow-md`} />
              ) : (
                <span className="text-2xl font-black text-cyan-200/75">؟</span>
              )}
            </button>
          );
        })}
      </div>

      <div className="text-center text-xs font-bold text-indigo-200/80 pt-1 tabular-nums">
        امتیاز تقریبی: {formatFaNumber(Math.max(0, matchedPairs * 140 + timeLeft * 10))}
      </div>
    </div>
  );
}
