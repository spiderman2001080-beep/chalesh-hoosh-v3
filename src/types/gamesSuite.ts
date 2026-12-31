export type SuiteGameId = 'escape' | 'numbers' | 'memory_pro' | 'shapes' | 'spot_diff';

export interface SuiteLevelRecord {
  stars: 1 | 2 | 3;
  bestScore: number;
  bestMoves?: number;
  bestTimeSec?: number;
  completedAt: string;
}

export interface SuiteGameProgress {
  completedLevels: Record<string, SuiteLevelRecord>;
  totalScore: number;
  lastLevelIndex: number;
}

export interface GamesSuiteState {
  version: 1;
  games: Record<SuiteGameId, SuiteGameProgress>;
  updatedAt: string;
  pendingSync: boolean;
}

export const SUITE_GAME_IDS: SuiteGameId[] = [
  'escape',
  'numbers',
  'memory_pro',
  'shapes',
  'spot_diff',
];

export const SUITE_TOTAL_LEVELS: Record<SuiteGameId, number> = {
  escape: 6,
  numbers: 18,
  memory_pro: 15,
  shapes: 12,
  spot_diff: 12,
};
