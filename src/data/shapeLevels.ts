export interface ShapePieceSpec {
  id: string;
  color: string;
  // Base cells relative to (0, 0)
  cells: [number, number][];
  // Guaranteed solution anchor & rotation (0..3 -> 0°, 90°, 180°, 270°)
  solutionRow: number;
  solutionCol: number;
  solutionRot: 0 | 1 | 2 | 3;
}

export interface ShapeLevelSpec {
  id: string;
  number: number;
  title: string;
  rows: number;
  cols: number;
  // Active silhouette mask cells [row, col]
  targetCells: [number, number][];
  pieces: ShapePieceSpec[];
  rewardCoins: number;
  rewardXp: number;
}

/** Rotate relative [r, c] cells clockwise by `rot * 90°` and normalize top-left to (0, 0) */
export function rotateShapeCells(cells: [number, number][], rot: number): [number, number][] {
  const steps = ((rot % 4) + 4) % 4;
  let cur = cells.map(([r, c]) => [r, c] as [number, number]);
  for (let s = 0; s < steps; s++) {
    cur = cur.map(([r, c]) => [c, -r]);
  }
  const minR = Math.min(...cur.map(([r]) => r));
  const minC = Math.min(...cur.map(([, c]) => c));
  return cur.map(([r, c]) => [r - minR, c - minC]);
}

function buildTargetFromPieces(pieces: ShapePieceSpec[]): [number, number][] {
  const seen = new Set<string>();
  const out: [number, number][] = [];
  for (const p of pieces) {
    const rotCells = rotateShapeCells(p.cells, p.solutionRot);
    for (const [dr, dc] of rotCells) {
      const rr = p.solutionRow + dr;
      const cc = p.solutionCol + dc;
      const k = `${rr},${cc}`;
      if (!seen.has(k)) {
        seen.add(k);
        out.push([rr, cc]);
      }
    }
  }
  return out;
}

function makeLevel(
  id: string,
  number: number,
  title: string,
  rows: number,
  cols: number,
  pieces: ShapePieceSpec[],
  rewardCoins: number,
  rewardXp: number,
): ShapeLevelSpec {
  return {
    id,
    number,
    title,
    rows,
    cols,
    targetCells: buildTargetFromPieces(pieces),
    pieces,
    rewardCoins,
    rewardXp,
  };
}

