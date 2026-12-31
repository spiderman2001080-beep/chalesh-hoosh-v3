import { useEffect, useRef, useState } from 'react';
import { Brain, Clock, Eye, Lightbulb, RotateCcw } from 'lucide-react';
import { MEMORY_PRO_LEVELS, MemoryProMode } from '../../data/memoryLevels';
import { GamesSuiteState } from '../../types/gamesSuite';
import { toFa } from '../../utils/persian';
import { suiteAudio } from '../../utils/suiteAudio';
import { SuiteCompleteModal, SuiteLevelMap, SuiteTopBar } from '../games/SuiteChrome';

interface MemoryProScreenProps {
  suiteState: GamesSuiteState;
  coins: number;
  isOwnerVerified?: boolean;
  syncStatus: 'offline' | 'syncing' | 'synced';
  onSpendCoins: (amount: number) => boolean;
  onCompleteLevel: (
    gameId: 'memory_pro',
    levelId: string,
    levelIndex: number,
    totalLevels: number,
    result: { score: number; stars: 1 | 2 | 3; coinsEarned: number; xpEarned: number; moves?: number; timeSec?: number },
  ) => void;
  onExit: () => void;
  registerBackHandler?: (fn: (() => boolean) | null) => void;
}

interface CardItem {
  uid: string;
  pairId: string;
  content: string;
}

const HINT_COST = 20;

function shuffleArr<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function modeLabel(mode: MemoryProMode): string {
  if (mode === 'classic') return 'کلاسیک';
  if (mode === 'speed') return 'سرعتی';
  if (mode === 'concept') return 'تطبیق مفهومی';
  return 'دنباله نوری';
}

