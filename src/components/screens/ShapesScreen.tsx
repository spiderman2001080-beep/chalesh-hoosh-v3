import { useEffect, useMemo, useState } from 'react';
import { Lightbulb, RotateCcw, RotateCw, Shapes, Trash2 } from 'lucide-react';
import { SHAPE_LEVELS, ShapePieceSpec, rotateShapeCells } from '../../data/shapeLevels';
import { GamesSuiteState } from '../../types/gamesSuite';
import { toFa } from '../../utils/persian';
import { suiteAudio } from '../../utils/suiteAudio';
import { SuiteCompleteModal, SuiteLevelMap, SuiteTopBar } from '../games/SuiteChrome';

interface ShapesScreenProps {
  suiteState: GamesSuiteState;
  coins: number;
  isOwnerVerified?: boolean;
  syncStatus: 'offline' | 'syncing' | 'synced';
  onSpendCoins: (amount: number) => boolean;
  onCompleteLevel: (
    gameId: 'shapes',
    levelId: string,
    levelIndex: number,
    totalLevels: number,
    result: { score: number; stars: 1 | 2 | 3; coinsEarned: number; xpEarned: number; moves?: number; timeSec?: number },
  ) => void;
  onExit: () => void;
  registerBackHandler?: (fn: (() => boolean) | null) => void;
}

interface PlacedPiece {
  pieceId: string;
  row: number;
  col: number;
  rot: 0 | 1 | 2 | 3;
}

const HINT_COST = 20;

