import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Coins,
  Compass,
  Crown,
  FastForward,
  Flame,
  Gift,
  Lightbulb,
  Lock,
  Map as MapIcon,
  Music,
  Play,
  Sparkles,
  Star,
  Target,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from 'lucide-react';
import {
  VAZHEH_ACHIEVEMENTS,
  VAZHEH_CHAPTERS,
  VAZHEH_CHAPTER_MAP,
  VAZHEH_EVENTS,
  buildDailyVazhehLevel,
  buildEventLevel,
  buildTimedVazhehLevel,
  getChapterLevels,
  getVazhehLevel,
} from '../../data/vazhehChapters';
import { lookupVazhehWord } from '../../data/vazhehDictionary';
import {
  fetchVazhehLeaderboard,
  loadVazhehCloudProgress,
  saveVazhehCloudProgress,
} from '../../lib/vazhehCloud';
import { GameSettings } from '../../types/game';
import {
  VAZHEH_HINT_COSTS,
  VazhehChapterId,
  VazhehHintType,
  VazhehLeaderboardEntry,
  VazhehLevelSpec,
  VazhehProgressState,
  VazhehView,
} from '../../types/vazheh';
import { formatFaNumber, toFa } from '../../utils/persian';
import {
  canFormWordFromLetters,
  normalizePersianKey,
  shuffleLetters,
  splitWordCells,
} from '../../utils/persianWord';
import { getTodayKey } from '../../utils/storage';
import { vazhehAudio } from '../../utils/vazhehAudio';
import {
  computeUnlockedChapters,
  computeVazhehLevelScore,
  computeVazhehStats,
  getAchievementCurrentValue,
  getChapterProgress,
  hasClaimableVazhehAchievement,
  isChapterCompleted,
  isChapterUnlocked,
  loadVazhehProgress,
  mergeVazhehProgress,
  saveVazhehProgress,
} from '../../utils/vazhehStorage';
import { VazhehChapterBackdrop } from '../vazheh/VazhehChapterBackdrop';
import { VazhehChapterMap } from '../vazheh/VazhehChapterMap';
import { VazhehIcon } from '../vazheh/VazhehIcon';
import { VazhehLetterWheel, WheelFeedback } from '../vazheh/VazhehLetterWheel';
import { VazhehWordBoard } from '../vazheh/VazhehWordBoard';

interface VazhehScreenProps {
  accountId: string; // Firebase UID or 'guest'
  playerName: string;
  coins: number;
  settings: GameSettings;
  isOwnerVerified?: boolean;
  onUpdateSettings: (next: GameSettings) => void;
  onSpendCoins: (amount: number) => boolean;
  onEarnReward: (coinsDelta: number, xpDelta: number) => void;
  onExit: () => void;
  /** Optional ref setter so Android hardware back button navigates cleanly inside VazhehChin */
  registerBackHandler?: (fn: (() => boolean) | null) => void;
}

interface LevelCompleteModalData {
  level: VazhehLevelSpec;
  score: number;
  stars: 1 | 2 | 3;
  coinsEarned: number;
  xpEarned: number;
  milestoneBonus: number;
  extraBonusCoins: number;
  extraCount: number;
  chapterJustCompleted: boolean;
  unlockedChapterTitle: string | null;
}

