import { useEffect, useState } from 'react';
import { Calculator, Delete, Lightbulb, RotateCcw } from 'lucide-react';
import { NUMBER_LEVELS, NumberLevelSpec } from '../../data/numberLevels';
import { GamesSuiteState } from '../../types/gamesSuite';
import { toFa } from '../../utils/persian';
import { suiteAudio } from '../../utils/suiteAudio';
import { SuiteCompleteModal, SuiteLevelMap, SuiteTopBar } from '../games/SuiteChrome';

interface NumbersScreenProps {
  suiteState: GamesSuiteState;
  coins: number;
  isOwnerVerified?: boolean;
  syncStatus: 'offline' | 'syncing' | 'synced';
  onSpendCoins: (amount: number) => boolean;
  onCompleteLevel: (
    gameId: 'numbers',
    levelId: string,
    levelIndex: number,
    totalLevels: number,
    result: { score: number; stars: 1 | 2 | 3; coinsEarned: number; xpEarned: number; moves?: number; timeSec?: number },
  ) => void;
  onExit: () => void;
  registerBackHandler?: (fn: (() => boolean) | null) => void;
}

const HINT_COST = 20;

/** Safe left-to-right arithmetic evaluator supporting +, -, *, parentheses-free with operator precedence */
function evalSimpleExpr(tokens: string[]): number | null {
  if (tokens.length === 0 || tokens.length % 2 === 0) return null;
  const nums: number[] = [];
  const ops: string[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (i % 2 === 0) {
      const n = Number(t);
      if (!Number.isFinite(n)) return null;
      nums.push(n);
    } else {
      if (t !== '+' && t !== '-' && t !== '×') return null;
      ops.push(t);
    }
  }
  // Multiplication first
  const n2: number[] = [nums[0]];
  const o2: string[] = [];
  for (let i = 0; i < ops.length; i++) {
    if (ops[i] === '×') {
      n2[n2.length - 1] = n2[n2.length - 1] * nums[i + 1];
    } else {
      o2.push(ops[i]);
      n2.push(nums[i + 1]);
    }
  }
  let res = n2[0];
  for (let i = 0; i < o2.length; i++) {
    res = o2[i] === '+' ? res + n2[i + 1] : res - n2[i + 1];
  }
  return res;
}

function modeBadge(kind: NumberLevelSpec['kind']): string {
  if (kind === 'sliding') return 'پازل لغزنده';
  if (kind === 'sequence') return 'الگوی عددی';
  return 'محاسبه هدف';
}

