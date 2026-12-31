import {
  GamesSuiteState,
  SUITE_GAME_IDS,
  SuiteGameId,
  SuiteGameProgress,
  SuiteLevelRecord,
} from '../types/gamesSuite';

const STORAGE_PREFIX = 'chalesh_hoosh_suite_v1:';

export function createEmptyGameProgress(): SuiteGameProgress {
  return {
    completedLevels: {},
    totalScore: 0,
    lastLevelIndex: 0,
  };
}

export function createDefaultGamesSuiteState(): GamesSuiteState {
  return {
    version: 1,
    games: {
      escape: createEmptyGameProgress(),
      numbers: createEmptyGameProgress(),
      memory_pro: createEmptyGameProgress(),
      shapes: createEmptyGameProgress(),
      spot_diff: createEmptyGameProgress(),
    },
    updatedAt: new Date().toISOString(),
    pendingSync: false,
  };
}

function getKey(accountId: string): string {
  const safe = (accountId || 'guest').replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  return `${STORAGE_PREFIX}${safe}`;
}

function normalizeGameProgress(raw: unknown): SuiteGameProgress {
  if (!raw || typeof raw !== 'object') return createEmptyGameProgress();
  const obj = raw as Record<string, unknown>;
  const completed: Record<string, SuiteLevelRecord> = {};
  if (obj.completedLevels && typeof obj.completedLevels === 'object') {
    for (const [k, v] of Object.entries(obj.completedLevels as Record<string, unknown>)) {
      if (!v || typeof v !== 'object') continue;
      const r = v as Record<string, unknown>;
      const stars = Math.min(3, Math.max(1, Math.round(Number(r.stars) || 1))) as 1 | 2 | 3;
      const bestScore = Math.max(0, Math.min(100000, Math.round(Number(r.bestScore) || 0)));
      const rec: SuiteLevelRecord = {
        stars,
        bestScore,
        completedAt: typeof r.completedAt === 'string' ? r.completedAt.slice(0, 40) : new Date().toISOString(),
      };
      if (typeof r.bestMoves === 'number' && Number.isFinite(r.bestMoves) && r.bestMoves >= 0) {
        rec.bestMoves = Math.round(r.bestMoves);
      }
      if (typeof r.bestTimeSec === 'number' && Number.isFinite(r.bestTimeSec) && r.bestTimeSec >= 0) {
        rec.bestTimeSec = Math.round(r.bestTimeSec);
      }
      completed[k.slice(0, 40)] = rec;
    }
  }
  const computedTotal = Object.values(completed).reduce((acc, rec) => acc + rec.bestScore, 0);
  const storedTotal = Math.max(0, Math.round(Number(obj.totalScore) || 0));
  return {
    completedLevels: completed,
    totalScore: Math.max(computedTotal, storedTotal),
    lastLevelIndex: Math.max(0, Math.round(Number(obj.lastLevelIndex) || 0)),
  };
}

export function loadGamesSuiteState(accountId: string): GamesSuiteState {
  try {
    const raw = window.localStorage.getItem(getKey(accountId));
    if (!raw) return createDefaultGamesSuiteState();
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const base = createDefaultGamesSuiteState();
    const gamesObj = parsed.games && typeof parsed.games === 'object' ? (parsed.games as Record<string, unknown>) : {};
    for (const id of SUITE_GAME_IDS) {
      base.games[id] = normalizeGameProgress(gamesObj[id]);
    }
    base.updatedAt = typeof parsed.updatedAt === 'string' ? parsed.updatedAt.slice(0, 40) : base.updatedAt;
    base.pendingSync = Boolean(parsed.pendingSync);
    return base;
  } catch {
    return createDefaultGamesSuiteState();
  }
}