export function MemoryProScreen({
  suiteState,
  coins,
  isOwnerVerified,
  syncStatus,
  onSpendCoins,
  onCompleteLevel,
  onExit,
  registerBackHandler,
}: MemoryProScreenProps) {
  const [view, setView] = useState<'map' | 'play'>('map');
  const [idx, setIdx] = useState(0);
  const [cards, setCards] = useState<CardItem[]>([]);
  const [flipped, setFlipped] = useState<string[]>([]);
  const [matched, setMatched] = useState<string[]>([]);
  const [peeking, setPeeking] = useState(false);
  const [moves, setMoves] = useState(0);
  const [timeLeft, setTimeLeft] = useState(60);
  const [failed, setFailed] = useState(false);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [completeData, setCompleteData] = useState<{ score: number; stars: 1 | 2 | 3; coinsEarned: number; xpEarned: number } | null>(null);

  // Sequence mode state
  const [seqTarget, setSeqTarget] = useState<number[]>([]);
  const [seqUser, setSeqUser] = useState<number[]>([]);
  const [seqLit, setSeqLit] = useState<number | null>(null);
  const [seqShowing, setSeqShowing] = useState(false);
  const [seqStatus, setSeqStatus] = useState<string>('');

  const lockRef = useRef(false);
  const timersRef = useRef<number[]>([]);

  const level = MEMORY_PRO_LEVELS[idx];
  const progress = suiteState.games.memory_pro;

  const clearTimers = () => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
  };

  useEffect(() => () => clearTimers(), []);

  useEffect(() => {
    if (!registerBackHandler) return;
    const h = () => {
      if (view === 'play') {
        clearTimers();
        setView('map');
        return true;
      }
      onExit();
      return true;
    };
    registerBackHandler(h);
    return () => registerBackHandler(null);
  }, [registerBackHandler, view, onExit]);

  const playSequenceDemo = (target: number[]) => {
    clearTimers();
    setSeqShowing(true);
    setSeqUser([]);
    setSeqStatus('الگوی نورانی را به خاطر بسپار...');
    target.forEach((cell, i) => {
      const t1 = window.setTimeout(() => {
        setSeqLit(cell);
        suiteAudio.flip();
      }, 450 + i * 680);
      const t2 = window.setTimeout(() => {
        setSeqLit(null);
      }, 450 + i * 680 + 420);
      timersRef.current.push(t1, t2);
    });
    const tDone = window.setTimeout(() => {
      setSeqShowing(false);
      setSeqStatus('حالا همان ترتیب را لمس کن!');
    }, 450 + target.length * 680 + 160);
    timersRef.current.push(tDone);
  };

  const startLevel = (nextIdx: number) => {
    clearTimers();
    lockRef.current = false;
    suiteAudio.tap();
    const spec = MEMORY_PRO_LEVELS[nextIdx];
    setIdx(nextIdx);
    setMoves(0);
    setHintsUsed(0);
    setFailed(false);
    setCompleteData(null);
    setTimeLeft(spec.timeLimitSec);
    setFlipped([]);
    setMatched([]);

    if (spec.mode === 'sequence') {
      const totalCells = (spec.sequenceGrid || 3) ** 2;
      const len = spec.sequenceLength || 4;
      const seq: number[] = [];
      for (let i = 0; i < len; i++) {
        seq.push(Math.floor(Math.random() * totalCells));
      }
      setSeqTarget(seq);
      setCards([]);
      setView('play');
      playSequenceDemo(seq);
      return;
    }

    const deck: CardItem[] = [];
    for (const p of spec.pairs || []) {
      deck.push({ uid: `${p.pairId}-a`, pairId: p.pairId, content: p.a });
      deck.push({ uid: `${p.pairId}-b`, pairId: p.pairId, content: p.b });
    }
    setCards(shuffleArr(deck));
    setPeeking(spec.peekMs > 0);
    setView('play');
    if (spec.peekMs > 0) {
      const t = window.setTimeout(() => setPeeking(false), spec.peekMs);
      timersRef.current.push(t);
    }
  };

  // Countdown timer
  useEffect(() => {
    if (view !== 'play' || completeData || failed || peeking || seqShowing) return;
    if (timeLeft <= 0) {
      suiteAudio.wrong();
      setFailed(true);
      return;
    }
    const t = window.setTimeout(() => setTimeLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [view, timeLeft, completeData, failed, peeking, seqShowing]);

  const finishWin = (finalMoves: number) => {
    clearTimers();
    suiteAudio.complete();
    const stars: 1 | 2 | 3 = hintsUsed === 0 && timeLeft >= Math.round(level.timeLimitSec * 0.35) ? 3 : hintsUsed <= 1 ? 2 : 1;
    const score = Math.max(220, 600 + timeLeft * 8 - finalMoves * 10 - hintsUsed * 90);
    const elapsedSec = Math.max(3, level.timeLimitSec - timeLeft);
    onCompleteLevel('memory_pro', level.id, idx, MEMORY_PRO_LEVELS.length, {
      score,
      stars,
      coinsEarned: level.rewardCoins,
      xpEarned: level.rewardXp,
      moves: finalMoves,
      timeSec: elapsedSec,
    });
    setCompleteData({
      score,
      stars,
      coinsEarned: level.rewardCoins,
      xpEarned: level.rewardXp,
    });
  };

  const handleCardFlip = (card: CardItem) => {
    if (peeking || failed || completeData || lockRef.current) return;
    if (matched.includes(card.pairId) || flipped.includes(card.uid)) return;
    suiteAudio.flip();
    const nextFlipped = [...flipped, card.uid];
    setFlipped(nextFlipped);
    if (nextFlipped.length === 2) {
      const nextMoves = moves + 1;
      setMoves(nextMoves);
      const first = cards.find((c) => c.uid === nextFlipped[0]);
      if (first && first.pairId === card.pairId) {
        suiteAudio.match();
        const nextMatched = [...matched, card.pairId];
        setMatched(nextMatched);
        setFlipped([]);
        if (nextMatched.length >= (level.pairs?.length || 0)) {
          window.setTimeout(() => finishWin(nextMoves), 360);
        }
      } else {
        lockRef.current = true;
        const t = window.setTimeout(() => {
          setFlipped([]);
          lockRef.current = false;
        }, 620);
        timersRef.current.push(t);
      }
    }
  };

  const handleSeqTap = (cell: number) => {
    if (seqShowing || failed || completeData) return;
    suiteAudio.tap();
    setSeqLit(cell);
    const t = window.setTimeout(() => setSeqLit(null), 180);
    timersRef.current.push(t);
    const step = seqUser.length;
    const nextMoves = moves + 1;
    setMoves(nextMoves);
    if (cell === seqTarget[step]) {
      const nextUser = [...seqUser, cell];
      setSeqUser(nextUser);
      if (nextUser.length >= seqTarget.length) {
        suiteAudio.match();
        window.setTimeout(() => finishWin(nextMoves), 280);
      }
    } else {
      suiteAudio.wrong();
      setSeqStatus('اشتباه شد! دوباره نمایش می‌دهم...');
      const t2 = window.setTimeout(() => playSequenceDemo(seqTarget), 750);
      timersRef.current.push(t2);
    }
  };

  const handleHint = () => {
    if (completeData || failed || peeking || seqShowing) return;
    if (!isOwnerVerified && coins < HINT_COST) {
      suiteAudio.wrong();
      return;
    }
    if (!isOwnerVerified && !onSpendCoins(HINT_COST)) return;
    suiteAudio.hint();
    setHintsUsed((h) => h + 1);
    if (level.mode === 'sequence') {
      playSequenceDemo(seqTarget);
    } else {
      setPeeking(true);
      const t = window.setTimeout(() => setPeeking(false), 1500);
      timersRef.current.push(t);
    }
  };

  const gridCols = cards.length <= 8 ? 4 : cards.length <= 12 ? 4 : 5;

  return (
    <div className="animate-screen-enter flex min-h-dvh w-full flex-col">
      <SuiteTopBar
        title={view === 'play' ? `حافظه‌چی · ${level.title}` : 'حافظه‌چی'}
        subtitle={
          view === 'play'
            ? `${modeLabel(level.mode)} · حرکت: ${toFa(moves)}`
            : '۱۵ مرحله در ۴ حالت کلاسیک، سرعتی، مفهومی و دنباله'
        }
        coins={coins}
        isOwnerVerified={isOwnerVerified}
        syncStatus={syncStatus}
        onBack={() => {
          if (view === 'play') {
            clearTimers();
            setView('map');
          } else onExit();
        }}
        rightExtra={
          view === 'play' ? (
            <span className={`inline-flex h-9 items-center gap-1 rounded-xl border border-white/20 bg-black/25 px-2 text-xs font-black tabular-nums ${timeLeft <= 12 ? 'text-rose-300 animate-pulse' : 'text-cyan-200'}`}>
              <Clock className="h-3.5 w-3.5" />
              {toFa(timeLeft)}
            </span>
          ) : null
        }
      />

      {view === 'map' ? (
        <SuiteLevelMap
          gameTitle="حافظه‌چی"
          gameDescription="حافظه‌ات را با ۴ سبک متفاوت بسنج: جفت‌یابی کلاسیک، سرعتی، تطبیق مفهومی/ریاضی و الگوی نورانی!"
          accentGradient="linear-gradient(135deg, #ec4899, #7c3aed)"
          icon={<Brain className="h-8 w-8" />}
          items={MEMORY_PRO_LEVELS.map((l) => ({
            id: l.id,
            number: l.number,
            title: l.title,
            tag: modeLabel(l.mode),
          }))}
          progress={progress}
          onSelectLevel={startLevel}
          onResume={() => startLevel(Math.min(progress.lastLevelIndex, MEMORY_PRO_LEVELS.length - 1))}
        />
      ) : (
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-3 sm:px-4 pb-8">
          {level.mode === 'sequence' ? (
            <section className="glass-stage rounded-3xl p-5 space-y-4 text-center">
              <div className="text-sm font-black themed-accent-text">{seqStatus}</div>
              <div className="text-xs font-bold themed-muted tabular-nums">
                پیشرفت: {toFa(seqUser.length)} از {toFa(seqTarget.length)}
              </div>
              <div
                className="mx-auto grid gap-2.5 max-w-[290px] w-full aspect-square"
                style={{ gridTemplateColumns: `repeat(${level.sequenceGrid || 3}, 1fr)` }}
                dir="ltr"
              >
                {Array.from({ length: (level.sequenceGrid || 3) ** 2 }, (_, cell) => {
                  const lit = seqLit === cell;
                  return (
                    <button
                      key={cell}
                      type="button"
                      onClick={() => handleSeqTap(cell)}
                      className={`rounded-2xl border-2 transition-all duration-150 active:scale-95 ${
                        lit
                          ? 'border-yellow-100 bg-gradient-to-br from-amber-300 to-fuchsia-500 scale-105 shadow-[0_0_24px_rgba(253,224,71,0.75)]'
                          : 'border-white/25 bg-white/10 hover:bg-white/15'
                      }`}
                    />
                  );
                })}
              </div>
            </section>
          ) : (
            <section className="glass-stage rounded-3xl p-3 sm:p-4 space-y-3">
              {peeking && (
                <div className="rounded-xl bg-amber-400/20 border border-amber-300/50 py-1.5 text-center text-xs font-black text-amber-200 flex items-center justify-center gap-1.5">
                  <Eye className="h-4 w-4" />
                  <span>کارت‌ها را به خاطر بسپار!</span>
                </div>
              )}
              <div
                className="grid gap-2"
                style={{ gridTemplateColumns: `repeat(${gridCols}, minmax(0, 1fr))` }}
                dir="ltr"
              >
                {cards.map((card) => {
                  const isOpen = peeking || flipped.includes(card.uid) || matched.includes(card.pairId);
                  const isDone = matched.includes(card.pairId);
                  return (
                    <button
                      key={card.uid}
                      type="button"
                      onClick={() => handleCardFlip(card)}
                      className="mem-card-wrap aspect-[3/4] w-full"
                      aria-label={isOpen ? card.content : 'کارت پنهان'}
                    >
                      <div className={`mem-card-inner ${isOpen ? 'is-flipped' : ''}`}>
                        <div className="mem-card-face mem-card-back rounded-2xl border-2 border-purple-200/40 bg-gradient-to-br from-violet-600 to-indigo-800 text-2xl font-black text-white/75 shadow-md">
                          ؟
                        </div>
                        <div
                          className={`mem-card-face mem-card-front rounded-2xl border-2 px-1 text-center font-black shadow-lg ${
                            isDone
                              ? 'border-emerald-200 bg-gradient-to-br from-emerald-400 to-teal-600 text-slate-950'
                              : 'border-amber-200 bg-gradient-to-br from-white to-indigo-100 text-slate-900'
                          } ${card.content.length > 2 ? 'text-xs sm:text-sm leading-tight' : 'text-2xl sm:text-3xl'}`}
                        >
                          {card.content}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleHint}
              className="btn-3d btn-3d-option flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl text-xs font-black"
            >
              <Lightbulb className="h-4 w-4 text-amber-300" />
              <span>{level.mode === 'sequence' ? 'نمایش مجدد' : 'نگاه کوتاه'} ({isOwnerVerified ? 'رایگان' : toFa(HINT_COST)})</span>
            </button>
            <button
              type="button"
              onClick={() => startLevel(idx)}
              className="btn-3d btn-3d-option flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl text-xs font-black"
            >
              <RotateCcw className="h-4 w-4" />
              <span>شروع دوباره</span>
            </button>
          </div>
        </main>
      )}

      {failed && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="glass-stage animate-pop-in w-full max-w-sm rounded-3xl p-6 text-center space-y-4">
            <Clock className="h-12 w-12 mx-auto text-rose-300" />
            <h3 className="text-xl font-black themed-text">زمان به پایان رسید!</h3>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => startLevel(idx)}
                className="btn-3d btn-3d-gold min-h-[48px] rounded-2xl text-sm font-black"
              >
                تلاش دوباره
              </button>
              <button
                type="button"
                onClick={() => {
                  setFailed(false);
                  setView('map');
                }}
                className="btn-3d btn-3d-option min-h-[48px] rounded-2xl text-sm font-black"
              >
                نقشه مراحل
              </button>
            </div>
          </div>
        </div>
      )}

      <SuiteCompleteModal
        open={Boolean(completeData)}
        title={`آفرین! ${level.title}`}
        score={completeData?.score ?? 0}
        stars={completeData?.stars ?? 3}
        coinsEarned={completeData?.coinsEarned ?? 0}
        xpEarned={completeData?.xpEarned ?? 0}
        hasNext={idx < MEMORY_PRO_LEVELS.length - 1}
        onNext={() => startLevel(idx + 1)}
        onReplay={() => startLevel(idx)}
        onMap={() => {
          setCompleteData(null);
          setView('map');
        }}
      />
    </div>
  );
}