export function ShapesScreen({
  suiteState,
  coins,
  isOwnerVerified,
  syncStatus,
  onSpendCoins,
  onCompleteLevel,
  onExit,
  registerBackHandler,
}: ShapesScreenProps) {
  const [view, setView] = useState<'map' | 'play'>('map');
  const [idx, setIdx] = useState(0);
  const [placed, setPlaced] = useState<Record<string, PlacedPiece>>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [rotations, setRotations] = useState<Record<string, 0 | 1 | 2 | 3>>({});
  const [hintPieceId, setHintPieceId] = useState<string | null>(null);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [moves, setMoves] = useState(0);
  const [startMs, setStartMs] = useState(Date.now());
  const [completeData, setCompleteData] = useState<{ score: number; stars: 1 | 2 | 3; coinsEarned: number; xpEarned: number } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const level = SHAPE_LEVELS[idx];
  const progress = suiteState.games.shapes;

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

  const targetSet = useMemo(
    () => new Set(level.targetCells.map(([r, c]) => `${r},${c}`)),
    [level],
  );

  // Build map of occupied cell -> piece color/id
  const occupancy = useMemo(() => {
    const map = new Map<string, { pieceId: string; color: string }>();
    for (const pl of Object.values(placed)) {
      const spec = level.pieces.find((p) => p.id === pl.pieceId);
      if (!spec) continue;
      for (const [dr, dc] of rotateShapeCells(spec.cells, pl.rot)) {
        map.set(`${pl.row + dr},${pl.col + dc}`, { pieceId: spec.id, color: spec.color });
      }
    }
    return map;
  }, [placed, level]);

  const hintSet = useMemo(() => {
    const s = new Set<string>();
    if (!hintPieceId) return s;
    const spec = level.pieces.find((p) => p.id === hintPieceId);
    if (!spec) return s;
    for (const [dr, dc] of rotateShapeCells(spec.cells, spec.solutionRot)) {
      s.add(`${spec.solutionRow + dr},${spec.solutionCol + dc}`);
    }
    return s;
  }, [hintPieceId, level]);

  const startLevel = (nextIdx: number) => {
    suiteAudio.tap();
    const spec = SHAPE_LEVELS[nextIdx];
    setIdx(nextIdx);
    setPlaced({});
    setRotations({});
    setSelectedId(spec.pieces[0]?.id ?? null);
    setHintPieceId(null);
    setHintsUsed(0);
    setMoves(0);
    setMsg(null);
    setStartMs(Date.now());
    setCompleteData(null);
    setView('play');
  };

  const canPlaceAt = (spec: ShapePieceSpec, row: number, col: number, rot: number, currentPlaced: Record<string, PlacedPiece>) => {
    const cells = rotateShapeCells(spec.cells, rot);
    const otherOccupied = new Set<string>();
    for (const pl of Object.values(currentPlaced)) {
      if (pl.pieceId === spec.id) continue;
      const otherSpec = level.pieces.find((p) => p.id === pl.pieceId);
      if (!otherSpec) continue;
      for (const [dr, dc] of rotateShapeCells(otherSpec.cells, pl.rot)) {
        otherOccupied.add(`${pl.row + dr},${pl.col + dc}`);
      }
    }
    for (const [dr, dc] of cells) {
      const key = `${row + dr},${col + dc}`;
      if (!targetSet.has(key) || otherOccupied.has(key)) return false;
    }
    return true;
  };

  const handleCellTap = (r: number, c: number) => {
    if (completeData) return;
    const occ = occupancy.get(`${r},${c}`);
    if (occ && !selectedId) {
      // Select placed piece to move/remove
      suiteAudio.tap();
      setSelectedId(occ.pieceId);
      return;
    }
    if (!selectedId) return;
    const spec = level.pieces.find((p) => p.id === selectedId);
    if (!spec) return;
    const rot = rotations[spec.id] ?? 0;
    if (!canPlaceAt(spec, r, c, rot, placed)) {
      // If user tapped an already placed piece, switch selection to it
      if (occ) {
        suiteAudio.tap();
        setSelectedId(occ.pieceId);
        setMsg('قطعه انتخاب شد. می‌توانی بچرخانی یا برداری.');
        return;
      }
      suiteAudio.wrong();
      setMsg('این قطعه در این نقطه جا نمی‌شود. بچرخان یا خانه دیگری انتخاب کن!');
      return;
    }

    suiteAudio.match();
    setMsg(null);
    const nextMoves = moves + 1;
    setMoves(nextMoves);
    const nextPlaced: Record<string, PlacedPiece> = {
      ...placed,
      [spec.id]: { pieceId: spec.id, row: r, col: c, rot },
    };
    setPlaced(nextPlaced);
    if (hintPieceId === spec.id) setHintPieceId(null);

    // Select next unplaced piece automatically
    const nextUnplaced = level.pieces.find((p) => !nextPlaced[p.id]);
    setSelectedId(nextUnplaced?.id ?? null);

    // Check exact silhouette cover!
    const allCovered = new Set<string>();
    for (const pl of Object.values(nextPlaced)) {
      const sp = level.pieces.find((p) => p.id === pl.pieceId);
      if (!sp) continue;
      for (const [dr, dc] of rotateShapeCells(sp.cells, pl.rot)) {
        allCovered.add(`${pl.row + dr},${pl.col + dc}`);
      }
    }
    if (allCovered.size === targetSet.size && Object.keys(nextPlaced).length === level.pieces.length) {
      window.setTimeout(() => {
        suiteAudio.complete();
        const elapsedSec = Math.max(4, Math.round((Date.now() - startMs) / 1000));
        const stars: 1 | 2 | 3 = hintsUsed === 0 ? 3 : hintsUsed === 1 ? 2 : 1;
        const score = Math.max(250, 820 - hintsUsed * 150 - nextMoves * 8 - Math.min(180, elapsedSec));
        onCompleteLevel('shapes', level.id, idx, SHAPE_LEVELS.length, {
          score,
          stars,
          coinsEarned: level.rewardCoins,
          xpEarned: level.rewardXp,
          moves: nextMoves,
          timeSec: elapsedSec,
        });
        setCompleteData({
          score,
          stars,
          coinsEarned: level.rewardCoins,
          xpEarned: level.rewardXp,
        });
      }, 280);
    }
  };

  const handleRotateSelected = () => {
    if (!selectedId || completeData) return;
    suiteAudio.tap();
    setRotations((prev) => ({
      ...prev,
      [selectedId]: (((prev[selectedId] ?? 0) + 1) % 4) as 0 | 1 | 2 | 3,
    }));
  };

  const handleRemoveSelected = () => {
    if (!selectedId || !placed[selectedId]) return;
    suiteAudio.tap();
    setPlaced((prev) => {
      const next = { ...prev };
      delete next[selectedId];
      return next;
    });
  };

  const handleHint = () => {
    if (completeData) return;
    const unplaced = level.pieces.find((p) => !placed[p.id]);
    if (!unplaced) return;
    if (!isOwnerVerified && coins < HINT_COST) {
      suiteAudio.wrong();
      setMsg(`برای راهنمایی به ${toFa(HINT_COST)} سکه نیاز داری.`);
      return;
    }
    if (!isOwnerVerified && !onSpendCoins(HINT_COST)) return;
    suiteAudio.hint();
    setHintsUsed((h) => h + 1);
    setHintPieceId(unplaced.id);
    setSelectedId(unplaced.id);
    setRotations((prev) => ({ ...prev, [unplaced.id]: unplaced.solutionRot }));
    setMsg('جای صحیح یکی از قطعات با کادر طلایی مشخص و چرخانده شد!');
  };

  return (
    <div className="animate-screen-enter flex min-h-dvh w-full flex-col">
      <SuiteTopBar
        title={view === 'play' ? `شکل‌ساز · ${level.title}` : 'شکل‌ساز'}
        subtitle={
          view === 'play'
            ? `قطعات: ${toFa(Object.keys(placed).length)} / ${toFa(level.pieces.length)}`
            : '۱۲ معمای هندسی با چرخش ۹۰ درجه و تشخیص دقیق'
        }
        coins={coins}
        isOwnerVerified={isOwnerVerified}
        syncStatus={syncStatus}
        onBack={() => (view === 'play' ? setView('map') : onExit())}
      />

      {view === 'map' ? (
        <SuiteLevelMap
          gameTitle="شکل‌ساز"
          gameDescription="قطعات هندسی رنگی را انتخاب کن، بچرخان و دقیقاً طوری بچین که تمام شکل هدف بدون هم‌پوشانی پر شود."
          accentGradient="linear-gradient(135deg, #10b981, #0d9488)"
          icon={<Shapes className="h-8 w-8" />}
          items={SHAPE_LEVELS.map((l) => ({
            id: l.id,
            number: l.number,
            title: l.title,
            tag: `${toFa(l.pieces.length)} قطعه`,
          }))}
          progress={progress}
          onSelectLevel={startLevel}
          onResume={() => startLevel(Math.min(progress.lastLevelIndex, SHAPE_LEVELS.length - 1))}
        />
      ) : (
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3 px-3 sm:px-4 pb-8">
          {/* Board */}
          <section className="glass-stage rounded-3xl p-4">
            <div className="text-center text-xs font-bold themed-muted mb-3">
              قطعه را انتخاب و روی خانه شروع (بالا-چپِ قطعه) لمس کن
            </div>
            <div
              className="mx-auto grid gap-1.5 w-full max-w-[300px]"
              style={{
                gridTemplateColumns: `repeat(${level.cols}, minmax(0, 1fr))`,
              }}
              dir="ltr"
            >
              {Array.from({ length: level.rows * level.cols }, (_, cellIdx) => {
                const r = Math.floor(cellIdx / level.cols);
                const c = cellIdx % level.cols;
                const key = `${r},${c}`;
                const active = targetSet.has(key);
                const occ = occupancy.get(key);
                const isHint = hintSet.has(key);
                if (!active) {
                  return <div key={key} className="aspect-square" />;
                }
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleCellTap(r, c)}
                    className={`aspect-square rounded-xl border-2 transition-all active:scale-95 ${
                      isHint ? 'ring-2 ring-amber-300' : ''
                    }`}
                    style={{
                      backgroundColor: occ ? occ.color : isHint ? 'rgba(251,191,36,0.28)' : 'rgba(255,255,255,0.1)',
                      borderColor: occ ? 'rgba(255,255,255,0.85)' : isHint ? '#fde047' : 'rgba(255,255,255,0.3)',
                    }}
                    aria-label={`خانه ${r + 1}-${c + 1}`}
                  />
                );
              })}
            </div>
          </section>

          {/* Controls */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={handleRotateSelected}
              className="btn-3d btn-3d-cyan flex min-h-[44px] items-center justify-center gap-1 rounded-2xl text-xs font-black"
            >
              <RotateCw className="h-4 w-4" />
              <span>چرخش ۹۰°</span>
            </button>
            <button
              type="button"
              onClick={handleRemoveSelected}
              className="btn-3d btn-3d-option flex min-h-[44px] items-center justify-center gap-1 rounded-2xl text-xs font-black"
            >
              <Trash2 className="h-4 w-4 text-rose-300" />
              <span>برداشتن</span>
            </button>
            <button
              type="button"
              onClick={handleHint}
              className="btn-3d btn-3d-gold flex min-h-[44px] items-center justify-center gap-1 rounded-2xl text-xs font-black"
            >
              <Lightbulb className="h-4 w-4" />
              <span>راهنما ({isOwnerVerified ? 'رایگان' : toFa(HINT_COST)})</span>
            </button>
          </div>

          {msg && (
            <div className="rounded-2xl border border-amber-300/50 bg-amber-400/15 px-3 py-2 text-center text-xs font-bold text-amber-100">
              {msg}
            </div>
          )}

          {/* Piece Tray */}
          <section className="glass-stage rounded-3xl p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-black themed-text">قطعات این مرحله</span>
              <button
                type="button"
                onClick={() => startLevel(idx)}
                className="inline-flex items-center gap-1 text-[11px] font-bold themed-muted"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                چیدمان نو
              </button>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2" dir="ltr">
              {level.pieces.map((p) => {
                const rot = rotations[p.id] ?? 0;
                const cells = rotateShapeCells(p.cells, rot);
                const maxR = Math.max(...cells.map(([r]) => r)) + 1;
                const maxC = Math.max(...cells.map(([, c]) => c)) + 1;
                const cellSet = new Set(cells.map(([r, c]) => `${r},${c}`));
                const selected = selectedId === p.id;
                const isPlaced = Boolean(placed[p.id]);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      suiteAudio.tap();
                      setSelectedId(p.id);
                    }}
                    className={`flex aspect-square items-center justify-center rounded-2xl border-2 p-2 transition-all ${
                      selected
                        ? 'border-amber-300 bg-amber-400/20 scale-105'
                        : isPlaced
                          ? 'border-emerald-300/60 bg-emerald-500/15 opacity-60'
                          : 'border-white/20 bg-black/25'
                    }`}
                  >
                    <div
                      className="grid gap-0.5"
                      style={{
                        gridTemplateColumns: `repeat(${maxC}, 12px)`,
                        gridTemplateRows: `repeat(${maxR}, 12px)`,
                      }}
                    >
                      {Array.from({ length: maxR * maxC }, (_, k) => {
                        const r = Math.floor(k / maxC);
                        const c = k % maxC;
                        return (
                          <div
                            key={k}
                            className="h-3 w-3 rounded-[3px]"
                            style={{
                              backgroundColor: cellSet.has(`${r},${c}`) ? p.color : 'transparent',
                            }}
                          />
                        );
                      })}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </main>
      )}

      <SuiteCompleteModal
        open={Boolean(completeData)}
        title={`عالی! «${level.title}» کامل شد`}
        score={completeData?.score ?? 0}
        stars={completeData?.stars ?? 3}
        coinsEarned={completeData?.coinsEarned ?? 0}
        xpEarned={completeData?.xpEarned ?? 0}
        hasNext={idx < SHAPE_LEVELS.length - 1}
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