export function VazhehScreen({
  accountId,
  playerName,
  coins,
  settings,
  isOwnerVerified = false,
  onUpdateSettings,
  onSpendCoins,
  onEarnReward,
  onExit,
  registerBackHandler,
}: VazhehScreenProps) {
  const [view, setView] = useState<VazhehView>('entry');
  const [vzProgress, setVzProgress] = useState<VazhehProgressState>(() =>
    loadVazhehProgress(accountId),
  );
  const [activeChapterId, setActiveChapterId] = useState<VazhehChapterId>(
    () => loadVazhehProgress(accountId).lastPlayedChapterId || 'garden',
  );
  const [activeLevel, setActiveLevel] = useState<VazhehLevelSpec | null>(null);
  const [wheelLetters, setWheelLetters] = useState<string[]>([]);
  const [foundTargets, setFoundTargets] = useState<string[]>([]);
  const [foundExtras, setFoundExtras] = useState<string[]>([]);
  const [revealedCells, setRevealedCells] = useState<Record<string, number[]>>({});
  const [highlightedWordKey, setHighlightedWordKey] = useState<string | null>(null);
  const [lastFoundWordKey, setLastFoundWordKey] = useState<string | null>(null);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [streak, setStreak] = useState(0);
  const [feedback, setFeedback] = useState<WheelFeedback>('none');
  const [toast, setToast] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const [timedFailed, setTimedFailed] = useState(false);

  const [showExtrasModal, setShowExtrasModal] = useState(false);
  const [showSkipConfirm, setShowSkipConfirm] = useState(false);
  const [completeModal, setCompleteModal] = useState<LevelCompleteModalData | null>(null);
  const [chapterCelebration, setChapterCelebration] = useState<{
    chapterId: VazhehChapterId;
    rewardCoins: number;
    rewardXp: number;
    nextTitle: string | null;
  } | null>(null);

  const [lbRows, setLbRows] = useState<VazhehLeaderboardEntry[]>([]);
  const [lbLoading, setLbLoading] = useState(false);
  const [syncBadge, setSyncBadge] = useState<'offline' | 'syncing' | 'synced'>('offline');
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  const progressRef = useRef(vzProgress);
  progressRef.current = vzProgress;
  const feedbackTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const levelCompletedRef = useRef(false);

  const activeTheme = VAZHEH_CHAPTER_MAP[activeChapterId];
  const todayKey = getTodayKey();
  const isDailyDone = vzProgress.dailyCompletedDays.includes(todayKey);
  const globalStats = useMemo(() => computeVazhehStats(vzProgress), [vzProgress]);
  const hasClaimableAch = useMemo(
    () => hasClaimableVazhehAchievement(vzProgress),
    [vzProgress],
  );

  const showToast = useCallback((msg: string, ms = 2200) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), ms);
  }, []);

  const flashFeedback = useCallback((fb: WheelFeedback, ms = 750) => {
    setFeedback(fb);
    if (feedbackTimerRef.current) window.clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = window.setTimeout(() => setFeedback('none'), ms);
  }, []);

  // Online / offline listener for seamless offline play & deferred cloud sync
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Reload per-account progress & hydrate cloud when accountId changes
  useEffect(() => {
    const local = loadVazhehProgress(accountId);
    setVzProgress(local);
    setActiveChapterId(local.lastPlayedChapterId || 'garden');
    if (accountId === 'guest' || !isOnline) {
      setSyncBadge('offline');
      return;
    }

    let cancelled = false;
    setSyncBadge('syncing');
    void loadVazhehCloudProgress(accountId).then(async (cloud) => {
      if (cancelled) return;
      if (cloud) {
        const merged = mergeVazhehProgress(local, cloud, accountId);
        merged.pendingSync = local.pendingSync;
        setVzProgress(merged);
        saveVazhehProgress(accountId, merged);
        if (local.pendingSync || local.totalScore > cloud.totalScore) {
          const res = await saveVazhehCloudProgress(accountId, merged, playerName);
          if (!cancelled && res.ok) {
            const clean = { ...merged, pendingSync: false };
            setVzProgress(clean);
            saveVazhehProgress(accountId, clean);
            setSyncBadge('synced');
          } else if (!cancelled) {
            setSyncBadge('offline');
          }
        } else {
          setSyncBadge('synced');
        }
      } else {
        if (Object.keys(local.completedLevels).length > 0 || local.totalScore > 0) {
          const res = await saveVazhehCloudProgress(accountId, local, playerName);
          if (!cancelled) setSyncBadge(res.ok ? 'synced' : 'offline');
        } else {
          setSyncBadge('synced');
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, [accountId, isOnline, playerName]);

  // Sync VazhehChin audio engine with app settings & chapter theme music
  useEffect(() => {
    vazhehAudio.sync({
      sfxEnabled: settings.sfxEnabled,
      musicEnabled: settings.musicEnabled,
      sfxVolume: settings.sfxVolume,
      musicVolume: settings.musicVolume,
      vibrationEnabled: settings.vibrationEnabled,
    });
  }, [
    settings.sfxEnabled,
    settings.musicEnabled,
    settings.sfxVolume,
    settings.musicVolume,
    settings.vibrationEnabled,
  ]);

  useEffect(() => {
    if (settings.musicEnabled) {
      vazhehAudio.startChapterMusic(activeTheme.musicStyle);
    } else {
      vazhehAudio.stopMusic();
    }
    return () => {
      vazhehAudio.stopMusic();
    };
  }, [activeTheme.musicStyle, settings.musicEnabled]);

  useEffect(() => {
    return () => {
      vazhehAudio.stopMusic();
      if (feedbackTimerRef.current) window.clearTimeout(feedbackTimerRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Load leaderboard when opening leaderboard tab
  useEffect(() => {
    if (view !== 'leaderboard') return;
    let cancelled = false;
    setLbLoading(true);
    void fetchVazhehLeaderboard(30).then((rows) => {
      if (!cancelled) {
        setLbRows(rows);
        setLbLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [view]);

  // Persist helper (local immediate + cloud sync when online & signed in)
  const persistProgress = useCallback(
    (next: VazhehProgressState, syncCloud = false) => {
      const updated: VazhehProgressState = {
        ...next,
        unlockedChapters: computeUnlockedChapters(next),
        updatedAt: new Date().toISOString(),
        pendingSync: accountId !== 'guest' && (!isOnline || syncCloud),
      };
      setVzProgress(updated);
      saveVazhehProgress(accountId, updated);

      if (syncCloud && accountId !== 'guest' && isOnline) {
        setSyncBadge('syncing');
        void saveVazhehCloudProgress(accountId, updated, playerName).then((res) => {
          if (res.ok) {
            const clean = { ...progressRef.current, pendingSync: false };
            setVzProgress(clean);
            saveVazhehProgress(accountId, clean);
            setSyncBadge('synced');
          } else {
            setSyncBadge('offline');
          }
        });
      }
    },
    [accountId, isOnline, playerName],
  );

  // Android hardware back button handling inside VazhehChin
  useEffect(() => {
    if (!registerBackHandler) return;
    const handler = () => {
      if (showSkipConfirm) {
        setShowSkipConfirm(false);
        return true;
      }
      if (showExtrasModal) {
        setShowExtrasModal(false);
        return true;
      }
      if (chapterCelebration) {
        setChapterCelebration(null);
        setView('chapters');
        return true;
      }
      if (completeModal) {
        setCompleteModal(null);
        setView('map');
        return true;
      }
      if (view === 'play') {
        setView(activeLevel && activeLevel.levelNumber > 0 ? 'map' : 'entry');
        return true;
      }
      if (view === 'map') {
        setView('chapters');
        return true;
      }
      if (view !== 'entry') {
        setView('entry');
        return true;
      }
      onExit();
      return true;
    };
    registerBackHandler(handler);
    return () => registerBackHandler(null);
  }, [registerBackHandler, showSkipConfirm, showExtrasModal, chapterCelebration, completeModal, view, activeLevel, onExit]);

  // Launch a level (restoring in-progress session if it matches!)
  const startLevel = useCallback(
    (level: VazhehLevelSpec) => {
      levelCompletedRef.current = false;
      setActiveChapterId(level.chapterId);
      setActiveLevel(level);
      setWheelLetters([...level.letters]);
      setCompleteModal(null);
      setTimedFailed(false);
      setHighlightedWordKey(null);
      setLastFoundWordKey(null);
      setFeedback('none');
      setStreak(0);
      setTimeLeft(level.timedSeconds ?? null);

      const saved = progressRef.current.activeSession;
      if (saved && saved.levelId === level.id) {
        setFoundTargets(saved.foundTargets);
        setFoundExtras(saved.foundExtras);
        setRevealedCells(saved.revealedCells);
        setHintsUsed(saved.hintsUsed);
        setMistakes(saved.mistakes);
      } else {
        setFoundTargets([]);
        setFoundExtras([]);
        setRevealedCells({});
        setHintsUsed(0);
        setMistakes(0);
      }

      if (level.levelNumber > 0) {
        persistProgress({
          ...progressRef.current,
          lastPlayedChapterId: level.chapterId,
          lastPlayedLevelNumber: level.levelNumber,
        });
      }
      setView('play');
    },
    [persistProgress],
  );

  // Auto-save active session on word/hint changes
  useEffect(() => {
    if (view !== 'play' || !activeLevel || levelCompletedRef.current) return;
    const next: VazhehProgressState = {
      ...progressRef.current,
      activeSession: {
        levelId: activeLevel.id,
        foundTargets,
        foundExtras,
        revealedCells,
        hintsUsed,
        mistakes,
        elapsedSec: 0,
      },
    };
    saveVazhehProgress(accountId, next);
  }, [view, activeLevel, foundTargets, foundExtras, revealedCells, hintsUsed, mistakes, accountId]);

  // Optional timed-challenge countdown timer
  useEffect(() => {
    if (view !== 'play' || timeLeft === null || timedFailed || completeModal) return;
    if (timeLeft <= 0) {
      setTimedFailed(true);
      vazhehAudio.playWrongWord();
      return;
    }
    const t = window.setTimeout(() => setTimeLeft((s) => (s !== null ? s - 1 : null)), 1000);
    return () => window.clearTimeout(t);
  }, [view, timeLeft, timedFailed, completeModal]);

  const finishLevel = useCallback(
    (level: VazhehLevelSpec, extrasFoundList: string[], hintsCnt: number, mistakesCnt: number) => {
      if (levelCompletedRef.current) return;
      levelCompletedRef.current = true;
      const prevState = progressRef.current;

      const { score, stars } = computeVazhehLevelScore({
        wordCount: level.targetWords.length,
        extraWordsCount: extrasFoundList.length,
        difficulty: level.difficulty,
        hintsUsed: hintsCnt,
        mistakes: mistakesCnt,
        timedRemainingSec: timeLeft ?? undefined,
      });

      const isDaily = level.id.startsWith('daily-');
      const isTimed = level.id.startsWith('timed-');
      const isStandard = level.levelNumber > 0;
      const prevRec = isStandard ? prevState.completedLevels[level.id] : undefined;
      const isFirstClear = isStandard && !prevRec;

      const nextCompleted = { ...prevState.completedLevels };
      if (isStandard) {
        nextCompleted[level.id] = {
          stars: prevRec ? (Math.max(prevRec.stars, stars) as 1 | 2 | 3) : stars,
          bestScore: prevRec ? Math.max(prevRec.bestScore, score) : score,
          completedAt: new Date().toISOString(),
        };
      }

      const nextMilestones = [...prevState.claimedMilestones];
      let milestoneBonus = 0;
      if (level.isMilestone && level.milestoneChestCoins && !nextMilestones.includes(level.id)) {
        nextMilestones.push(level.id);
        milestoneBonus = level.milestoneChestCoins;
      }

      const nextDailyDays = [...prevState.dailyCompletedDays];
      let nextDailyStreak = prevState.dailyStreak;
      if (isDaily && !nextDailyDays.includes(todayKey)) {
        nextDailyDays.push(todayKey);
        nextDailyStreak += 1;
      }

      const baseCoins = isFirstClear || !isStandard ? level.rewardCoins : Math.round(level.rewardCoins * 0.45);
      const baseXp = isFirstClear || !isStandard ? level.rewardXp : Math.round(level.rewardXp * 0.4);
      const extraBonusCoins = Math.min(extrasFoundList.length, 15) * 4;
      const totalCoins = baseCoins + milestoneBonus + extraBonusCoins;

      const prevUnlocked = new Set(computeUnlockedChapters(prevState));
      const updatedState: VazhehProgressState = {
        ...prevState,
        totalScore: prevState.totalScore + (prevRec ? Math.max(0, score - prevRec.bestScore) : score),
        totalWordsFound: prevState.totalWordsFound + level.targetWords.length,
        totalExtraWordsFound: prevState.totalExtraWordsFound + extrasFoundList.length,
        completedLevels: nextCompleted,
        claimedMilestones: nextMilestones,
        dailyCompletedDays: nextDailyDays.slice(-60),
        dailyStreak: nextDailyStreak,
        timedWins: isTimed ? prevState.timedWins + 1 : prevState.timedWins,
        perfectLevels: hintsCnt === 0 && mistakesCnt === 0 ? prevState.perfectLevels + 1 : prevState.perfectLevels,
        lastPlayedChapterId: isStandard ? level.chapterId : prevState.lastPlayedChapterId,
        lastPlayedLevelNumber: isStandard
          ? Math.min(level.levelNumber + 1, VAZHEH_CHAPTER_MAP[level.chapterId].levelCount)
          : prevState.lastPlayedLevelNumber,
        activeSession: null,
      };
      const newUnlocked = computeUnlockedChapters(updatedState);
      updatedState.unlockedChapters = newUnlocked;

      const newlyUnlockedId = newUnlocked.find((id) => !prevUnlocked.has(id)) ?? null;
      const unlockedChapterTitle = newlyUnlockedId
        ? VAZHEH_CHAPTER_MAP[newlyUnlockedId].title
        : null;

      // Check chapter completion bonus
      const chapterJustCompleted =
        isStandard &&
        isChapterCompleted(updatedState, level.chapterId) &&
        !updatedState.claimedChapterRewards.includes(level.chapterId);

      if (chapterJustCompleted) {
        const ch = VAZHEH_CHAPTER_MAP[level.chapterId];
        updatedState.claimedChapterRewards = [
          ...updatedState.claimedChapterRewards,
          level.chapterId,
        ];
        onEarnReward(totalCoins + ch.chapterRewardCoins, baseXp + ch.chapterRewardXp);
        vazhehAudio.playChapterComplete();
        const nextIdx = VAZHEH_CHAPTERS.findIndex((c) => c.id === ch.id) + 1;
        setChapterCelebration({
          chapterId: ch.id,
          rewardCoins: ch.chapterRewardCoins,
          rewardXp: ch.chapterRewardXp,
          nextTitle: VAZHEH_CHAPTERS[nextIdx]?.title ?? null,
        });
      } else {
        onEarnReward(totalCoins, baseXp);
        vazhehAudio.playLevelComplete();
      }

      persistProgress(updatedState, true);

      setCompleteModal({
        level,
        score,
        stars,
        coinsEarned: totalCoins,
        xpEarned: baseXp,
        milestoneBonus,
        extraBonusCoins,
        extraCount: extrasFoundList.length,
        chapterJustCompleted,
        unlockedChapterTitle,
      });
    },
    [onEarnReward, persistProgress, timeLeft, todayKey],
  );

  // Word submission handler (validates normalization, Arabic variants, repeats, targets, extras)
  const handleWordSubmit = useCallback(
    (rawWord: string) => {
      if (!activeLevel || timedFailed || completeModal) return;
      const key = normalizePersianKey(rawWord);
      if (key.length < 2) return;

      // Guard strictly against spoofed words outside current wheel letters
      if (!canFormWordFromLetters(key, activeLevel.letters)) {
        vazhehAudio.playWrongWord();
        flashFeedback('wrong');
        setMistakes((m) => m + 1);
        setStreak(0);
        return;
      }

      const targetMap = new Map(
        activeLevel.targetWords.map((w) => [normalizePersianKey(w), w]),
      );

      if (targetMap.has(key)) {
        if (foundTargets.includes(key)) {
          flashFeedback('already');
          showToast('این کلمه قبلاً پیدا شده است.');
          return;
        }
        const nextFound = [...foundTargets, key];
        setFoundTargets(nextFound);
        setLastFoundWordKey(key);
        setHighlightedWordKey(null);
        const nextStreak = streak + 1;
        setStreak(nextStreak);
        vazhehAudio.playWordFound(nextStreak);
        flashFeedback('correct');
        window.setTimeout(() => setLastFoundWordKey(null), 500);

        if (nextFound.length >= activeLevel.targetWords.length) {
          window.setTimeout(() => {
            finishLevel(activeLevel, foundExtras, hintsUsed, mistakes);
          }, 520);
        }
        return;
      }

      // Check bonus/extra word against precomputed list OR live dictionary
      const bonusSet = new Set(activeLevel.bonusWords.map((w) => normalizePersianKey(w)));
      const dictDisplay = lookupVazhehWord(key);
      if (bonusSet.has(key) || dictDisplay) {
        if (foundExtras.includes(key)) {
          flashFeedback('already');
          showToast('این کلمه اضافی قبلاً ثبت شده است.');
          return;
        }
        const nextExtras = [...foundExtras, key];
        setFoundExtras(nextExtras);
        vazhehAudio.playExtraWord();
        flashFeedback('extra');
        showToast(`کلمه اضافی «${dictDisplay ?? rawWord}» پیدا شد! (+۴ سکه جایزه)`);
        return;
      }

      // Invalid Persian word
      vazhehAudio.playWrongWord();
      flashFeedback('wrong');
      setMistakes((m) => m + 1);
      setStreak(0);
    },
    [
      activeLevel,
      timedFailed,
      completeModal,
      foundTargets,
      foundExtras,
      streak,
      hintsUsed,
      mistakes,
      flashFeedback,
      showToast,
      finishLevel,
    ],
  );

  // 3-Tier Hint System (balanced, affordable, never pay-to-win)
  const handleUseHint = (type: VazhehHintType) => {
    if (!activeLevel || completeModal || timedFailed) return;
    const cost = VAZHEH_HINT_COSTS[type];
    const unfound = activeLevel.targetWords
      .map((w) => ({ display: w, key: normalizePersianKey(w), len: splitWordCells(w).length }))
      .filter((t) => !foundTargets.includes(t.key));
    if (unfound.length === 0) return;

    if (!isOwnerVerified && coins < cost) {
      showToast(`برای این راهنمایی به ${toFa(cost)} سکه نیاز داری. با کلمات اضافی سکه بگیر!`);
      vazhehAudio.playWrongWord();
      return;
    }

    if (type === 'word_start') {
      const target = unfound[0];
      const existing = revealedCells[target.key] ?? [];
      if (!isOwnerVerified && !onSpendCoins(cost)) return;
      setHighlightedWordKey(target.key);
      if (!existing.includes(0)) {
        setRevealedCells((prev) => ({
          ...prev,
          [target.key]: [...(prev[target.key] ?? []), 0],
        }));
      }
      setHintsUsed((h) => h + 1);
      vazhehAudio.playHint();
      showToast(`محل کلمه ${toFa(target.len)} حرفی با حرف اول مشخص شد.`);
      return;
    }

    if (type === 'letter') {
      // Pick first unrevealed cell inside any unfound word
      for (const target of unfound) {
        const already = new Set(revealedCells[target.key] ?? []);
        const hiddenIdx = Array.from({ length: target.len }, (_, i) => i).filter(
          (i) => !already.has(i),
        );
        if (hiddenIdx.length > 0) {
          if (!isOwnerVerified && !onSpendCoins(cost)) return;
          const pick = hiddenIdx[0];
          setRevealedCells((prev) => ({
            ...prev,
            [target.key]: [...(prev[target.key] ?? []), pick],
          }));
          setHintsUsed((h) => h + 1);
          vazhehAudio.playHint();
          showToast('یک حرف مخفی آشکار شد!');
          return;
        }
      }
      showToast('تمام حروف این مرحله قبلاً نشان داده شده‌اند.');
      return;
    }

    // Special reveal: reveals up to 2–3 letters of a random unfound word
    const target = unfound[unfound.length - 1];
    const already = new Set(revealedCells[target.key] ?? []);
    const hiddenIdx = Array.from({ length: target.len }, (_, i) => i).filter(
      (i) => !already.has(i),
    );
    const toReveal = hiddenIdx.slice(0, Math.min(3, Math.max(1, target.len - 1)));
    if (toReveal.length === 0) {
      showToast('این کلمه دیگر حرف مخفی ندارد.');
      return;
    }
    if (!isOwnerVerified && !onSpendCoins(cost)) return;
    setRevealedCells((prev) => ({
      ...prev,
      [target.key]: [...(prev[target.key] ?? []), ...toReveal],
    }));
    setHighlightedWordKey(target.key);
    setHintsUsed((h) => h + 1);
    vazhehAudio.playHint();
    showToast(`راهنمایی ویژه: ${toFa(toReveal.length)} حرف یک کلمه آشکار شد!`);
  };

  const SKIP_STAGE_COST = 80;

  const handleConfirmSkipStage = () => {
    if (!activeLevel || completeModal || timedFailed || levelCompletedRef.current) {
      setShowSkipConfirm(false);
      return;
    }
    if (!isOwnerVerified && coins < SKIP_STAGE_COST) {
      setShowSkipConfirm(false);
      showToast(`برای رد مرحله به ${toFa(SKIP_STAGE_COST)} سکه نیاز داری.`);
      vazhehAudio.playWrongWord();
      return;
    }
    if (!isOwnerVerified && !onSpendCoins(SKIP_STAGE_COST)) {
      setShowSkipConfirm(false);
      return;
    }
    setShowSkipConfirm(false);
    const prevState = progressRef.current;
    const isStandard = activeLevel.levelNumber > 0;
    if (isStandard) {
      const prevRec = prevState.completedLevels[activeLevel.id];
      const nextCompleted = {
        ...prevState.completedLevels,
        [activeLevel.id]: {
          stars: prevRec ? prevRec.stars : (1 as 1 | 2 | 3),
          bestScore: prevRec ? prevRec.bestScore : 0,
          completedAt: new Date().toISOString(),
        },
      };
      const chMax = VAZHEH_CHAPTER_MAP[activeLevel.chapterId].levelCount;
      const nextNum = Math.min(activeLevel.levelNumber + 1, chMax);
      const updatedState: VazhehProgressState = {
        ...prevState,
        completedLevels: nextCompleted,
        lastPlayedChapterId: activeLevel.chapterId,
        lastPlayedLevelNumber: nextNum,
        activeSession: null,
      };
      persistProgress(updatedState, true);
      vazhehAudio.playHint();
      const nextLvl = getVazhehLevel(activeLevel.chapterId, activeLevel.levelNumber + 1);
      if (nextLvl) {
        showToast('مرحله رد شد! وارد مرحله بعد شدی.');
        startLevel(nextLvl);
      } else {
        showToast('مرحله رد شد! به نقشه فصل برگشتی.');
        setView('map');
      }
    } else {
      vazhehAudio.playHint();
      if (activeLevel.id.startsWith('timed-')) {
        startLevel(buildTimedVazhehLevel(Date.now()));
      } else {
        setView('entry');
      }
      showToast('مرحله رد شد.');
    }
  };

  const handleClaimAchievement = (achId: string, rCoins: number, rXp: number) => {
    if (vzProgress.claimedAchievements.includes(achId)) return;
    const next: VazhehProgressState = {
      ...vzProgress,
      claimedAchievements: [...vzProgress.claimedAchievements, achId],
    };
    persistProgress(next, true);
    onEarnReward(rCoins, rXp);
    vazhehAudio.playLevelComplete();
    showToast(`نشان دریافت شد! +${toFa(rCoins)} سکه`);
  };

  const handleResumeLast = () => {
    const chId = isChapterUnlocked(vzProgress, vzProgress.lastPlayedChapterId)
      ? vzProgress.lastPlayedChapterId
      : 'garden';
    const cp = getChapterProgress(vzProgress, chId);
    const lvl = getVazhehLevel(chId, cp.nextPlayableLevel) ?? getChapterLevels(chId)[0];
    if (lvl) startLevel(lvl);
  };

  const toggleSoundQuick = () => {
    onUpdateSettings({ ...settings, sfxEnabled: !settings.sfxEnabled });
  };

  const toggleMusicQuick = () => {
    onUpdateSettings({ ...settings, musicEnabled: !settings.musicEnabled });
  };

  const goBackHeader = () => {
    if (view === 'play') {
      setView(activeLevel && activeLevel.levelNumber > 0 ? 'map' : 'entry');
    } else if (view === 'map') {
      setView('chapters');
    } else if (view === 'entry') {
      onExit();
    } else {
      setView('entry');
    }
  };

  return (
    <div
      className="relative min-h-dvh w-full overflow-x-hidden flex flex-col"
      style={{ color: activeTheme.textPrimary }}
      dir="rtl"
    >
      <VazhehChapterBackdrop theme={activeTheme} showParticles />

      {/* Foreground Content */}
      <div className="relative z-10 flex min-h-dvh w-full flex-col">
        {/* Compact Top Bar */}
        <header className="w-full shrink-0 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2">
          <div className="mx-auto flex max-w-lg items-center justify-between gap-2">
            <button
              type="button"
              onClick={goBackHeader}
              aria-label="بازگشت"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border backdrop-blur-md active:scale-95 transition-transform"
              style={{
                backgroundColor: activeTheme.surfaceRgba,
                borderColor: activeTheme.borderRgba,
                color: activeTheme.textPrimary,
              }}
            >
              <ArrowRight className="h-5 w-5" />
            </button>

            <div className="min-w-0 flex-1 text-center">
              <div
                className="truncate text-sm sm:text-base font-black drop-shadow"
                style={{ color: activeTheme.accentLightHex }}
              >
                {view === 'play' && activeLevel
                  ? activeLevel.levelNumber > 0
                    ? `${activeTheme.title} · مرحله ${toFa(activeLevel.levelNumber)}`
                    : activeLevel.title
                  : view === 'map'
                    ? `نقشه ${activeTheme.title}`
                    : view === 'chapters'
                      ? 'فصل‌های واژه‌چین'
                      : view === 'leaderboard'
                        ? 'جدول برترین‌های واژه‌چین'
                        : view === 'achievements'
                          ? 'نشان‌ها و دستاوردها'
                          : view === 'stats'
                            ? 'آمار و پیشرفت من'
                            : view === 'events'
                              ? 'رویدادهای مناسبتی'
                              : 'واژه‌چین'}
              </div>
              {view === 'play' && activeLevel && timeLeft !== null && (
                <div
                  className={`inline-flex items-center gap-1 text-xs font-black tabular-nums ${
                    timeLeft <= 15 ? 'text-rose-300 animate-pulse' : 'text-amber-200'
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" />
                  <span>{toFa(timeLeft)} ثانیه</span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <div
                className="flex h-10 items-center gap-1 rounded-2xl border px-2.5 text-xs font-black backdrop-blur-md tabular-nums"
                style={{
                  backgroundColor: activeTheme.surfaceRgba,
                  borderColor: activeTheme.borderRgba,
                  color: activeTheme.accentLightHex,
                }}
              >
                <Coins className="h-4 w-4 shrink-0" />
                <span>{isOwnerVerified ? '∞' : formatFaNumber(coins)}</span>
              </div>
              <button
                type="button"
                onClick={toggleMusicQuick}
                aria-label={settings.musicEnabled ? 'قطع موسیقی' : 'پخش موسیقی'}
                className="flex h-10 w-10 items-center justify-center rounded-2xl border backdrop-blur-md active:scale-95"
                style={{
                  backgroundColor: activeTheme.surfaceRgba,
                  borderColor: activeTheme.borderRgba,
                  color: settings.musicEnabled ? activeTheme.accentLightHex : 'rgba(255,255,255,0.5)',
                }}
              >
                <Music className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={toggleSoundQuick}
                aria-label={settings.sfxEnabled ? 'قطع افکت صوتی' : 'پخش افکت صوتی'}
                className="flex h-10 w-10 items-center justify-center rounded-2xl border backdrop-blur-md active:scale-95"
                style={{
                  backgroundColor: activeTheme.surfaceRgba,
                  borderColor: activeTheme.borderRgba,
                  color: settings.sfxEnabled ? activeTheme.accentLightHex : 'rgba(255,255,255,0.5)',
                }}
              >
                {settings.sfxEnabled ? (
                  <Volume2 className="h-4 w-4" />
                ) : (
                  <VolumeX className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>
        </header>

        {/* Floating Toast */}
        {toast && (
          <div className="pointer-events-none fixed top-20 inset-x-0 z-50 flex justify-center px-4">
            <div
              className="rounded-2xl border px-4 py-2 text-xs sm:text-sm font-black shadow-2xl backdrop-blur-md vz-pop"
              style={{
                backgroundColor: activeTheme.surfaceRgba,
                borderColor: activeTheme.accentLightHex,
                color: activeTheme.textPrimary,
              }}
            >
              {toast}
            </div>
          </div>
        )}

        {/* ==================== ENTRY SCREEN ==================== */}
        {view === 'entry' && (
          <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-between px-4 pb-8 pt-2 gap-5">
            <section className="flex flex-col items-center text-center pt-2">
              <div className="mb-3 drop-shadow-[0_14px_24px_rgba(0,0,0,0.55)]">
                <VazhehIcon className="h-24 w-24 sm:h-28 sm:w-28" />
              </div>
              <h1
                className="text-4xl sm:text-5xl font-black tracking-tight drop-shadow-[0_4px_14px_rgba(0,0,0,0.6)]"
                style={{ color: activeTheme.accentLightHex }}
              >
                واژه‌چین
              </h1>
              <p
                className="mt-1.5 text-sm sm:text-base font-bold max-w-xs"
                style={{ color: activeTheme.textPrimary }}
              >
                حروف فارسی را به هم وصل کن و در ۸ دنیای رنگارنگ سفر کن
              </p>

              {/* Quiet unboxed summary stats */}
              <div
                className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs font-extrabold tabular-nums"
                style={{ color: activeTheme.textMuted }}
              >
                <span>{toFa(globalStats.levelsCompleted)} مرحله تکمیل‌شده</span>
                <span aria-hidden="true">·</span>
                <span>{toFa(globalStats.totalStars)} ستاره</span>
                <span aria-hidden="true">·</span>
                <span>{toFa(vzProgress.totalWordsFound)} کلمه</span>
                <span aria-hidden="true">·</span>
                <span>
                  {accountId === 'guest'
                    ? 'حالت آفلاین'
                    : syncBadge === 'synced'
                      ? 'ذخیره ابری'
                      : syncBadge === 'syncing'
                        ? 'در حال ذخیره...'
                        : 'آفلاین'}
                </span>
              </div>
            </section>

            {/* Primary Actions */}
            <section className="flex flex-col gap-3">
              <button
                type="button"
                onClick={handleResumeLast}
                className="flex min-h-[60px] w-full items-center justify-center gap-2.5 rounded-3xl border-2 border-white/75 px-6 text-lg sm:text-xl font-black text-slate-950 shadow-2xl active:translate-y-0.5 transition-transform"
                style={{
                  background: `linear-gradient(135deg, ${activeTheme.accentLightHex}, ${activeTheme.accentHex})`,
                  boxShadow: `0 6px 0 rgba(0,0,0,0.4), 0 14px 28px -10px ${activeTheme.mapPathGlow}`,
                }}
              >
                <Play className="h-6 w-6 fill-slate-950" />
                <span>
                  {globalStats.levelsCompleted > 0
                    ? `ادامه بازی (${activeTheme.title})`
                    : 'شروع ماجراجویی'}
                </span>
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setView('chapters')}
                  className="flex min-h-[54px] items-center justify-center gap-2 rounded-2xl border px-3 text-sm font-black backdrop-blur-md active:scale-[0.98] transition-transform"
                  style={{
                    backgroundColor: activeTheme.surfaceRgba,
                    borderColor: activeTheme.borderRgba,
                    color: activeTheme.textPrimary,
                  }}
                >
                  <MapIcon className="h-5 w-5 shrink-0" style={{ color: activeTheme.accentLightHex }} />
                  <span className="truncate">فصل‌ها و نقشه</span>
                </button>

                <button
                  type="button"
                  onClick={() => startLevel(buildDailyVazhehLevel(todayKey))}
                  className="flex min-h-[54px] items-center justify-center gap-2 rounded-2xl border px-3 text-sm font-black backdrop-blur-md active:scale-[0.98] transition-transform"
                  style={{
                    backgroundColor: activeTheme.surfaceRgba,
                    borderColor: activeTheme.borderRgba,
                    color: activeTheme.textPrimary,
                  }}
                >
                  <Calendar className="h-5 w-5 shrink-0" style={{ color: activeTheme.accentLightHex }} />
                  <span className="truncate">
                    {isDailyDone ? 'روزانه (تکمیل)' : 'چالش روزانه'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => startLevel(buildTimedVazhehLevel(Date.now()))}
                  className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border px-3 text-sm font-black backdrop-blur-md active:scale-[0.98] transition-transform"
                  style={{
                    backgroundColor: activeTheme.surfaceRgba,
                    borderColor: activeTheme.borderRgba,
                    color: activeTheme.textPrimary,
                  }}
                >
                  <Timer className="h-5 w-5 shrink-0 text-amber-300" />
                  <span className="truncate">چالش سرعتی</span>
                </button>

                <button
                  type="button"
                  onClick={() => setView('events')}
                  className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border px-3 text-sm font-black backdrop-blur-md active:scale-[0.98] transition-transform"
                  style={{
                    backgroundColor: activeTheme.surfaceRgba,
                    borderColor: activeTheme.borderRgba,
                    color: activeTheme.textPrimary,
                  }}
                >
                  <Sparkles className="h-5 w-5 shrink-0 text-pink-300" />
                  <span className="truncate">رویدادهای ویژه</span>
                </button>
              </div>

              {/* Secondary Utility Row */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setView('leaderboard')}
                  className="flex min-h-[50px] flex-col items-center justify-center gap-1 rounded-2xl border px-2 py-2 text-xs font-extrabold backdrop-blur-md active:scale-[0.97]"
                  style={{
                    backgroundColor: activeTheme.surfaceRgba,
                    borderColor: activeTheme.borderRgba,
                  }}
                >
                  <Trophy className="h-4 w-4 text-amber-300" />
                  <span>رکوردها</span>
                </button>
                <button
                  type="button"
                  onClick={() => setView('achievements')}
                  className="relative flex min-h-[50px] flex-col items-center justify-center gap-1 rounded-2xl border px-2 py-2 text-xs font-extrabold backdrop-blur-md active:scale-[0.97]"
                  style={{
                    backgroundColor: activeTheme.surfaceRgba,
                    borderColor: activeTheme.borderRgba,
                  }}
                >
                  <Award className="h-4 w-4 text-emerald-300" />
                  <span>نشان‌ها</span>
                  {hasClaimableAch && (
                    <span className="absolute top-1.5 left-2 h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-white" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setView('stats')}
                  className="flex min-h-[50px] flex-col items-center justify-center gap-1 rounded-2xl border px-2 py-2 text-xs font-extrabold backdrop-blur-md active:scale-[0.97]"
                  style={{
                    backgroundColor: activeTheme.surfaceRgba,
                    borderColor: activeTheme.borderRgba,
                  }}
                >
                  <BarChart3 className="h-4 w-4 text-cyan-300" />
                  <span>آمار من</span>
                </button>
              </div>
            </section>

            {/* Quick Chapter Atmosphere Preview Switcher */}
            <section className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs font-bold px-1">
                <span style={{ color: activeTheme.textMuted }}>دنیای فعال: {activeTheme.title}</span>
                <button
                  type="button"
                  onClick={() => setView('chapters')}
                  className="underline decoration-dotted"
                  style={{ color: activeTheme.accentLightHex }}
                >
                  مشاهده همه ۸ فصل
                </button>
              </div>
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {VAZHEH_CHAPTERS.map((ch) => {
                  const unlocked = isChapterUnlocked(vzProgress, ch.id);
                  const selected = ch.id === activeChapterId;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => setActiveChapterId(ch.id)}
                      className={`shrink-0 rounded-2xl border px-3 py-2 text-xs font-black transition-all whitespace-nowrap flex items-center gap-1.5 ${
                        selected ? 'scale-105 shadow-lg' : 'opacity-80'
                      }`}
                      style={{
                        background: selected ? ch.nodeActiveBg : ch.surfaceRgba,
                        borderColor: selected ? '#fff' : ch.borderRgba,
                        color: selected ? '#1e1b2e' : ch.textPrimary,
                      }}
                    >
                      {!unlocked && <Lock className="h-3 w-3 opacity-80" />}
                      <span>{ch.title}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          </main>
        )}

        {/* ==================== CHAPTERS SELECTOR ==================== */}
        {view === 'chapters' && (
          <main className="mx-auto w-full max-w-2xl flex-1 px-4 pb-10 space-y-3.5">
            {VAZHEH_CHAPTERS.map((ch) => {
              const unlocked = isChapterUnlocked(vzProgress, ch.id);
              const cp = getChapterProgress(vzProgress, ch.id);
              const pct = Math.round((cp.completedCount / cp.totalLevels) * 100);
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => {
                    if (!unlocked) {
                      showToast(
                        `برای بازکردن ${ch.title}: ${toFa(ch.unlockPrevChapterLevels)} مرحله از فصل قبل یا ${toFa(ch.unlockStarsRequired)} ستاره لازم است.`,
                      );
                      return;
                    }
                    setActiveChapterId(ch.id);
                    setView('map');
                  }}
                  className="group relative flex w-full flex-col overflow-hidden rounded-3xl border-2 text-right shadow-xl active:scale-[0.99] transition-transform"
                  style={{
                    background: ch.fallbackGradient,
                    borderColor: unlocked ? ch.borderRgba : 'rgba(255,255,255,0.22)',
                    minHeight: '132px',
                  }}
                >
                  {ch.bgImage && (
                    <img
                      src={ch.bgImage}
                      alt={ch.title}
                      referrerPolicy="no-referrer"
                      className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55 transition-transform duration-300 group-hover:scale-105"
                    />
                  )}
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(90deg, rgba(0,0,0,0.75) 0%, rgba(0,0,0,0.5) 55%, rgba(0,0,0,0.7) 100%)',
                    }}
                  />
                  <div className="relative z-10 flex w-full flex-1 flex-col justify-between p-4 gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-bold" style={{ color: ch.accentLightHex }}>
                          فصل {toFa(ch.order)} · {ch.badgeText}
                        </div>
                        <h2 className="text-xl font-black text-white">{ch.title}</h2>
                        <p className="text-xs font-medium text-white/85 mt-0.5 leading-snug">
                          {ch.description}
                        </p>
                      </div>
                      <span
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/40"
                        style={{
                          background: unlocked ? ch.nodeActiveBg : 'rgba(0,0,0,0.5)',
                          color: unlocked ? '#1e1b2e' : '#ffffff',
                        }}
                      >
                        {unlocked ? (
                          cp.completedCount >= cp.totalLevels ? (
                            <Crown className="h-6 w-6" />
                          ) : (
                            <Compass className="h-6 w-6" />
                          )
                        ) : (
                          <Lock className="h-5 w-5" />
                        )}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-black/40">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${unlocked ? pct : 0}%`,
                            backgroundColor: ch.accentLightHex,
                          }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] font-extrabold text-white/90 tabular-nums">
                        {unlocked ? (
                          <>
                            <span>
                              {toFa(cp.completedCount)} از {toFa(cp.totalLevels)} مرحله
                            </span>
                            <span className="inline-flex items-center gap-1 text-amber-200">
                              <Star className="h-3.5 w-3.5 fill-amber-300 text-amber-300" />
                              {toFa(cp.starsEarned)} / {toFa(cp.maxStars)}
                            </span>
                          </>
                        ) : (
                          <span>
                            نیاز به {toFa(ch.unlockPrevChapterLevels)} مرحله فصل قبل یا{' '}
                            {toFa(ch.unlockStarsRequired)} ستاره
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </main>
        )}

        {/* ==================== CHAPTER MAP (30 LEVELS) ==================== */}
        {view === 'map' && (
          <main className="mx-auto w-full max-w-lg flex-1 px-4">
            <div
              className="mb-3 rounded-3xl border px-4 py-3 backdrop-blur-md flex items-center justify-between gap-2"
              style={{
                backgroundColor: activeTheme.surfaceRgba,
                borderColor: activeTheme.borderRgba,
              }}
            >
              <div>
                <div className="text-sm font-black" style={{ color: activeTheme.accentLightHex }}>
                  {activeTheme.title}
                </div>
                <div className="text-xs font-medium" style={{ color: activeTheme.textMuted }}>
                  {activeTheme.subtitle} · {toFa(getChapterProgress(vzProgress, activeChapterId).completedCount)} از ۳۰ مرحله
                </div>
              </div>
              <div className="flex items-center gap-1 text-sm font-black text-amber-200 tabular-nums">
                <Star className="h-4 w-4 fill-amber-300 text-amber-300" />
                <span>{toFa(getChapterProgress(vzProgress, activeChapterId).starsEarned)}</span>
              </div>
            </div>

            <VazhehChapterMap
              theme={activeTheme}
              levels={getChapterLevels(activeChapterId)}
              progress={vzProgress}
              onSelectLevel={(lvl) => startLevel(lvl)}
            />
          </main>
        )}

        {/* ==================== ACTIVE PLAY SCREEN ==================== */}
        {view === 'play' && activeLevel && (
          <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-between px-3 pb-[max(1rem,env(safe-area-inset-bottom))] gap-2">
            {/* Word Slots Board */}
            <div className="flex-1 flex flex-col justify-center">
              <VazhehWordBoard
                targetWords={activeLevel.targetWords}
                foundTargets={foundTargets}
                revealedCells={revealedCells}
                highlightedWordKey={highlightedWordKey}
                lastFoundWordKey={lastFoundWordKey}
                foundExtrasCount={foundExtras.length}
                totalExtrasAvailable={activeLevel.bonusWords.length}
                theme={activeTheme}
                onOpenExtras={() => setShowExtrasModal(true)}
              />
            </div>

            {/* 3-Tier Hint Action Bar + Skip Stage */}
            <div className="grid grid-cols-4 gap-1.5 px-1">
              <button
                type="button"
                onClick={() => handleUseHint('letter')}
                className="flex min-h-[46px] flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 rounded-2xl border px-1.5 text-[10px] sm:text-xs font-black backdrop-blur-md active:scale-95 transition-transform"
                style={{
                  backgroundColor: activeTheme.surfaceRgba,
                  borderColor: activeTheme.borderRgba,
                  color: activeTheme.textPrimary,
                }}
              >
                <Lightbulb className="h-4 w-4 shrink-0 text-amber-300" />
                <span className="truncate">حرف ({toFa(VAZHEH_HINT_COSTS.letter)})</span>
              </button>

              <button
                type="button"
                onClick={() => handleUseHint('word_start')}
                className="flex min-h-[46px] flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 rounded-2xl border px-1.5 text-[10px] sm:text-xs font-black backdrop-blur-md active:scale-95 transition-transform"
                style={{
                  backgroundColor: activeTheme.surfaceRgba,
                  borderColor: activeTheme.borderRgba,
                  color: activeTheme.textPrimary,
                }}
              >
                <Target className="h-4 w-4 shrink-0 text-cyan-300" />
                <span className="truncate">محل ({toFa(VAZHEH_HINT_COSTS.word_start)})</span>
              </button>

              <button
                type="button"
                onClick={() => handleUseHint('special_reveal')}
                className="flex min-h-[46px] flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 rounded-2xl border px-1.5 text-[10px] sm:text-xs font-black backdrop-blur-md active:scale-95 transition-transform"
                style={{
                  backgroundColor: activeTheme.surfaceRgba,
                  borderColor: activeTheme.borderRgba,
                  color: activeTheme.textPrimary,
                }}
              >
                <Wand2 className="h-4 w-4 shrink-0 text-fuchsia-300" />
                <span className="truncate">ویژه ({toFa(VAZHEH_HINT_COSTS.special_reveal)})</span>
              </button>

              <button
                type="button"
                onClick={() => setShowSkipConfirm(true)}
                className="flex min-h-[46px] flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 rounded-2xl border px-1.5 text-[10px] sm:text-xs font-black backdrop-blur-md active:scale-95 transition-transform"
                style={{
                  backgroundColor: activeTheme.surfaceRgba,
                  borderColor: '#fbbf24',
                  color: activeTheme.accentLightHex,
                }}
              >
                <FastForward className="h-4 w-4 shrink-0 text-amber-300" />
                <span className="truncate">رد ({isOwnerVerified ? 'رایگان' : toFa(SKIP_STAGE_COST)})</span>
              </button>
            </div>

            {/* Interactive Circular Swipe Wheel */}
            <div className="pt-1 pb-1">
              <VazhehLetterWheel
                letters={wheelLetters}
                theme={activeTheme}
                feedback={feedback}
                disabled={timedFailed || Boolean(completeModal)}
                onWordSubmit={handleWordSubmit}
                onShuffle={() => setWheelLetters((prev) => shuffleLetters(prev))}
              />
            </div>
          </main>
        )}

        {/* ==================== SEASONAL EVENTS ==================== */}
        {view === 'events' && (
          <main className="mx-auto w-full max-w-lg flex-1 px-4 pb-10 space-y-3">
            <p className="text-xs sm:text-sm font-medium text-center mb-2" style={{ color: activeTheme.textMuted }}>
              رویدادهای فصلی با تم اختصاصی و پاداش ویژه
            </p>
            {VAZHEH_EVENTS.map((ev) => {
              const ch = VAZHEH_CHAPTER_MAP[ev.chapterId];
              return (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => startLevel(buildEventLevel(ev))}
                  className="flex w-full items-center justify-between gap-3 rounded-3xl border-2 p-4 text-right backdrop-blur-md shadow-xl active:scale-[0.99]"
                  style={{
                    backgroundColor: ch.surfaceRgba,
                    borderColor: ev.accentHex,
                  }}
                >
                  <div>
                    <div className="text-[11px] font-bold" style={{ color: ev.accentHex }}>
                      {ev.badge} · ضریب جایزه {toFa(ev.bonusMultiplier)}×
                    </div>
                    <h3 className="text-lg font-black text-white">{ev.title}</h3>
                    <p className="text-xs text-white/85 mt-0.5">{ev.subtitle}</p>
                  </div>
                  <span
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-slate-950 font-black"
                    style={{ backgroundColor: ev.accentHex }}
                  >
                    <Play className="h-5 w-5 fill-slate-950" />
                  </span>
                </button>
              );
            })}
          </main>
        )}

        {/* ==================== LEADERBOARD ==================== */}
        {view === 'leaderboard' && (
          <main className="mx-auto w-full max-w-lg flex-1 px-4 pb-10 space-y-3">
            <div
              className="rounded-3xl border p-4 backdrop-blur-md space-y-2.5"
              style={{
                backgroundColor: activeTheme.surfaceRgba,
                borderColor: activeTheme.borderRgba,
              }}
            >
              {lbLoading ? (
                <p className="py-8 text-center text-sm font-bold text-white/80">
                  در حال دریافت رتبه‌بندی...
                </p>
              ) : lbRows.length === 0 ? (
                <p className="py-8 text-center text-sm font-bold text-white/80">
                  هنوز رکوردی ثبت نشده است. اولین نفر باش!
                </p>
              ) : (
                lbRows.map((row, idx) => {
                  const isMe = row.ownerId === accountId;
                  return (
                    <div
                      key={row.ownerId}
                      className={`flex items-center justify-between gap-3 rounded-2xl border px-3 py-2.5 ${
                        isMe ? 'ring-2 ring-amber-300' : ''
                      }`}
                      style={{
                        backgroundColor: isMe
                          ? 'rgba(251,191,36,0.18)'
                          : 'rgba(255,255,255,0.08)',
                        borderColor: activeTheme.borderRgba,
                      }}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-black tabular-nums"
                          style={{
                            backgroundColor:
                              idx === 0
                                ? '#fbbf24'
                                : idx === 1
                                  ? '#cbd5e1'
                                  : idx === 2
                                    ? '#fb923c'
                                    : 'rgba(255,255,255,0.15)',
                            color: idx < 3 ? '#0f172a' : '#ffffff',
                          }}
                        >
                          {toFa(idx + 1)}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-black text-white">
                            {row.playerName} {isMe ? '(تو)' : ''}
                          </div>
                          <div className="text-[11px] font-bold text-white/75 tabular-nums">
                            {toFa(row.levelsCompleted)} مرحله · {toFa(row.totalStars)} ستاره ·{' '}
                            {toFa(row.wordsFound)} کلمه
                          </div>
                        </div>
                      </div>
                      <span
                        className="shrink-0 text-sm font-black tabular-nums"
                        style={{ color: activeTheme.accentLightHex }}
                      >
                        {formatFaNumber(row.totalScore)}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </main>
        )}

        {/* ==================== ACHIEVEMENTS ==================== */}
        {view === 'achievements' && (
          <main className="mx-auto w-full max-w-lg flex-1 px-4 pb-10 space-y-2.5">
            {VAZHEH_ACHIEVEMENTS.map((ach) => {
              const cur = getAchievementCurrentValue(vzProgress, ach.metric);
              const claimed = vzProgress.claimedAchievements.includes(ach.id);
              const ready = cur >= ach.target && !claimed;
              const pct = Math.min(100, Math.round((cur / ach.target) * 100));
              return (
                <div
                  key={ach.id}
                  className="rounded-3xl border p-4 backdrop-blur-md space-y-2"
                  style={{
                    backgroundColor: activeTheme.surfaceRgba,
                    borderColor: ready ? '#fde047' : activeTheme.borderRgba,
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-black text-white">{ach.title}</h3>
                      <p className="text-xs text-white/80">{ach.description}</p>
                    </div>
                    <span className="shrink-0 text-xs font-black text-amber-200 tabular-nums">
                      +{toFa(ach.rewardCoins)} سکه
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-black/35">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: claimed ? '#34d399' : activeTheme.accentLightHex,
                      }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs font-bold tabular-nums">
                    <span style={{ color: activeTheme.textMuted }}>
                      {toFa(Math.min(cur, ach.target))} از {toFa(ach.target)}
                    </span>
                    {claimed ? (
                      <span className="inline-flex items-center gap-1 text-emerald-300">
                        <CheckCircle2 className="h-4 w-4" />
                        دریافت‌شده
                      </span>
                    ) : ready ? (
                      <button
                        type="button"
                        onClick={() =>
                          handleClaimAchievement(ach.id, ach.rewardCoins, ach.rewardXp)
                        }
                        className="rounded-xl bg-amber-400 px-3 py-1 text-xs font-black text-amber-950 active:scale-95"
                      >
                        دریافت جایزه
                      </button>
                    ) : (
                      <span className="text-white/60">در حال انجام</span>
                    )}
                  </div>
                </div>
              );
            })}
          </main>
        )}

        {/* ==================== STATS ==================== */}
        {view === 'stats' && (
          <main className="mx-auto w-full max-w-lg flex-1 px-4 pb-10 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: 'مراحل تکمیل‌شده', value: `${toFa(globalStats.levelsCompleted)} / ۲۴۰`, Icon: MapIcon },
                { label: 'مجموع ستاره‌ها', value: `${toFa(globalStats.totalStars)} / ${toFa(globalStats.maxStars)}`, Icon: Star },
                { label: 'کلمات پیداشده', value: formatFaNumber(vzProgress.totalWordsFound), Icon: BookOpen },
                { label: 'کلمات اضافی', value: formatFaNumber(vzProgress.totalExtraWordsFound), Icon: Sparkles },
                { label: 'فصل‌های تکمیل‌شده', value: `${toFa(globalStats.chaptersCompleted)} / ۸`, Icon: Crown },
                { label: 'امتیاز کل واژه‌چین', value: formatFaNumber(vzProgress.totalScore), Icon: Trophy },
                { label: 'چالش‌های روزانه', value: toFa(vzProgress.dailyCompletedDays.length), Icon: Calendar },
                { label: 'برد چالش سرعتی', value: toFa(vzProgress.timedWins), Icon: Flame },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-3xl border p-4 backdrop-blur-md flex flex-col gap-1.5"
                  style={{
                    backgroundColor: activeTheme.surfaceRgba,
                    borderColor: activeTheme.borderRgba,
                  }}
                >
                  <item.Icon className="h-5 w-5" style={{ color: activeTheme.accentLightHex }} />
                  <span className="text-xs font-bold" style={{ color: activeTheme.textMuted }}>
                    {item.label}
                  </span>
                  <span className="text-xl font-black text-white tabular-nums">{item.value}</span>
                </div>
              ))}
            </div>
          </main>
        )}
      </div>

      {/* ==================== EXTRA WORDS MODAL ==================== */}
      {showExtrasModal && activeLevel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div
            className="w-full max-w-sm rounded-3xl border-2 p-5 space-y-3 shadow-2xl"
            style={{
              backgroundColor: activeTheme.wheelRingRgba,
              borderColor: activeTheme.borderRgba,
            }}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black" style={{ color: activeTheme.accentLightHex }}>
                کلمات اضافی پیداشده
              </h3>
              <button
                type="button"
                onClick={() => setShowExtrasModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs text-white/80">
              هر کلمه فارسی معتبر خارج از لیست اصلی، ۴ سکه پاداش اضافه دارد!
            </p>
            {foundExtras.length === 0 ? (
              <p className="py-5 text-center text-xs font-bold text-white/70">
                هنوز کلمه اضافی پیدا نکرده‌ای.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto py-1">
                {foundExtras.map((k) => (
                  <span
                    key={k}
                    className="rounded-xl border px-3 py-1.5 text-sm font-black text-amber-200"
                    style={{
                      backgroundColor: 'rgba(255,255,255,0.1)',
                      borderColor: activeTheme.borderRgba,
                    }}
                  >
                    {lookupVazhehWord(k) ?? k}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== SKIP STAGE CONFIRM MODAL ==================== */}
      {showSkipConfirm && activeLevel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div
            className="w-full max-w-sm rounded-3xl border-2 p-5 space-y-4 text-center shadow-2xl vz-pop"
            style={{
              backgroundColor: activeTheme.wheelRingRgba,
              borderColor: activeTheme.accentLightHex,
            }}
          >
            <FastForward className="h-10 w-10 mx-auto text-amber-300" />
            <h3 className="text-xl font-black text-white">رد کردن مرحله؟</h3>
            <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
              {isOwnerVerified
                ? 'این مرحله با ۱ ستاره تکمیل‌شده ثبت می‌شود و بلافاصله به مرحله بعد می‌روی.'
                : `با پرداخت ${toFa(SKIP_STAGE_COST)} سکه، این مرحله رد می‌شود و بلافاصله به مرحله بعد می‌روی.`}
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleConfirmSkipStage}
                className="min-h-[48px] rounded-2xl bg-amber-400 text-sm font-black text-amber-950 active:scale-95"
              >
                تأیید و رد مرحله
              </button>
              <button
                type="button"
                onClick={() => setShowSkipConfirm(false)}
                className="min-h-[48px] rounded-2xl border border-white/30 bg-white/10 text-sm font-black text-white active:scale-95"
              >
                انصراف
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TIMED CHALLENGE FAILED MODAL ==================== */}
      {timedFailed && activeLevel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div
            className="w-full max-w-sm rounded-3xl border-2 p-6 text-center space-y-4 shadow-2xl"
            style={{
              backgroundColor: activeTheme.wheelRingRgba,
              borderColor: '#fb7185',
            }}
          >
            <Clock className="h-12 w-12 mx-auto text-rose-300" />
            <h3 className="text-2xl font-black text-white">زمان به پایان رسید!</h3>
            <p className="text-sm text-white/85">
              {toFa(foundTargets.length)} از {toFa(activeLevel.targetWords.length)} کلمه را پیدا کردی. دوباره امتحان کن!
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => startLevel(buildTimedVazhehLevel(Date.now()))}
                className="min-h-[48px] rounded-2xl bg-amber-400 text-sm font-black text-amber-950"
              >
                چالش جدید
              </button>
              <button
                type="button"
                onClick={() => {
                  setTimedFailed(false);
                  setView('entry');
                }}
                className="min-h-[48px] rounded-2xl border border-white/30 bg-white/10 text-sm font-black text-white"
              >
                بازگشت
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== LEVEL COMPLETE MODAL ==================== */}
      {completeModal && !chapterCelebration && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div
            className="w-full max-w-sm rounded-3xl border-2 p-6 text-center space-y-4 shadow-2xl vz-pop"
            style={{
              backgroundColor: activeTheme.wheelRingRgba,
              borderColor: activeTheme.accentLightHex,
            }}
          >
            <div className="flex justify-center gap-2">
              {[1, 2, 3].map((s) => (
                <Star
                  key={s}
                  className={`h-11 w-11 ${
                    s <= completeModal.stars
                      ? 'fill-amber-300 text-yellow-100 drop-shadow-[0_0_12px_rgba(253,224,71,0.8)]'
                      : 'fill-black/40 text-white/25'
                  }`}
                />
              ))}
            </div>
            <div>
              <h3 className="text-2xl font-black text-white">آفرین! مرحله کامل شد</h3>
              <p className="text-xs font-bold mt-1" style={{ color: activeTheme.textMuted }}>
                امتیاز مرحله: {formatFaNumber(completeModal.score)}
              </p>
            </div>

            <div className="rounded-2xl bg-black/30 p-3 space-y-1.5 text-xs font-extrabold tabular-nums">
              <div className="flex justify-between">
                <span>پاداش مرحله</span>
                <span className="text-amber-300">+{toFa(completeModal.coinsEarned - completeModal.milestoneBonus - completeModal.extraBonusCoins)} سکه</span>
              </div>
              {completeModal.extraBonusCoins > 0 && (
                <div className="flex justify-between">
                  <span>کلمات اضافی ({toFa(completeModal.extraCount)})</span>
                  <span className="text-emerald-300">+{toFa(completeModal.extraBonusCoins)} سکه</span>
                </div>
              )}
              {completeModal.milestoneBonus > 0 && (
                <div className="flex justify-between">
                  <span>صندوق ویژه نقطه عطف</span>
                  <span className="text-yellow-300">+{toFa(completeModal.milestoneBonus)} سکه</span>
                </div>
              )}
              <div className="flex justify-between border-t border-white/15 pt-1.5 text-sm text-amber-200">
                <span>جمع کل</span>
                <span>+{toFa(completeModal.coinsEarned)} سکه · +{toFa(completeModal.xpEarned)} XP</span>
              </div>
            </div>

            {completeModal.unlockedChapterTitle && (
              <div className="rounded-2xl border border-emerald-300/60 bg-emerald-500/20 px-3 py-2 text-xs font-black text-emerald-100">
                فصل جدید «{completeModal.unlockedChapterTitle}» باز شد!
              </div>
            )}

            <div className="flex flex-col gap-2">
              {completeModal.level.levelNumber > 0 &&
              completeModal.level.levelNumber < activeTheme.levelCount ? (
                <button
                  type="button"
                  onClick={() => {
                    const nextLvl = getVazhehLevel(
                      completeModal.level.chapterId,
                      completeModal.level.levelNumber + 1,
                    );
                    if (nextLvl) startLevel(nextLvl);
                    else {
                      setCompleteModal(null);
                      setView('map');
                    }
                  }}
                  className="min-h-[52px] w-full rounded-2xl text-base font-black text-slate-950 shadow-lg active:scale-98"
                  style={{
                    background: `linear-gradient(135deg, ${activeTheme.accentLightHex}, ${activeTheme.accentHex})`,
                  }}
                >
                  مرحله بعد
                </button>
              ) : null}

              <button
                type="button"
                onClick={() => {
                  const wasStandard = completeModal.level.levelNumber > 0;
                  setCompleteModal(null);
                  setView(wasStandard ? 'map' : 'entry');
                }}
                className="min-h-[46px] w-full rounded-2xl border border-white/30 bg-white/10 text-sm font-black text-white"
              >
                {completeModal.level.levelNumber > 0 ? 'بازگشت به نقشه' : 'بازگشت به صفحه اصلی'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== CHAPTER COMPLETE CELEBRATION ==================== */}
      {chapterCelebration && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
          <div
            className="w-full max-w-sm rounded-3xl border-2 p-7 text-center space-y-4 shadow-2xl vz-pop"
            style={{
              background: VAZHEH_CHAPTER_MAP[chapterCelebration.chapterId].fallbackGradient,
              borderColor: '#fde047',
            }}
          >
            <Crown className="h-16 w-16 mx-auto text-yellow-300 fill-amber-400 drop-shadow-[0_0_20px_rgba(253,224,71,0.9)]" />
            <h2 className="text-3xl font-black text-white">تبریک! فصل فتح شد!</h2>
            <p className="text-sm font-bold text-amber-100">
              تمام ۳۰ مرحله «{VAZHEH_CHAPTER_MAP[chapterCelebration.chapterId].title}» را با موفقیت پشت سر گذاشتی!
            </p>
            <div className="rounded-2xl bg-black/35 p-3.5 text-sm font-black text-yellow-200 tabular-nums">
              جایزه پایان فصل: +{toFa(chapterCelebration.rewardCoins)} سکه و +{toFa(chapterCelebration.rewardXp)} XP
            </div>
            {chapterCelebration.nextTitle && (
              <p className="text-xs font-extrabold text-emerald-200">
                دنیای بعدی «{chapterCelebration.nextTitle}» اکنون در انتظار توست!
              </p>
            )}
            <button
              type="button"
              onClick={() => {
                setChapterCelebration(null);
                setCompleteModal(null);
                setView('chapters');
              }}
              className="min-h-[52px] w-full rounded-2xl bg-amber-400 text-base font-black text-amber-950 shadow-xl"
            >
              ادامه به نقشه فصل‌ها
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
