export type Screen =
  | 'home'
  | 'modes'
  | 'category'
  | 'difficulty'
  | 'quiz'
  | 'memory'
  | 'online'
  | 'result'
  | 'shop'
  | 'profile'
  | 'missions'
  | 'achievements'
  | 'leaderboard'
  | 'records'
  | 'settings'
  | 'help'
  | 'auth'
  | 'support'
  | 'owner_panel'
  | 'vip'
  | 'clans'
  | 'studio'
  | 'friends'
  | 'notifications'
  | 'appearance'
  | 'vazheh'
  | 'escape'
  | 'numbers'
  | 'memory_pro'
  | 'shapes'
  | 'spot_diff';

export type CategoryId =
  | 'general'
  | 'science'
  | 'geography'
  | 'history'
  | 'movies'
  | 'games'
  | 'riddles'
  | 'sports';

export type SelectionCategoryId = CategoryId | 'mixed';

export type Difficulty = 'easy' | 'medium' | 'hard';

export type QuizzyMood = 'idle' | 'happy' | 'surprised' | 'sad' | 'thinking' | 'laugh';

export type GameModeId =
  | 'general_mode'
  | 'logic_mode'
  | 'speed_mode'
  | 'memory_mode'
  | 'visual_mode'
  | 'science_mode'
  | 'geography_mode'
  | 'history_mode'
  | 'movies_mode'
  | 'games_mode'
  | 'daily_mode'
  | 'endless_mode'
  | 'bot_mode'
  | 'online_mode'
  | 'boss_mode';

export interface GameModeInfo {
  id: GameModeId;
  order: number;
  title: string;
  subtitle: string;
  badgeText?: string;
  gradient: string;
  bevel: string;
  group: 'core' | 'knowledge' | 'challenge' | 'compete';
  coinRewardBase: number;
  category?: SelectionCategoryId;
  needsDifficulty?: boolean;
}

export type VisualPuzzleKind =
  | 'shapes_count'
  | 'color_pattern'
  | 'clock_read'
  | 'missing_tile'
  | 'balance_scale'
  | 'cube_count'
  | 'arrow_next'
  | 'mirror_shape'
  | 'dots_math'
  | 'fraction_pie'
  | 'triangle_count'
  | 'orbit_planets'
  | 'flag_quiz';

export interface AudioCueSpec {
  notes: number[];
  durations?: number[];
  gapMs?: number;
  wave?: OscillatorType;
  label?: string;
}

export interface Question {
  id: string;
  category: CategoryId;
  difficulty: Difficulty;
  question: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
  visual?: {
    kind: VisualPuzzleKind;
    seed: number;
    flagCode?: string;
  };
  audio?: AudioCueSpec;
  hint?: string;
  questionEn?: string;
  optionsEn?: [string, string, string, string];
  explanationEn?: string;
  hintEn?: string;
}

export interface CategoryInfo {
  id: CategoryId;
  title: string;
  shortDesc: string;
  gradient: string;
  bevel: string;
  glow: string;
  accent: string;
}

export interface DifficultyConfig {
  id: Difficulty;
  title: string;
  subtitle: string;
  timeSeconds: number;
  basePoints: number;
  multiplier: number;
  gradient: string;
  bevel: string;
  borderColor: string;
}

export interface BotOpponent {
  id: 'rookie_bot' | 'thinker_bot' | 'genius_bot';
  name: string;
  title: string;
  difficulty: Difficulty;
  accuracy: number;
  minDelaySec: number;
  maxDelaySec: number;
  skinId: string;
  outfitId: string;
  rewardCoins: number;
  gradient: string;
}

export interface BossStage {
  id: 'crystal_golem' | 'time_sphinx' | 'cosmic_overlord';
  stageNumber: 1 | 2 | 3;
  name: string;
  title: string;
  maxHp: number;
  playerLives: number;
  difficulty: Difficulty;
  timeSeconds: number;
  rewardCoins: number;
  rewardChest: boolean;
  skinColor: string;
  accentColor: string;
  description: string;
}

export type ShopCategory =
  | 'outfit'
  | 'skin'
  | 'eye_color'
  | 'effect'
  | 'background'
  | 'frame'
  | 'badge'
  | 'bundle';

export interface ShopItem {
  id: string;
  name: string;
  description: string;
  category: ShopCategory;
  price: number;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  previewColor?: string;
  bundleItems?: string[];
  defaultOwned?: boolean;
  vipOnly?: boolean;
}

export interface EquippedCosmetics {
  outfit: string;
  skin: string;
  eyeColor: string;
  effect: string;
  background: string;
  frame: string;
  badge: string;
}

export type MissionPeriod = 'daily' | 'weekly';

