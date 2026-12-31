import {
  VazhehAchievementDef,
  VazhehChapterId,
  VazhehLevelRecord,
  VazhehProgressState,
} from '../types/vazheh';
import { VAZHEH_ACHIEVEMENTS, VAZHEH_CHAPTERS, getChapterLevels } from '../data/vazhehChapters';

const VAZHEH_STORAGE_PREFIX = 'chalesh_hoosh_vazheh_v1:';

function storageKey(accountId: string): string {
  const safe = (accountId || 'guest').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  return `${VAZHEH_STORAGE_PREFIX}${safe || 'guest'}`;
}

export function createDefaultVazhehProgress(ownerId = 'guest'): VazhehProgressState {
  return {
    ownerId,
    totalScore: 0,
    totalWordsFound: 0,
    totalExtraWordsFound: 0,
    completedLevels: {},
    unlockedChapters: ['garden'],
    claimedMilestones: [],
    claimedChapterRewards: [],
    claimedAchievements: [],
    dailyCompletedDays: [],
    dailyStreak: 0,
    lastPlayedChapterId: 'garden',
    lastPlayedLevelNumber: 1,
    timedWins: 0,
    perfectLevels: 0,
    activeSession: null,
    pendingSync: false,
    updatedAt: new Date().toISOString(),
  };
}

export function computeVazhehStats(p: VazhehProgressState): {
  levelsCompleted: number;
  totalStars: number;
  chaptersCompleted: number;
  maxStars: number;
} {
  const records = Object.values(p.completedLevels);
  const levelsCompleted = records.length;
  const totalStars = records.reduce((acc, r) => acc + r.stars, 0);
  const chaptersCompleted = VAZHEH_CHAPTERS.filter((ch) =>
    isChapterCompleted(p, ch.id),
  ).length;
  const maxStars = VAZHEH_CHAPTERS.reduce((acc, ch) => acc + ch.levelCount * 3, 0);
  return { levelsCompleted, totalStars, chaptersCompleted, maxStars };
}

export function getChapterProgress(p: VazhehProgressState, chapterId: VazhehChapterId): {
  completedCount: number;
  totalLevels: number;
  starsEarned: number;
  maxStars: number;
  nextPlayableLevel: number;
} {
  const levels = getChapterLevels(chapterId);
  let completedCount = 0;
  let starsEarned = 0;
  let nextPlayableLevel = 1;
  let foundFirstUnfinished = false;

  for (const lvl of levels) {
    const rec = p.completedLevels[lvl.id];
    if (rec) {
      completedCount += 1;
      starsEarned += rec.stars;
    } else if (!foundFirstUnfinished) {
      nextPlayableLevel = lvl.levelNumber;
      foundFirstUnfinished = true;
    }
  }
  if (!foundFirstUnfinished) nextPlayableLevel = levels.length;

  return {
    completedCount,
    totalLevels: levels.length,
    starsEarned,
    maxStars: levels.length * 3,
    nextPlayableLevel,
  };
}

export function isChapterCompleted(p: VazhehProgressState, chapterId: VazhehChapterId): boolean {
  const cp = getChapterProgress(p, chapterId);
  return cp.completedCount >= cp.totalLevels;
}

export function isChapterUnlocked(p: VazhehProgressState, chapterId: VazhehChapterId): boolean {
  if (chapterId === 'garden') return true;
  if (p.unlockedChapters.includes(chapterId)) return true;
  const idx = VAZHEH_CHAPTERS.findIndex((c) => c.id === chapterId);
  if (idx <= 0) return true;
  const ch = VAZHEH_CHAPTERS[idx];
  const prevCh = VAZHEH_CHAPTERS[idx - 1];
  const prevProg = getChapterProgress(p, prevCh.id);
  const { totalStars } = computeVazhehStats(p);
  return prevProg.completedCount >= ch.unlockPrevChapterLevels || totalStars >= ch.unlockStarsRequired;
}

export function computeUnlockedChapters(p: VazhehProgressState): VazhehChapterId[] {
  const set = new Set<VazhehChapterId>(['garden', ...p.unlockedChapters]);
  for (const ch of VAZHEH_CHAPTERS) {
    if (isChapterUnlocked(p, ch.id)) {
      set.add(ch.id);
    }
  }
  return VAZHEH_CHAPTERS.map((c) => c.id).filter((id) => set.has(id));
}

export function loadVazhehProgress(accountId: string): VazhehProgressState {
  try {
    const raw = window.localStorage.getItem(storageKey(accountId));
    if (!raw) return createDefaultVazhehProgress(accountId || 'guest');
    const parsed = JSON.parse(raw) as Partial<VazhehProgressState>;
    const def = createDefaultVazhehProgress(accountId || 'guest');
    const merged: VazhehProgressState = {
      ...def,
      ...parsed,
      ownerId: accountId || 'guest',
      completedLevels:
        parsed.completedLevels && typeof parsed.completedLevels === 'object'
          ? parsed.completedLevels
          : {},
      unlockedChapters: Array.isArray(parsed.unlockedChapters)
        ? parsed.unlockedChapters
        : ['garden'],
      claimedMilestones: Array.isArray(parsed.claimedMilestones) ? parsed.claimedMilestones : [],
      claimedChapterRewards: Array.isArray(parsed.claimedChapterRewards)
        ? parsed.claimedChapterRewards
        : [],
      claimedAchievements: Array.isArray(parsed.claimedAchievements)
        ? parsed.claimedAchievements
        : [],
      dailyCompletedDays: Array.isArray(parsed.dailyCompletedDays)
        ? parsed.dailyCompletedDays.slice(-60)
        : [],
    };
    merged.unlockedChapters = computeUnlockedChapters(merged);
    return merged;
  } catch {
    return createDefaultVazhehProgress(accountId || 'guest');
  }
}

