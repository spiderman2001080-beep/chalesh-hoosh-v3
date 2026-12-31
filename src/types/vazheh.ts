export type VazhehChapterId =
  | 'garden'
  | 'ice'
  | 'ancient'
  | 'forest'
  | 'fire'
  | 'galaxy'
  | 'palace'
  | 'ocean';

export type VazhehParticleKind =
  | 'petals'
  | 'snow'
  | 'dust'
  | 'fireflies'
  | 'embers'
  | 'stars'
  | 'gold'
  | 'bubbles';

export type VazhehMusicStyle =
  | 'garden_lute'
  | 'ice_crystal'
  | 'ancient_santoor'
  | 'forest_harp'
  | 'fire_perc'
  | 'galaxy_synth'
  | 'palace_chime'
  | 'ocean_marimba';

export interface VazhehChapterTheme {
  id: VazhehChapterId;
  order: number;
  title: string;
  subtitle: string;
  description: string;
  badgeText: string;
  /** Generated asset path or null for bespoke SVG backdrop */
  bgImage: string | null;
  fallbackGradient: string;
  scrimOverlay: string;
  accentHex: string;
  accentLightHex: string;
  surfaceRgba: string;
  borderRgba: string;
  tileBgRgba: string;
  tileFilledGradient: string;
  wheelRingRgba: string;
  wheelLineHex: string;
  nodeBg: string;
  nodeActiveBg: string;
  nodeLockedBg: string;
  mapPathColor: string;
  mapPathGlow: string;
  textPrimary: string;
  textMuted: string;
  particleKind: VazhehParticleKind;
  musicStyle: VazhehMusicStyle;
  unlockStarsRequired: number;
  unlockPrevChapterLevels: number;
  chapterRewardCoins: number;
  chapterRewardXp: number;
  levelCount: number;
}

export interface VazhehLevelSpec {
  id: string; // e.g. "garden-1" or "daily-2026-12-31"
  chapterId: VazhehChapterId;
  levelNumber: number; // 1..30+
  title: string;
  letters: string[]; // Wheel letters in standard Persian form
  targetWords: string[]; // Display Persian words (may contain ZWNJ or آ)
  bonusWords: string[]; // Extra valid words formable from letters
  difficulty: 1 | 2 | 3 | 4;
  rewardCoins: number;
  rewardXp: number;
  isMilestone: boolean;
  milestoneChestCoins?: number;
  timedSeconds?: number;
}

export interface VazhehActiveLevelState {
  levelId: string;
  foundTargets: string[]; // canonical keys
  foundExtras: string[]; // canonical keys
  revealedCells: Record<string, number[]>; // targetCanonical -> revealed letter indices
  hintsUsed: number;
  mistakes: number;
  elapsedSec: number;
}

export interface VazhehLevelRecord {
  stars: 1 | 2 | 3;
  bestScore: number;
  completedAt: string;
}

export interface VazhehProgressState {
  ownerId: string;
  totalScore: number;
  totalWordsFound: number;
  totalExtraWordsFound: number;
  completedLevels: Record<string, VazhehLevelRecord>; // key: "garden-1"
  unlockedChapters: VazhehChapterId[];
  claimedMilestones: string[]; // key: "garden-10"
  claimedChapterRewards: VazhehChapterId[];
  claimedAchievements: string[];
  dailyCompletedDays: string[]; // max 60 recent days
  dailyStreak: number;
  lastPlayedChapterId: VazhehChapterId;
  lastPlayedLevelNumber: number;
  timedWins: number;
  perfectLevels: number;
  activeSession: VazhehActiveLevelState | null;
  pendingSync: boolean;
  updatedAt: string;
}

export interface VazhehAchievementDef {
  id: string;
  title: string;
  description: string;
  metric:
    | 'levels_completed'
    | 'words_found'
    | 'extra_words'
    | 'chapters_completed'
    | 'daily_completed'
    | 'timed_wins'
    | 'perfect_levels'
    | 'total_stars';
  target: number;
  rewardCoins: number;
  rewardXp: number;
  icon: 'star' | 'crown' | 'book' | 'flame' | 'sparkles' | 'trophy' | 'clock' | 'compass';
}

export interface VazhehLeaderboardEntry {
  ownerId: string;
  playerName: string;
  totalScore: number;
  levelsCompleted: number;
  totalStars: number;
  wordsFound: number;
  chaptersUnlocked: number;
  updatedAt: string;
}

export interface VazhehEventDef {
  id: string;
  title: string;
  subtitle: string;
  chapterId: VazhehChapterId;
  accentHex: string;
  bonusMultiplier: number;
  badge: string;
  letters: string[];
  words: string[];
}

export type VazhehHintType = 'letter' | 'word_start' | 'special_reveal';

export const VAZHEH_HINT_COSTS: Record<VazhehHintType, number> = {
  letter: 15,
  word_start: 30,
  special_reveal: 55,
};

export type VazhehView =
  | 'entry'
  | 'chapters'
  | 'map'
  | 'play'
  | 'leaderboard'
  | 'achievements'
  | 'stats'
  | 'events';
