import { doc, getDoc, setDoc } from 'firebase/firestore';
import { GamesSuiteState, SUITE_GAME_IDS } from '../types/gamesSuite';
import { createDefaultGamesSuiteState, getSuiteTotals } from '../utils/gamesSuiteStorage';
import { db } from './firebase';

const COLLECTION = 'gamesProgress';

function serializeForCloud(uid: string, state: GamesSuiteState) {
  const totals = getSuiteTotals(state);
  const gamesMap: Record<string, {
    completedLevels: Record<string, { stars: number; bestScore: number; completedAt: string }>;
    totalScore: number;
    lastLevelIndex: number;
  }> = {};

  for (const id of SUITE_GAME_IDS) {
    const g = state.games[id];
    const cleanCompleted: Record<string, { stars: number; bestScore: number; completedAt: string }> = {};
    for (const [lvlId, rec] of Object.entries(g.completedLevels).slice(0, 60)) {
      cleanCompleted[lvlId.slice(0, 40)] = {
        stars: Math.min(3, Math.max(1, Math.round(rec.stars))),
        bestScore: Math.min(100000, Math.max(0, Math.round(rec.bestScore))),
        completedAt: String(rec.completedAt || new Date().toISOString()).slice(0, 40),
      };
    }
    gamesMap[id] = {
      completedLevels: cleanCompleted,
      totalScore: Math.min(2000000, Math.max(0, Math.round(g.totalScore))),
      lastLevelIndex: Math.min(100, Math.max(0, Math.round(g.lastLevelIndex))),
    };
  }

  return {
    ownerId: uid,
    totalScore: Math.min(5000000, Math.max(0, Math.round(totals.score))),
    levelsCompleted: Math.min(500, Math.max(0, Math.round(totals.completed))),
    totalStars: Math.min(1500, Math.max(0, Math.round(totals.stars))),
    games: gamesMap,
    updatedAt: new Date().toISOString().slice(0, 40),
  };
}

export async function loadGamesSuiteCloudProgress(uid: string): Promise<GamesSuiteState | null> {
  if (!uid || uid === 'guest') return null;
  try {
    const snap = await getDoc(doc(db, COLLECTION, uid));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    const base = createDefaultGamesSuiteState();
    const gamesRaw = (data.games && typeof data.games === 'object' ? data.games : {}) as Record<string, unknown>;
    for (const id of SUITE_GAME_IDS) {
      const gRaw = gamesRaw[id] as Record<string, unknown> | undefined;
      if (!gRaw || typeof gRaw !== 'object') continue;
      const completed: Record<string, { stars: 1 | 2 | 3; bestScore: number; completedAt: string }> = {};
      if (gRaw.completedLevels && typeof gRaw.completedLevels === 'object') {
        for (const [k, v] of Object.entries(gRaw.completedLevels as Record<string, unknown>)) {
          if (!v || typeof v !== 'object') continue;
          const r = v as Record<string, unknown>;
          completed[k] = {
            stars: Math.min(3, Math.max(1, Math.round(Number(r.stars) || 1))) as 1 | 2 | 3,
            bestScore: Math.max(0, Math.round(Number(r.bestScore) || 0)),
            completedAt: typeof r.completedAt === 'string' ? r.completedAt : new Date().toISOString(),
          };
        }
      }
      base.games[id] = {
        completedLevels: completed,
        totalScore: Math.max(0, Math.round(Number(gRaw.totalScore) || 0)),
        lastLevelIndex: Math.max(0, Math.round(Number(gRaw.lastLevelIndex) || 0)),
      };
    }
    base.updatedAt = typeof data.updatedAt === 'string' ? data.updatedAt : base.updatedAt;
    base.pendingSync = false;
    return base;
  } catch {
    return null;
  }
}

export async function saveGamesSuiteCloudProgress(
  uid: string,
  state: GamesSuiteState,
): Promise<{ ok: boolean }> {
  if (!uid || uid === 'guest') return { ok: false };
  try {
    const payload = serializeForCloud(uid, state);
    await setDoc(doc(db, COLLECTION, uid), payload);
    return { ok: true };
  } catch {
    return { ok: false };
  }
}