export function saveVazhehProgress(accountId: string, state: VazhehProgressState): void {
  try {
    window.localStorage.setItem(
      storageKey(accountId),
      JSON.stringify({ ...state, ownerId: accountId || 'guest' }),
    );
  } catch {
    // ignore quota errors gracefully
  }
}

/**
 * Merges local (possibly offline) and cloud VazhehChin progress monotonically
 * so zero completed levels, stars, or achievements are ever lost.
 */
export function mergeVazhehProgress(
  local: VazhehProgressState,
  cloud: VazhehProgressState,
  ownerId: string,
): VazhehProgressState {
  const mergedLevels: Record<string, VazhehLevelRecord> = { ...cloud.completedLevels };
  for (const [id, rec] of Object.entries(local.completedLevels)) {
    const existing = mergedLevels[id];
    if (!existing) {
      mergedLevels[id] = rec;
    } else {
      mergedLevels[id] = {
        stars: Math.max(existing.stars, rec.stars) as 1 | 2 | 3,
        bestScore: Math.max(existing.bestScore, rec.bestScore),
        completedAt:
          rec.completedAt > existing.completedAt ? rec.completedAt : existing.completedAt,
      };
    }
  }

  const union = <T extends string>(a: T[], b: T[]): T[] => Array.from(new Set([...a, ...b]));
  const merged: VazhehProgressState = {
    ownerId,
    totalScore: Math.max(local.totalScore, cloud.totalScore),
    totalWordsFound: Math.max(local.totalWordsFound, cloud.totalWordsFound),
    totalExtraWordsFound: Math.max(local.totalExtraWordsFound, cloud.totalExtraWordsFound),
    completedLevels: mergedLevels,
    unlockedChapters: union(cloud.unlockedChapters, local.unlockedChapters),
    claimedMilestones: union(cloud.claimedMilestones, local.claimedMilestones),
    claimedChapterRewards: union(cloud.claimedChapterRewards, local.claimedChapterRewards),
    claimedAchievements: union(cloud.claimedAchievements, local.claimedAchievements),
    dailyCompletedDays: union(cloud.dailyCompletedDays, local.dailyCompletedDays).slice(-60),
    dailyStreak: Math.max(local.dailyStreak, cloud.dailyStreak),
    lastPlayedChapterId:
      local.updatedAt >= cloud.updatedAt ? local.lastPlayedChapterId : cloud.lastPlayedChapterId,
    lastPlayedLevelNumber:
      local.updatedAt >= cloud.updatedAt
        ? local.lastPlayedLevelNumber
        : cloud.lastPlayedLevelNumber,
    timedWins: Math.max(local.timedWins, cloud.timedWins),
    perfectLevels: Math.max(local.perfectLevels, cloud.perfectLevels),
    activeSession: local.activeSession ?? cloud.activeSession,
    pendingSync: local.pendingSync,
    updatedAt: new Date().toISOString(),
  };
  merged.unlockedChapters = computeUnlockedChapters(merged);
  return merged;
}

export function getAchievementCurrentValue(
  p: VazhehProgressState,
  metric: VazhehAchievementDef['metric'],
): number {
  const stats = computeVazhehStats(p);
  switch (metric) {
    case 'levels_completed': return stats.levelsCompleted;
    case 'words_found': return p.totalWordsFound;
    case 'extra_words': return p.totalExtraWordsFound;
    case 'chapters_completed': return stats.chaptersCompleted;
    case 'daily_completed': return p.dailyCompletedDays.length;
    case 'timed_wins': return p.timedWins;
    case 'perfect_levels': return p.perfectLevels;
    case 'total_stars': return stats.totalStars;
  }
}

export function hasClaimableVazhehAchievement(p: VazhehProgressState): boolean {
  return VAZHEH_ACHIEVEMENTS.some(
    (a) =>
      !p.claimedAchievements.includes(a.id) &&
      getAchievementCurrentValue(p, a.metric) >= a.target,
  );
}

/**
 * Computes bounded, anti-cheat-friendly level score.
 */
export function computeVazhehLevelScore(opts: {
  wordCount: number;
  extraWordsCount: number;
  difficulty: 1 | 2 | 3 | 4;
  hintsUsed: number;
  mistakes: number;
  timedRemainingSec?: number;
}): { score: number; stars: 1 | 2 | 3 } {
  const wordPts = opts.wordCount * (40 + opts.difficulty * 15);
  const extraPts = Math.min(opts.extraWordsCount, 25) * 20;
  const speedPts = opts.timedRemainingSec ? Math.min(opts.timedRemainingSec, 90) * 4 : 0;
  const penalty = opts.hintsUsed * 18 + Math.min(opts.mistakes, 8) * 8;
  const raw = Math.max(40, wordPts + extraPts + speedPts - penalty);
  const score = Math.min(1800, Math.round(raw));

  let stars: 1 | 2 | 3 = 1;
  if (opts.hintsUsed === 0 && opts.mistakes <= 3) stars = 3;
  else if (opts.hintsUsed <= 2 && opts.mistakes <= 7) stars = 2;
  return { score, stars };
}
