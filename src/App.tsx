import { useCallback, useEffect, useRef, useState } from 'react';
import { User, onAuthStateChanged } from 'firebase/auth';
import {
  buildBossQuestions,
  buildDailyQuestions,
  buildEndlessQuestions,
  buildRoundQuestions,
  buildSpeedQuestions,
  buildVisualAudioQuestions,
  registerApprovedCommunityQuestions,
} from './data/questions';
import {
  applyThemeToDocument,
  createDefaultAppearance,
  getAppThemeConfig,
  normalizeAppearanceConfig,
  resolveAppearance,
} from './data/themes';
import { applyDocumentLanguage } from './i18n';
import { I18nProvider } from './i18n/I18nContext';
import { MODE_MAP } from './data/modes';
import { BACKGROUND_OVERLAYS } from './data/shopCatalog';
import {
  DEFAULT_VIP_MONTHLY_DAYS,
  DEFAULT_VIP_PRICE_TOMAN,
  ackClaimedCoinTransactions,
  auth,
  countUnreadSupportReplies,
  deleteUserAvatar,
  fetchAppConfig,
  fetchCoinWallet,
  fetchOwnerStatus,
  fetchUserSubscription,
  getFreshIdToken,
  hasMeaningfulGuestProgress,
  isSubscriptionCurrentlyActive,
  loadUserAvatar,
  loadUserCloudData,
  loadUserPreferences,
  mergeGuestAndCloudProgress,
  savePrivateInfo,
  saveUserAvatar,
  saveUserCloudData,
  saveUserPreferences,
  signOutAccount,
} from './lib/firebase';
import { contributeClanMatchScore } from './lib/clans';
import {
  fetchApprovedCommunityQuestions,
  fetchNotifications,
  validateMatchOnServer,
} from './lib/platform';
import {
  AppConfigSettings,
  AppearanceConfig,
  BossStage,
  BotOpponent,
  CoinTransactionRecord,
  Difficulty,
  GameModeId,
  GameSettings,
  MatchRecord,
  PlayerProgress,
  Question,
  RoundSummary,
  Screen,
  SelectionCategoryId,
  ShopItem,
  UserSubscription,
} from './types/game';
import { soundEngine } from './utils/audio';
import { apiUrl } from './utils/apiBase';
import {
  initNativeAndroid,
  subscribeAndroidBackButton,
  syncAndroidStatusBarTheme,
} from './utils/nativeAndroid';
import {
  WallpaperRecord,
  deleteWallpaperForAccount,
  isSafeWallpaperDataUrl,
  loadWallpaperForAccount,
  saveWallpaperForAccount,
} from './utils/wallpaperDb';
import {
  AvatarPayload,
  loadLocalAvatar,
  saveLocalAvatar,
} from './utils/avatar';
import {
  DEFAULT_SETTINGS,
  buyShopItem,
  claimAchievementReward,
  claimDailyLoginReward,
  claimMissionReward,
  clearAllProgress,
  equipShopItem,
  getTodayKey,
  loadAppearanceForAccount,
  loadProgress,
  loadSettings,
  openTreasureChest,
  recordMatchResult,
  saveAppearanceForAccount,
  saveProgress,
  saveSettings,
} from './utils/storage';
import { BottomNav } from './components/BottomNav';
import { AchievementsScreen } from './components/screens/AchievementsScreen';
import { AuthScreen } from './components/screens/AuthScreen';
import { CategoryScreen } from './components/screens/CategoryScreen';
import { DifficultyScreen } from './components/screens/DifficultyScreen';
import { HelpScreen } from './components/screens/HelpScreen';
import { HomeScreen } from './components/screens/HomeScreen';
import { LeaderboardScreen } from './components/screens/LeaderboardScreen';
import { MemoryScreen } from './components/screens/MemoryScreen';
import { MissionsScreen } from './components/screens/MissionsScreen';
import { ModesScreen } from './components/screens/ModesScreen';
import { OnlineScreen } from './components/screens/OnlineScreen';
import { OwnerPanelScreen } from './components/screens/OwnerPanelScreen';
import { ProfileScreen } from './components/screens/ProfileScreen';
import { QuizScreen } from './components/screens/QuizScreen';
import { RecordsScreen } from './components/screens/RecordsScreen';
import { ResultScreen } from './components/screens/ResultScreen';
import { SettingsScreen } from './components/screens/SettingsScreen';
import { ShopScreen } from './components/screens/ShopScreen';
import { SupportScreen } from './components/screens/SupportScreen';
import { VipScreen } from './components/screens/VipScreen';
import { ClansScreen } from './components/screens/ClansScreen';
import { FriendsScreen } from './components/screens/FriendsScreen';
import { NotificationsScreen } from './components/screens/NotificationsScreen';
import { StudioScreen } from './components/screens/StudioScreen';
import { AppearanceScreen } from './components/screens/AppearanceScreen';
import { VazhehScreen } from './components/screens/VazhehScreen';
import { EscapeScreen } from './components/screens/EscapeScreen';
import { NumbersScreen } from './components/screens/NumbersScreen';
import { MemoryProScreen } from './components/screens/MemoryProScreen';
import { ShapesScreen } from './components/screens/ShapesScreen';
import { SpotDiffScreen } from './components/screens/SpotDiffScreen';
import { SmartGuideBot } from './components/SmartGuideBot';
import { GamesSuiteState, SuiteGameId } from './types/gamesSuite';
import {
  loadGamesSuiteState,
  mergeGamesSuiteState,
  recordSuiteLevelComplete,
  saveGamesSuiteState,
} from './utils/gamesSuiteStorage';
import {
  loadGamesSuiteCloudProgress,
  saveGamesSuiteCloudProgress,
} from './lib/gamesSuiteCloud';
import { suiteAudio } from './utils/suiteAudio';
import { computeVazhehStats, loadVazhehProgress } from './utils/vazhehStorage';
import { MISSIONS } from './data/missionsAndAchievements';

const BG_MOBILE = '/src/assets/images/arena_bg_mobile_1798481137190.jpg';
const BG_DESKTOP = '/src/assets/images/arena_bg_desktop_1798481137365.jpg';

const NAV_VISIBLE_SCREENS: Screen[] = [
  'home',
  'modes',
  'shop',
  'missions',
  'leaderboard',
  'profile',
  'achievements',
  'help',
  'auth',
  'support',
  'owner_panel',
  'vip',
  'clans',
  'studio',
  'friends',
  'notifications',
];