export interface MissionDefinition {
  id: string;
  period: MissionPeriod;
  title: string;
  description: string;
  target: number;
  metric: 'games_played' | 'correct_answers' | 'speed_games' | 'memory_wins' | 'boss_wins' | 'bot_wins' | 'daily_done' | 'high_streak' | 'shop_bought';
  rewardCoins: number;
  rewardXp: number;
  vipOnly?: boolean;
}

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  icon: 'trophy' | 'star' | 'flame' | 'brain' | 'crown' | 'coins' | 'shield' | 'zap' | 'sparkles' | 'gamepad';
  metric: 'total_games' | 'total_correct' | 'best_streak' | 'level' | 'high_score' | 'owned_items' | 'boss_defeated' | 'bot_wins' | 'memory_wins' | 'online_wins';
  target: number;
  rewardCoins: number;
  rewardXp: number;
}

export interface MatchRecord {
  id: string;
  date: string;
  mode?: GameModeId;
  category: SelectionCategoryId;
  difficulty: Difficulty;
  score: number;
  correctCount: number;
  totalQuestions: number;
  maxStreak: number;
  stars: number;
  xpEarned: number;
  coinsEarned?: number;
  won?: boolean;
}

export interface CategoryBest {
  bestScore: number;
  bestAccuracy: number;
  bestStars: number;
  gamesPlayed: number;
  correctTotal: number;
  questionsTotal: number;
}

export interface GameSettings {
  playerName: string;
  sfxEnabled: boolean;
  musicEnabled: boolean;
  sfxVolume: number;
  musicVolume: number;
  vibrationEnabled: boolean;
  questionsPerRound: 5 | 8 | 10;
  language?: AppLanguage;
  themeId?: AppThemeId;
  countryCode?: string;
  appearance?: AppearanceConfig;
  guideBotHidden?: boolean;
}

export interface MissionProgressState {
  dayKey: string;
  weekKey: string;
  dailyCounts: Record<string, number>;
  dailyClaimed: string[];
  weeklyCounts: Record<string, number>;
  weeklyClaimed: string[];
}

export interface PlayerProgress {
  playerId: string;
  xp: number;
  coins: number;
  chests: number;
  totalGames: number;
  totalCorrect: number;
  totalAnswered: number;
  bestStreak: number;
  highScore: number;
  bossesDefeated: string[];
  botWins: number;
  memoryWins: number;
  onlineWins: number;
  dailyLastCompletedDay: string;
  loginStreak: number;
  loginLastClaimDay: string;
  ownedItems: string[];
  equipped: EquippedCosmetics;
  claimedAchievements: string[];
  missions: MissionProgressState;
  modeBestScores: Partial<Record<GameModeId, number>>;
  categoryBests: Partial<Record<SelectionCategoryId, CategoryBest>>;
  history: MatchRecord[];
  appliedCoinTxIds?: string[];
}

export interface RoundSummary {
  mode: GameModeId;
  category: SelectionCategoryId;
  difficulty: Difficulty;
  score: number;
  speedBonusTotal: number;
  correctCount: number;
  wrongCount: number;
  timeoutCount: number;
  totalQuestions: number;
  maxStreak: number;
  stars: number;
  xpEarned: number;
  coinsEarned: number;
  chestsEarned: number;
  isNewHighScore: boolean;
  isNewCategoryBest: boolean;
  leveledUp: boolean;
  newLevel: number;
  customHeadline?: string;
  opponentLabel?: string;
  opponentScore?: number;
  won?: boolean;
  vipBonusCoins?: number;
  vipBonusXp?: number;
}

export interface ServerLeaderboardEntry {
  playerId: string;
  playerName: string;
  score: number;
  level: number;
  accuracy: number;
  bestStreak: number;
  totalGames: number;
  skinId: string;
  frameId: string;
  countryCode?: string;
  seasonScore?: number;
  isVerifiedOwner?: boolean;
  isVip?: boolean;
  updatedAt: string;
}

export type SubscriptionStatus = 'none' | 'active' | 'expired' | 'revoked';

export interface UserSubscription {
  userId: string;
  playerName?: string;
  email?: string;
  plan: 'vip_monthly' | 'owner_permanent';
  status: SubscriptionStatus;
  priceToman: number;
  startedAt: string;
  expiresAt: string | null;
  expiresAtMs: number | null;
  isPermanent: boolean;
  source: 'owner_grant' | 'verified_payment' | 'system_owner';
  grantedBy?: string;
  paymentRef?: string;
  updatedAt: string;
}

export type VipRequestStatus = 'pending' | 'approved' | 'rejected';

export interface VipPaymentRequest {
  id: string;
  ownerId: string;
  playerName: string;
  userEmail: string;
  plan: 'vip_monthly';
  amountToman: number;
  trackingCode: string;
  note: string;
  status: VipRequestStatus;
  ownerResponse: string;
  createdAt: string;
  updatedAt: string;
  reviewedAt: string;
}