export function saveGamesSuiteState(accountId: string, state: GamesSuiteState): void {
  try {
    window.localStorage.setItem(getKey(accountId), JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function getSuiteGameStats(progress: SuiteGameProgress) {
  const entries = Object.values(progress.completedLevels);
  return {
    completedCount: entries.length,
    totalStars: entries.reduce((sum, r) => sum + r.stars, 0),
    totalScore: progress.totalScore,
  };
}

export function getSuiteTotals(state: GamesSuiteState) {
  let completed = 0;
  let stars = 0;
  let score = 0;
  for (const id of SUITE_GAME_IDS) {
    const s = getSuiteGameStats(state.games[id]);
    completed += s.completedCount;
    stars += s.totalStars;
    score += s.totalScore;
  }
  return { completed, stars, score };
}

export function isSuiteLevelUnlocked(
  progress: SuiteGameProgress,
  levelIndex: number,
  levelIds: string[],
): boolean {
  if (levelIndex <= 0) return true;
  const prevId = levelIds[levelIndex - 1];
  return Boolean(prevId && progress.completedLevels[prevId]);
}

export function recordSuiteLevelComplete(
  state: GamesSuiteState,
  gameId: SuiteGameId,
  levelId: string,
  levelIndex: number,
  totalLevels: number,
  result: { score: number; stars: 1 | 2 | 3; moves?: number; timeSec?: number },
): { nextState: GamesSuiteState; isFirstClear: boolean; scoreDelta: number } {
  const game = state.games[gameId];
  const prev = game.completedLevels[levelId];
  const isFirstClear = !prev;
  const clampedScore = Math.max(0, Math.min(100000, Math.round(result.score)));
  const clampedStars = Math.min(3, Math.max(1, Math.round(result.stars))) as 1 | 2 | 3;

  const mergedRec: SuiteLevelRecord = {
    stars: prev ? (Math.max(prev.stars, clampedStars) as 1 | 2 | 3) : clampedStars,
    bestScore: prev ? Math.max(prev.bestScore, clampedScore) : clampedScore,
    bestMoves:
      result.moves !== undefined
        ? prev?.bestMoves !== undefined
          ? Math.min(prev.bestMoves, Math.round(result.moves))
          : Math.round(result.moves)
        : prev?.bestMoves,
    bestTimeSec:
      result.timeSec !== undefined
        ? prev?.bestTimeSec !== undefined
          ? Math.min(prev.bestTimeSec, Math.round(result.timeSec))
          : Math.round(result.timeSec)
        : prev?.bestTimeSec,
    completedAt: new Date().toISOString(),
  };

  const scoreDelta = prev ? Math.max(0, clampedScore - prev.bestScore) : clampedScore;
  const nextCompleted = { ...game.completedLevels, [levelId]: mergedRec };
  const nextGame: SuiteGameProgress = {
    completedLevels: nextCompleted,
    totalScore: game.totalScore + scoreDelta,
    lastLevelIndex: Math.min(Math.max(0, totalLevels - 1), Math.max(game.lastLevelIndex, levelIndex + 1)),
  };

  const nextState: GamesSuiteState = {
    ...state,
    games: {
      ...state.games,
      [gameId]: nextGame,
    },
    updatedAt: new Date().toISOString(),
    pendingSync: true,
  };
  return { nextState, isFirstClear, scoreDelta };
}

export function mergeGamesSuiteState(local: GamesSuiteState, cloud: GamesSuiteState): GamesSuiteState {
  const merged = createDefaultGamesSuiteState();
  for (const id of SUITE_GAME_IDS) {
    const a = local.games[id];
    const b = cloud.games[id];
    const completed: Record<string, SuiteLevelRecord> = { ...b.completedLevels };
    for (const [lvlId, recA] of Object.entries(a.completedLevels)) {
      const recB = completed[lvlId];
      if (!recB) {
        completed[lvlId] = recA;
      } else {
        completed[lvlId] = {
          stars: Math.max(recA.stars, recB.stars) as 1 | 2 | 3,
          bestScore: Math.max(recA.bestScore, recB.bestScore),
          bestMoves:
            recA.bestMoves !== undefined && recB.bestMoves !== undefined
              ? Math.min(recA.bestMoves, recB.bestMoves)
              : recA.bestMoves ?? recB.bestMoves,
          bestTimeSec:
            recA.bestTimeSec !== undefined && recB.bestTimeSec !== undefined
              ? Math.min(recA.bestTimeSec, recB.bestTimeSec)
              : recA.bestTimeSec ?? recB.bestTimeSec,
          completedAt: recA.completedAt > recB.completedAt ? recA.completedAt : recB.completedAt,
        };
      }
    }
    const recomputed = Object.values(completed).reduce((sum, r) => sum + r.bestScore, 0);
    merged.games[id] = {
      completedLevels: completed,
      totalScore: Math.max(recomputed, a.totalScore, b.totalScore),
      lastLevelIndex: Math.max(a.lastLevelIndex, b.lastLevelIndex),
    };
  }
  merged.updatedAt = new Date().toISOString();
  merged.pendingSync = false;
  return merged;
}
