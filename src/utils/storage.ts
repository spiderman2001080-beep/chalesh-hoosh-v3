import { SHOP_ITEM_MAP } from '../data/shopCatalog';
import { LOGIN_REWARDS, MISSIONS } from '../data/missionsAndAchievements';
import { normalizeAppearanceConfig } from '../data/themes';
import {
  AppearanceConfig,
  EquippedCosmetics,
  GameModeId,
  GameSettings,
  MatchRecord,
  MissionProgressState,
  PlayerProgress,
  SelectionCategoryId,
  ShopItem,
} from '../types/game';
import { getLevelInfo } from './persian';

const SETTINGS_KEY = 'chalesh_hoosh_settings_v1';
const PROGRESS_KEY = 'chalesh_hoosh_progress_v1';

export function getTodayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function getWeekKey(): string {
  const d = new Date();
  const start = new Date(d.getFullYear(), 0, 1);
  const dayOfYear = Math.floor((d.getTime() - start.getTime()) / 86_400_000) + 1;
  const week = Math.ceil(dayOfYear / 7);
  return `${d.getFullYear()}-W${String(week).padStart(2, '0')}`;
}

export const DEFAULT_EQUIPPED: EquippedCosmetics = {
  outfit: 'outfit_none',
  skin: 'classic',
  eyeColor: 'eye_cyan',
  effect: 'fx_none',
  background: 'bg_islands',
  frame: 'frame_default',
  badge: 'badge_starter',
};

const DEFAULT_OWNED = [
  'outfit_none',
  'classic',
  'eye_cyan',
  'fx_none',
  'bg_islands',
  'frame_default',
  'badge_starter',
];