export type CoinPackId =
  | 'pack_500'
  | 'pack_1200'
  | 'pack_3000'
  | 'pack_7000'
  | 'pack_15000';

export type CoinPackPrices = Record<CoinPackId, number | null>;

export interface CoinPackDefinition {
  id: CoinPackId;
  title: string;
  coins: number;
  subtitle: string;
  badge?: string;
  image: string;
  tier: 'small' | 'medium' | 'large' | 'special' | 'legendary';
}

export type CoinTransactionStatus = 'pending' | 'verified' | 'failed' | 'owner_grant';

export interface CoinTransactionRecord {
  id: string;
  userId: string;
  playerName: string;
  userEmail?: string;
  packId: CoinPackId | 'custom_owner';
  packTitle: string;
  coins: number;
  amountToman: number;
  gateway: 'zarinpal' | 'idpay' | 'owner_grant';
  status: CoinTransactionStatus;
  authority?: string;
  refId?: string;
  claimedInClient?: boolean;
  failureReason?: string;
  createdAt: string;
  verifiedAt?: string;
  updatedAt: string;
}

export interface AppConfigSettings {
  announcementText: string;
  vipPriceToman: number;
  vipMonthlyDays: number;
  maintenanceNotice: string;
  coinPackPrices?: CoinPackPrices;
  updatedAt: string;
}

export type SupportReportStatus = 'new' | 'in_progress' | 'resolved' | 'archived';

export interface SupportReportItem {
  id: string;
  ownerId: string | null;
  playerName: string;
  senderEmail: string;
  category: string;
  subject: string;
  message: string;
  status: SupportReportStatus;
  ownerNote: string;
  ownerReply?: string;
  repliedAt?: string;
  repliedByName?: string;
  userReadReply?: boolean;
  emailSent: boolean;
  emailProvider: 'smtp' | 'resend' | 'none';
  emailError: string;
  source?: 'firestore' | 'server';
  createdAt: string;
  updatedAt: string;
}

export interface OnlineRoomSnapshot {
  code: string;
  status: 'waiting' | 'playing' | 'finished';
  difficulty: Difficulty;
  totalQuestions: number;
  currentIndex: number;
  questionStartedAt: number;
  questionDurationMs: number;
  question: {
    id: string;
    question: string;
    options: [string, string, string, string];
    correctIndex: 0 | 1 | 2 | 3 | null;
    explanation: string | null;
  } | null;
  reveal: boolean;
  players: {
    id: string;
    name: string;
    skinId: string;
    outfitId: string;
    score: number;
    correctCount: number;
    connected: boolean;
    hasAnsweredCurrent: boolean;
    lastAnswer: { optionIndex: number; isCorrect: boolean; gained: number } | null;
  }[];
}

export type ClanLanguage = 'fa' | 'en';

export type ClanLeague = 'bronze' | 'silver' | 'gold' | 'diamond' | 'legendary';

export type ClanRole = 'leader' | 'manager' | 'member';

export type ClanJoinMode = 'open' | 'approval';

export type ClanEmblemId =
  | 'shield'
  | 'crown'
  | 'flame'
  | 'swords'
  | 'zap'
  | 'star'
  | 'gem'
  | 'rocket'
  | 'trophy'
  | 'brain'
  | 'target'
  | 'sparkles';

export type ClanBannerId =
  | 'royal_purple'
  | 'cyber_cyan'
  | 'solar_gold'
  | 'emerald_fury'
  | 'crimson_blade'
  | 'cosmic_night';

export interface ClanMember {
  userId: string;
  playerName: string;
  role: ClanRole;
  joinedAt: string;
  contributedScore: number;
  contributedXp: number;
  matchesPlayed: number;
  skinId?: string;
  frameId?: string;
  isVerifiedOwner?: boolean;
  isVip?: boolean;
}

export interface ClanJoinRequest {
  userId: string;
  playerName: string;
  skinId?: string;
  requestedAt: string;
  note?: string;
}

export interface ClanBannedUser {
  userId: string;
  playerName: string;
  bannedBy: string;
  reason: string;
  bannedAt: string;
}

export interface ClanSummary {
  id: string;
  name: string;
  description: string;
  emblem: ClanEmblemId;
  banner: ClanBannerId;
  inviteCode?: string;
  joinMode: ClanJoinMode;
  leaderId: string;
  leaderName: string;
  leaderIsOwner?: boolean;
  score: number;
  xp: number;
  level: number;
  league: ClanLeague;
  memberCount: number;
  maxMembers: number;
  warsWon: number;
  warsPlayed: number;
  rank: number;
  createdAt: string;
  updatedAt: string;
  hasPendingRequest?: boolean;
  isMember?: boolean;
}