export default function App() {
  const [screen, setScreen] = useState<Screen>('home');
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [progress, setProgress] = useState<PlayerProgress>(() => loadProgress());
  // Temporary session-only hide flag; never persists permanently so Quizzy is always visible on launch
  const [guideBotTempHidden, setGuideBotTempHidden] = useState(false);

  const [activeMode, setActiveMode] = useState<GameModeId>('general_mode');
  const [selectedCategory, setSelectedCategory] = useState<SelectionCategoryId>('general');
  const [selectedDifficulty, setSelectedDifficulty] = useState<Difficulty>('easy');
  const [activeBot, setActiveBot] = useState<BotOpponent | null>(null);
  const [activeBoss, setActiveBoss] = useState<BossStage | null>(null);
  const [roundQuestions, setRoundQuestions] = useState<Question[]>([]);
  const [roundKey, setRoundKey] = useState(0);
  const [lastSummary, setLastSummary] = useState<RoundSummary | null>(null);

  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isOwnerVerified, setIsOwnerVerified] = useState(false);
  const [ownerNeedsVerification, setOwnerNeedsVerification] = useState(false);
  const [subscription, setSubscription] = useState<UserSubscription | null>(null);
  const [appConfig, setAppConfig] = useState<AppConfigSettings>({
    announcementText: '',
    maintenanceNotice: '',
    vipPriceToman: DEFAULT_VIP_PRICE_TOMAN,
    vipMonthlyDays: DEFAULT_VIP_MONTHLY_DAYS,
    updatedAt: '',
  });
  const [unreadRepliesCount, setUnreadRepliesCount] = useState(0);
  const [cloudLoadedUid, setCloudLoadedUid] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [avatar, setAvatar] = useState<AvatarPayload | null>(() => loadLocalAvatar('active'));
  const [avatarSyncing, setAvatarSyncing] = useState(false);
  const [paymentBanner, setPaymentBanner] = useState<{ type: 'ok' | 'err' | 'info'; text: string } | null>(null);
  const [shopInitialSection, setShopInitialSection] = useState<'cosmetics' | 'coins'>('cosmetics');
  const [clanInviteCode, setClanInviteCode] = useState<string>('');
  const [clanInitialTab, setClanInitialTab] = useState<'rankings' | 'browse' | 'invite' | undefined>(undefined);
  const [inviteRoomCode, setInviteRoomCode] = useState<string>('');
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(0);
  const [savedAppearance, setSavedAppearance] = useState<AppearanceConfig>(() => {
    const localGuest = loadAppearanceForAccount('guest');
    if (localGuest) return localGuest;
    const initial = loadSettings();
    return normalizeAppearanceConfig(initial.appearance, initial.themeId);
  });
  const [savedWallpaper, setSavedWallpaper] = useState<WallpaperRecord | null>(null);
  const [previewAppearance, setPreviewAppearance] = useState<AppearanceConfig | null>(null);
  const [previewWallpaper, setPreviewWallpaper] = useState<WallpaperRecord | null | undefined>(undefined);
  const [wallpaperLoadFailed, setWallpaperLoadFailed] = useState(false);

  const isVipActive = isSubscriptionCurrentlyActive(subscription, isOwnerVerified);

  const isOwnerVerifiedRef = useRef(false);
  useEffect(() => {
    isOwnerVerifiedRef.current = isOwnerVerified;
  }, [isOwnerVerified]);

  const isVipActiveRef = useRef(false);
  useEffect(() => {
    isVipActiveRef.current = isVipActive;
  }, [isVipActive]);
  const vazhehBackRef = useRef<(() => boolean) | null>(null);
  const suiteBackRef = useRef<(() => boolean) | null>(null);
  const [suiteState, setSuiteState] = useState<GamesSuiteState>(() => loadGamesSuiteState('guest'));
  const [suiteSyncStatus, setSuiteSyncStatus] = useState<'offline' | 'syncing' | 'synced'>('offline');
  const [vazhehSummary, setVazhehSummary] = useState<{ completed: number; stars: number }>(() => {
    const vp = loadVazhehProgress('guest');
    const st = computeVazhehStats(vp);
    return { completed: st.levelsCompleted, stars: st.totalStars };
  });

  // Fetch public global app settings (announcements, VIP price/days, coin pack prices) for everyone including guests
  useEffect(() => {
    let cancelled = false;
    void fetchAppConfig()
      .then((cfg) => {
        if (!cancelled) setAppConfig(cfg);
      })
      .catch(() => {});
    void fetchApprovedCommunityQuestions()
      .then((qs) => {
        if (!cancelled && qs.length > 0) registerApprovedCommunityQuestions(qs);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Apply active language direction/lang to document root
  useEffect(() => {
    applyDocumentLanguage(settings.language || 'fa');
  }, [settings.language]);

  const effectiveAppearance = previewAppearance ?? savedAppearance;
  const effectiveWallpaper =
    previewWallpaper !== undefined ? previewWallpaper : savedWallpaper;
  const resolvedTheme = resolveAppearance(effectiveAppearance);

  // Apply global CSS design tokens and Android StatusBar style whenever theme/preview changes
  useEffect(() => {
    applyThemeToDocument(resolvedTheme);
    void syncAndroidStatusBarTheme(resolvedTheme.topBar, resolvedTheme.isLightSurface);
  }, [resolvedTheme]);

  // Load initial guest wallpaper safely from IndexedDB on boot
  useEffect(() => {
    let cancelled = false;
    void loadWallpaperForAccount('guest')
      .then((wp) => {
        if (!cancelled && !auth.currentUser) {
          setWallpaperLoadFailed(false);
          setSavedWallpaper(wp);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Handle redirect return from real payment gateway (?payment_status=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const status = params.get('payment_status');
    if (!status) return;
    const orderId = params.get('orderId') || '';
    if (status === 'success') {
      setPaymentBanner({
        type: 'ok',
        text: `پرداخت با موفقیت تأیید شد!${orderId ? ` (کد سفارش: ${orderId})` : ''} سکه‌ها به‌صورت خودکار به حسابت اضافه می‌شوند.`,
      });
      setShopInitialSection('coins');
      setScreen('shop');
      soundEngine.playVictory();
    } else if (status === 'already_verified') {
      setPaymentBanner({
        type: 'info',
        text: 'این تراکنش قبلاً تأیید و سکه‌های آن یک‌بار به حسابت اضافه شده است.',
      });
      setShopInitialSection('coins');
      setScreen('shop');
    } else if (status === 'pending') {
      setPaymentBanner({
        type: 'info',
        text: 'در حال بررسی نهایی تراکنش توسط سرور هستیم...',
      });
      setShopInitialSection('coins');
      setScreen('shop');
    } else {
      setPaymentBanner({
        type: 'err',
        text: 'پرداخت ناموفق بود یا لغو شد. هیچ سکه‌ای به حساب اضافه نشد.',
      });
      setShopInitialSection('coins');
      setScreen('shop');
      soundEngine.playWrong();
    }
    params.delete('payment_status');
    params.delete('orderId');
    const cleanSearch = params.toString();
    const nextUrl = `${window.location.pathname}${cleanSearch ? `?${cleanSearch}` : ''}${window.location.hash}`;
    window.history.replaceState({}, '', nextUrl);
    const timer = window.setTimeout(() => setPaymentBanner(null), 6500);
    return () => window.clearTimeout(timer);
  }, []);

  // Handle clan invite link (?clan_invite=CLN-XXXXXX) and match invite link (?room_code=1234)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('clan_invite');
    const roomCode = params.get('room_code');
    let changed = false;
    if (code) {
      setClanInviteCode(code.trim().toUpperCase().slice(0, 20));
      setClanInitialTab('invite');
      setScreen('clans');
      params.delete('clan_invite');
      changed = true;
    } else if (roomCode) {
      setInviteRoomCode(roomCode.trim().toUpperCase().slice(0, 12));
      setScreen('online');
      params.delete('room_code');
      changed = true;
    }
    if (changed) {
      const cleanSearch = params.toString();
      const nextUrl = `${window.location.pathname}${cleanSearch ? `?${cleanSearch}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    }
  }, []);

  const applyVerifiedTxOnce = useCallback((tx: CoinTransactionRecord) => {
    setProgress((prev) => {
      const applied = prev.appliedCoinTxIds ?? [];
      if (applied.includes(tx.id)) return prev;
      const next: PlayerProgress = {
        ...prev,
        coins: Math.min(5_000_000, prev.coins + tx.coins),
        appliedCoinTxIds: [...applied, tx.id].slice(-200),
      };
      saveProgress(next);
      return next;
    });
  }, []);

  // Reconcile any unclaimed server-verified coin purchases when signed in & cloud loaded
  useEffect(() => {
    if (!authUser || cloudLoadedUid !== authUser.uid) return;
    let cancelled = false;
    void fetchCoinWallet()
      .then(async (wallet) => {
        if (cancelled || !wallet.unclaimedTransactions.length) return;
        const newlyAppliedIds: string[] = [];
        let addedCoins = 0;
        const currentApplied = new Set(progressRef.current.appliedCoinTxIds ?? []);
        for (const tx of wallet.unclaimedTransactions) {
          if (!currentApplied.has(tx.id)) {
            currentApplied.add(tx.id);
            newlyAppliedIds.push(tx.id);
            addedCoins += tx.coins;
          } else {
            newlyAppliedIds.push(tx.id);
          }
        }
        if (addedCoins > 0) {
          setProgress((prev) => {
            const set = new Set(prev.appliedCoinTxIds ?? []);
            let delta = 0;
            for (const tx of wallet.unclaimedTransactions) {
              if (!set.has(tx.id)) {
                set.add(tx.id);
                delta += tx.coins;
              }
            }
            if (delta === 0) return prev;
            const next: PlayerProgress = {
              ...prev,
              coins: Math.min(5_000_000, prev.coins + delta),
              appliedCoinTxIds: Array.from(set).slice(-200),
            };
            saveProgress(next);
            return next;
          });
          setPaymentBanner({
            type: 'ok',
            text: `${addedCoins.toLocaleString('fa-IR')} سکه خریداری‌شده با موفقیت به حسابت اضافه شد!`,
          });
          window.setTimeout(() => setPaymentBanner(null), 5500);
        }
        if (newlyAppliedIds.length > 0) {
          await ackClaimedCoinTransactions(newlyAppliedIds);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [authUser, cloudLoadedUid]);

  const refreshOwnerStatus = useCallback(async (forceRefresh = true) => {
    if (!auth.currentUser) {
      setIsOwnerVerified(false);
      setOwnerNeedsVerification(false);
      return;
    }
    try {
      const res = await fetchOwnerStatus(forceRefresh);
      setIsOwnerVerified(Boolean(res.isOwner));
      setOwnerNeedsVerification(Boolean(res.matchesOwnerEmail && !res.emailVerified));
    } catch {
      setIsOwnerVerified(false);
      setOwnerNeedsVerification(false);
    }
  }, []);

  // Verify owner role strictly via server-side Firebase ID token validation (never client/localStorage)
  useEffect(() => {
    let cancelled = false;
    if (!authUser) {
      setIsOwnerVerified(false);
      setOwnerNeedsVerification(false);
      setSubscription(null);
      setUnreadRepliesCount(0);
      return;
    }
    void fetchOwnerStatus(true)
      .then((res) => {
        if (cancelled) return;
        setIsOwnerVerified(Boolean(res.isOwner));
        setOwnerNeedsVerification(Boolean(res.matchesOwnerEmail && !res.emailVerified));
      })
      .catch(() => {
        if (cancelled) return;
        setIsOwnerVerified(false);
        setOwnerNeedsVerification(false);
      });
    void fetchUserSubscription(authUser.uid)
      .then((sub) => {
        if (!cancelled) setSubscription(sub);
      })
      .catch(() => {
        if (!cancelled) setSubscription(null);
      });
    void countUnreadSupportReplies(authUser.uid)
      .then((cnt) => {
        if (!cancelled) setUnreadRepliesCount(cnt);
      })
      .catch(() => {
        if (!cancelled) setUnreadRepliesCount(0);
      });
    return () => {
      cancelled = true;
    };
  }, [authUser, authUser?.emailVerified]);
  const [migrationPrompt, setMigrationPrompt] = useState<{
    uid: string;
    user: User;
    cloudProgress: PlayerProgress;
    cloudSettings: GameSettings;
    guestProgress: PlayerProgress;
    guestSettings: GameSettings;
  } | null>(null);

  const pendingMatchRef = useRef<MatchRecord | undefined>(undefined);
  const lastSyncedHashRef = useRef<string>('');
  const syncTimerRef = useRef<number | null>(null);
  const progressRef = useRef(progress);
  const settingsRef = useRef(settings);

  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const computeSyncHash = useCallback((p: PlayerProgress, s: GameSettings) => {
    return JSON.stringify({
      xp: p.xp,
      coins: p.coins,
      chests: p.chests,
      totalGames: p.totalGames,
      totalCorrect: p.totalCorrect,
      totalAnswered: p.totalAnswered,
      bestStreak: p.bestStreak,
      highScore: p.highScore,
      botWins: p.botWins,
      memoryWins: p.memoryWins,
      onlineWins: p.onlineWins,
      dailyLastCompletedDay: p.dailyLastCompletedDay,
      loginStreak: p.loginStreak,
      loginLastClaimDay: p.loginLastClaimDay,
      bossesDefeated: p.bossesDefeated,
      ownedItems: p.ownedItems,
      claimedAchievements: p.claimedAchievements,
      equipped: p.equipped,
      missions: p.missions,
      modeBestScores: p.modeBestScores,
      categoryBests: p.categoryBests,
      appliedCoinTxIds: p.appliedCoinTxIds ?? [],
      settings: s,
    });
  }, []);

  const performCloudSave = useCallback(
    async (
      uid: string,
      p: PlayerProgress,
      s: GameSettings,
      opts?: { isInitialCreate?: boolean; user?: User | null; force?: boolean },
    ) => {
      const hash = computeSyncHash(p, s);
      const newestMatch = pendingMatchRef.current;
      if (!opts?.force && !newestMatch && hash === lastSyncedHashRef.current) {
        return;
      }
      setSyncStatus('syncing');
      try {
        await saveUserCloudData(uid, p, s, {
          isInitialCreate: opts?.isInitialCreate,
          newestMatch,
          user: opts?.user,
          isVerifiedOwner: isOwnerVerifiedRef.current,
          isVipActive: isVipActiveRef.current,
        });
        pendingMatchRef.current = undefined;
        lastSyncedHashRef.current = hash;
        setSyncStatus('synced');
        setLastSyncedAt(
          new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }),
        );
      } catch {
        setSyncStatus('error');
      }
    },
    [computeSyncHash],
  );

  // Firebase Auth listener & initial cloud hydration (guests continue immediately)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setAuthUser(u);
      setAuthReady(true);
      if (!u) {
        setCloudLoadedUid(null);
        setSyncStatus('idle');
        setMigrationPrompt(null);
        lastSyncedHashRef.current = '';
        // Restore guest local avatar & guest appearance/wallpaper (never leak or overwrite signed-in user's theme)
        const guestAvatar = loadLocalAvatar('guest');
        setAvatar(guestAvatar);
        saveLocalAvatar(guestAvatar, 'active');
        const guestApp = loadAppearanceForAccount('guest') ?? createDefaultAppearance('cosmic_purple');
        setSavedAppearance(guestApp);
        setPreviewAppearance(null);
        setPreviewWallpaper(undefined);
        setWallpaperLoadFailed(false);
        void loadWallpaperForAccount('guest').then((wp) => setSavedWallpaper(wp)).catch(() => setSavedWallpaper(null));
        return;
      }

      setSyncStatus('syncing');
      // Hydrate cloud avatar in parallel with profile data (with guest migration if cloud is empty)
      const hydrateAvatar = async () => {
        try {
          const cloudAvatar = await loadUserAvatar(u.uid);
          if (cloudAvatar) {
            setAvatar(cloudAvatar);
            saveLocalAvatar(cloudAvatar, 'active');
          } else {
            const guestAvatar = loadLocalAvatar('guest');
            if (guestAvatar) {
              await saveUserAvatar(u.uid, guestAvatar);
              setAvatar(guestAvatar);
              saveLocalAvatar(guestAvatar, 'active');
              saveLocalAvatar(null, 'guest');
            } else {
              setAvatar(null);
              saveLocalAvatar(null, 'active');
            }
          }
        } catch {
          // Keep current local avatar state non-blocking if avatar fetch fails transiently
        }
      };
      void hydrateAvatar();
      // Hydrate per-account appearance & wallpaper isolated strictly by UID
      const hydrateAppearance = async () => {
        const localUserApp = loadAppearanceForAccount(u.uid);
        if (localUserApp) {
          setSavedAppearance(localUserApp);
          setSettings((prev) => ({ ...prev, themeId: localUserApp.themeId, appearance: localUserApp }));
        }
        setPreviewAppearance(null);
        setPreviewWallpaper(undefined);
        setWallpaperLoadFailed(false);
        try {
          const wp = await loadWallpaperForAccount(u.uid);
          setSavedWallpaper(wp);
        } catch {
          setSavedWallpaper(null);
        }
        try {
          const cloudPrefs = await loadUserPreferences(u.uid);
          if (cloudPrefs?.appearance) {
            setSavedAppearance(cloudPrefs.appearance);
            saveAppearanceForAccount(u.uid, cloudPrefs.appearance);
            setSettings((prev) => ({
              ...prev,
              language: cloudPrefs.language || prev.language,
              countryCode: cloudPrefs.countryCode || prev.countryCode,
              themeId: cloudPrefs.appearance.themeId,
              appearance: cloudPrefs.appearance,
            }));
          }
        } catch {
          // Keep local per-account appearance if cloud prefs fetch fails transiently
        }
      };
      void hydrateAppearance();
      try {
        const cloud = await loadUserCloudData(u.uid);
        const currentGuest = progressRef.current;
        const currentSettings = settingsRef.current;

        if (!cloud.exists) {
          const seededProgress: PlayerProgress = { ...currentGuest, playerId: u.uid };
          const seededSettings: GameSettings = {
            ...currentSettings,
            playerName:
              currentSettings.playerName !== 'بازیکن'
                ? currentSettings.playerName
                : u.displayName || 'بازیکن',
          };
          setProgress(seededProgress);
          saveProgress(seededProgress);
          setSettings(seededSettings);
          saveSettings(seededSettings);
          await performCloudSave(u.uid, seededProgress, seededSettings, {
            isInitialCreate: true,
            user: u,
            force: true,
          });
          setCloudLoadedUid(u.uid);
        } else {
          // If guest device has meaningful un-synced progress belonging to a local guest ID
          const isDifferentLocalGuest =
            currentGuest.playerId !== u.uid && hasMeaningfulGuestProgress(currentGuest);

          if (isDifferentLocalGuest) {
            setMigrationPrompt({
              uid: u.uid,
              user: u,
              cloudProgress: cloud.progress,
              cloudSettings: cloud.settings,
              guestProgress: currentGuest,
              guestSettings: currentSettings,
            });
            setSyncStatus('idle');
          } else {
            setProgress(cloud.progress);
            saveProgress(cloud.progress);
            setSettings(cloud.settings);
            saveSettings(cloud.settings);
            lastSyncedHashRef.current = computeSyncHash(cloud.progress, cloud.settings);
            await savePrivateInfo(u);
            setSyncStatus('synced');
            setLastSyncedAt(
              new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }),
            );
            setCloudLoadedUid(u.uid);
          }
        }
      } catch {
        setSyncStatus('error');
      }
    });
    return () => unsub();
  }, [computeSyncHash, performCloudSave]);

  // When verified owner or active VIP is confirmed and has a recorded high score, sync badges to Firestore & Express leaderboards
  useEffect(() => {
    if ((!isOwnerVerified && !isVipActive) || !authUser || cloudLoadedUid !== authUser.uid) return;
    const p = progressRef.current;
    const s = settingsRef.current;
    if (p.highScore <= 0) return;

    void saveUserCloudData(authUser.uid, p, s, {
      isVerifiedOwner: isOwnerVerified,
      isVipActive,
    }).catch(() => {});

    if (!isOwnerVerified) return;
    void (async () => {
      const token = await getFreshIdToken();
      if (!token) return;
      const accuracy =
        p.totalAnswered > 0 ? Math.round((p.totalCorrect / p.totalAnswered) * 100) : 0;
      await fetch(apiUrl('/api/leaderboard'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          playerId: authUser.uid,
          playerName: s.playerName,
          score: p.highScore,
          level: Math.floor(Math.max(0, p.xp) / 250) + 1,
          accuracy,
          bestStreak: p.bestStreak,
          totalGames: p.totalGames,
          skinId: p.equipped.skin,
          frameId: p.equipped.frame,
        }),
      }).catch(() => {});
    })();
  }, [isOwnerVerified, isVipActive, authUser, cloudLoadedUid]);

  // Refresh unread support replies and app notifications when visiting key screens
  useEffect(() => {
    if (!authUser) {
      setUnreadNotificationsCount(0);
      return;
    }
    if (screen !== 'home' && screen !== 'profile' && screen !== 'settings' && screen !== 'notifications') return;
    void countUnreadSupportReplies(authUser.uid)
      .then((cnt) => setUnreadRepliesCount(cnt))
      .catch(() => {});
    void fetchNotifications()
      .then((data) => setUnreadNotificationsCount(data.unreadCount))
      .catch(() => {});
  }, [authUser, screen]);

  // Debounced cloud sync (>= 1200ms) skipping no-op writes
  useEffect(() => {
    if (!authReady || !authUser || cloudLoadedUid !== authUser.uid || migrationPrompt) return;
    const nextHash = computeSyncHash(progress, settings);
    if (!pendingMatchRef.current && nextHash === lastSyncedHashRef.current) return;

    if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    syncTimerRef.current = window.setTimeout(() => {
      void performCloudSave(authUser.uid, progress, settings);
    }, 1200);

    return () => {
      if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    };
  }, [authReady, authUser, cloudLoadedUid, migrationPrompt, progress, settings, computeSyncHash, performCloudSave]);

  useEffect(() => {
    if (screen === 'vazheh') {
      soundEngine.stopMusic();
    } else {
      soundEngine.syncSettings(settings);
    }
    suiteAudio.sync({
      sfxEnabled: settings.sfxEnabled,
      sfxVolume: settings.sfxVolume,
      vibrationEnabled: settings.vibrationEnabled,
    });
    saveSettings(settings);
  }, [settings, screen]);

  // Reload per-account suite & Vazheh summary + sync cloud on sign-in
  useEffect(() => {
    const accountId = authUser?.uid || 'guest';
    const localSuite = loadGamesSuiteState(accountId);
    setSuiteState(localSuite);
    const vp = loadVazhehProgress(accountId);
    const vst = computeVazhehStats(vp);
    setVazhehSummary({ completed: vst.levelsCompleted, stars: vst.totalStars });

    if (!authUser || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      setSuiteSyncStatus('offline');
      return;
    }

    let cancelled = false;
    setSuiteSyncStatus('syncing');
    void loadGamesSuiteCloudProgress(authUser.uid).then(async (cloud) => {
      if (cancelled) return;
      if (cloud) {
        const merged = mergeGamesSuiteState(localSuite, cloud);
        setSuiteState(merged);
        saveGamesSuiteState(authUser.uid, merged);
        if (localSuite.pendingSync) {
          const res = await saveGamesSuiteCloudProgress(authUser.uid, merged);
          if (!cancelled) setSuiteSyncStatus(res.ok ? 'synced' : 'offline');
        } else {
          setSuiteSyncStatus('synced');
        }
      } else {
        const res = await saveGamesSuiteCloudProgress(authUser.uid, localSuite);
        if (!cancelled) setSuiteSyncStatus(res.ok ? 'synced' : 'offline');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [authUser, screen === 'home']);

  useEffect(() => {
    return () => {
      soundEngine.stopMusic();
    };
  }, []);

  useEffect(() => {
    const unlockOnce = () => {
      soundEngine.unlock();
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
    window.addEventListener('pointerdown', unlockOnce, { passive: true });
    window.addEventListener('keydown', unlockOnce);
    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
  }, []);

  useEffect(() => {
    if (screen !== 'home') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        soundEngine.unlock();
        soundEngine.playClick();
        setScreen('modes');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen]);

  // Native Android initialization (StatusBar, SplashScreen) & hardware back button navigation
  useEffect(() => {
    void initNativeAndroid();
  }, []);

  const screenRef = useRef(screen);
  useEffect(() => {
    screenRef.current = screen;
  }, [screen]);

  useEffect(() => {
    return subscribeAndroidBackButton(() => {
      const current = screenRef.current;
      if (current === 'home') return false;
      if (current === 'difficulty' || current === 'quiz' || current === 'memory' || current === 'online') {
        setScreen('modes');
        return true;
      }
      if (current === 'achievements') {
        setScreen('profile');
        return true;
      }
      if (current === 'vazheh') {
        if (vazhehBackRef.current && vazhehBackRef.current()) {
          return true;
        }
        setScreen('home');
        return true;
      }
      if (
        current === 'escape' ||
        current === 'numbers' ||
        current === 'memory_pro' ||
        current === 'shapes' ||
        current === 'spot_diff'
      ) {
        if (suiteBackRef.current && suiteBackRef.current()) {
          return true;
        }
        setScreen('home');
        return true;
      }
      if (current === 'appearance') {
        setPreviewAppearance(null);
        setPreviewWallpaper(undefined);
        setScreen('settings');
        return true;
      }
      setScreen('home');
      return true;
    });
  }, []);

  const handleToggleSound = useCallback(() => {
    soundEngine.unlock();
    setSettings((prev) => {
      const anyOn = prev.sfxEnabled || prev.musicEnabled;
      const next = { ...prev, sfxEnabled: !anyOn, musicEnabled: !anyOn };
      if (!anyOn) window.setTimeout(() => soundEngine.playClick(), 40);
      return next;
    });
  }, []);

  const launchQuiz = useCallback(
    (
      mode: GameModeId,
      category: SelectionCategoryId,
      difficulty: Difficulty,
      qs: Question[],
      bot: BotOpponent | null = null,
      boss: BossStage | null = null,
    ) => {
      soundEngine.unlock();
      soundEngine.playClick();
      setActiveMode(mode);
      setSelectedCategory(category);
      setSelectedDifficulty(difficulty);
      setActiveBot(bot);
      setActiveBoss(boss);
      setRoundQuestions(qs);
      setRoundKey((k) => k + 1);
      setScreen('quiz');
    },
    [],
  );

  const handleSelectMode = useCallback(
    (modeId: GameModeId) => {
      const info = MODE_MAP[modeId];
      setActiveMode(modeId);

      if (modeId === 'memory_mode') {
        soundEngine.playClick();
        setScreen('memory');
        return;
      }
      if (modeId === 'online_mode') {
        soundEngine.playClick();
        setScreen('online');
        return;
      }
      if (modeId === 'speed_mode') {
        launchQuiz('speed_mode', 'mixed', 'medium', buildSpeedQuestions(40));
        return;
      }
      if (modeId === 'visual_mode') {
        launchQuiz('visual_mode', 'riddles', 'medium', buildVisualAudioQuestions(8));
        return;
      }
      if (modeId === 'daily_mode') {
        launchQuiz('daily_mode', 'mixed', 'medium', buildDailyQuestions(getTodayKey(), 8));
        return;
      }
      if (modeId === 'endless_mode') {
        launchQuiz('endless_mode', 'mixed', 'medium', buildEndlessQuestions());
        return;
      }

      // Standard themed knowledge modes -> difficulty selector
      const cat = info.category ?? 'general';
      setSelectedCategory(cat);
      soundEngine.playClick();
      setScreen('difficulty');
    },
    [launchQuiz],
  );

  const handleStartBot = useCallback(
    (bot: BotOpponent) => {
      const qs = buildRoundQuestions('mixed', bot.difficulty, settings.questionsPerRound);
      launchQuiz('bot_mode', 'mixed', bot.difficulty, qs, bot, null);
    },
    [launchQuiz, settings.questionsPerRound],
  );

  const handleStartBoss = useCallback(
    (boss: BossStage) => {
      const qs = buildBossQuestions(boss.difficulty, boss.maxHp + 4);
      launchQuiz('boss_mode', 'mixed', boss.difficulty, qs, null, boss);
    },
    [launchQuiz],
  );

  const handleCompleteRound = useCallback(
    (
      baseSummary: Omit<RoundSummary, 'isNewHighScore' | 'isNewCategoryBest' | 'leveledUp' | 'newLevel'>,
      meta?: { bossDefeatedId?: string; isBotWin?: boolean; isDailyChallenge?: boolean; isMemoryWin?: boolean; isOnlineWin?: boolean },
    ) => {
      const record = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        date: new Date().toISOString(),
        mode: baseSummary.mode,
        category: baseSummary.category,
        difficulty: baseSummary.difficulty,
        score: baseSummary.score,
        correctCount: baseSummary.correctCount,
        totalQuestions: baseSummary.totalQuestions,
        maxStreak: baseSummary.maxStreak,
        stars: baseSummary.stars,
        xpEarned: baseSummary.xpEarned,
        coinsEarned: baseSummary.coinsEarned,
        won: baseSummary.won,
      };

      const { next, isNewHighScore, isNewCategoryBest, leveledUp, newLevel, chestsEarnedTotal } =
        recordMatchResult(progress, record, {
          coinsEarned: baseSummary.coinsEarned,
          chestsEarned: baseSummary.chestsEarned,
          bossIdDefeated: meta?.bossDefeatedId,
          isBotWin: meta?.isBotWin,
          isMemoryWin: meta?.isMemoryWin,
          isOnlineWin: meta?.isOnlineWin,
          isDailyChallenge: meta?.isDailyChallenge,
        });

      pendingMatchRef.current = record;
      setProgress(next);
      setLastSummary({
        ...baseSummary,
        chestsEarned: chestsEarnedTotal,
        isNewHighScore,
        isNewCategoryBest,
        leveledUp,
        newLevel,
      });

      soundEngine.playVictory();
      setScreen('result');

      // Server-side anti-cheat validation & seasonal ranking update + clan war contribution
      if (authUser) {
        void validateMatchOnServer({
          matchId: record.id,
          score: record.score,
          correctCount: record.correctCount,
          totalQuestions: record.totalQuestions,
          countryCode: settings.countryCode || 'IR',
          playerName: settings.playerName,
        });
        void contributeClanMatchScore({
          matchId: record.id,
          score: record.score,
          correctCount: record.correctCount,
          totalQuestions: record.totalQuestions,
          won: Boolean(
            record.won ||
              meta?.isBotWin ||
              meta?.isMemoryWin ||
              meta?.isOnlineWin ||
              meta?.bossDefeatedId,
          ),
          playerName: settings.playerName,
        });
      }
    },
    [progress, authUser, settings.playerName, settings.countryCode],
  );

  const handleReplay = useCallback(() => {
    if (!lastSummary) {
      setScreen('modes');
      return;
    }
    if (lastSummary.mode === 'memory_mode') {
      setScreen('memory');
      return;
    }
    if (lastSummary.mode === 'online_mode') {
      setScreen('online');
      return;
    }
    if (lastSummary.mode === 'bot_mode' && activeBot) {
      handleStartBot(activeBot);
      return;
    }
    if (lastSummary.mode === 'boss_mode' && activeBoss) {
      handleStartBoss(activeBoss);
      return;
    }
    if (lastSummary.mode === 'speed_mode' || lastSummary.mode === 'visual_mode' || lastSummary.mode === 'daily_mode' || lastSummary.mode === 'endless_mode') {
      handleSelectMode(lastSummary.mode);
      return;
    }
    const qs = buildRoundQuestions(lastSummary.category, lastSummary.difficulty, settings.questionsPerRound);
    launchQuiz(lastSummary.mode, lastSummary.category, lastSummary.difficulty, qs);
  }, [lastSummary, activeBot, activeBoss, handleStartBot, handleStartBoss, handleSelectMode, launchQuiz, settings.questionsPerRound]);

  const handleBuyItem = useCallback(
    (item: ShopItem) => {
      const res = buyShopItem(progress, item, { isOwnerVerified, isVipActive });
      if (res.ok) setProgress(res.next);
      return { ok: res.ok, reason: res.reason };
    },
    [progress, isOwnerVerified, isVipActive],
  );

  const handleEquipItem = useCallback(
    (item: ShopItem) => {
      setProgress(equipShopItem(progress, item, { isOwnerVerified, isVipActive }));
    },
    [progress, isOwnerVerified, isVipActive],
  );

  const handleSaveAvatar = useCallback(
    async (nextAvatar: AvatarPayload) => {
      setAvatarSyncing(true);
      try {
        if (authUser) {
          await saveUserAvatar(authUser.uid, nextAvatar);
          setAvatar(nextAvatar);
          saveLocalAvatar(nextAvatar, 'active');
        } else {
          setAvatar(nextAvatar);
          saveLocalAvatar(nextAvatar, 'guest');
          saveLocalAvatar(nextAvatar, 'active');
        }
      } finally {
        setAvatarSyncing(false);
      }
    },
    [authUser],
  );

  const handleRemoveAvatar = useCallback(async () => {
    setAvatarSyncing(true);
    try {
      if (authUser) {
        await deleteUserAvatar(authUser.uid);
        setAvatar(null);
        saveLocalAvatar(null, 'active');
      } else {
        setAvatar(null);
        saveLocalAvatar(null, 'guest');
        saveLocalAvatar(null, 'active');
      }
    } finally {
      setAvatarSyncing(false);
    }
  }, [authUser]);

  const soundOn = settings.sfxEnabled || settings.musicEnabled;
  const activeTheme = getAppThemeConfig(resolvedTheme.config.id);
  const bgOverlay = BACKGROUND_OVERLAYS[progress.equipped.background] ?? activeTheme.overlayGradient;
  const activeWallpaperUrl =
    !wallpaperLoadFailed &&
    effectiveAppearance.wallpaperEnabled &&
    effectiveWallpaper &&
    isSafeWallpaperDataUrl(effectiveWallpaper.dataUrl)
      ? effectiveWallpaper.dataUrl
      : null;
  const wpFilters = effectiveAppearance.wallpaperFilters;

  const handleSaveAppearance = useCallback(
    async (
      nextAppearance: AppearanceConfig,
      nextWallpaper: WallpaperRecord | null,
      wallpaperChanged: boolean,
    ) => {
      const accountKey = authUser?.uid || 'guest';
      const normalized = normalizeAppearanceConfig(nextAppearance);

      if (wallpaperChanged) {
        if (nextWallpaper) {
          await saveWallpaperForAccount(accountKey, nextWallpaper);
        } else {
          await deleteWallpaperForAccount(accountKey);
        }
        setWallpaperLoadFailed(false);
        setSavedWallpaper(nextWallpaper);
      }

      saveAppearanceForAccount(accountKey, normalized);
      setSavedAppearance(normalized);
      setPreviewAppearance(null);
      setPreviewWallpaper(undefined);
      setSettings((prev) => ({
        ...prev,
        themeId: normalized.themeId,
        appearance: normalized,
      }));

      if (authUser) {
        void saveUserPreferences(authUser.uid, {
          language: settingsRef.current.language,
          themeId: normalized.themeId,
          countryCode: settingsRef.current.countryCode,
          appearance: normalized,
        }).catch(() => {});
      }
    },
    [authUser],
  );

  const handleCancelAppearancePreview = useCallback(() => {
    setPreviewAppearance(null);
    setPreviewWallpaper(undefined);
  }, []);

  const handleAppearancePreviewChange = useCallback(
    (draft: AppearanceConfig, draftWallpaper: WallpaperRecord | null) => {
      setPreviewAppearance(draft);
      setPreviewWallpaper(draftWallpaper);
    },
    [],
  );

  const handleUpdateSettings = useCallback(
    (next: GameSettings) => {
      setSettings(next);
      if (next.appearance) {
        const accountKey = authUser?.uid || 'guest';
        const norm = normalizeAppearanceConfig(next.appearance, next.themeId);
        saveAppearanceForAccount(accountKey, norm);
        setSavedAppearance(norm);
        if (authUser) {
          void saveUserPreferences(authUser.uid, {
            language: next.language,
            themeId: norm.themeId,
            countryCode: next.countryCode,
            appearance: norm,
          }).catch(() => {});
        }
      }
    },
    [authUser],
  );

  const handleSpendSuiteCoins = useCallback(
    (amount: number) => {
      let ok = false;
      setProgress((prev) => {
        if (prev.coins < amount) return prev;
        ok = true;
        const next: PlayerProgress = { ...prev, coins: prev.coins - amount };
        saveProgress(next);
        return next;
      });
      return ok || isOwnerVerified;
    },
    [isOwnerVerified],
  );

  const handleCompleteSuiteLevel = useCallback(
    (
      gameId: SuiteGameId,
      levelId: string,
      levelIndex: number,
      totalLevels: number,
      result: {
        score: number;
        stars: 1 | 2 | 3;
        coinsEarned: number;
        xpEarned: number;
        moves?: number;
        timeSec?: number;
      },
    ) => {
      const accountId = authUser?.uid || 'guest';
      let nextToSync: GamesSuiteState | null = null;
      let isFirst = true;
      setSuiteState((prev) => {
        const { nextState, isFirstClear } = recordSuiteLevelComplete(
          prev,
          gameId,
          levelId,
          levelIndex,
          totalLevels,
          result,
        );
        isFirst = isFirstClear;
        nextToSync = nextState;
        saveGamesSuiteState(accountId, nextState);
        return nextState;
      });

      const coinsDelta = isFirst ? result.coinsEarned : Math.round(result.coinsEarned * 0.45);
      const xpDelta = isFirst ? result.xpEarned : Math.round(result.xpEarned * 0.4);
      setProgress((prev) => {
        const next: PlayerProgress = {
          ...prev,
          coins: Math.min(5_000_000, prev.coins + Math.max(0, coinsDelta)),
          xp: Math.min(10_000_000, prev.xp + Math.max(0, xpDelta)),
        };
        saveProgress(next);
        return next;
      });

      if (authUser && nextToSync) {
        setSuiteSyncStatus('syncing');
        const payload: GamesSuiteState = nextToSync;
        void saveGamesSuiteCloudProgress(authUser.uid, payload).then((res) => {
          if (res.ok) {
            const clean: GamesSuiteState = { ...payload, pendingSync: false };
            setSuiteState(clean);
            saveGamesSuiteState(authUser.uid, clean);
            setSuiteSyncStatus('synced');
          } else {
            setSuiteSyncStatus('offline');
          }
        });
      }
    },
    [authUser],
  );

  const hasClaimableReward =
    progress.loginLastClaimDay !== getTodayKey() ||
    progress.chests > 0 ||
    MISSIONS.some((m) => {
      if (m.vipOnly && !isVipActive) return false;
      const isDaily = m.period === 'daily';
      const val = (isDaily ? progress.missions.dailyCounts[m.metric] : progress.missions.weeklyCounts[m.metric]) ?? 0;
      const claimed = (isDaily ? progress.missions.dailyClaimed : progress.missions.weeklyClaimed).includes(m.id);
      return val >= m.target && !claimed;
    });

  return (
    <I18nProvider
      language={settings.language || 'fa'}
      onChangeLanguage={(lang) => {
        setSettings((prev) => ({ ...prev, language: lang }));
      }}
    >
    <div
      className="app-theme-root relative min-h-dvh w-full overflow-x-hidden transition-colors duration-300"
      style={{ backgroundColor: resolvedTheme.bgColor, color: resolvedTheme.text }}
    >
      {/* Global Backdrop: User Gallery Wallpaper OR Theme Arena Backdrop */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        {activeWallpaperUrl ? (
          <>
            <img
              src={activeWallpaperUrl}
              alt=""
              onError={() => setWallpaperLoadFailed(true)}
              className="h-full w-full object-cover transition-opacity duration-300"
              style={{
                opacity: wpFilters.opacity / 100,
                filter: `brightness(${wpFilters.brightness}%) blur(${wpFilters.blur}px)`,
                transform: wpFilters.blur > 0 ? 'scale(1.06)' : 'none',
              }}
            />
            <div
              className="absolute inset-0 transition-all duration-200"
              style={{ backgroundColor: `rgba(0,0,0,${wpFilters.darkness / 100})` }}
            />
          </>
        ) : (
          <>
            {!resolvedTheme.isLightSurface && (
              <>
                <img
                  src={BG_MOBILE}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover md:hidden animate-subtle-drift opacity-80"
                />
                <img
                  src={BG_DESKTOP}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="hidden h-full w-full object-cover md:block animate-subtle-drift opacity-80"
                />
              </>
            )}
            <div
              className="absolute inset-0 transition-all duration-300"
              style={{
                background: resolvedTheme.isLightSurface
                  ? resolvedTheme.config.previewGradient
                  : bgOverlay,
              }}
            />
            <div
              className="absolute inset-0 transition-all duration-300 opacity-75"
              style={{ background: resolvedTheme.config.overlayGradient }}
            />
          </>
        )}
      </div>

      {/* Active Screen */}
      <div className="relative z-10 min-h-dvh w-full">
        {paymentBanner && (
          <div className="fixed top-3 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-md">
            <div
              className={`rounded-2xl border-2 px-4 py-3 text-xs sm:text-sm font-black shadow-2xl flex items-center justify-between gap-2 ${
                paymentBanner.type === 'ok'
                  ? 'border-emerald-300 bg-emerald-950/95 text-emerald-100'
                  : paymentBanner.type === 'err'
                    ? 'border-rose-300 bg-rose-950/95 text-rose-100'
                    : 'border-cyan-300 bg-indigo-950/95 text-cyan-100'
              }`}
            >
              <span className="leading-relaxed">{paymentBanner.text}</span>
              <button
                type="button"
                onClick={() => setPaymentBanner(null)}
                className="shrink-0 text-white/75 hover:text-white px-1.5"
                aria-label="بستن"
              >
                ×
              </button>
            </div>
          </div>
        )}
        {screen === 'home' && (
          <HomeScreen
            playerName={settings.playerName}
            progress={progress}
            isOwnerVerified={isOwnerVerified}
            isVipActive={isVipActive}
            announcementText={appConfig.announcementText}
            avatarDataUrl={avatar?.dataUrl ?? null}
            soundOn={soundOn}
            onToggleSound={handleToggleSound}
            onOpenModes={() => { soundEngine.playClick(); setScreen('modes'); }}
            onOpenCategories={() => { soundEngine.playClick(); setScreen('category'); }}
            onOpenProfile={() => { soundEngine.playClick(); setScreen('profile'); }}
            onOpenSettings={() => { soundEngine.playClick(); setScreen('settings'); }}
            onOpenHelp={() => { soundEngine.playClick(); setScreen('help'); }}
            onOpenRecords={() => { soundEngine.playClick(); setScreen('records'); }}
            onOpenVip={() => { soundEngine.playClick(); setScreen('vip'); }}
            onOpenOwnerPanel={() => { soundEngine.playClick(); setScreen('owner_panel'); }}
            onOpenClans={() => {
              soundEngine.playClick();
              setClanInitialTab(undefined);
              setScreen('clans');
            }}
            onOpenStudio={() => { soundEngine.playClick(); setScreen('studio'); }}
            onOpenFriends={() => { soundEngine.playClick(); setScreen('friends'); }}
            onOpenNotifications={() => { soundEngine.playClick(); setScreen('notifications'); }}
            onOpenVazheh={() => { soundEngine.stopMusic(); soundEngine.playClick(); setScreen('vazheh'); }}
            onOpenHubGame={(gameScreen) => {
              if (gameScreen === 'vazheh') soundEngine.stopMusic();
              soundEngine.playClick();
              setScreen(gameScreen);
            }}
            suiteState={suiteState}
            vazhehCompletedCount={vazhehSummary.completed}
            vazhehStars={vazhehSummary.stars}
            unreadNotificationsCount={unreadNotificationsCount}
            language={settings.language || 'fa'}
            navBgClass={activeTheme.navBg}
          />
        )}

        {screen === 'modes' && (
          <ModesScreen
            progress={progress}
            onSelectMode={handleSelectMode}
            onStartBot={handleStartBot}
            onStartBoss={handleStartBoss}
            onOpenVazheh={() => { soundEngine.stopMusic(); soundEngine.playClick(); setScreen('vazheh'); }}
            onBack={() => { soundEngine.playClick(); setScreen('home'); }}
          />
        )}

        {screen === 'category' && (
          <CategoryScreen
            progress={progress}
            onSelect={(cat) => {
              soundEngine.playClick();
              setActiveMode(cat === 'mixed' ? 'general_mode' : (`${cat}_mode` as GameModeId));
              setSelectedCategory(cat);
              setScreen('difficulty');
            }}
            onBack={() => { soundEngine.playClick(); setScreen('home'); }}
          />
        )}

        {screen === 'difficulty' && (
          <DifficultyScreen
            category={selectedCategory}
            questionsPerRound={settings.questionsPerRound}
            onSelectDifficulty={(diff) => {
              const qs = buildRoundQuestions(selectedCategory, diff, settings.questionsPerRound);
              launchQuiz(activeMode, selectedCategory, diff, qs);
            }}
            onBack={() => { soundEngine.playClick(); setScreen('modes'); }}
          />
        )}

        {screen === 'quiz' && (
          <QuizScreen
            key={roundKey}
            mode={activeMode}
            category={selectedCategory}
            difficulty={selectedDifficulty}
            questions={roundQuestions}
            equipped={progress.equipped}
            soundOn={soundOn}
            botOpponent={activeBot}
            bossStage={activeBoss}
            isOwnerVerified={isOwnerVerified}
            isVipActive={isVipActive}
            language={settings.language || 'fa'}
            playerName={settings.playerName}
            onToggleSound={handleToggleSound}
            onComplete={handleCompleteRound}
            onExit={() => { soundEngine.playClick(); setScreen('modes'); }}
          />
        )}

        {screen === 'memory' && (
          <MemoryScreen
            equipped={progress.equipped}
            onComplete={(res) => {
              handleCompleteRound(
                {
                  mode: 'memory_mode',
                  category: 'riddles',
                  difficulty: res.difficulty,
                  score: res.score,
                  speedBonusTotal: res.timeLeft * 10,
                  correctCount: res.pairsCount,
                  wrongCount: Math.max(0, res.moves - res.pairsCount),
                  timeoutCount: 0,
                  totalQuestions: Math.max(1, res.pairsCount),
                  maxStreak: res.pairsCount,
                  stars: res.stars,
                  xpEarned: res.xpEarned,
                  coinsEarned: res.coinsEarned,
                  chestsEarned: 0,
                  customHeadline: res.won ? 'حافظه بی‌نظیر!' : 'زمان حافظه تموم شد!',
                  won: res.won,
                },
                { isMemoryWin: res.won },
              );
            }}
            onBack={() => { soundEngine.playClick(); setScreen('modes'); }}
          />
        )}

        {screen === 'online' && (
          <OnlineScreen
            playerId={progress.playerId}
            playerName={settings.playerName}
            equipped={progress.equipped}
            initialRoomCode={inviteRoomCode}
            onFinishOnline={(res) => {
              handleCompleteRound(
                {
                  mode: 'online_mode',
                  category: 'mixed',
                  difficulty: res.difficulty,
                  score: res.score,
                  speedBonusTotal: 0,
                  correctCount: res.correctCount,
                  wrongCount: Math.max(0, res.totalQuestions - res.correctCount),
                  timeoutCount: 0,
                  totalQuestions: res.totalQuestions,
                  maxStreak: res.correctCount,
                  stars: res.won ? 3 : 1,
                  xpEarned: res.won ? 120 : 50,
                  coinsEarned: res.won ? 90 : 30,
                  chestsEarned: res.won ? 1 : 0,
                  customHeadline: res.won ? 'برنده دوئل آنلاین شدی!' : 'رقابت خوبی بود!',
                  opponentLabel: res.opponentName,
                  opponentScore: res.opponentScore,
                  won: res.won,
                },
                { isOnlineWin: res.won },
              );
            }}
            onBack={() => { soundEngine.playClick(); setScreen('modes'); }}
          />
        )}

        {screen === 'result' && lastSummary && (
          <ResultScreen
            playerName={settings.playerName}
            equipped={progress.equipped}
            summary={lastSummary}
            isOwnerVerified={isOwnerVerified}
            isVipActive={isVipActive}
            onPlayAgain={handleReplay}
            onOpenModes={() => { soundEngine.playClick(); setScreen('modes'); }}
            onGoHome={() => { soundEngine.playClick(); setScreen('home'); }}
          />
        )}

        {screen === 'shop' && (
          <ShopScreen
            progress={progress}
            playerName={settings.playerName}
            user={authUser}
            appConfig={appConfig}
            isOwnerVerified={isOwnerVerified}
            isVipActive={isVipActive}
            initialSection={shopInitialSection}
            onOpenVip={() => { soundEngine.playClick(); setScreen('vip'); }}
            onOpenAuth={() => { soundEngine.playClick(); setScreen('auth'); }}
            onOwnerCoinsGranted={(tx) => applyVerifiedTxOnce(tx)}
            onBuy={handleBuyItem}
            onEquip={handleEquipItem}
            onBack={() => { soundEngine.playClick(); setShopInitialSection('cosmetics'); setScreen('home'); }}
          />
        )}

        {screen === 'profile' && (
          <ProfileScreen
            playerName={settings.playerName}
            progress={progress}
            user={authUser}
            isOwnerVerified={isOwnerVerified}
            isVipActive={isVipActive}
            ownerNeedsVerification={ownerNeedsVerification}
            unreadRepliesCount={unreadRepliesCount}
            syncStatus={syncStatus}
            avatarDataUrl={avatar?.dataUrl ?? null}
            avatarSyncing={avatarSyncing}
            onSaveAvatar={handleSaveAvatar}
            onRemoveAvatar={handleRemoveAvatar}
            onChangeName={(name) => setSettings((s) => ({ ...s, playerName: name }))}
            onOpenAuth={() => { soundEngine.playClick(); setScreen('auth'); }}
            onOpenSupport={() => { soundEngine.playClick(); setScreen('support'); }}
            onOpenOwnerPanel={() => { soundEngine.playClick(); setScreen('owner_panel'); }}
            onOpenVip={() => { soundEngine.playClick(); setScreen('vip'); }}
            onOpenClans={() => {
              soundEngine.playClick();
              setClanInitialTab(undefined);
              setScreen('clans');
            }}
            onSignOut={() => {
              soundEngine.playClick();
              void signOutAccount();
            }}
            onOpenShop={() => { soundEngine.playClick(); setScreen('shop'); }}
            onOpenAchievements={() => { soundEngine.playClick(); setScreen('achievements'); }}
            onBack={() => { soundEngine.playClick(); setScreen('home'); }}
          />
        )}

        {screen === 'missions' && (
          <MissionsScreen
            progress={progress}
            isOwnerVerified={isOwnerVerified}
            isVipActive={isVipActive}
            onOpenVip={() => { soundEngine.playClick(); setScreen('vip'); }}
            onClaimLogin={() => {
              const res = claimDailyLoginReward(progress);
              setProgress(res.next);
              return res.claimed;
            }}
            onClaimMission={(id) =>
              setProgress((prev) => claimMissionReward(prev, id, { isOwnerVerified, isVipActive }))
            }
            onOpenChest={() => {
              const res = openTreasureChest(progress);
              if (!res) return null;
              setProgress(res.next);
              return { coins: res.coins, xp: res.xp };
            }}
            onBack={() => { soundEngine.playClick(); setScreen('home'); }}
          />
        )}

        {screen === 'achievements' && (
          <AchievementsScreen
            progress={progress}
            onClaimAchievement={(id, coins, xp) =>
              setProgress((prev) => claimAchievementReward(prev, id, coins, xp))
            }
            onBack={() => { soundEngine.playClick(); setScreen('profile'); }}
          />
        )}

        {screen === 'leaderboard' && (
          <LeaderboardScreen
            playerName={settings.playerName}
            progress={progress}
            countryCode={settings.countryCode || 'IR'}
            language={settings.language || 'fa'}
            onOpenClanRankings={() => {
              soundEngine.playClick();
              setClanInitialTab('rankings');
              setScreen('clans');
            }}
            onBack={() => { soundEngine.playClick(); setScreen('home'); }}
          />
        )}

        {screen === 'records' && (
          <RecordsScreen
            playerName={settings.playerName}
            progress={progress}
            isOwnerVerified={isOwnerVerified}
            isVipActive={isVipActive}
            onResetProgress={() => {
              soundEngine.playClick();
              setProgress(clearAllProgress());
            }}
            onBack={() => { soundEngine.playClick(); setScreen('home'); }}
          />
        )}

        {screen === 'settings' && (
          <SettingsScreen
            settings={settings}
            user={authUser}
            isOwnerVerified={isOwnerVerified}
            isVipActive={isVipActive}
            ownerNeedsVerification={ownerNeedsVerification}
            unreadRepliesCount={unreadRepliesCount}
            equipped={progress.equipped}
            guideBotHidden={guideBotTempHidden}
            onSetGuideBotHidden={setGuideBotTempHidden}
            onUpdateSettings={handleUpdateSettings}
            onOpenAuth={() => { soundEngine.playClick(); setScreen('auth'); }}
            onOpenVip={() => { soundEngine.playClick(); setScreen('vip'); }}
            onOpenHelp={() => { soundEngine.playClick(); setScreen('help'); }}
            onOpenSupport={() => { soundEngine.playClick(); setScreen('support'); }}
            onOpenOwnerPanel={() => { soundEngine.playClick(); setScreen('owner_panel'); }}
            onOpenAppearance={() => { soundEngine.playClick(); setScreen('appearance'); }}
            onResetAllData={() => {
              soundEngine.playClick();
              setProgress(clearAllProgress());
              setGuideBotTempHidden(false);
              const defApp = createDefaultAppearance('cosmic_purple');
              setSettings({ ...DEFAULT_SETTINGS, themeId: 'cosmic_purple', appearance: defApp });
              setSavedAppearance(defApp);
              setSavedWallpaper(null);
              saveAppearanceForAccount(authUser?.uid || 'guest', defApp);
              void deleteWallpaperForAccount(authUser?.uid || 'guest');
              setAvatar(null);
              saveLocalAvatar(null, 'guest');
              saveLocalAvatar(null, 'active');
            }}
            onBack={() => { soundEngine.playClick(); setScreen('home'); }}
          />
        )}

        {screen === 'appearance' && (
          <AppearanceScreen
            savedAppearance={savedAppearance}
            savedWallpaper={savedWallpaper}
            playerName={settings.playerName}
            onPreviewChange={handleAppearancePreviewChange}
            onSave={handleSaveAppearance}
            onCancelPreview={handleCancelAppearancePreview}
            onBack={() => setScreen('settings')}
          />
        )}

        {screen === 'vazheh' && (
          <VazhehScreen
            accountId={authUser?.uid || 'guest'}
            playerName={settings.playerName}
            coins={progress.coins}
            settings={settings}
            isOwnerVerified={isOwnerVerified}
            onUpdateSettings={handleUpdateSettings}
            onSpendCoins={(amount) => {
              let ok = false;
              setProgress((prev) => {
                if (prev.coins < amount) return prev;
                ok = true;
                const next: PlayerProgress = { ...prev, coins: prev.coins - amount };
                saveProgress(next);
                return next;
              });
              return ok || isOwnerVerified;
            }}
            onEarnReward={(coinsDelta, xpDelta) => {
              setProgress((prev) => {
                const next: PlayerProgress = {
                  ...prev,
                  coins: Math.min(5_000_000, prev.coins + Math.max(0, Math.round(coinsDelta))),
                  xp: Math.min(10_000_000, prev.xp + Math.max(0, Math.round(xpDelta))),
                };
                saveProgress(next);
                return next;
              });
            }}
            registerBackHandler={(fn) => {
              vazhehBackRef.current = fn;
            }}
            onExit={() => {
              soundEngine.playClick();
              setScreen('home');
            }}
          />
        )}

        {screen === 'escape' && (
          <EscapeScreen
            suiteState={suiteState}
            coins={progress.coins}
            isOwnerVerified={isOwnerVerified}
            syncStatus={suiteSyncStatus}
            onSpendCoins={handleSpendSuiteCoins}
            onCompleteLevel={handleCompleteSuiteLevel}
            registerBackHandler={(fn) => {
              suiteBackRef.current = fn;
            }}
            onExit={() => {
              soundEngine.playClick();
              setScreen('home');
            }}
          />
        )}

        {screen === 'numbers' && (
          <NumbersScreen
            suiteState={suiteState}
            coins={progress.coins}
            isOwnerVerified={isOwnerVerified}
            syncStatus={suiteSyncStatus}
            onSpendCoins={handleSpendSuiteCoins}
            onCompleteLevel={handleCompleteSuiteLevel}
            registerBackHandler={(fn) => {
              suiteBackRef.current = fn;
            }}
            onExit={() => {
              soundEngine.playClick();
              setScreen('home');
            }}
          />
        )}

        {screen === 'memory_pro' && (
          <MemoryProScreen
            suiteState={suiteState}
            coins={progress.coins}
            isOwnerVerified={isOwnerVerified}
            syncStatus={suiteSyncStatus}
            onSpendCoins={handleSpendSuiteCoins}
            onCompleteLevel={handleCompleteSuiteLevel}
            registerBackHandler={(fn) => {
              suiteBackRef.current = fn;
            }}
            onExit={() => {
              soundEngine.playClick();
              setScreen('home');
            }}
          />
        )}

        {screen === 'shapes' && (
          <ShapesScreen
            suiteState={suiteState}
            coins={progress.coins}
            isOwnerVerified={isOwnerVerified}
            syncStatus={suiteSyncStatus}
            onSpendCoins={handleSpendSuiteCoins}
            onCompleteLevel={handleCompleteSuiteLevel}
            registerBackHandler={(fn) => {
              suiteBackRef.current = fn;
            }}
            onExit={() => {
              soundEngine.playClick();
              setScreen('home');
            }}
          />
        )}

        {screen === 'spot_diff' && (
          <SpotDiffScreen
            suiteState={suiteState}
            coins={progress.coins}
            isOwnerVerified={isOwnerVerified}
            syncStatus={suiteSyncStatus}
            onSpendCoins={handleSpendSuiteCoins}
            onCompleteLevel={handleCompleteSuiteLevel}
            registerBackHandler={(fn) => {
              suiteBackRef.current = fn;
            }}
            onExit={() => {
              soundEngine.playClick();
              setScreen('home');
            }}
          />
        )}

        {screen === 'help' && (
          <HelpScreen
            user={authUser}
            playerName={settings.playerName}
            equipped={progress.equipped}
            onOpenAuth={() => { soundEngine.playClick(); setScreen('auth'); }}
            onOpenSupport={() => { soundEngine.playClick(); setScreen('support'); }}
            onBack={() => { soundEngine.playClick(); setScreen('home'); }}
          />
        )}

        {screen === 'support' && (
          <SupportScreen
            user={authUser}
            playerName={settings.playerName}
            equipped={progress.equipped}
            unreadRepliesCount={unreadRepliesCount}
            onRepliesChanged={(cnt) => setUnreadRepliesCount(cnt)}
            onOpenAuth={() => { soundEngine.playClick(); setScreen('auth'); }}
            onBack={() => { soundEngine.playClick(); setScreen('home'); }}
          />
        )}

        {screen === 'vip' && (
          <VipScreen
            user={authUser}
            progress={progress}
            settings={settings}
            isOwnerVerified={isOwnerVerified}
            isVipActive={isVipActive}
            subscription={subscription}
            appConfig={appConfig}
            onOpenAuth={() => { soundEngine.playClick(); setScreen('auth'); }}
            onOpenShop={() => { soundEngine.playClick(); setScreen('shop'); }}
            onOpenMissions={() => { soundEngine.playClick(); setScreen('missions'); }}
            onBack={() => { soundEngine.playClick(); setScreen('home'); }}
          />
        )}

        {screen === 'owner_panel' && (
          <OwnerPanelScreen
            isOwnerVerified={isOwnerVerified}
            ownerNeedsVerification={ownerNeedsVerification}
            ownerEmail={authUser?.email ?? null}
            playerName={settings.playerName}
            onRefreshOwnerStatus={() => refreshOwnerStatus(true)}
            onAppConfigUpdated={(cfg) => setAppConfig(cfg)}
            onOwnerCoinsGranted={(tx) => applyVerifiedTxOnce(tx)}
            onBack={() => { soundEngine.playClick(); setScreen('home'); }}
          />
        )}

        {screen === 'clans' && (
          <ClansScreen
            user={authUser}
            playerName={settings.playerName}
            progress={progress}
            isOwnerVerified={isOwnerVerified}
            isVipActive={isVipActive}
            initialInviteCode={clanInviteCode}
            initialTab={clanInitialTab}
            onClearInitialInvite={() => setClanInviteCode('')}
            onOpenAuth={() => { soundEngine.playClick(); setScreen('auth'); }}
            onBack={() => { soundEngine.playClick(); setScreen('home'); }}
          />
        )}

        {screen === 'studio' && (
          <StudioScreen
            language={settings.language || 'fa'}
            playerName={settings.playerName}
            currentUid={authUser?.uid ?? null}
            onBack={() => { soundEngine.playClick(); setScreen('home'); }}
            onOpenAuth={() => { soundEngine.playClick(); setScreen('auth'); }}
            onStartCustomQuiz={(qs) => {
              launchQuiz('general_mode', 'mixed', 'medium', qs);
            }}
          />
        )}

        {screen === 'friends' && (
          <FriendsScreen
            currentUid={authUser?.uid ?? null}
            playerName={settings.playerName}
            onBack={() => { soundEngine.playClick(); setScreen('home'); }}
            onOpenAuth={() => { soundEngine.playClick(); setScreen('auth'); }}
            onOpenDuelInvite={(code) => {
              setInviteRoomCode(code);
              setScreen('online');
            }}
          />
        )}

        {screen === 'notifications' && (
          <NotificationsScreen
            currentUid={authUser?.uid ?? null}
            onBack={() => { soundEngine.playClick(); setScreen('home'); }}
            onOpenAuth={() => { soundEngine.playClick(); setScreen('auth'); }}
            onJoinRoomCode={(code) => {
              setInviteRoomCode(code);
              setScreen('online');
            }}
            onOpenFriends={() => { soundEngine.playClick(); setScreen('friends'); }}
            onUnreadChange={(cnt) => setUnreadNotificationsCount(cnt)}
          />
        )}

        {screen === 'auth' && (
          <AuthScreen
            user={authUser}
            playerName={settings.playerName}
            progress={progress}
            equipped={progress.equipped}
            isOwnerVerified={isOwnerVerified}
            isVipActive={isVipActive}
            ownerNeedsVerification={ownerNeedsVerification}
            syncStatus={syncStatus}
            lastSyncedAt={lastSyncedAt}
            onUserUpdated={(u) => {
              setAuthUser(u);
              void refreshOwnerStatus(true);
            }}
            onForceSync={async () => {
              if (!authUser) return;
              await performCloudSave(authUser.uid, progress, settings, {
                user: authUser,
                force: true,
              });
            }}
            onContinueAsGuest={() => setScreen('home')}
            onBack={() => { soundEngine.playClick(); setScreen('home'); }}
          />
        )}
      </div>

      {/* Guest-to-Cloud Progress Migration Modal */}
      {migrationPrompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-indigo-950/85 backdrop-blur-sm p-4">
          <div className="glass-stage max-w-md w-full rounded-3xl p-5 text-center space-y-4">
            <h3 className="text-xl font-black text-amber-300">
              انتقال پیشرفت مهمان به حساب کاربری
            </h3>
            <p className="text-xs sm:text-sm text-indigo-100 leading-relaxed">
              روی این دستگاه پیشرفت مهمان داری و حساب ابری تو هم اطلاعات ذخیره شده دارد. کدام حالت را ترجیح می‌دهی؟
            </p>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={async () => {
                  soundEngine.playVictory();
                  const merged = mergeGuestAndCloudProgress(
                    migrationPrompt.guestProgress,
                    migrationPrompt.cloudProgress,
                  );
                  const mergedSettings = migrationPrompt.cloudSettings;
                  setProgress(merged);
                  saveProgress(merged);
                  setSettings(mergedSettings);
                  saveSettings(mergedSettings);
                  const target = migrationPrompt;
                  setMigrationPrompt(null);
                  await performCloudSave(target.uid, merged, mergedSettings, {
                    user: target.user,
                    force: true,
                  });
                  setCloudLoadedUid(target.uid);
                }}
                className="btn-3d btn-3d-gold min-h-[50px] w-full rounded-2xl text-sm font-black"
              >
                ادغام پیشرفت مهمان با حساب ابری (پیشنهادی)
              </button>
              <button
                type="button"
                onClick={async () => {
                  soundEngine.playClick();
                  const target = migrationPrompt;
                  setProgress(target.cloudProgress);
                  saveProgress(target.cloudProgress);
                  setSettings(target.cloudSettings);
                  saveSettings(target.cloudSettings);
                  lastSyncedHashRef.current = computeSyncHash(
                    target.cloudProgress,
                    target.cloudSettings,
                  );
                  setMigrationPrompt(null);
                  await savePrivateInfo(target.user);
                  setSyncStatus('synced');
                  setCloudLoadedUid(target.uid);
                }}
                className="btn-3d btn-3d-cyan min-h-[48px] w-full rounded-2xl text-sm font-black"
              >
                فقط بارگذاری اطلاعات حساب ابری
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Persistent Mobile Bottom Navigation */}
      {NAV_VISIBLE_SCREENS.includes(screen) && (
        <BottomNav
          active={screen}
          hasClaimableReward={hasClaimableReward}
          language={settings.language || 'fa'}
          navBgClass={activeTheme.navBg}
          onNavigate={(next) => setScreen(next)}
        />
      )}

      {/* Floating Smart Robotic Guide Assistant */}
      <SmartGuideBot
        currentScreen={screen}
        hidden={guideBotTempHidden}
        equipped={progress.equipped}
        onHideTemporary={() => {
          setGuideBotTempHidden(true);
        }}
        onNavigate={(next) => {
          if (next === 'vazheh') soundEngine.stopMusic();
          soundEngine.playClick();
          setScreen(next);
        }}
      />
    </div>
    </I18nProvider>
  );
}