export const SHAPE_LEVELS: ShapeLevelSpec[] = [
  makeLevel('shp-1', 1, 'مربع آغازین', 3, 3, [
    { id: 'a', color: '#f59e0b', cells: [[0, 0], [0, 1], [1, 0]], solutionRow: 0, solutionCol: 0, solutionRot: 0 },
    { id: 'b', color: '#06b6d4', cells: [[0, 0], [0, 1], [0, 2]], solutionRow: 0, solutionCol: 2, solutionRot: 1 },
    { id: 'c', color: '#a855f7', cells: [[0, 0], [0, 1], [1, 0]], solutionRow: 1, solutionCol: 0, solutionRot: 2 },
  ], 35, 40),

  makeLevel('shp-2', 2, 'مستطیل رنگین', 3, 4, [
    { id: 'a', color: '#10b981', cells: [[0, 0], [0, 1], [1, 0], [1, 1]], solutionRow: 0, solutionCol: 0, solutionRot: 0 },
    { id: 'b', color: '#f43f5e', cells: [[0, 0], [0, 1], [0, 2], [0, 3]], solutionRow: 2, solutionCol: 0, solutionRot: 0 },
    { id: 'c', color: '#fbbf24', cells: [[0, 0], [0, 1], [1, 0], [1, 1]], solutionRow: 0, solutionCol: 2, solutionRot: 0 },
  ], 40, 45),

  makeLevel('shp-3', 3, 'صلیب نورانی', 4, 4, [
    { id: 'a', color: '#38bdf8', cells: [[0, 0], [0, 1], [0, 2], [1, 1]], solutionRow: 0, solutionCol: 0, solutionRot: 2 },
    { id: 'b', color: '#f59e0b', cells: [[0, 0], [0, 1], [0, 2]], solutionRow: 2, solutionCol: 0, solutionRot: 0 },
    { id: 'c', color: '#a855f7', cells: [[0, 0], [0, 1]], solutionRow: 3, solutionCol: 1, solutionRot: 0 },
  ], 45, 50),

  makeLevel('shp-4', 4, 'برج قلعه', 4, 4, [
    { id: 'a', color: '#fb7185', cells: [[0, 0], [0, 1], [1, 0], [1, 1]], solutionRow: 2, solutionCol: 0, solutionRot: 0 },
    { id: 'b', color: '#22d3ee', cells: [[0, 0], [1, 0], [1, 1], [1, 2]], solutionRow: 0, solutionCol: 0, solutionRot: 0 },
    { id: 'c', color: '#facc15', cells: [[0, 0], [1, 0], [2, 0]], solutionRow: 0, solutionCol: 3, solutionRot: 0 },
    { id: 'd', color: '#34d399', cells: [[0, 0], [0, 1]], solutionRow: 3, solutionCol: 2, solutionRot: 0 },
  ], 50, 55),

  makeLevel('shp-5', 5, 'پل سنگی', 4, 5, [
    { id: 'a', color: '#34d399', cells: [[0, 0], [0, 1], [1, 0]], solutionRow: 0, solutionCol: 0, solutionRot: 0 },
    { id: 'b', color: '#a78bfa', cells: [[0, 0], [0, 1], [0, 2]], solutionRow: 0, solutionCol: 2, solutionRot: 0 },
    { id: 'c', color: '#fb923c', cells: [[0, 0], [1, 0], [1, 1]], solutionRow: 1, solutionCol: 1, solutionRot: 2 },
    { id: 'd', color: '#38bdf8', cells: [[0, 0], [1, 0], [2, 0]], solutionRow: 1, solutionCol: 4, solutionRot: 0 },
  ], 55, 65),

  makeLevel('shp-6', 6, 'مربع کامل ۴×۴', 4, 4, [
    { id: 'a', color: '#f43f5e', cells: [[0, 0], [0, 1], [0, 2], [1, 0]], solutionRow: 0, solutionCol: 0, solutionRot: 0 },
    { id: 'b', color: '#10b981', cells: [[0, 0], [1, 0], [2, 0], [3, 0]], solutionRow: 0, solutionCol: 3, solutionRot: 0 },
    { id: 'c', color: '#fbbf24', cells: [[0, 0], [0, 1], [1, 0], [1, 1]], solutionRow: 1, solutionCol: 1, solutionRot: 0 },
    { id: 'd', color: '#818cf8', cells: [[0, 0], [1, 0], [1, 1], [1, 2]], solutionRow: 2, solutionCol: 0, solutionRot: 0 },
  ], 65, 75),

  makeLevel('shp-7', 7, 'کلید طلایی', 4, 5, [
    { id: 'a', color: '#fbbf24', cells: [[0, 0], [0, 1], [1, 0], [1, 1]], solutionRow: 1, solutionCol: 0, solutionRot: 0 },
    { id: 'b', color: '#2dd4bf', cells: [[0, 0], [0, 1], [0, 2]], solutionRow: 1, solutionCol: 2, solutionRot: 0 },
    { id: 'c', color: '#f472b6', cells: [[0, 0], [1, 0]], solutionRow: 2, solutionCol: 3, solutionRot: 0 },
    { id: 'd', color: '#60a5fa', cells: [[0, 0], [1, 0]], solutionRow: 2, solutionCol: 4, solutionRot: 0 },
  ], 65, 75),

  makeLevel('shp-8', 8, 'قصر پله‌ای', 4, 4, [
    { id: 'a', color: '#a855f7', cells: [[0, 0], [0, 1], [0, 2], [0, 3]], solutionRow: 3, solutionCol: 0, solutionRot: 0 },
    { id: 'b', color: '#22c55e', cells: [[0, 0], [0, 1], [0, 2]], solutionRow: 2, solutionCol: 1, solutionRot: 0 },
    { id: 'c', color: '#f59e0b', cells: [[0, 0], [0, 1]], solutionRow: 1, solutionCol: 2, solutionRot: 0 },
    { id: 'd', color: '#fb7185', cells: [[0, 0]], solutionRow: 0, solutionCol: 3, solutionRot: 0 },
  ], 70, 80),

  makeLevel('shp-9', 9, 'سپر قهرمان', 5, 4, [
    { id: 'a', color: '#38bdf8', cells: [[0, 0], [0, 1], [1, 0], [1, 1]], solutionRow: 0, solutionCol: 0, solutionRot: 0 },
    { id: 'b', color: '#fbbf24', cells: [[0, 0], [0, 1], [1, 0], [1, 1]], solutionRow: 0, solutionCol: 2, solutionRot: 0 },
    { id: 'c', color: '#10b981', cells: [[0, 0], [0, 1], [0, 2], [1, 1]], solutionRow: 2, solutionCol: 0, solutionRot: 0 },
    { id: 'd', color: '#f43f5e', cells: [[0, 0], [1, 0], [2, 0]], solutionRow: 2, solutionCol: 3, solutionRot: 0 },
  ], 80, 90),

  makeLevel('shp-10', 10, 'کشتی بادبانی', 5, 5, [
    { id: 'a', color: '#f97316', cells: [[0, 0], [0, 1], [0, 2], [0, 3]], solutionRow: 4, solutionCol: 0, solutionRot: 0 },
    { id: 'b', color: '#06b6d4', cells: [[0, 0], [1, 0], [2, 0], [3, 0]], solutionRow: 0, solutionCol: 2, solutionRot: 0 },
    { id: 'c', color: '#facc15', cells: [[0, 0], [1, 0], [1, 1]], solutionRow: 1, solutionCol: 3, solutionRot: 0 },
    { id: 'd', color: '#a855f7', cells: [[0, 0], [0, 1], [1, 0]], solutionRow: 2, solutionCol: 0, solutionRot: 2 },
  ], 85, 95),

  makeLevel('shp-11', 11, 'تابلوی ۴×۵', 4, 5, [
    { id: 'a', color: '#ec4899', cells: [[0, 0], [1, 0], [1, 1], [1, 2]], solutionRow: 0, solutionCol: 0, solutionRot: 0 },
    { id: 'b', color: '#14b8a6', cells: [[0, 0], [0, 1], [0, 2], [1, 2]], solutionRow: 0, solutionCol: 1, solutionRot: 0 },
    { id: 'c', color: '#f59e0b', cells: [[0, 0], [1, 0], [2, 0], [3, 0]], solutionRow: 0, solutionCol: 4, solutionRot: 0 },
    { id: 'd', color: '#6366f1', cells: [[0, 0], [0, 1], [1, 0], [1, 1]], solutionRow: 2, solutionCol: 0, solutionRot: 0 },
    { id: 'e', color: '#84cc16', cells: [[0, 0], [0, 1], [1, 0], [1, 1]], solutionRow: 2, solutionCol: 2, solutionRot: 0 },
  ], 95, 110),

  makeLevel('shp-12', 12, 'تاج مهندس', 5, 5, [
    { id: 'a', color: '#fbbf24', cells: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]], solutionRow: 4, solutionCol: 0, solutionRot: 0 },
    { id: 'b', color: '#f43f5e', cells: [[0, 0], [1, 0], [2, 0]], solutionRow: 1, solutionCol: 0, solutionRot: 0 },
    { id: 'c', color: '#38bdf8', cells: [[0, 0], [1, 0], [2, 0]], solutionRow: 1, solutionCol: 2, solutionRot: 0 },
    { id: 'd', color: '#10b981', cells: [[0, 0], [1, 0], [2, 0]], solutionRow: 1, solutionCol: 4, solutionRot: 0 },
    { id: 'e', color: '#a855f7', cells: [[0, 0]], solutionRow: 3, solutionCol: 1, solutionRot: 0 },
    { id: 'f', color: '#fb923c', cells: [[0, 0]], solutionRow: 3, solutionCol: 3, solutionRot: 0 },
    { id: 'g', color: '#fde047', cells: [[0, 0]], solutionRow: 0, solutionCol: 2, solutionRot: 0 },
  ], 120, 135),
];