function createPlayerId(): string {
  return `ch-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function emptyMissions(): MissionProgressState {
  return {
    dayKey: getTodayKey(),
    weekKey: getWeekKey(),
    dailyCounts: {},
    dailyClaimed: [],
    weeklyCounts: {},
    weeklyClaimed: [],
  };
}

export const DEFAULT_SETTINGS: GameSettings = {
  playerName: 'بازیکن',
  sfxEnabled: true,
  musicEnabled: true,
  sfxVolume: 0.75,
  musicVolume: 0.35,
  vibrationEnabled: true,
  questionsPerRound: 8,
  guideBotHidden: false,
};

export function createDefaultProgress(): PlayerProgress {
  return {
    playerId: createPlayerId(),
    xp: 0,
    coins: 120,
    chests: 1,
    totalGames: 0,
    totalCorrect: 0,
    totalAnswered: 0,
    bestStreak: 0,
    highScore: 0,
    bossesDefeated: [],
    botWins: 0,
    memoryWins: 0,
    onlineWins: 0,
    dailyLastCompletedDay: '',
    loginStreak: 0,
    loginLastClaimDay: '',
    ownedItems: [...DEFAULT_OWNED],
    equipped: { ...DEFAULT_EQUIPPED },
    claimedAchievements: [],
    missions: emptyMissions(),
    modeBestScores: {},
    categoryBests: {},
    history: [],
  };
}

export function normalizeMissions(m?: Partial<MissionProgressState>): MissionProgressState {
  const today = getTodayKey();
  const week = getWeekKey();
  const sameDay = m?.dayKey === today;
  const sameWeek = m?.weekKey === week;

  return {
    dayKey: today,
    weekKey: week,
    dailyCounts: sameDay && m?.dailyCounts ? { ...m.dailyCounts } : {},
    dailyClaimed: sameDay && Array.isArray(m?.dailyClaimed) ? [...m.dailyClaimed] : [],
    weeklyCounts: sameWeek && m?.weeklyCounts ? { ...m.weeklyCounts } : {},
    weeklyClaimed: sameWeek && Array.isArray(m?.weeklyClaimed) ? [...m.weeklyClaimed] : [],
  };
}

export function loadSettings(): GameSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      // Temporary guide bot hide must never persist permanently across restarts
      guideBotHidden: false,
      questionsPerRound:
        parsed.questionsPerRound === 5 ||
        parsed.questionsPerRound === 8 ||
        parsed.questionsPerRound === 10
          ? parsed.questionsPerRound
          : DEFAULT_SETTINGS.questionsPerRound,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    const safeSettings: GameSettings = { ...settings, guideBotHidden: false };
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(safeSettings));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

const APPEARANCE_KEY_PREFIX = 'chalesh_hoosh_appearance_v1:';

function appearanceStorageKey(accountKey: string): string {
  const safe = (accountKey || 'guest').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  return `${APPEARANCE_KEY_PREFIX}${safe || 'guest'}`;
}

export function loadAppearanceForAccount(accountKey: string): AppearanceConfig | null {
  try {
    const raw = window.localStorage.getItem(appearanceStorageKey(accountKey));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AppearanceConfig>;
    if (!parsed || typeof parsed !== 'object') return null;
    return normalizeAppearanceConfig(parsed);
  } catch {
    return null;
  }
}

export function saveAppearanceForAccount(accountKey: string, config: AppearanceConfig): void {
  try {
    const normalized = normalizeAppearanceConfig(config);
    window.localStorage.setItem(appearanceStorageKey(accountKey), JSON.stringify(normalized));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function clearAppearanceForAccount(accountKey: string): void {
  try {
    window.localStorage.removeItem(appearanceStorageKey(accountKey));
  } catch {
    // Ignore storage errors cleanly
  }
}

export function loadProgress(): PlayerProgress {
  const base = createDefaultProgress();
  try {
    const raw = window.localStorage.getItem(PROGRESS_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;

    const ownedSet = new Set<string>([
      ...DEFAULT_OWNED,
      ...(Array.isArray(parsed.ownedItems) ? parsed.ownedItems : []),
    ]);

    return {
      playerId: typeof parsed.playerId === 'string' && parsed.playerId ? parsed.playerId : base.playerId,
      xp: typeof parsed.xp === 'number' ? parsed.xp : 0,
      coins: typeof parsed.coins === 'number' ? parsed.coins : base.coins,
      chests: typeof parsed.chests === 'number' ? parsed.chests : 1,
      totalGames: typeof parsed.totalGames === 'number' ? parsed.totalGames : 0,
      totalCorrect: typeof parsed.totalCorrect === 'number' ? parsed.totalCorrect : 0,
      totalAnswered: typeof parsed.totalAnswered === 'number' ? parsed.totalAnswered : 0,
      bestStreak: typeof parsed.bestStreak === 'number' ? parsed.bestStreak : 0,
      highScore: typeof parsed.highScore === 'number' ? parsed.highScore : 0,
      bossesDefeated: Array.isArray(parsed.bossesDefeated) ? parsed.bossesDefeated : [],
      botWins: typeof parsed.botWins === 'number' ? parsed.botWins : 0,
      memoryWins: typeof parsed.memoryWins === 'number' ? parsed.memoryWins : 0,
      onlineWins: typeof parsed.onlineWins === 'number' ? parsed.onlineWins : 0,
      dailyLastCompletedDay: typeof parsed.dailyLastCompletedDay === 'string' ? parsed.dailyLastCompletedDay : '',
      loginStreak: typeof parsed.loginStreak === 'number' ? parsed.loginStreak : 0,
      loginLastClaimDay: typeof parsed.loginLastClaimDay === 'string' ? parsed.loginLastClaimDay : '',
      ownedItems: Array.from(ownedSet),
      equipped: {
        ...DEFAULT_EQUIPPED,
        ...(parsed.equipped && typeof parsed.equipped === 'object' ? parsed.equipped : {}),
      },
      claimedAchievements: Array.isArray(parsed.claimedAchievements) ? parsed.claimedAchievements : [],
      missions: normalizeMissions(parsed.missions),
      modeBestScores: parsed.modeBestScores && typeof parsed.modeBestScores === 'object' ? parsed.modeBestScores : {},
      categoryBests: parsed.categoryBests && typeof parsed.categoryBests === 'object' ? parsed.categoryBests : {},
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, 40) : [],
    };
  } catch {
    return base;
  }
}

export function saveProgress(progress: PlayerProgress): void {
  try {
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function recordMatchResult(
  prev: PlayerProgress,
  record: MatchRecord,
  options?: {
    coinsEarned?: number;
    chestsEarned?: number;
    bossIdDefeated?: string;
    isBotWin?: boolean;
    isMemoryWin?: boolean;
    isOnlineWin?: boolean;
    isDailyChallenge?: boolean;
  },
): {
  next: PlayerProgress;
  isNewHighScore: boolean;
  isNewCategoryBest: boolean;
  leveledUp: boolean;
  newLevel: number;
  chestsEarnedTotal: number;
} {
  const accuracy = record.totalQuestions > 0
    ? Math.round((record.correctCount / record.totalQuestions) * 100)
    : 0;

  const isNewHighScore = record.score > 0 && record.score > prev.highScore;
  const catKey: SelectionCategoryId = record.category;
  const existing = prev.categoryBests[catKey];
  const isNewCategoryBest = record.score > 0 && (!existing || record.score > existing.bestScore);

  const oldLevel = getLevelInfo(prev.xp).level;
  const nextXp = prev.xp + record.xpEarned;
  const newLevel = getLevelInfo(nextXp).level;
  const leveledUp = newLevel > oldLevel;

  const chestsEarnedTotal = (options?.chestsEarned ?? 0) + (leveledUp ? 1 : 0);

  const updatedCatBest = {
    bestScore: Math.max(existing?.bestScore ?? 0, record.score),
    bestAccuracy: Math.max(existing?.bestAccuracy ?? 0, accuracy),
    bestStars: Math.max(existing?.bestStars ?? 0, record.stars),
    gamesPlayed: (existing?.gamesPlayed ?? 0) + 1,
    correctTotal: (existing?.correctTotal ?? 0) + record.correctCount,
    questionsTotal: (existing?.questionsTotal ?? 0) + record.totalQuestions,
  };

  // Advance missions
  const missions = normalizeMissions(prev.missions);
  const bump = (period: 'daily' | 'weekly', key: string, amount = 1) => {
    if (period === 'daily') {
      missions.dailyCounts[key] = (missions.dailyCounts[key] ?? 0) + amount;
    } else {
      missions.weeklyCounts[key] = (missions.weeklyCounts[key] ?? 0) + amount;
    }
  };
  const maxSet = (period: 'daily' | 'weekly', key: string, val: number) => {
    if (period === 'daily') {
      missions.dailyCounts[key] = Math.max(missions.dailyCounts[key] ?? 0, val);
    } else {
      missions.weeklyCounts[key] = Math.max(missions.weeklyCounts[key] ?? 0, val);
    }
  };

  bump('daily', 'games_played', 1);
  bump('weekly', 'games_played', 1);
  bump('daily', 'correct_answers', record.correctCount);
  bump('weekly', 'correct_answers', record.correctCount);
  maxSet('daily', 'high_streak', record.maxStreak);

  if (record.mode === 'speed_mode') bump('weekly', 'speed_games', 1);
  if (options?.isMemoryWin) bump('weekly', 'memory_wins', 1);
  if (options?.isBotWin) bump('weekly', 'bot_wins', 1);
  if (options?.bossIdDefeated) bump('weekly', 'boss_wins', 1);
  if (options?.isDailyChallenge) bump('daily', 'daily_done', 1);

  const bossesSet = new Set(prev.bossesDefeated);
  if (options?.bossIdDefeated) bossesSet.add(options.bossIdDefeated);

  const modeKey: GameModeId | undefined = record.mode;
  const modeBestScores = { ...prev.modeBestScores };
  if (modeKey) {
    modeBestScores[modeKey] = Math.max(modeBestScores[modeKey] ?? 0, record.score);
  }

  const next: PlayerProgress = {
    ...prev,
    xp: nextXp,
    coins: prev.coins + (options?.coinsEarned ?? 0),
    chests: prev.chests + chestsEarnedTotal,
    totalGames: prev.totalGames + 1,
    totalCorrect: prev.totalCorrect + record.correctCount,
    totalAnswered: prev.totalAnswered + record.totalQuestions,
    bestStreak: Math.max(prev.bestStreak, record.maxStreak),
    highScore: Math.max(prev.highScore, record.score),
    bossesDefeated: Array.from(bossesSet),
    botWins: prev.botWins + (options?.isBotWin ? 1 : 0),
    memoryWins: prev.memoryWins + (options?.isMemoryWin ? 1 : 0),
    onlineWins: prev.onlineWins + (options?.isOnlineWin ? 1 : 0),
    dailyLastCompletedDay: options?.isDailyChallenge ? getTodayKey() : prev.dailyLastCompletedDay,
    missions,
    modeBestScores,
    categoryBests: {
      ...prev.categoryBests,
      [catKey]: updatedCatBest,
    },
    history: [record, ...prev.history].slice(0, 40),
  };

  saveProgress(next);
  return { next, isNewHighScore, isNewCategoryBest, leveledUp, newLevel, chestsEarnedTotal };
}

export function buyShopItem(
  prev: PlayerProgress,
  item: ShopItem,
  privileges?: { isOwnerVerified?: boolean; isVipActive?: boolean },
): { next: PlayerProgress; ok: boolean; reason?: string } {
  const isOwner = Boolean(privileges?.isOwnerVerified);
  const isVip = Boolean(privileges?.isVipActive) || isOwner;

  if (item.vipOnly && !isVip) {
    return {
      next: prev,
      ok: false,
      reason: 'این آیتم اختصاصی اعضای VIP و مالک بازی است.',
    };
  }

  const alreadyOwnedAll =
    item.category === 'bundle' && item.bundleItems
      ? item.bundleItems.every((id) => prev.ownedItems.includes(id))
      : prev.ownedItems.includes(item.id);

  if (alreadyOwnedAll) {
    return { next: prev, ok: false, reason: 'قبلاً این آیتم را دریافت کرده‌ای.' };
  }

  const isFreeForCaller = isOwner || (Boolean(item.vipOnly) && isVip);
  if (!isFreeForCaller && prev.coins < item.price) {
    return { next: prev, ok: false, reason: 'سکه کافی نداری! در مسابقات بیشتر شرکت کن.' };
  }

  const owned = new Set(prev.ownedItems);
  const equipped = { ...prev.equipped };

  if (item.category === 'bundle' && item.bundleItems) {
    owned.add(item.id);
    for (const bid of item.bundleItems) {
      owned.add(bid);
      const sub = SHOP_ITEM_MAP[bid];
      if (sub) applyEquipToMap(equipped, sub);
    }
  } else {
    owned.add(item.id);
    applyEquipToMap(equipped, item);
  }

  const next: PlayerProgress = {
    ...prev,
    coins: isFreeForCaller ? prev.coins : prev.coins - item.price,
    ownedItems: Array.from(owned),
    equipped,
  };
  saveProgress(next);
  return { next, ok: true };
}

function applyEquipToMap(equipped: EquippedCosmetics, item: ShopItem): void {
  if (item.category === 'outfit') equipped.outfit = item.id;
  else if (item.category === 'skin') equipped.skin = item.id;
  else if (item.category === 'eye_color') equipped.eyeColor = item.id;
  else if (item.category === 'effect') equipped.effect = item.id;
  else if (item.category === 'background') equipped.background = item.id;
  else if (item.category === 'frame') equipped.frame = item.id;
  else if (item.category === 'badge') equipped.badge = item.id;
}

export function equipShopItem(
  prev: PlayerProgress,
  item: ShopItem,
  privileges?: { isOwnerVerified?: boolean; isVipActive?: boolean },
): PlayerProgress {
  const isOwner = Boolean(privileges?.isOwnerVerified);
  const isVip = Boolean(privileges?.isVipActive) || isOwner;
  if (item.vipOnly && !isVip) return prev;
  const canEquip = isOwner || (Boolean(item.vipOnly) && isVip) || prev.ownedItems.includes(item.id);
  if (!canEquip) return prev;

  const owned = prev.ownedItems.includes(item.id)
    ? prev.ownedItems
    : [...prev.ownedItems, item.id];
  const equipped = { ...prev.equipped };
  applyEquipToMap(equipped, item);
  const next: PlayerProgress = { ...prev, ownedItems: owned, equipped };
  saveProgress(next);
  return next;
}

export function claimDailyLoginReward(prev: PlayerProgress): { next: PlayerProgress; claimed?: { day: number; coins: number; chest?: boolean } } {
  const today = getTodayKey();
  if (prev.loginLastClaimDay === today) return { next: prev };

  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yKey = `${yesterdayDate.getFullYear()}-${String(yesterdayDate.getMonth() + 1).padStart(2, '0')}-${String(yesterdayDate.getDate()).padStart(2, '0')}`;

  const nextStreak = prev.loginLastClaimDay === yKey ? (prev.loginStreak % 7) + 1 : 1;
  const reward = LOGIN_REWARDS[nextStreak - 1] ?? LOGIN_REWARDS[0];

  const next: PlayerProgress = {
    ...prev,
    coins: prev.coins + reward.coins,
    chests: prev.chests + (reward.chest ? 1 : 0),
    loginStreak: nextStreak,
    loginLastClaimDay: today,
  };
  saveProgress(next);
  return { next, claimed: { day: reward.day, coins: reward.coins, chest: reward.chest } };
}

export function claimMissionReward(
  prev: PlayerProgress,
  missionId: string,
  privileges?: { isOwnerVerified?: boolean; isVipActive?: boolean },
): PlayerProgress {
  const def = MISSIONS.find((m) => m.id === missionId);
  if (!def) return prev;
  const isVip = Boolean(privileges?.isVipActive) || Boolean(privileges?.isOwnerVerified);
  if (def.vipOnly && !isVip) return prev;
  const missions = normalizeMissions(prev.missions);
  const isDaily = def.period === 'daily';
  const count = (isDaily ? missions.dailyCounts[def.metric] : missions.weeklyCounts[def.metric]) ?? 0;
  const claimedList = isDaily ? missions.dailyClaimed : missions.weeklyClaimed;

  if (count < def.target || claimedList.includes(missionId)) return prev;
  claimedList.push(missionId);

  const next: PlayerProgress = {
    ...prev,
    coins: prev.coins + def.rewardCoins,
    xp: prev.xp + def.rewardXp,
    missions,
  };
  saveProgress(next);
  return next;
}

export function claimAchievementReward(
  prev: PlayerProgress,
  achId: string,
  rewardCoins: number,
  rewardXp: number,
): PlayerProgress {
  if (prev.claimedAchievements.includes(achId)) return prev;
  const next: PlayerProgress = {
    ...prev,
    coins: prev.coins + rewardCoins,
    xp: prev.xp + rewardXp,
    claimedAchievements: [...prev.claimedAchievements, achId],
  };
  saveProgress(next);
  return next;
}

export function openTreasureChest(prev: PlayerProgress): { next: PlayerProgress; coins: number; xp: number } | null {
  if (prev.chests <= 0) return null;
  const coins = [65, 90, 120, 150, 200][Math.floor(Math.random() * 5)];
  const xp = [40, 60, 80, 100][Math.floor(Math.random() * 4)];
  const next: PlayerProgress = {
    ...prev,
    chests: prev.chests - 1,
    coins: prev.coins + coins,
    xp: prev.xp + xp,
  };
  saveProgress(next);
  return { next, coins, xp };
}

export function clearAllProgress(): PlayerProgress {
  const fresh = createDefaultProgress();
  saveProgress(fresh);
  return fresh;
}
