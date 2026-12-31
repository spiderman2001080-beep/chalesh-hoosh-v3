import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from './firebase';
import {
  VazhehChapterId,
  VazhehLeaderboardEntry,
  VazhehLevelRecord,
  VazhehProgressState,
} from '../types/vazheh';
import {
  computeUnlockedChapters,
  computeVazhehStats,
  createDefaultVazhehProgress,
} from '../utils/vazhehStorage';

/**
 * Loads per-account VazhehChin progress from Firestore (`vazhehProgress/{uid}`).
 */
export async function loadVazhehCloudProgress(
  uid: string,
): Promise<VazhehProgressState | null> {
  if (!uid) return null;
  const path = `vazhehProgress/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'vazhehProgress', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    const def = createDefaultVazhehProgress(uid);
    const rawLevels =
      d.completedLevels && typeof d.completedLevels === 'object'
        ? (d.completedLevels as Record<string, VazhehLevelRecord>)
        : {};
    const state: VazhehProgressState = {
      ...def,
      ownerId: uid,
      totalScore: Math.max(0, Math.min(2_000_000, Number(d.totalScore) || 0)),
      totalWordsFound: Math.max(0, Math.min(200_000, Number(d.totalWordsFound) || 0)),
      totalExtraWordsFound: Math.max(0, Math.min(200_000, Number(d.totalExtraWordsFound) || 0)),
      completedLevels: rawLevels,
      unlockedChapters: Array.isArray(d.unlockedChapters)
        ? (d.unlockedChapters as VazhehChapterId[])
        : ['garden'],
      claimedMilestones: Array.isArray(d.claimedMilestones)
        ? (d.claimedMilestones as string[])
        : [],
      claimedChapterRewards: Array.isArray(d.claimedChapterRewards)
        ? (d.claimedChapterRewards as VazhehChapterId[])
        : [],
      claimedAchievements: Array.isArray(d.claimedAchievements)
        ? (d.claimedAchievements as string[])
        : [],
      dailyCompletedDays: Array.isArray(d.dailyCompletedDays)
        ? (d.dailyCompletedDays as string[]).slice(-60)
        : [],
      dailyStreak: Math.max(0, Math.min(3650, Number(d.dailyStreak) || 0)),
      lastPlayedChapterId:
        typeof d.lastPlayedChapterId === 'string'
          ? (d.lastPlayedChapterId as VazhehChapterId)
          : 'garden',
      lastPlayedLevelNumber: Math.max(1, Math.min(100, Number(d.lastPlayedLevelNumber) || 1)),
      timedWins: Math.max(0, Math.min(50_000, Number(d.timedWins) || 0)),
      perfectLevels: Math.max(0, Math.min(50_000, Number(d.perfectLevels) || 0)),
      activeSession: null,
      pendingSync: false,
      updatedAt: typeof d.updatedAt === 'string' ? d.updatedAt : new Date().toISOString(),
    };
    state.unlockedChapters = computeUnlockedChapters(state);
    return state;
  } catch (err) {
    console.warn('VazhehChin cloud load failed (using local offline state):', err);
    return null;
  }
}

/**
 * Compactly serializes per-account VazhehChin progress and updates the public
 * non-PII VazhehChin leaderboard. Strictly adheres to `firestore.rules` schemas.
 */
export async function saveVazhehCloudProgress(
  uid: string,
  state: VazhehProgressState,
  playerName: string,
): Promise<{ ok: boolean }> {
  if (!uid) return { ok: false };
  const nowIso = new Date().toISOString();
  const safeName = (playerName || 'بازیکن').trim().slice(0, 24) || 'بازیکن';

  // Clamp completedLevels map to max 300 entries to stay well under Firestore limits
  const levelEntries = Object.entries(state.completedLevels).slice(0, 300);
  const completedLevelsPayload: Record<string, VazhehLevelRecord> = {};
  for (const [k, rec] of levelEntries) {
    completedLevelsPayload[k] = {
      stars: Math.max(1, Math.min(3, Math.round(rec.stars))) as 1 | 2 | 3,
      bestScore: Math.max(0, Math.min(1800, Math.round(rec.bestScore))),
      completedAt: (rec.completedAt || nowIso).slice(0, 40),
    };
  }

  const unlocked = computeUnlockedChapters(state).slice(0, 8);
  const stats = computeVazhehStats({ ...state, completedLevels: completedLevelsPayload });

  // Server-side-mirrored ceiling check (impossible score cannot be submitted)
  const theoreticalMaxScore =
    Math.max(1, stats.levelsCompleted + state.dailyCompletedDays.length + state.timedWins + 1) * 1800 +
    Math.min(state.totalExtraWordsFound, 5000) * 30;
  const clampedScore = Math.max(
    0,
    Math.min(2_000_000, Math.min(Math.round(state.totalScore), theoreticalMaxScore)),
  );

  const progressPayload = {
    ownerId: uid,
    totalScore: clampedScore,
    totalWordsFound: Math.max(0, Math.min(200_000, Math.round(state.totalWordsFound))),
    totalExtraWordsFound: Math.max(0, Math.min(200_000, Math.round(state.totalExtraWordsFound))),
    completedLevels: completedLevelsPayload,
    unlockedChapters: unlocked,
    claimedMilestones: state.claimedMilestones.slice(0, 60),
    claimedChapterRewards: state.claimedChapterRewards.slice(0, 12),
    claimedAchievements: state.claimedAchievements.slice(0, 40),
    dailyCompletedDays: state.dailyCompletedDays.slice(-60),
    dailyStreak: Math.max(0, Math.min(3650, Math.round(state.dailyStreak))),
    lastPlayedChapterId: state.lastPlayedChapterId,
    lastPlayedLevelNumber: Math.max(1, Math.min(100, Math.round(state.lastPlayedLevelNumber))),
    timedWins: Math.max(0, Math.min(50_000, Math.round(state.timedWins))),
    perfectLevels: Math.max(0, Math.min(50_000, Math.round(state.perfectLevels))),
    updatedAt: nowIso,
  };

  try {
    await setDoc(doc(db, 'vazhehProgress', uid), progressPayload);

    if (clampedScore > 0 || stats.levelsCompleted > 0) {
      const lbPayload: VazhehLeaderboardEntry = {
        ownerId: uid,
        playerName: safeName,
        totalScore: clampedScore,
        levelsCompleted: Math.max(0, Math.min(300, stats.levelsCompleted)),
        totalStars: Math.max(0, Math.min(900, stats.totalStars)),
        wordsFound: Math.max(0, Math.min(200_000, Math.round(state.totalWordsFound))),
        chaptersUnlocked: Math.max(1, Math.min(8, unlocked.length)),
        updatedAt: nowIso,
      };
      await setDoc(doc(db, 'vazhehLeaderboard', uid), lbPayload);
    }
    return { ok: true };
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.WRITE, `vazhehProgress/${uid}`);
    } catch {
      // Keep offline progress safe and retry later when online
    }
    return { ok: false };
  }
}

/**
 * Fetches top VazhehChin players ordered by totalScore (bounded query).
 */
export async function fetchVazhehLeaderboard(
  maxRows = 30,
): Promise<VazhehLeaderboardEntry[]> {
  try {
    const q = query(
      collection(db, 'vazhehLeaderboard'),
      orderBy('totalScore', 'desc'),
      limit(Math.min(50, Math.max(5, maxRows))),
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        ownerId: String(d.ownerId || docSnap.id),
        playerName: String(d.playerName || 'بازیکن'),
        totalScore: Number(d.totalScore) || 0,
        levelsCompleted: Number(d.levelsCompleted) || 0,
        totalStars: Number(d.totalStars) || 0,
        wordsFound: Number(d.wordsFound) || 0,
        chaptersUnlocked: Number(d.chaptersUnlocked) || 1,
        updatedAt: String(d.updatedAt || ''),
      };
    });
  } catch (err) {
    console.warn('Failed to fetch VazhehChin leaderboard:', err);
    return [];
  }
}
