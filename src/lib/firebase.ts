import { initializeApp } from 'firebase/app';
import { apiUrl } from '../utils/apiBase';
import { Capacitor } from '@capacitor/core';
import {
  GoogleAuthProvider,
  User,
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  getRedirectResult,
  indexedDBLocalPersistence,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  AppConfigSettings,
  AppLanguage,
  AppThemeId,
  AppearanceConfig,
  CoinPackId,
  CoinPackPrices,
  CoinTransactionRecord,
  GameSettings,
  MatchRecord,
  PlayerProgress,
  ServerLeaderboardEntry,
  SubscriptionStatus,
  SupportReportItem,
  SupportReportStatus,
  UserSubscription,
  VipPaymentRequest,
  VipRequestStatus,
} from '../types/game';
import { createEmptyCoinPackPrices, normalizeCoinPackPrices } from '../data/coinPacks';
import { normalizeAppearanceConfig, normalizeThemeId } from '../data/themes';
import { getLevelInfo } from '../utils/persian';
import {
  DEFAULT_EQUIPPED,
  DEFAULT_SETTINGS,
  createDefaultProgress,
  normalizeMissions,
} from '../utils/storage';
import {
  AvatarPayload,
  estimateDataUrlBytes,
  extractAvatarMime,
  isSafeAvatarDataUrl,
  isValidAvatarPayload,
} from '../utils/avatar';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Explicitly keep authentication session persisted across reloads and Android WebView restarts
if (typeof window !== 'undefined') {
  void setPersistence(auth, indexedDBLocalPersistence)
    .catch(() => setPersistence(auth, browserLocalPersistence))
    .catch(() => {
      // Fallback to default SDK persistence if storage APIs are restricted
    });
  void getRedirectResult(auth).catch(() => {
    // Non-blocking check for redirected Google Sign-In completion
  });
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) ?? [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<{ ok: boolean; offline: boolean }> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return { ok: true, offline: false };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration (client appears offline).');
      return { ok: false, offline: true };
    }
    // Permission denied on nonexistent test doc still confirms live server connectivity.
    return { ok: true, offline: false };
  }
}

if (typeof window !== 'undefined') {
  void testConnection().catch(() => {
    // Non-blocking startup connectivity check
  });
}

export function mapAuthErrorFa(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';

  switch (code) {
    case 'auth/invalid-email':
      return 'نشانی ایمیل واردشده معتبر نیست.';
    case 'auth/user-disabled':
      return 'این حساب کاربری غیرفعال شده است.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'ایمیل یا رمز عبور اشتباه است.';
    case 'auth/email-already-in-use':
      return 'این ایمیل قبلاً ثبت شده است. لطفاً وارد شوید.';
    case 'auth/weak-password':
      return 'رمز عبور باید حداقل ۶ کاراکتر باشد.';
    case 'auth/too-many-requests':
      return 'تعداد تلاش‌ها زیاد بوده است. چند دقیقه دیگر دوباره امتحان کنید.';
    case 'auth/popup-closed-by-user':
      return 'پنجره ورود با گوگل بسته شد.';
    case 'auth/cancelled-popup-request':
      return 'درخواست ورود با گوگل لغو شد.';
    case 'auth/popup-blocked':
      return 'مرورگر پنجره ورود گوگل را مسدود کرد. لطفاً اجازه باز شدن پاپ‌آپ را بدهید.';
    case 'auth/network-request-failed':
      return 'اتصال اینترنت برقرار نیست. لطفاً دوباره تلاش کنید.';
    case 'auth/operation-not-allowed':
      return 'ورود با ایمیل و رمز عبور هنوز در کنسول Firebase فعال نشده است (Authentication ← Sign-in method ← Email/Password را فعال کنید) یا موقتاً با گوگل وارد شوید.';
    case 'auth/requires-recent-login':
      return 'برای انجام این کار لازم است دوباره وارد حساب شوید.';
    case 'auth/unauthorized-domain':
      return 'این دامنه هنوز در فهرست دامنه‌های مجاز Firebase Authentication ثبت نشده است.';
    case 'auth/web-storage-unsupported':
      return 'ذخیره‌سازی محلی مرورگر غیرفعال است. لطفاً کوکی‌ها/حافظه برنامه را فعال کنید.';
    case 'auth/redirect-initiated':
      return 'در حال انتقال به صفحه ورود گوگل...';
    default:
      return 'در انجام عملیات حساب کاربری خطایی رخ داد. لطفاً دوباره تلاش کنید.';
  }
}

export async function signInWithGoogle(): Promise<User> {
  try {
    const cred = await signInWithPopup(auth, googleProvider);
    return cred.user;
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code: unknown }).code)
        : '';
    // On native Android WebView or when popups are blocked, fall back gracefully to redirect flow
    if (
      Capacitor.isNativePlatform() &&
      (code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment')
    ) {
      await signInWithRedirect(auth, googleProvider);
      throw Object.assign(new Error('redirecting'), { code: 'auth/redirect-initiated' });
    }
    throw err;
  }
}

export async function signUpWithEmail(
  email: string,
  password: string,
  displayName: string,
): Promise<User> {
  const trimmedEmail = email.trim();
  const trimmedName = clampName(displayName);
  const cred = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
  await updateProfile(cred.user, { displayName: trimmedName });
  try {
    await sendEmailVerification(cred.user);
  } catch {
    // User can resend verification from banner if rate-limited
  }
  return cred.user;
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function resendVerificationEmail(): Promise<void> {
  if (!auth.currentUser) throw new Error('no-user');
  await sendEmailVerification(auth.currentUser);
}

export async function refreshCurrentUser(): Promise<User | null> {
  if (!auth.currentUser) return null;
  await reload(auth.currentUser);
  return auth.currentUser;
}

export async function resetPasswordByEmail(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

function clampNum(value: unknown, min: number, max: number, fallback = 0): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  return Math.max(min, Math.min(max, n));
}

function clampName(raw: unknown): string {
  const s = typeof raw === 'string' ? raw.trim() : '';
  if (!s) return 'بازیکن';
  return s.slice(0, 24);
}

function sanitizeDocId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return cleaned || `id_${Date.now().toString(36)}`;
}

export function hasMeaningfulGuestProgress(progress: PlayerProgress): boolean {
  return (
    progress.totalGames > 0 ||
    progress.xp > 0 ||
    progress.coins > 120 ||
    progress.highScore > 0 ||
    progress.ownedItems.length > 7 ||
    progress.claimedAchievements.length > 0 ||
    progress.bossesDefeated.length > 0
  );
}

export interface CloudUserPayload {
  progress: PlayerProgress;
  settings: GameSettings;
  exists: boolean;
}