export function NumbersScreen({
  suiteState,
  coins,
  isOwnerVerified,
  syncStatus,
  onSpendCoins,
  onCompleteLevel,
  onExit,
  registerBackHandler,
}: NumbersScreenProps) {
  const [view, setView] = useState<'map' | 'play'>('map');
  const [idx, setIdx] = useState(0);
  const [board, setBoard] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [hintText, setHintText] = useState<string | null>(null);
  const [wrongMsg, setWrongMsg] = useState<string | null>(null);
  const [tokens, setTokens] = useState<string[]>([]);
  const [usedIndices, setUsedIndices] = useState<number[]>([]);
  const [startMs, setStartMs] = useState(Date.now());
  const [completeData, setCompleteData] = useState<{ score: number; stars: 1 | 2 | 3; coinsEarned: number; xpEarned: number } | null>(null);

  const level = NUMBER_LEVELS[idx];
  const progress = suiteState.games.numbers;

  useEffect(() => {
    if (!registerBackHandler) return;
    const h = () => {
      if (view === 'play') {
        setView('map');
        return true;
      }
      onExit();
      return true;
    };
    registerBackHandler(h);
    return () => registerBackHandler(null);
  }, [registerBackHandler, view, onExit]);

  const startLevel = (nextIdx: number) => {
    suiteAudio.tap();
    const spec = NUMBER_LEVELS[nextIdx];
    setIdx(nextIdx);
    setMoves(0);
    setHintsUsed(0);
    setHintText(null);
    setWrongMsg(null);
    setTokens([]);
    setUsedIndices([]);
    setStartMs(Date.now());
    setCompleteData(null);
    if (spec.kind === 'sliding') {
      setBoard([...spec.initialBoard]);
    } else {
      setBoard([]);
    }
    setView('play');
  };

  const finish = (totalMoves: number) => {
    suiteAudio.complete();
    const elapsedSec = Math.max(3, Math.round((Date.now() - startMs) / 1000));
    let stars: 1 | 2 | 3 = hintsUsed === 0 ? 3 : hintsUsed === 1 ? 2 : 1;
    if (level.kind === 'sliding' && totalMoves > level.parMoves * 1.4) {
      stars = Math.min(stars, 2) as 1 | 2 | 3;
    }
    const score = Math.max(200, 750 - hintsUsed * 120 - totalMoves * 6 - Math.min(150, elapsedSec));
    onCompleteLevel('numbers', level.id, idx, NUMBER_LEVELS.length, {
      score,
      stars,
      coinsEarned: level.rewardCoins,
      xpEarned: level.rewardXp,
      moves: totalMoves,
      timeSec: elapsedSec,
    });
    setCompleteData({
      score,
      stars,
      coinsEarned: level.rewardCoins,
      xpEarned: level.rewardXp,
    });
  };

  const handleSlideTile = (pos: number) => {
    if (level.kind !== 'sliding' || completeData) return;
    const size = level.gridSize;
    const blank = board.indexOf(0);
    const r1 = Math.floor(pos / size);
    const c1 = pos % size;
    const r2 = Math.floor(blank / size);
    const c2 = blank % size;
    if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return;
    suiteAudio.tap();
    const next = [...board];
    next[blank] = next[pos];
    next[pos] = 0;
    const nextMoves = moves + 1;
    setBoard(next);
    setMoves(nextMoves);
    const solved = next.every((v, i) => v === (i + 1) % (size * size));
    if (solved) {
      window.setTimeout(() => finish(nextMoves), 220);
    }
  };

  const handlePickSequence = (val: number) => {
    if (level.kind !== 'sequence' || completeData) return;
    const nextMoves = moves + 1;
    setMoves(nextMoves);
    if (val === level.answer) {
      suiteAudio.match();
      setWrongMsg(null);
      finish(nextMoves);
    } else {
      suiteAudio.wrong();
      setWrongMsg('این عدد الگوی درستی نمی‌سازد. دوباره بررسی کن!');
    }
  };

  const handleAddNum = (n: number, numIdx: number) => {
    if (level.kind !== 'target_math' || usedIndices.includes(numIdx)) return;
    if (tokens.length % 2 === 1) return; // need operator
    suiteAudio.tap();
    setWrongMsg(null);
    setTokens((t) => [...t, String(n)]);
    setUsedIndices((u) => [...u, numIdx]);
  };

  const handleAddOp = (op: '+' | '-' | '×') => {
    if (level.kind !== 'target_math' || tokens.length % 2 === 0) return;
    suiteAudio.tap();
    setWrongMsg(null);
    setTokens((t) => [...t, op]);
  };

  const handleUndoToken = () => {
    if (tokens.length === 0) return;
    suiteAudio.tap();
    const lastIsNum = tokens.length % 2 === 1;
    setTokens((t) => t.slice(0, -1));
    if (lastIsNum) setUsedIndices((u) => u.slice(0, -1));
  };

  const handleCheckTarget = () => {
    if (level.kind !== 'target_math' || completeData) return;
    const val = evalSimpleExpr(tokens);
    const nextMoves = moves + 1;
    setMoves(nextMoves);
    if (val === null) {
      suiteAudio.wrong();
      setWrongMsg('عبارت ریاضی کامل نیست.');
      return;
    }
    if (val === level.target) {
      suiteAudio.match();
      finish(nextMoves);
    } else {
      suiteAudio.wrong();
      setWrongMsg(`حاصل فعلی ${toFa(val)} شد، نه ${toFa(level.target)}!`);
    }
  };

  const handleHint = () => {
    if (completeData) return;
    if (!isOwnerVerified && coins < HINT_COST) {
      suiteAudio.wrong();
      setWrongMsg(`برای راهنمایی به ${toFa(HINT_COST)} سکه نیاز داری.`);
      return;
    }
    if (!isOwnerVerified && !onSpendCoins(HINT_COST)) return;
    suiteAudio.hint();
    setHintsUsed((h) => h + 1);
    if (level.kind === 'sequence') setHintText(level.ruleHint);
    else if (level.kind === 'target_math') setHintText(`${level.hint} (مثال: ${level.exampleExpr})`);
    else setHintText('ابتدا ردیف بالایی را به‌ترتیب ۱ تا انتها بچین، سپس ستون سمت چپ را کامل کن.');
  };

  const liveEval = level.kind === 'target_math' ? evalSimpleExpr(tokens) : null;

  return (
    <div className="animate-screen-enter flex min-h-dvh w-full flex-col">
      <SuiteTopBar
        title={view === 'play' ? `عددباز · ${level.title}` : 'عددباز'}
        subtitle={
          view === 'play'
            ? `${modeBadge(level.kind)} · حرکت: ${toFa(moves)}`
            : '۱۸ مرحله متنوع لغزنده، الگو و هدف عددی'
        }
        coins={coins}
        isOwnerVerified={isOwnerVerified}
        syncStatus={syncStatus}
        onBack={() => (view === 'play' ? setView('map') : onExit())}
      />

      {view === 'map' ? (
        <SuiteLevelMap
          gameTitle="عددباز"
          gameDescription="ترکیبی از پازل لغزنده اعداد، کشف الگوهای هوشی و چالش ساخت عدد هدف — هیچ مرحله‌ای تکراری نیست!"
          accentGradient="linear-gradient(135deg, #06b6d4, #2563eb)"
          icon={<Calculator className="h-8 w-8" />}
          items={NUMBER_LEVELS.map((l) => ({
            id: l.id,
            number: l.number,
            title: l.title,
            tag: modeBadge(l.kind),
          }))}
          progress={progress}
          onSelectLevel={startLevel}
          onResume={() => startLevel(Math.min(progress.lastLevelIndex, NUMBER_LEVELS.length - 1))}
        />
      ) : (
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 pb-8">
          {/* SLIDING PUZZLE */}
          {level.kind === 'sliding' && (
            <section className="glass-stage rounded-3xl p-4 space-y-3">
              <div className="flex items-center justify-between text-xs font-bold themed-muted tabular-nums">
                <span>اعداد را از ۱ تا {toFa(level.gridSize * level.gridSize - 1)} مرتب کن</span>
                <span>هدف: ≤ {toFa(level.parMoves)} حرکت</span>
              </div>
              <div
                className="mx-auto grid gap-2 w-full max-w-[300px] aspect-square"
                style={{ gridTemplateColumns: `repeat(${level.gridSize}, 1fr)` }}
                dir="ltr"
              >
                {board.map((val, pos) => {
                  const isCorrect = val !== 0 && val === pos + 1;
                  return val === 0 ? (
                    <div key={`blank-${pos}`} className="rounded-2xl bg-black/25 border border-dashed border-white/15" />
                  ) : (
                    <button
                      key={`tile-${val}`}
                      type="button"
                      onClick={() => handleSlideTile(pos)}
                      className={`flex items-center justify-center rounded-2xl border-2 text-2xl sm:text-3xl font-black transition-transform active:scale-95 tabular-nums shadow-lg ${
                        isCorrect
                          ? 'border-emerald-200 bg-gradient-to-br from-emerald-400 to-teal-600 text-slate-950'
                          : 'border-cyan-200/70 bg-gradient-to-br from-cyan-400 to-blue-600 text-white'
                      }`}
                    >
                      {toFa(val)}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* NUMBER SEQUENCE */}
          {level.kind === 'sequence' && (
            <section className="glass-stage rounded-3xl p-5 space-y-5 text-center">
              <div className="text-sm font-black themed-text">
                جای خالی را با عدد مناسب پر کن:
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2" dir="ltr">
                {level.sequence.map((n, i) => (
                  <div
                    key={i}
                    className={`flex h-14 min-w-[52px] items-center justify-center rounded-2xl border-2 px-3 text-xl font-black tabular-nums ${
                      n === null
                        ? 'border-amber-300 bg-amber-400/20 text-amber-200'
                        : 'border-white/25 bg-white/10 themed-text'
                    }`}
                  >
                    {n === null ? '؟' : toFa(n)}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {level.options.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handlePickSequence(opt)}
                    className="btn-3d btn-3d-cyan min-h-[54px] rounded-2xl text-xl font-black tabular-nums"
                  >
                    {toFa(opt)}
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* TARGET MATH */}
          {level.kind === 'target_math' && (
            <section className="glass-stage rounded-3xl p-5 space-y-4">
              <div className="text-center">
                <div className="text-xs font-bold themed-muted">عدد هدف</div>
                <div className="text-5xl font-black text-amber-300 tabular-nums mt-0.5">
                  {toFa(level.target)}
                </div>
              </div>

              <div className="flex min-h-[56px] items-center justify-center gap-1.5 rounded-2xl border border-white/20 bg-black/30 px-3 text-xl font-black text-white tabular-nums" dir="ltr">
                {tokens.length === 0 ? (
                  <span className="text-xs font-bold themed-muted">عدد و عملگر انتخاب کن</span>
                ) : (
                  tokens.map((t, i) => <span key={i}>{t}</span>)
                )}
                {liveEval !== null && (
                  <span className="mr-2 text-sm text-cyan-300">= {toFa(liveEval)}</span>
                )}
              </div>

              <div className="grid grid-cols-4 gap-2" dir="ltr">
                {level.numbers.map((n, numIdx) => {
                  const used = usedIndices.includes(numIdx);
                  return (
                    <button
                      key={`${n}-${numIdx}`}
                      type="button"
                      disabled={used}
                      onClick={() => handleAddNum(n, numIdx)}
                      className={`btn-3d min-h-[50px] rounded-2xl text-xl font-black tabular-nums ${
                        used ? 'bg-black/25 text-white/30 cursor-not-allowed' : 'btn-3d-cyan'
                      }`}
                    >
                      {toFa(n)}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-4 gap-2" dir="ltr">
                {(['+', '-', '×'] as const).map((op) => (
                  <button
                    key={op}
                    type="button"
                    onClick={() => handleAddOp(op)}
                    className="btn-3d btn-3d-purple min-h-[46px] rounded-2xl text-xl font-black"
                  >
                    {op === '-' ? '−' : op}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={handleUndoToken}
                  aria-label="پاک کردن"
                  className="btn-3d btn-3d-red flex min-h-[46px] items-center justify-center rounded-2xl"
                >
                  <Delete className="h-5 w-5" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleCheckTarget}
                className="btn-3d btn-3d-gold min-h-[50px] w-full rounded-2xl text-base font-black"
              >
                بررسی حاصل
              </button>
            </section>
          )}

          {wrongMsg && (
            <div className="rounded-2xl border border-rose-300/60 bg-rose-500/20 px-3 py-2 text-center text-xs font-black text-rose-100">
              {wrongMsg}
            </div>
          )}

          {hintText && (
            <div className="rounded-2xl border border-amber-300/55 bg-amber-400/15 px-3 py-2.5 text-center text-xs font-bold text-amber-100">
              💡 {hintText}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleHint}
              className="btn-3d btn-3d-option flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl text-xs font-black"
            >
              <Lightbulb className="h-4 w-4 text-amber-300" />
              <span>راهنمایی ({isOwnerVerified ? 'رایگان' : toFa(HINT_COST)})</span>
            </button>
            <button
              type="button"
              onClick={() => startLevel(idx)}
              className="btn-3d btn-3d-option flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl text-xs font-black"
            >
              <RotateCcw className="h-4 w-4" />
              <span>شروع مجدد</span>
            </button>
          </div>
        </main>
      )}

      <SuiteCompleteModal
        open={Boolean(completeData)}
        title={`آفرین! ${level.title}`}
        score={completeData?.score ?? 0}
        stars={completeData?.stars ?? 3}
        coinsEarned={completeData?.coinsEarned ?? 0}
        xpEarned={completeData?.xpEarned ?? 0}
        detailLine={level.kind === 'sequence' ? level.explanation : undefined}
        hasNext={idx < NUMBER_LEVELS.length - 1}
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