export interface ClanDetail extends ClanSummary {
  inviteCode: string;
  myRole: ClanRole | null;
  members: ClanMember[];
  joinRequests?: ClanJoinRequest[];
  bannedUsers?: ClanBannedUser[];
  activeWar?: ClanWar | null;
}

export interface ClanChatMessage {
  id: string;
  clanId: string;
  userId: string;
  playerName: string;
  role: ClanRole;
  isVerifiedOwner?: boolean;
  isVip?: boolean;
  text: string;
  deleted?: boolean;
  deletedAt?: string;
  createdAt: string;
}

export interface ClanChatReport {
  id: string;
  clanId: string;
  messageId: string;
  messageText: string;
  targetUserId: string;
  targetPlayerName: string;
  reporterUserId: string;
  reporterPlayerName: string;
  reason: string;
  status: 'open' | 'resolved_deleted' | 'resolved_dismissed';
  createdAt: string;
  resolvedAt?: string;
  resolvedBy?: string;
}

export interface ClanWar {
  id: string;
  challengerClanId: string;
  challengerName: string;
  challengerEmblem: ClanEmblemId;
  challengerBanner: ClanBannerId;
  challengerScore: number;
  challengerMatches: number;
  opponentClanId: string;
  opponentName: string;
  opponentEmblem: ClanEmblemId;
  opponentBanner: ClanBannerId;
  opponentScore: number;
  opponentMatches: number;
  status: 'pending' | 'active' | 'finished';
  durationHours: number;
  winnerClanId: string | null;
  createdBy: string;
  createdAt: string;
  startedAt: string | null;
  endsAt: string | null;
  finishedAt: string | null;
}

export type AppLanguage =
  | 'fa'
  | 'en'
  | 'ar'
  | 'tr'
  | 'fr'
  | 'de'
  | 'es'
  | 'ru'
  | 'zh'
  | 'ja'
  | 'ko'
  | 'hi';

export type AppThemeId =
  | 'neon_purple'
  | 'cosmic_purple'
  | 'ocean_cyan'
  | 'royal_gold'
  | 'emerald_arena'
  | 'fiery_red'
  | 'minimal_white'
  | 'crystal_glass'
  | 'cyberpunk'
  | 'galactic'
  | 'sunset_gold'
  | 'midnight_rose';

export interface ThemeCustomColors {
  primary?: string;
  secondary?: string;
  accent?: string;
  button?: string;
  surface?: string;
  text?: string;
  bottomNav?: string;
  topBar?: string;
}

export interface WallpaperFilters {
  darkness: number; // 0..85 (%)
  brightness: number; // 40..160 (%)
  blur: number; // 0..24 (px)
  opacity: number; // 10..100 (%)
}

export interface AppearanceConfig {
  themeId: AppThemeId;
  panelOpacity: number; // 0.25..1.0
  customColors: ThemeCustomColors;
  wallpaperEnabled: boolean;
  wallpaperFilters: WallpaperFilters;
}

export interface FriendEntry {
  userId: string;
  playerName: string;
  countryCode?: string;
  score?: number;
  level?: number;
  status: 'accepted' | 'pending_incoming' | 'pending_outgoing';
  isVerifiedOwner?: boolean;
  isVip?: boolean;
  updatedAt: string;
}

export interface UserQuestionSubmission {
  id: string;
  authorUid: string;
  authorName: string;
  category: CategoryId;
  difficulty: Difficulty;
  language: AppLanguage;
  question: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
  hint?: string;
  status: 'pending' | 'approved' | 'rejected';
  moderatorNote?: string;
  createdAt: string;
  reviewedAt?: string;
}

export interface QuestionReportItem {
  id: string;
  questionId: string;
  questionText: string;
  reporterUid: string;
  reporterName: string;
  reason: string;
  status: 'open' | 'resolved' | 'dismissed';
  moderatorNote?: string;
  createdAt: string;
  resolvedAt?: string;
}

export interface AppNotification {
  id: string;
  type: 'match_invite' | 'friend_request' | 'clan_war' | 'season_reward' | 'moderation' | 'system';
  title: string;
  message: string;
  roomCode?: string;
  read: boolean;
  createdAt: string;
}

export interface ActiveEventInfo {
  id: string;
  titleFa: string;
  titleEn: string;
  descriptionFa: string;
  descriptionEn: string;
  category: SelectionCategoryId;
  difficulty: Difficulty;
  bonusMultiplier: number;
  seasonName: string;
  endsAt: string;
}

export interface BannedAccountRecord {
  userId: string;
  playerName: string;
  reason: string;
  bannedBy: string;
  bannedAt: string;
}