export async function loadUserCloudData(uid: string): Promise<CloudUserPayload> {
  const userPath = `users/${uid}`;
  let exists = false;
  let data: Record<string, unknown> = {};

  try {
    const snap = await getDoc(doc(db, 'users', uid));
    exists = snap.exists();
    if (exists) data = snap.data() as Record<string, unknown>;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, userPath);
  }

  if (!exists) {
    return {
      exists: false,
      progress: { ...createDefaultProgress(), playerId: uid },
      settings: { ...DEFAULT_SETTINGS },
    };
  }

  let history: MatchRecord[] = [];
  const historyPath = `users/${uid}/history`;
  try {
    const q = query(
      collection(db, 'users', uid, 'history'),
      orderBy('date', 'desc'),
      limit(40),
    );
    const snap = await getDocs(q);
    history = snap.docs.map((d) => {
      const h = d.data() as Record<string, unknown>;
      return {
        id: typeof h.id === 'string' ? h.id : d.id,
        date: typeof h.date === 'string' ? h.date : new Date().toISOString(),
        mode: typeof h.mode === 'string' ? (h.mode as MatchRecord['mode']) : undefined,
        category: (typeof h.category === 'string' ? h.category : 'general') as MatchRecord['category'],
        difficulty: (h.difficulty === 'easy' || h.difficulty === 'medium' || h.difficulty === 'hard'
          ? h.difficulty
          : 'easy') as MatchRecord['difficulty'],
        score: clampNum(h.score, 0, 1000000),
        correctCount: clampNum(h.correctCount, 0, 500),
        totalQuestions: clampNum(h.totalQuestions, 1, 500, 1),
        maxStreak: clampNum(h.maxStreak, 0, 500),
        stars: clampNum(h.stars, 0, 3),
        xpEarned: clampNum(h.xpEarned, 0, 50000),
        coinsEarned: clampNum(h.coinsEarned, 0, 50000),
        won: typeof h.won === 'boolean' ? h.won : undefined,
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, historyPath);
  }

  const base = createDefaultProgress();
  const ownedSet = new Set<string>([
    ...base.ownedItems,
    ...(Array.isArray(data.ownedItems)
      ? data.ownedItems.filter((i): i is string => typeof i === 'string').slice(0, 135)
      : []),
  ]);

  const rawSettings =
    data.settings && typeof data.settings === 'object'
      ? (data.settings as Partial<GameSettings>)
      : {};

  const settings: GameSettings = {
    ...DEFAULT_SETTINGS,
    ...rawSettings,
    // Guide bot hiding is session-only and must never remain permanently hidden from cloud data
    guideBotHidden: false,
    playerName: clampName(rawSettings.playerName ?? data.playerName),
    questionsPerRound:
      rawSettings.questionsPerRound === 5 ||
      rawSettings.questionsPerRound === 8 ||
      rawSettings.questionsPerRound === 10
        ? rawSettings.questionsPerRound
        : DEFAULT_SETTINGS.questionsPerRound,
  };

  const rawEquipped =
    data.equipped && typeof data.equipped === 'object'
      ? (data.equipped as Partial<PlayerProgress['equipped']>)
      : {};

  const progress: PlayerProgress = {
    playerId: uid,
    xp: clampNum(data.xp, 0, 10000000),
    coins: clampNum(data.coins, 0, 5000000, base.coins),
    chests: clampNum(data.chests, 0, 5000, base.chests),
    totalGames: clampNum(data.totalGames, 0, 100000),
    totalCorrect: clampNum(data.totalCorrect, 0, 1000000),
    totalAnswered: clampNum(data.totalAnswered, 0, 1000000),
    bestStreak: clampNum(data.bestStreak, 0, 10000),
    highScore: clampNum(data.highScore, 0, 1000000),
    bossesDefeated: Array.isArray(data.bossesDefeated)
      ? data.bossesDefeated.filter((i): i is string => typeof i === 'string').slice(0, 20)
      : [],
    botWins: clampNum(data.botWins, 0, 100000),
    memoryWins: clampNum(data.memoryWins, 0, 100000),
    onlineWins: clampNum(data.onlineWins, 0, 100000),
    dailyLastCompletedDay:
      typeof data.dailyLastCompletedDay === 'string'
        ? data.dailyLastCompletedDay.slice(0, 20)
        : '',
    loginStreak: clampNum(data.loginStreak, 0, 365),
    loginLastClaimDay:
      typeof data.loginLastClaimDay === 'string'
        ? data.loginLastClaimDay.slice(0, 20)
        : '',
    ownedItems: Array.from(ownedSet),
    equipped: { ...DEFAULT_EQUIPPED, ...rawEquipped },
    claimedAchievements: Array.isArray(data.claimedAchievements)
      ? data.claimedAchievements.filter((i): i is string => typeof i === 'string').slice(0, 60)
      : [],
    appliedCoinTxIds: Array.isArray(data.appliedCoinTxIds)
      ? data.appliedCoinTxIds.filter((i): i is string => typeof i === 'string').slice(-200)
      : [],
    missions: normalizeMissions(
      data.missions && typeof data.missions === 'object'
        ? (data.missions as Partial<PlayerProgress['missions']>)
        : undefined,
    ),
    modeBestScores:
      data.modeBestScores && typeof data.modeBestScores === 'object'
        ? (data.modeBestScores as PlayerProgress['modeBestScores'])
        : {},
    categoryBests:
      data.categoryBests && typeof data.categoryBests === 'object'
        ? (data.categoryBests as PlayerProgress['categoryBests'])
        : {},
    history,
  };

  return { exists: true, progress, settings };
}

export function mergeGuestAndCloudProgress(
  guest: PlayerProgress,
  cloud: PlayerProgress,
): PlayerProgress {
  const owned = Array.from(new Set([...cloud.ownedItems, ...guest.ownedItems])).slice(0, 140);
  const bosses = Array.from(new Set([...cloud.bossesDefeated, ...guest.bossesDefeated])).slice(0, 20);
  const claimedAch = Array.from(
    new Set([...cloud.claimedAchievements, ...guest.claimedAchievements]),
  ).slice(0, 60);

  const modeBestScores = { ...cloud.modeBestScores };
  for (const [k, v] of Object.entries(guest.modeBestScores)) {
    const key = k as keyof PlayerProgress['modeBestScores'];
    modeBestScores[key] = Math.max(modeBestScores[key] ?? 0, v ?? 0);
  }

  const categoryBests = { ...cloud.categoryBests };
  for (const [k, v] of Object.entries(guest.categoryBests)) {
    if (!v) continue;
    const key = k as keyof PlayerProgress['categoryBests'];
    const cur = categoryBests[key];
    categoryBests[key] = {
      bestScore: Math.max(cur?.bestScore ?? 0, v.bestScore),
      bestAccuracy: Math.max(cur?.bestAccuracy ?? 0, v.bestAccuracy),
      bestStars: Math.max(cur?.bestStars ?? 0, v.bestStars),
      gamesPlayed: Math.max(cur?.gamesPlayed ?? 0, v.gamesPlayed),
      correctTotal: Math.max(cur?.correctTotal ?? 0, v.correctTotal),
      questionsTotal: Math.max(cur?.questionsTotal ?? 0, v.questionsTotal),
    };
  }

  const historyMap = new Map<string, MatchRecord>();
  for (const item of [...cloud.history, ...guest.history]) {
    if (item && item.id) historyMap.set(item.id, item);
  }
  const history = Array.from(historyMap.values())
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .slice(0, 40);

  return {
    playerId: cloud.playerId,
    xp: cloud.xp + guest.xp,
    coins: Math.max(cloud.coins, guest.coins),
    chests: Math.max(cloud.chests, guest.chests),
    totalGames: cloud.totalGames + guest.totalGames,
    totalCorrect: cloud.totalCorrect + guest.totalCorrect,
    totalAnswered: cloud.totalAnswered + guest.totalAnswered,
    bestStreak: Math.max(cloud.bestStreak, guest.bestStreak),
    highScore: Math.max(cloud.highScore, guest.highScore),
    bossesDefeated: bosses,
    botWins: cloud.botWins + guest.botWins,
    memoryWins: cloud.memoryWins + guest.memoryWins,
    onlineWins: cloud.onlineWins + guest.onlineWins,
    dailyLastCompletedDay:
      cloud.dailyLastCompletedDay >= guest.dailyLastCompletedDay
        ? cloud.dailyLastCompletedDay
        : guest.dailyLastCompletedDay,
    loginStreak: Math.max(cloud.loginStreak, guest.loginStreak),
    loginLastClaimDay:
      cloud.loginLastClaimDay >= guest.loginLastClaimDay
        ? cloud.loginLastClaimDay
        : guest.loginLastClaimDay,
    ownedItems: owned,
    equipped: { ...cloud.equipped },
    claimedAchievements: claimedAch,
    appliedCoinTxIds: Array.from(
      new Set([...(cloud.appliedCoinTxIds ?? []), ...(guest.appliedCoinTxIds ?? [])]),
    ).slice(-200),
    missions: normalizeMissions(cloud.missions),
    modeBestScores,
    categoryBests,
    history,
  };
}

export async function savePrivateInfo(user: User): Promise<void> {
  const path = `users/${user.uid}/private/info`;
  const provider = user.providerData[0]?.providerId ?? 'password';
  try {
    await setDoc(
      doc(db, 'users', user.uid, 'private', 'info'),
      {
        ownerId: user.uid,
        email: (user.email ?? '').slice(0, 180),
        emailVerified: Boolean(user.emailVerified),
        provider: provider.slice(0, 40),
        updatedAt: new Date().toISOString(),
      },
      { merge: true },
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveUserCloudData(
  uid: string,
  progress: PlayerProgress,
  settings: GameSettings,
  options?: {
    isInitialCreate?: boolean;
    newestMatch?: MatchRecord;
    user?: User | null;
    isVerifiedOwner?: boolean;
    isVipActive?: boolean;
  },
): Promise<void> {
  const nowIso = new Date().toISOString();
  const safeName = clampName(settings.playerName);
  const userDoc: Record<string, unknown> = {
    ownerId: uid,
    playerName: safeName,
    xp: clampNum(progress.xp, 0, 10000000),
    coins: clampNum(progress.coins, 0, 5000000),
    chests: clampNum(progress.chests, 0, 5000),
    totalGames: clampNum(progress.totalGames, 0, 100000),
    totalCorrect: clampNum(progress.totalCorrect, 0, 1000000),
    totalAnswered: clampNum(progress.totalAnswered, 0, 1000000),
    bestStreak: clampNum(progress.bestStreak, 0, 10000),
    highScore: clampNum(progress.highScore, 0, 1000000),
    botWins: clampNum(progress.botWins, 0, 100000),
    memoryWins: clampNum(progress.memoryWins, 0, 100000),
    onlineWins: clampNum(progress.onlineWins, 0, 100000),
    dailyLastCompletedDay: (progress.dailyLastCompletedDay ?? '').slice(0, 20),
    loginStreak: clampNum(progress.loginStreak, 0, 365),
    loginLastClaimDay: (progress.loginLastClaimDay ?? '').slice(0, 20),
    bossesDefeated: progress.bossesDefeated.slice(0, 20),
    ownedItems: progress.ownedItems.slice(0, 140),
    claimedAchievements: progress.claimedAchievements.slice(0, 60),
    appliedCoinTxIds: (progress.appliedCoinTxIds ?? []).slice(-200),
    equipped: progress.equipped,
    missions: normalizeMissions(progress.missions),
    modeBestScores: progress.modeBestScores,
    categoryBests: progress.categoryBests,
    settings: {
      playerName: safeName,
      sfxEnabled: Boolean(settings.sfxEnabled),
      musicEnabled: Boolean(settings.musicEnabled),
      sfxVolume: clampNum(settings.sfxVolume, 0, 1, 0.75),
      musicVolume: clampNum(settings.musicVolume, 0, 1, 0.35),
      vibrationEnabled: Boolean(settings.vibrationEnabled),
      questionsPerRound:
        settings.questionsPerRound === 5 ||
        settings.questionsPerRound === 8 ||
        settings.questionsPerRound === 10
          ? settings.questionsPerRound
          : 8,
    },
    updatedAt: nowIso,
  };

  if (options?.isInitialCreate) {
    userDoc.createdAt = nowIso;
  }

  try {
    await setDoc(doc(db, 'users', uid), userDoc, { merge: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
  }

  if (options?.user) {
    await savePrivateInfo(options.user);
  }

  if (options?.newestMatch) {
    const m = options.newestMatch;
    const matchId = sanitizeDocId(m.id);
    const matchPath = `users/${uid}/history/${matchId}`;
    const entry: Record<string, unknown> = {
      ownerId: uid,
      id: matchId,
      date: (m.date || nowIso).slice(0, 40),
      category: (m.category || 'general').slice(0, 40),
      difficulty:
        m.difficulty === 'easy' || m.difficulty === 'medium' || m.difficulty === 'hard'
          ? m.difficulty
          : 'easy',
      score: clampNum(m.score, 0, 1000000),
      correctCount: clampNum(m.correctCount, 0, 500),
      totalQuestions: clampNum(m.totalQuestions, 1, 500, 1),
      maxStreak: clampNum(m.maxStreak, 0, 500),
      stars: clampNum(m.stars, 0, 3),
      xpEarned: clampNum(m.xpEarned, 0, 50000),
      coinsEarned: clampNum(m.coinsEarned, 0, 50000),
    };
    if (m.mode) entry.mode = m.mode.slice(0, 40);
    if (typeof m.won === 'boolean') entry.won = m.won;
    try {
      await setDoc(doc(db, 'users', uid, 'history', matchId), entry);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, matchPath);
    }
  }

  if (progress.highScore > 0) {
    const accuracy =
      progress.totalAnswered > 0
        ? Math.min(100, Math.round((progress.totalCorrect / progress.totalAnswered) * 100))
        : 0;
    const lbPath = `leaderboard/${uid}`;
    const lbPayload: Record<string, unknown> = {
      ownerId: uid,
      playerName: safeName,
      score: clampNum(progress.highScore, 0, 1000000),
      level: clampNum(getLevelInfo(progress.xp).level, 1, 999, 1),
      accuracy,
      bestStreak: clampNum(progress.bestStreak, 0, 10000),
      totalGames: clampNum(progress.totalGames, 0, 100000),
      skinId: (progress.equipped.skin || 'classic').slice(0, 32),
      frameId: (progress.equipped.frame || 'frame_default').slice(0, 32),
      updatedAt: nowIso,
    };
    if (options?.isVerifiedOwner === true) {
      lbPayload.isVerifiedOwner = true;
    } else if (options?.isVerifiedOwner === false) {
      lbPayload.isVerifiedOwner = false;
    }
    if (options?.isVipActive === true) {
      lbPayload.isVip = true;
    } else if (options?.isVipActive === false) {
      lbPayload.isVip = false;
    }
    try {
      await setDoc(doc(db, 'leaderboard', uid), lbPayload, { merge: true });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, lbPath);
    }
  }
}

export async function fetchCloudLeaderboard(maxRows = 25): Promise<ServerLeaderboardEntry[]> {
  try {
    const q = query(
      collection(db, 'leaderboard'),
      where('score', '>=', 0),
      orderBy('score', 'desc'),
      limit(Math.min(50, Math.max(1, maxRows))),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const r = d.data() as Record<string, unknown>;
      return {
        playerId: d.id,
        playerName: clampName(r.playerName),
        score: clampNum(r.score, 0, 1000000),
        level: clampNum(r.level, 1, 999, 1),
        accuracy: clampNum(r.accuracy, 0, 100),
        bestStreak: clampNum(r.bestStreak, 0, 10000),
        totalGames: clampNum(r.totalGames, 0, 100000),
        skinId: typeof r.skinId === 'string' ? r.skinId : 'classic',
        frameId: typeof r.frameId === 'string' ? r.frameId : 'frame_default',
        isVerifiedOwner: Boolean(r.isVerifiedOwner),
        isVip: Boolean(r.isVip),
        updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : '',
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'leaderboard');
  }
}

// --- Cloud Profile Avatar (users/{uid}/avatar/profile) ---
export async function loadUserAvatar(uid: string): Promise<AvatarPayload | null> {
  const path = `users/${uid}/avatar/profile`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'avatar', 'profile'));
    if (!snap.exists()) return null;
    const raw = snap.data() as Record<string, unknown>;
    if (!isSafeAvatarDataUrl(raw.dataUrl)) return null;
    const mimeType = extractAvatarMime(raw.dataUrl);
    if (!mimeType || raw.mimeType !== mimeType) return null;
    const width = clampNum(raw.width, 32, 512, 256);
    const height = clampNum(raw.height, 32, 512, 256);
    const sizeBytes = estimateDataUrlBytes(raw.dataUrl);
    if (sizeBytes < 10 || sizeBytes > 110000) return null;
    const updatedAt =
      typeof raw.updatedAt === 'string' && raw.updatedAt
        ? raw.updatedAt
        : new Date().toISOString();
    return {
      dataUrl: raw.dataUrl,
      mimeType,
      width,
      height,
      sizeBytes,
      updatedAt,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveUserAvatar(uid: string, avatar: AvatarPayload): Promise<void> {
  if (!isValidAvatarPayload(avatar)) {
    throw new Error('تصویر پروفایل معتبر نیست یا حجم آن بیش از حد مجاز است.');
  }
  const path = `users/${uid}/avatar/profile`;
  const exactBytes = estimateDataUrlBytes(avatar.dataUrl);
  const payload = {
    ownerId: uid,
    dataUrl: avatar.dataUrl,
    mimeType: avatar.mimeType,
    width: Math.round(clampNum(avatar.width, 32, 512, 256)),
    height: Math.round(clampNum(avatar.height, 32, 512, 256)),
    sizeBytes: exactBytes,
    updatedAt: (avatar.updatedAt || new Date().toISOString()).slice(0, 40),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'avatar', 'profile'), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteUserAvatar(uid: string): Promise<void> {
  const path = `users/${uid}/avatar/profile`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'avatar', 'profile'));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

function mapFirestoreReport(docId: string, d: Record<string, unknown>): SupportReportItem {
  const statusRaw = d.status;
  const status: SupportReportStatus =
    statusRaw === 'in_progress' || statusRaw === 'resolved' || statusRaw === 'archived'
      ? statusRaw
      : 'new';
  const subjectRaw = typeof d.subject === 'string' && d.subject.trim()
    ? d.subject.trim()
    : typeof d.topic === 'string'
      ? d.topic.trim()
      : 'گزارش پشتیبانی';
  return {
    id: docId,
    ownerId: typeof d.ownerId === 'string' ? d.ownerId : null,
    playerName: clampName(d.playerName),
    senderEmail: typeof d.senderEmail === 'string' ? d.senderEmail : '',
    category: typeof d.category === 'string' && d.category.trim() ? d.category.trim() : 'پیام عمومی',
    subject: subjectRaw,
    message: typeof d.message === 'string' ? d.message : '',
    status,
    ownerNote: typeof d.ownerNote === 'string' ? d.ownerNote : '',
    ownerReply: typeof d.ownerReply === 'string' ? d.ownerReply : '',
    repliedAt: typeof d.repliedAt === 'string' ? d.repliedAt : '',
    repliedByName: typeof d.repliedByName === 'string' ? d.repliedByName : '',
    userReadReply: typeof d.userReadReply === 'boolean' ? d.userReadReply : true,
    emailSent: false,
    emailProvider: 'none',
    emailError: '',
    source: 'firestore',
    createdAt: typeof d.createdAt === 'string' ? d.createdAt : new Date().toISOString(),
    updatedAt: typeof d.updatedAt === 'string' ? d.updatedAt : new Date().toISOString(),
  };
}

export async function submitSupportReport(
  uid: string,
  playerName: string,
  topic: string,
  message: string,
  extra?: { reportId?: string; category?: string; subject?: string; senderEmail?: string },
): Promise<string> {
  const reportId = sanitizeDocId(
    extra?.reportId || `SUP-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
  );
  const cleanTopic = topic.trim().slice(0, 100) || 'گزارش عمومی';
  const cleanMessage = message.trim().slice(0, 2000);
  if (cleanMessage.length < 5) {
    throw new Error('متن گزارش باید حداقل ۵ کاراکتر باشد.');
  }
  const nowIso = new Date().toISOString();
  const payload: Record<string, unknown> = {
    ownerId: uid,
    playerName: clampName(playerName),
    topic: cleanTopic,
    message: cleanMessage,
    status: 'new',
    ownerNote: '',
    ownerReply: '',
    repliedAt: '',
    repliedByName: '',
    userReadReply: true,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  if (extra?.category) payload.category = extra.category.trim().slice(0, 60);
  if (extra?.subject) payload.subject = extra.subject.trim().slice(0, 120);
  if (extra?.senderEmail) payload.senderEmail = extra.senderEmail.trim().slice(0, 180);

  const path = `supportReports/${reportId}`;
  try {
    await setDoc(doc(db, 'supportReports', reportId), payload);
    return reportId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchMySupportReports(uid: string): Promise<SupportReportItem[]> {
  const path = 'supportReports';
  try {
    const q = query(
      collection(db, 'supportReports'),
      where('ownerId', '==', uid),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapFirestoreReport(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function markSupportReplyRead(reportId: string): Promise<void> {
  const path = `supportReports/${reportId}`;
  try {
    await updateDoc(doc(db, 'supportReports', reportId), {
      userReadReply: true,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function countUnreadSupportReplies(uid: string): Promise<number> {
  try {
    const mine = await fetchMySupportReports(uid);
    return mine.filter((r) => Boolean(r.ownerReply && r.ownerReply.trim()) && r.userReadReply === false).length;
  } catch {
    return 0;
  }
}

export async function fetchAllSupportReportsForOwner(): Promise<SupportReportItem[]> {
  const path = 'supportReports';
  try {
    const q = query(
      collection(db, 'supportReports'),
      orderBy('createdAt', 'desc'),
      limit(200),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapFirestoreReport(d.id, d.data() as Record<string, unknown>));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function updateSupportReportAsOwner(
  reportId: string,
  patch: {
    status?: SupportReportStatus;
    ownerNote?: string;
    ownerReply?: string;
    repliedByName?: string;
  },
): Promise<{ repliedAt?: string; updatedAt: string }> {
  const path = `supportReports/${reportId}`;
  const nowIso = new Date().toISOString();
  const payload: Record<string, unknown> = { updatedAt: nowIso };
  if (patch.status) payload.status = patch.status;
  if (typeof patch.ownerNote === 'string') payload.ownerNote = patch.ownerNote.trim().slice(0, 1000);

  let repliedAt: string | undefined;
  if (typeof patch.ownerReply === 'string') {
    const cleanReply = patch.ownerReply.trim().slice(0, 2000);
    payload.ownerReply = cleanReply;
    if (cleanReply) {
      repliedAt = nowIso;
      payload.repliedAt = nowIso;
      payload.repliedByName = clampName(patch.repliedByName || 'مالک بازی');
      payload.userReadReply = false;
    }
  }

  try {
    await updateDoc(doc(db, 'supportReports', reportId), payload);
    return { repliedAt, updatedAt: nowIso };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteSupportReportAsOwner(reportId: string): Promise<void> {
  const path = `supportReports/${reportId}`;
  try {
    await deleteDoc(doc(db, 'supportReports', reportId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Server-Verified Auth Header & Support / Owner APIs ---
export async function getFreshIdToken(forceRefresh = false): Promise<string | null> {
  if (!auth.currentUser) return null;
  try {
    return await auth.currentUser.getIdToken(forceRefresh);
  } catch {
    return null;
  }
}

export async function fetchOwnerStatus(forceRefresh = false): Promise<{
  isAuthenticated: boolean;
  isOwner: boolean;
  matchesOwnerEmail: boolean;
  emailVerified: boolean;
  emailConfigured: boolean;
  emailProvider: 'smtp' | 'resend' | 'none';
}> {
  const token = await getFreshIdToken(forceRefresh);
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(apiUrl('/api/owner/status'), { headers });
  if (!res.ok) {
    return {
      isAuthenticated: false,
      isOwner: false,
      matchesOwnerEmail: false,
      emailVerified: false,
      emailConfigured: false,
      emailProvider: 'none',
    };
  }
  return (await res.json()) as {
    isAuthenticated: boolean;
    isOwner: boolean;
    matchesOwnerEmail: boolean;
    emailVerified: boolean;
    emailConfigured: boolean;
    emailProvider: 'smtp' | 'resend' | 'none';
  };
}

export async function submitSupportTicket(payload: {
  reportId?: string;
  category: string;
  subject: string;
  message: string;
  playerName: string;
  senderEmail?: string;
}): Promise<{
  ok: boolean;
  id: string;
  saved: boolean;
  emailSent: boolean;
  emailConfigured: boolean;
  emailProvider: 'smtp' | 'resend' | 'none';
  emailError?: string;
  message: string;
}> {
  const token = await getFreshIdToken();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(apiUrl('/api/support'), {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'ارسال پیام پشتیبانی انجام نشد.');
  }
  return data as {
    ok: boolean;
    id: string;
    saved: boolean;
    emailSent: boolean;
    emailConfigured: boolean;
    emailProvider: 'smtp' | 'resend' | 'none';
    emailError?: string;
    message: string;
  };
}

export async function fetchOwnerReports(): Promise<{
  reports: SupportReportItem[];
  stats: {
    total: number;
    newCount: number;
    inProgressCount: number;
    resolvedCount: number;
    archivedCount: number;
    emailSentCount: number;
  };
  emailConfigured: boolean;
  emailProvider: 'smtp' | 'resend' | 'none';
}> {
  const token = await getFreshIdToken();
  if (!token) throw new Error('ابتدا وارد حساب کاربری شو.');
  const res = await fetch(apiUrl('/api/owner/reports'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'دسترسی به پنل مدیریت رد شد.');
  }
  return data as {
    reports: SupportReportItem[];
    stats: {
      total: number;
      newCount: number;
      inProgressCount: number;
      resolvedCount: number;
      archivedCount: number;
      emailSentCount: number;
    };
    emailConfigured: boolean;
    emailProvider: 'smtp' | 'resend' | 'none';
  };
}

export async function updateOwnerReport(
  id: string,
  patch: {
    status?: SupportReportStatus;
    ownerNote?: string;
    ownerReply?: string;
    repliedAt?: string;
    repliedByName?: string;
  },
): Promise<SupportReportItem> {
  const token = await getFreshIdToken();
  if (!token) throw new Error('ابتدا وارد حساب کاربری شو.');
  const res = await fetch(apiUrl(`/api/owner/reports/${encodeURIComponent(id)}`), {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(patch),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'به‌روزرسانی گزارش انجام نشد.');
  }
  return data.report as SupportReportItem;
}

export async function deleteOwnerReport(id: string): Promise<void> {
  const token = await getFreshIdToken();
  if (!token) throw new Error('ابتدا وارد حساب کاربری شو.');
  const res = await fetch(apiUrl(`/api/owner/reports/${encodeURIComponent(id)}`), {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    throw new Error(typeof data.error === 'string' ? data.error : 'حذف گزارش انجام نشد.');
  }
}

// --- VIP Subscriptions, Requests & Global Config (Zero-Trust Firestore) ---
export const DEFAULT_VIP_PRICE_TOMAN = 40000;
export const DEFAULT_VIP_MONTHLY_DAYS = 30;

export function isSubscriptionCurrentlyActive(
  sub: UserSubscription | null | undefined,
  isOwnerVerified: boolean,
  nowMs = Date.now(),
): boolean {
  if (isOwnerVerified) return true;
  if (!sub || sub.status !== 'active') return false;
  if (sub.isPermanent) return true;
  if (typeof sub.expiresAtMs === 'number' && Number.isFinite(sub.expiresAtMs)) {
    return sub.expiresAtMs > nowMs;
  }
  if (typeof sub.expiresAt === 'string' && sub.expiresAt) {
    const parsed = Date.parse(sub.expiresAt);
    return Number.isFinite(parsed) && parsed > nowMs;
  }
  return false;
}

export function getEffectiveSubscriptionStatus(
  sub: UserSubscription | null | undefined,
  isOwnerVerified: boolean,
  nowMs = Date.now(),
): SubscriptionStatus {
  if (isOwnerVerified) return 'active';
  if (!sub) return 'none';
  if (sub.status === 'revoked') return 'revoked';
  if (sub.status === 'active') {
    return isSubscriptionCurrentlyActive(sub, false, nowMs) ? 'active' : 'expired';
  }
  return 'expired';
}

function mapFirestoreSubscription(docId: string, d: Record<string, unknown>): UserSubscription {
  const statusRaw = d.status;
  const status: SubscriptionStatus =
    statusRaw === 'active' || statusRaw === 'expired' || statusRaw === 'revoked'
      ? statusRaw
      : 'expired';
  const expiresAt = typeof d.expiresAt === 'string' && d.expiresAt ? d.expiresAt : null;
  const expiresAtMs =
    typeof d.expiresAtMs === 'number' && Number.isFinite(d.expiresAtMs)
      ? d.expiresAtMs
      : expiresAt && Number.isFinite(Date.parse(expiresAt))
        ? Date.parse(expiresAt)
        : null;
  return {
    userId: typeof d.userId === 'string' && d.userId ? d.userId : docId,
    playerName: typeof d.playerName === 'string' ? d.playerName : undefined,
    email: typeof d.email === 'string' ? d.email : undefined,
    plan: d.plan === 'owner_permanent' ? 'owner_permanent' : 'vip_monthly',
    status,
    priceToman: clampNum(d.priceToman, 0, 10000000, DEFAULT_VIP_PRICE_TOMAN),
    startedAt: typeof d.startedAt === 'string' ? d.startedAt : new Date().toISOString(),
    expiresAt,
    expiresAtMs,
    isPermanent: Boolean(d.isPermanent),
    source:
      d.source === 'verified_payment' || d.source === 'system_owner'
        ? d.source
        : 'owner_grant',
    grantedBy: typeof d.grantedBy === 'string' ? d.grantedBy : undefined,
    paymentRef: typeof d.paymentRef === 'string' ? d.paymentRef : undefined,
    updatedAt: typeof d.updatedAt === 'string' ? d.updatedAt : new Date().toISOString(),
  };
}

function mapFirestoreVipRequest(docId: string, d: Record<string, unknown>): VipPaymentRequest {
  const statusRaw = d.status;
  const status: VipRequestStatus =
    statusRaw === 'approved' || statusRaw === 'rejected' ? statusRaw : 'pending';
  return {
    id: typeof d.id === 'string' && d.id ? d.id : docId,
    ownerId: typeof d.ownerId === 'string' ? d.ownerId : '',
    playerName: clampName(d.playerName),
    userEmail: typeof d.userEmail === 'string' ? d.userEmail : '',
    plan: 'vip_monthly',
    amountToman: clampNum(d.amountToman, 0, 10000000, DEFAULT_VIP_PRICE_TOMAN),
    trackingCode: typeof d.trackingCode === 'string' ? d.trackingCode : '',
    note: typeof d.note === 'string' ? d.note : '',
    status,
    ownerResponse: typeof d.ownerResponse === 'string' ? d.ownerResponse : '',
    createdAt: typeof d.createdAt === 'string' ? d.createdAt : new Date().toISOString(),
    updatedAt: typeof d.updatedAt === 'string' ? d.updatedAt : new Date().toISOString(),
    reviewedAt: typeof d.reviewedAt === 'string' ? d.reviewedAt : '',
  };
}

export async function fetchUserSubscription(uid: string): Promise<UserSubscription | null> {
  const path = `subscriptions/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'subscriptions', uid));
    if (!snap.exists()) return null;
    return mapFirestoreSubscription(snap.id, snap.data() as Record<string, unknown>);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function fetchAllSubscriptionsForOwner(): Promise<UserSubscription[]> {
  const path = 'subscriptions';
  try {
    const q = query(collection(db, 'subscriptions'), limit(200));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapFirestoreSubscription(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function grantOrUpdateSubscriptionAsOwner(
  targetUid: string,
  opts: {
    playerName?: string;
    email?: string;
    durationDays?: number;
    isPermanent?: boolean;
    priceToman?: number;
    paymentRef?: string;
    grantedByUid?: string;
    source?: 'owner_grant' | 'verified_payment' | 'system_owner';
    status?: 'active' | 'expired' | 'revoked';
  },
): Promise<UserSubscription> {
  const cleanUid = sanitizeDocId(targetUid);
  if (!cleanUid) throw new Error('شناسه کاربر نامعتبر است.');
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const isPermanent = Boolean(opts.isPermanent);
  const days = Math.max(1, Math.min(3650, Math.round(opts.durationDays ?? DEFAULT_VIP_MONTHLY_DAYS)));
  const expiresAtMs = isPermanent ? null : nowMs + days * 24 * 60 * 60 * 1000;
  const expiresAt = expiresAtMs === null ? null : new Date(expiresAtMs).toISOString();
  const status = opts.status ?? 'active';

  const payload: UserSubscription = {
    userId: cleanUid,
    playerName: opts.playerName ? clampName(opts.playerName) : '',
    email: (opts.email ?? '').trim().slice(0, 180),
    plan: isPermanent ? 'owner_permanent' : 'vip_monthly',
    status,
    priceToman: clampNum(opts.priceToman, 0, 10000000, isPermanent ? 0 : DEFAULT_VIP_PRICE_TOMAN),
    startedAt: nowIso,
    expiresAt,
    expiresAtMs,
    isPermanent,
    source: opts.source ?? 'owner_grant',
    grantedBy: (opts.grantedByUid ?? auth.currentUser?.uid ?? '').slice(0, 64),
    paymentRef: (opts.paymentRef ?? '').trim().slice(0, 120),
    updatedAt: nowIso,
  };

  const path = `subscriptions/${cleanUid}`;
  try {
    await setDoc(doc(db, 'subscriptions', cleanUid), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }

  // Also sync public leaderboard badge if the user already has a leaderboard row
  try {
    const lbRef = doc(db, 'leaderboard', cleanUid);
    const lbSnap = await getDoc(lbRef);
    if (lbSnap.exists()) {
      await updateDoc(lbRef, {
        isVip: status === 'active' && (isPermanent || (expiresAtMs ?? 0) > nowMs),
        updatedAt: nowIso,
      });
    }
  } catch {
    // Non-blocking badge sync
  }

  return payload;
}

export async function revokeSubscriptionAsOwner(
  targetUid: string,
  grantedByUid?: string,
): Promise<void> {
  const cleanUid = sanitizeDocId(targetUid);
  const nowIso = new Date().toISOString();
  const path = `subscriptions/${cleanUid}`;
  try {
    await updateDoc(doc(db, 'subscriptions', cleanUid), {
      status: 'revoked',
      isPermanent: false,
      expiresAt: nowIso,
      expiresAtMs: Date.now() - 1000,
      grantedBy: (grantedByUid ?? auth.currentUser?.uid ?? '').slice(0, 64),
      updatedAt: nowIso,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }

  try {
    const lbRef = doc(db, 'leaderboard', cleanUid);
    const lbSnap = await getDoc(lbRef);
    if (lbSnap.exists()) {
      await updateDoc(lbRef, { isVip: false, updatedAt: nowIso });
    }
  } catch {
    // Non-blocking badge sync
  }
}

export async function submitVipPaymentRequest(
  uid: string,
  payload: {
    playerName: string;
    userEmail?: string;
    trackingCode: string;
    note?: string;
  },
): Promise<VipPaymentRequest> {
  const cleanCode = payload.trackingCode.trim().slice(0, 80);
  if (cleanCode.length < 3) {
    throw new Error('کد پیگیری پرداخت باید حداقل ۳ کاراکتر باشد.');
  }
  const id = sanitizeDocId(
    `VIP-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
  );
  const nowIso = new Date().toISOString();
  const docData: VipPaymentRequest = {
    id,
    ownerId: uid,
    playerName: clampName(payload.playerName),
    userEmail: (payload.userEmail ?? '').trim().slice(0, 180),
    plan: 'vip_monthly',
    amountToman: DEFAULT_VIP_PRICE_TOMAN,
    trackingCode: cleanCode,
    note: (payload.note ?? '').trim().slice(0, 500),
    status: 'pending',
    ownerResponse: '',
    createdAt: nowIso,
    updatedAt: nowIso,
    reviewedAt: '',
  };

  const path = `vipRequests/${id}`;
  try {
    await setDoc(doc(db, 'vipRequests', id), docData);
    return docData;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchMyVipRequests(uid: string): Promise<VipPaymentRequest[]> {
  const path = 'vipRequests';
  try {
    const q = query(collection(db, 'vipRequests'), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapFirestoreVipRequest(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchAllVipRequestsForOwner(): Promise<VipPaymentRequest[]> {
  const path = 'vipRequests';
  try {
    const q = query(collection(db, 'vipRequests'), orderBy('createdAt', 'desc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapFirestoreVipRequest(d.id, d.data() as Record<string, unknown>));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function reviewVipRequestAsOwner(
  req: VipPaymentRequest,
  decision: 'approved' | 'rejected',
  ownerResponse: string,
  durationDays = DEFAULT_VIP_MONTHLY_DAYS,
): Promise<void> {
  const nowIso = new Date().toISOString();
  const path = `vipRequests/${req.id}`;
  try {
    await updateDoc(doc(db, 'vipRequests', req.id), {
      status: decision,
      ownerResponse: ownerResponse.trim().slice(0, 600),
      reviewedAt: nowIso,
      updatedAt: nowIso,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }

  if (decision === 'approved') {
    await grantOrUpdateSubscriptionAsOwner(req.ownerId, {
      playerName: req.playerName,
      email: req.userEmail,
      durationDays,
      priceToman: req.amountToman,
      paymentRef: req.trackingCode,
      source: 'verified_payment',
      status: 'active',
    });
  }
}

export async function fetchAppConfig(): Promise<AppConfigSettings> {
  const fallback: AppConfigSettings = {
    announcementText: '',
    vipPriceToman: DEFAULT_VIP_PRICE_TOMAN,
    vipMonthlyDays: DEFAULT_VIP_MONTHLY_DAYS,
    maintenanceNotice: '',
    coinPackPrices: createEmptyCoinPackPrices(),
    updatedAt: '',
  };
  try {
    const snap = await getDoc(doc(db, 'appConfig', 'global'));
    if (!snap.exists()) return fallback;
    const d = snap.data() as Record<string, unknown>;
    return {
      announcementText: typeof d.announcementText === 'string' ? d.announcementText.slice(0, 240) : '',
      vipPriceToman: clampNum(d.vipPriceToman, 0, 10000000, DEFAULT_VIP_PRICE_TOMAN),
      vipMonthlyDays: clampNum(d.vipMonthlyDays, 1, 365, DEFAULT_VIP_MONTHLY_DAYS),
      maintenanceNotice: typeof d.maintenanceNotice === 'string' ? d.maintenanceNotice.slice(0, 240) : '',
      coinPackPrices: normalizeCoinPackPrices(d.coinPackPrices),
      updatedAt: typeof d.updatedAt === 'string' ? d.updatedAt : '',
    };
  } catch {
    return fallback;
  }
}

export async function saveAppConfigAsOwner(config: {
  announcementText: string;
  vipPriceToman: number;
  vipMonthlyDays: number;
  maintenanceNotice: string;
  coinPackPrices?: CoinPackPrices;
}): Promise<AppConfigSettings> {
  const payload: AppConfigSettings = {
    announcementText: config.announcementText.trim().slice(0, 240),
    vipPriceToman: clampNum(config.vipPriceToman, 0, 10000000, DEFAULT_VIP_PRICE_TOMAN),
    vipMonthlyDays: Math.round(clampNum(config.vipMonthlyDays, 1, 365, DEFAULT_VIP_MONTHLY_DAYS)),
    maintenanceNotice: config.maintenanceNotice.trim().slice(0, 240),
    coinPackPrices: normalizeCoinPackPrices(config.coinPackPrices),
    updatedAt: new Date().toISOString(),
  };
  try {
    await setDoc(doc(db, 'appConfig', 'global'), payload);
    return payload;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'appConfig/global');
  }
}

export async function fetchVipGatewayConfig(): Promise<{
  priceToman: number;
  monthlyDays: number;
  gatewayConfigured: boolean;
  gatewayName: string;
}> {
  try {
    const res = await fetch(apiUrl('/api/vip/config'));
    if (!res.ok) throw new Error('bad');
    return (await res.json()) as {
      priceToman: number;
      monthlyDays: number;
      gatewayConfigured: boolean;
      gatewayName: string;
    };
  } catch {
    return {
      priceToman: DEFAULT_VIP_PRICE_TOMAN,
      monthlyDays: DEFAULT_VIP_MONTHLY_DAYS,
      gatewayConfigured: false,
      gatewayName: 'none',
    };
  }
}

export interface CoinStoreConfigResponse {
  gatewayConfigured: boolean;
  gatewayName: 'zarinpal' | 'idpay' | 'none';
  sandbox: boolean;
  packs: { id: CoinPackId; title: string; coins: number; priceToman: number | null }[];
}

export async function fetchCoinStoreConfig(): Promise<CoinStoreConfigResponse> {
  try {
    const res = await fetch(apiUrl('/api/payments/coins/config'));
    if (!res.ok) throw new Error('bad');
    return (await res.json()) as CoinStoreConfigResponse;
  } catch {
    return {
      gatewayConfigured: false,
      gatewayName: 'none',
      sandbox: false,
      packs: [],
    };
  }
}

export async function initiateCoinPackPayment(
  packId: CoinPackId,
  playerName: string,
): Promise<{ ok: boolean; orderId?: string; paymentUrl?: string; gateway?: string; error?: string }> {
  const token = await getFreshIdToken();
  if (!token) {
    return { ok: false, error: 'برای خرید بسته سکه ابتدا وارد حساب کاربری خود شو.' };
  }
  const res = await fetch(apiUrl('/api/payments/coins/initiate'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ packId, playerName }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    orderId?: string;
    paymentUrl?: string;
    gateway?: string;
    error?: string;
  };
  if (!res.ok || !data.ok || !data.paymentUrl) {
    return { ok: false, error: data.error || 'شروع پرداخت از درگاه انجام نشد.' };
  }
  return {
    ok: true,
    orderId: data.orderId,
    paymentUrl: data.paymentUrl,
    gateway: data.gateway,
  };
}

export async function fetchMyCoinTransactions(): Promise<CoinTransactionRecord[]> {
  const token = await getFreshIdToken();
  if (!token) return [];
  try {
    const res = await fetch(apiUrl('/api/payments/coins/history'), {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return [];
    const json = (await res.json()) as { transactions?: CoinTransactionRecord[] };
    return Array.isArray(json.transactions) ? json.transactions : [];
  } catch {
    return [];
  }
}

export async function fetchAllCoinTransactionsAsOwner(): Promise<CoinTransactionRecord[]> {
  const token = await getFreshIdToken(true);
  if (!token) return [];
  try {
    const res = await fetch(apiUrl('/api/payments/coins/history?scope=all'), {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return [];
    const json = (await res.json()) as { transactions?: CoinTransactionRecord[] };
    return Array.isArray(json.transactions) ? json.transactions : [];
  } catch {
    return [];
  }
}

export async function fetchCoinWallet(): Promise<{
  purchasedCoinsTotal: number;
  unclaimedCoins: number;
  unclaimedTransactions: CoinTransactionRecord[];
}> {
  const token = await getFreshIdToken();
  if (!token) {
    return { purchasedCoinsTotal: 0, unclaimedCoins: 0, unclaimedTransactions: [] };
  }
  try {
    const res = await fetch(apiUrl('/api/payments/coins/wallet'), {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error('bad');
    return (await res.json()) as {
      purchasedCoinsTotal: number;
      unclaimedCoins: number;
      unclaimedTransactions: CoinTransactionRecord[];
    };
  } catch {
    return { purchasedCoinsTotal: 0, unclaimedCoins: 0, unclaimedTransactions: [] };
  }
}

export async function ackClaimedCoinTransactions(txIds: string[]): Promise<string[]> {
  if (!txIds.length) return [];
  const token = await getFreshIdToken();
  if (!token) return [];
  try {
    const res = await fetch(apiUrl('/api/payments/coins/ack-claim'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ txIds }),
    });
    if (!res.ok) return [];
    const json = (await res.json()) as { claimedTxIds?: string[] };
    return Array.isArray(json.claimedTxIds) ? json.claimedTxIds : [];
  } catch {
    return [];
  }
}

export async function grantOwnerFreeCoins(payload: {
  packId?: CoinPackId;
  coins?: number;
  playerName?: string;
}): Promise<{ ok: boolean; transaction?: CoinTransactionRecord; error?: string }> {
  const token = await getFreshIdToken(true);
  if (!token) {
    return { ok: false, error: 'احراز هویت مالک ناموفق بود.' };
  }
  const res = await fetch(apiUrl('/api/owner/coins/grant'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    transaction?: CoinTransactionRecord;
    error?: string;
  };
  if (!res.ok || !data.ok || !data.transaction) {
    return { ok: false, error: data.error || 'دریافت رایگان سکه انجام نشد.' };
  }
  // Mirror immutable receipt into Firestore coinTransactions (best-effort, owner-only rule)
  try {
    const tx = data.transaction;
    await setDoc(doc(db, 'coinTransactions', tx.id), {
      id: tx.id,
      userId: tx.userId,
      playerName: tx.playerName.slice(0, 24),
      userEmail: (tx.userEmail ?? '').slice(0, 180),
      packId: tx.packId,
      packTitle: tx.packTitle.slice(0, 60),
      coins: tx.coins,
      amountToman: 0,
      gateway: 'owner_grant',
      status: 'owner_grant',
      refId: tx.refId ?? tx.id,
      createdAt: tx.createdAt,
      verifiedAt: tx.verifiedAt ?? tx.createdAt,
      updatedAt: tx.updatedAt,
    });
  } catch {
    // Non-blocking audit mirror
  }
  return { ok: true, transaction: data.transaction };
}

export interface CloudUserPreferences {
  language?: AppLanguage;
  themeId: AppThemeId;
  countryCode: string;
  appearance: AppearanceConfig;
  updatedAt: string;
}

export async function loadUserPreferences(uid: string): Promise<CloudUserPreferences | null> {
  try {
    const snap = await getDoc(doc(db, 'userPreferences', uid));
    if (!snap.exists()) return null;
    const d = snap.data() as Record<string, unknown>;
    const themeId = normalizeThemeId(typeof d.themeId === 'string' ? d.themeId : undefined);
    const appearance = normalizeAppearanceConfig(
      d.appearance && typeof d.appearance === 'object'
        ? (d.appearance as Partial<AppearanceConfig>)
        : undefined,
      themeId,
    );
    return {
      language: typeof d.language === 'string' ? (d.language as AppLanguage) : undefined,
      themeId,
      countryCode: typeof d.countryCode === 'string' && d.countryCode.length >= 2 ? d.countryCode.slice(0, 10) : 'IR',
      appearance,
      updatedAt: typeof d.updatedAt === 'string' ? d.updatedAt : '',
    };
  } catch {
    return null;
  }
}

export async function saveUserPreferences(
  uid: string,
  prefs: {
    language?: AppLanguage;
    themeId?: AppThemeId;
    countryCode?: string;
    appearance: AppearanceConfig;
  },
): Promise<void> {
  const path = `userPreferences/${uid}`;
  const validLangs: AppLanguage[] = ['fa', 'en', 'ar', 'tr', 'fr', 'de', 'es', 'ru', 'zh', 'ja', 'ko', 'hi'];
  const lang = prefs.language && validLangs.includes(prefs.language) ? prefs.language : 'fa';
  const normAppearance = normalizeAppearanceConfig(prefs.appearance, prefs.themeId);
  const countryCode = (prefs.countryCode || 'IR').replace(/[^A-Za-z]/g, '').toUpperCase().slice(0, 10) || 'IR';
  try {
    await setDoc(doc(db, 'userPreferences', uid), {
      ownerId: uid,
      language: lang,
      themeId: normAppearance.themeId,
      countryCode,
      appearance: {
        themeId: normAppearance.themeId,
        panelOpacity: normAppearance.panelOpacity,
        customColors: normAppearance.customColors,
        wallpaperEnabled: normAppearance.wallpaperEnabled,
        wallpaperFilters: normAppearance.wallpaperFilters,
      },
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

