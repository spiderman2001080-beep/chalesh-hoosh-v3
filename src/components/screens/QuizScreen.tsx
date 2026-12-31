import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Bot,
  CheckCircle2,
  Clock,
  Flag,
  Flame,
  Heart,
  Lightbulb,
  Play,
  Scissors,
  SkipForward,
  Skull,
  TimerReset,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { DIFFICULTY_MAP, getCategoryTitle } from '../../data/categories';
import { reportQuestionIssue } from '../../lib/platform';
import {
  AppLanguage,
  BossStage,
  BotOpponent,
  Difficulty,
  EquippedCosmetics,
  GameModeId,
  Question,
  QuizzyMood,
  RoundSummary,
  SelectionCategoryId,
} from '../../types/game';
import { soundEngine } from '../../utils/audio';
import { OPTION_LETTERS, formatFaNumber, toFa } from '../../utils/persian';
import {
  getLocalizedQuestionFields,
  isFavoriteQuestion,
  markQuestionSeen,
  recordWrongQuestion,
  removeWrongQuestion,
  toggleFavoriteQuestion,
} from '../../utils/questionBank';
import { ConfettiBurst } from '../ConfettiBurst';
import { ConfirmModal } from '../ConfirmModal';
import { QuizzyMascot } from '../QuizzyMascot';
import { VisualPuzzleCard } from '../VisualPuzzleCard';
import { useI18n } from '../../i18n/I18nContext';

interface QuizScreenProps {
  mode: GameModeId;
  category: SelectionCategoryId;
  difficulty: Difficulty;
  questions: Question[];
  equipped: EquippedCosmetics;
  soundOn: boolean;
  botOpponent?: BotOpponent | null;
  bossStage?: BossStage | null;
  isOwnerVerified?: boolean;
  isVipActive?: boolean;
  language?: AppLanguage;
  playerName?: string;
  onToggleSound: () => void;
  onComplete: (
    summary: Omit<RoundSummary, 'isNewHighScore' | 'isNewCategoryBest' | 'leveledUp' | 'newLevel'>,
    meta?: { bossDefeatedId?: string; isBotWin?: boolean; isDailyChallenge?: boolean },
  ) => void;
  onExit: () => void;
}

const PRAISE_LINES = ['آفرین نابغه!', 'دقیق زدی!', 'فوق‌العاده بود!', 'هوش‌ت معرکه‌ست!'];
const MISS_LINES = ['اشکال نداره، بعدی رو می‌زنی!', 'نزدیک بود!', 'این یکی نکته‌دار بود!'];

export function QuizScreen({
  mode,
  category,
  difficulty,
  questions,
  equipped,
  soundOn,
  botOpponent,
  bossStage,
  isOwnerVerified = false,
  isVipActive = false,
  language = 'fa',
  playerName = 'بازیکن',
  onToggleSound,
  onComplete,
  onExit,
}: QuizScreenProps) {
  const { ui } = useI18n();
  const hasVipEffects = isOwnerVerified || isVipActive;
  const diffConfig = DIFFICULTY_MAP[difficulty];
  const isSpeedMode = mode === 'speed_mode';
  const isEndlessMode = mode === 'endless_mode';
  const isBossMode = mode === 'boss_mode' && Boolean(bossStage);
  const isBotMode = mode === 'bot_mode' && Boolean(botOpponent);
  const initialQuestionTime = isBossMode && bossStage ? bossStage.timeSeconds : diffConfig.timeSeconds;

  const [currentIdx, setCurrentIdx] = useState(0);
  const [timeLeft, setTimeLeft] = useState(isSpeedMode ? 45 : initialQuestionTime);
  const [maxTimeForCurrent, setMaxTimeForCurrent] = useState(isSpeedMode ? 45 : initialQuestionTime);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isTimedOut, setIsTimedOut] = useState(false);

  const [score, setScore] = useState(0);
  const [speedBonusTotal, setSpeedBonusTotal] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [timeoutCount, setTimeoutCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);

  // Lives (Endless & Boss) & Boss HP
  const [lives, setLives] = useState(isBossMode && bossStage ? bossStage.playerLives : 3);
  const [bossHp, setBossHp] = useState(bossStage?.maxHp ?? 0);
  const [bossHitFlash, setBossHitFlash] = useState(false);

  // Bot Duel State
  const [botScore, setBotScore] = useState(0);
  const [botAnsweredCurrent, setBotAnsweredCurrent] = useState<boolean>(false);

  const [fiftyUsed, setFiftyUsed] = useState(false);
  const [timeBoostUsed, setTimeBoostUsed] = useState(false);
  const [hintUsed, setHintUsed] = useState(false);
  const [skipUsed, setSkipUsed] = useState(false);
  const [hintVisible, setHintVisible] = useState(false);
  const [removedOptions, setRemovedOptions] = useState<number[]>([]);
  const [favSet, setFavSet] = useState<Record<string, boolean>>({});
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportSending, setReportSending] = useState(false);
  const [reportFeedback, setReportFeedback] = useState<string | null>(null);

  const [mood, setMood] = useState<QuizzyMood>('thinking');
  const [speech, setSpeech] = useState<string>('');
  const [confettiKey, setConfettiKey] = useState(0);
  const [lastPointsEarned, setLastPointsEarned] = useState(0);
  const [exitModalOpen, setExitModalOpen] = useState(false);

  const question = questions[currentIdx];
  const answered = selectedOption !== null || isTimedOut;
  const lastTickSecondRef = useRef<number | null>(null);
  const completedRef = useRef(false);

  // Track seen questions persistently for anti-repetition across sessions
  useEffect(() => {
    if (question?.id) {
      markQuestionSeen(question.id);
      setFavSet((prev) =>
        prev[question.id] !== undefined ? prev : { ...prev, [question.id]: isFavoriteQuestion(question.id) },
      );
      setHintVisible(false);
    }
  }, [question?.id]);

  const finishMatch = useCallback(
    (overrides?: {
      finalScore?: number;
      finalCorrect?: number;
      finalWrong?: number;
      finalTimeout?: number;
      bossWon?: boolean;
      botScoreVal?: number;
    }) => {
      if (completedRef.current) return;
      completedRef.current = true;

      const fScore = overrides?.finalScore ?? score;
      const fCorrect = overrides?.finalCorrect ?? correctCount;
      const fWrong = overrides?.finalWrong ?? wrongCount;
      const fTimeout = overrides?.finalTimeout ?? timeoutCount;
      const total = isEndlessMode || isSpeedMode ? Math.max(1, fCorrect + fWrong + fTimeout) : questions.length;
      const ratio = total > 0 ? fCorrect / total : 0;

      const finalBotScore = overrides?.botScoreVal ?? botScore;
      const bossWon = overrides?.bossWon ?? false;
      const isBotWin = isBotMode && fScore >= finalBotScore;

      const stars =
        isBossMode
          ? bossWon ? 3 : fCorrect >= 2 ? 1 : 0
          : isBotMode
            ? isBotWin ? 3 : fCorrect > 0 ? 1 : 0
            : ratio >= 0.85 ? 3 : ratio >= 0.55 ? 2 : ratio > 0 ? 1 : 0;

      const baseCoins = isBossMode && bossStage
        ? bossWon ? bossStage.rewardCoins : Math.max(15, fCorrect * 10)
        : isBotMode && botOpponent
          ? isBotWin ? botOpponent.rewardCoins : 15
          : Math.round(fCorrect * 10 * diffConfig.multiplier + stars * 14 + (mode === 'daily_mode' ? 40 : 0));

      const rawXp = Math.round(fCorrect * 18 * diffConfig.multiplier + stars * 30 + maxStreak * 8 + (bossWon ? 80 : 0));
      const rawCoins = Math.max(10, baseCoins);
      const vipBonusCoins = hasVipEffects ? Math.round(rawCoins * 0.25) : 0;
      const vipBonusXp = hasVipEffects ? Math.round(rawXp * 0.25) : 0;

      onComplete(
        {
          mode,
          category,
          difficulty,
          score: fScore,
          speedBonusTotal,
          correctCount: fCorrect,
          wrongCount: fWrong,
          timeoutCount: fTimeout,
          totalQuestions: total,
          maxStreak,
          stars,
          xpEarned: rawXp + vipBonusXp,
          coinsEarned: rawCoins + vipBonusCoins,
          vipBonusCoins: vipBonusCoins || undefined,
          vipBonusXp: vipBonusXp || undefined,
          chestsEarned: bossWon && bossStage?.rewardChest ? 1 : 0,
          customHeadline: isBossMode && bossStage
            ? bossWon ? `${bossStage.name} شکست خورد!` : `دوباره برای نبرد با ${bossStage.name}!`
            : isBotMode && botOpponent
              ? isBotWin ? 'ربات تمرینی را شکست دادی!' : 'ربات این دست را برد!'
              : undefined,
          opponentLabel: isBotMode && botOpponent ? botOpponent.name : undefined,
          opponentScore: isBotMode ? finalBotScore : undefined,
          won: isBossMode ? bossWon : isBotMode ? isBotWin : undefined,
        },
        {
          bossDefeatedId: bossWon && bossStage ? bossStage.id : undefined,
          isBotWin: isBotWin || undefined,
          isDailyChallenge: mode === 'daily_mode' || undefined,
        },
      );
    },
    [
      score,
      correctCount,
      wrongCount,
      timeoutCount,
      questions.length,
      isEndlessMode,
      isSpeedMode,
      isBossMode,
      isBotMode,
      bossStage,
      botOpponent,
      botScore,
      diffConfig,
      maxStreak,
      mode,
      category,
      difficulty,
      speedBonusTotal,
      hasVipEffects,
      onComplete,
    ],
  );

  // Auto-play audio cue slightly after entering an audio question
  useEffect(() => {
    if (question?.audio && !answered) {
      const t = window.setTimeout(() => {
        soundEngine.playAudioCue(question.audio!);
      }, 320);
      return () => window.clearTimeout(t);
    }
  }, [question, answered]);

  // Bot AI decision timer (clearly labeled training bot!)
  useEffect(() => {
    if (!isBotMode || !botOpponent || answered || exitModalOpen || !question) return;
    setBotAnsweredCurrent(false);
    const delayMs =
      (botOpponent.minDelaySec +
        Math.random() * (botOpponent.maxDelaySec - botOpponent.minDelaySec)) *
      1000;

    const botTimer = window.setTimeout(() => {
      setBotAnsweredCurrent(true);
      const botRight = Math.random() < botOpponent.accuracy;
      if (botRight) {
        const gain = Math.round(diffConfig.basePoints * 0.92 + 25);
        setBotScore((b) => b + gain);
      }
    }, delayMs);

    return () => window.clearTimeout(botTimer);
  }, [isBotMode, botOpponent, currentIdx, answered, exitModalOpen, question, diffConfig.basePoints]);

  const handleTimeout = useCallback(() => {
    if (isSpeedMode) {
      soundEngine.playVictory();
      finishMatch();
      return;
    }
    setIsTimedOut(true);
    setTimeoutCount((c) => c + 1);
    setStreak(0);
    setLastPointsEarned(0);
    if (isEndlessMode || isBossMode) {
      setLives((l) => Math.max(0, l - 1));
    }
    setMood('sad');
    setSpeech('ای وای! وقت تموم شد!');
    if (question?.id) recordWrongQuestion(question.id);
    soundEngine.playWrong();
  }, [isSpeedMode, isEndlessMode, isBossMode, finishMatch, question?.id]);

  // Countdown timer
  useEffect(() => {
    if ((!isSpeedMode && answered) || exitModalOpen || !question) return;

    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        const next = Math.max(0, +(prev - 0.1).toFixed(1));
        const whole = Math.ceil(next);
        if (whole <= 5 && whole >= 1 && lastTickSecondRef.current !== whole) {
          lastTickSecondRef.current = whole;
          soundEngine.playTick(whole <= 3);
          setMood((m) => (m === 'thinking' ? 'surprised' : m));
        }
        if (next <= 0) {
          window.clearInterval(timer);
          handleTimeout();
          return 0;
        }
        return next;
      });
    }, 100);

    return () => window.clearInterval(timer);
  }, [isSpeedMode, answered, exitModalOpen, question, handleTimeout]);

  const advanceQuestion = useCallback(
    (nextCorrect: number, nextWrong: number, nextLives: number, nextBossHp: number) => {
      if (isBossMode && nextBossHp <= 0) {
        finishMatch({ finalCorrect: nextCorrect, finalWrong: nextWrong, bossWon: true });
        return;
      }
      if ((isEndlessMode || isBossMode) && nextLives <= 0) {
        finishMatch({ finalCorrect: nextCorrect, finalWrong: nextWrong, bossWon: false });
        return;
      }
      if (currentIdx + 1 >= questions.length) {
        finishMatch({ finalCorrect: nextCorrect, finalWrong: nextWrong, bossWon: false });
        return;
      }

      lastTickSecondRef.current = null;
      setCurrentIdx((i) => i + 1);
      setSelectedOption(null);
      setIsTimedOut(false);
      setRemovedOptions([]);
      if (!isSpeedMode) {
        setTimeLeft(initialQuestionTime);
        setMaxTimeForCurrent(initialQuestionTime);
      }
      setLastPointsEarned(0);
      setMood('thinking');
      setSpeech('');
    },
    [isBossMode, isEndlessMode, isSpeedMode, currentIdx, questions.length, initialQuestionTime, finishMatch],
  );

  const handleSelectOption = useCallback(
    (optionIndex: number) => {
      if (answered || removedOptions.includes(optionIndex) || !question) return;
      soundEngine.unlock();
      setSelectedOption(optionIndex);

      if (optionIndex === question.correctIndex) {
        const newStreak = streak + 1;
        const speedRatio = isSpeedMode ? 0.5 : Math.max(0, timeLeft / maxTimeForCurrent);
        const speedBonus = Math.round(speedRatio * 50 * diffConfig.multiplier);
        const streakBonus = newStreak >= 3 ? (newStreak - 2) * 25 : 0;
        const totalGain = diffConfig.basePoints + speedBonus + streakBonus;

        const nextCorrect = correctCount + 1;
        const nextScore = score + totalGain;
        const nextBossHp = isBossMode ? Math.max(0, bossHp - 1) : bossHp;

        setScore(nextScore);
        setSpeedBonusTotal((b) => b + speedBonus);
        setCorrectCount(nextCorrect);
        setStreak(newStreak);
        setMaxStreak((m) => Math.max(m, newStreak));
        setLastPointsEarned(totalGain);
        setConfettiKey((k) => k + 1);
        removeWrongQuestion(question.id);

        if (isBossMode) {
          setBossHp(nextBossHp);
          setBossHitFlash(true);
          window.setTimeout(() => setBossHitFlash(false), 320);
          soundEngine.playBossHit();
          setMood('laugh');
          setSpeech(`ضربه عالی! جان رئیس: ${toFa(nextBossHp)}`);
        } else {
          soundEngine.playCorrect(newStreak);
          setMood(newStreak >= 3 ? 'laugh' : 'happy');
          setSpeech(
            newStreak >= 3
              ? `${toFa(newStreak)} تا پشت سر هم! +${formatFaNumber(totalGain)}`
              : `${PRAISE_LINES[currentIdx % PRAISE_LINES.length]} +${formatFaNumber(totalGain)}`,
          );
        }

        if (isSpeedMode) {
          window.setTimeout(() => advanceQuestion(nextCorrect, wrongCount, lives, nextBossHp), 360);
        }
      } else {
        const nextWrong = wrongCount + 1;
        const nextLives = isEndlessMode || isBossMode ? Math.max(0, lives - 1) : lives;

        setWrongCount(nextWrong);
        setStreak(0);
        setLastPointsEarned(0);
        recordWrongQuestion(question.id);
        if (isEndlessMode || isBossMode) {
          setLives(nextLives);
        }
        setMood('sad');
        setSpeech(MISS_LINES[currentIdx % MISS_LINES.length]);
        soundEngine.playWrong();

        if (isSpeedMode) {
          window.setTimeout(() => advanceQuestion(correctCount, nextWrong, nextLives, bossHp), 420);
        }
      }
    },
    [
      answered,
      removedOptions,
      question,
      streak,
      isSpeedMode,
      timeLeft,
      maxTimeForCurrent,
      diffConfig,
      correctCount,
      wrongCount,
      score,
      isBossMode,
      isEndlessMode,
      lives,
      bossHp,
      currentIdx,
      advanceQuestion,
    ],
  );

  const handleNext = useCallback(() => {
    soundEngine.playClick();
    advanceQuestion(correctCount, wrongCount, lives, bossHp);
  }, [advanceQuestion, correctCount, wrongCount, lives, bossHp]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (exitModalOpen) {
        if (e.key === 'Escape') setExitModalOpen(false);
        return;
      }
      if (e.key === 'Escape') {
        setExitModalOpen(true);
        return;
      }
      if (!answered) {
        if (['1', '2', '3', '4'].includes(e.key)) handleSelectOption(Number(e.key) - 1);
      } else if (!isSpeedMode && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        handleNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [answered, isSpeedMode, exitModalOpen, handleSelectOption, handleNext]);

  const remainingWrongOptions = question
    ? [0, 1, 2, 3].filter((i) => i !== question.correctIndex && !removedOptions.includes(i))
    : [];
  const canUseFifty = isOwnerVerified ? remainingWrongOptions.length >= 2 : !fiftyUsed;
  const canUseTimeBoost = isOwnerVerified ? true : !timeBoostUsed;
  const canUseHint = isOwnerVerified ? !hintVisible : !hintUsed && !hintVisible;
  const canUseSkip = isOwnerVerified ? true : !skipUsed;

  const localized = question ? getLocalizedQuestionFields(question, language) : null;
  const isFav = question ? Boolean(favSet[question.id] ?? isFavoriteQuestion(question.id)) : false;

  const derivedHint = localized
    ? localized.hint ||
      `راهنما: گزینه درست با «${localized.options[question.correctIndex]?.slice(0, 2) ?? ''}...» شروع می‌شود یا مربوط به ${localized.explanation.split(/[،.]/)[0]?.slice(0, 48) ?? ''}`
    : '';

  const handleUseFifty = () => {
    if (answered || !canUseFifty || !question) return;
    soundEngine.playPowerup();
    setRemovedOptions((prev) => [
      ...prev,
      ...[...remainingWrongOptions].sort(() => Math.random() - 0.5).slice(0, 2),
    ]);
    if (!isOwnerVerified) setFiftyUsed(true);
    setMood('surprised');
    setSpeech('دو تا گزینه اشتباه حذف شد!');
  };

  const handleUseTimeBoost = () => {
    if (answered || !canUseTimeBoost) return;
    soundEngine.playPowerup();
    setTimeLeft((t) => t + 8);
    setMaxTimeForCurrent((m) => m + 8);
    if (!isOwnerVerified) setTimeBoostUsed(true);
    lastTickSecondRef.current = null;
    setMood('happy');
    setSpeech('۸ ثانیه زمان اضافه گرفتی!');
  };

  const handleUseHint = () => {
    if (answered || !canUseHint || !question) return;
    soundEngine.playPowerup();
    setHintVisible(true);
    if (!isOwnerVerified) setHintUsed(true);
    setMood('thinking');
    setSpeech('اینم یک راهنمایی هوشمند!');
  };

  const handleUseSkip = () => {
    if (answered || !canUseSkip || !question) return;
    soundEngine.playPowerup();
    if (!isOwnerVerified) setSkipUsed(true);
    setMood('surprised');
    setSpeech('سؤال رد شد!');
    advanceQuestion(correctCount, wrongCount, lives, bossHp);
  };

  const handleToggleFavorite = () => {
    if (!question) return;
    const added = toggleFavoriteQuestion(question.id);
    setFavSet((prev) => ({ ...prev, [question.id]: added }));
    soundEngine.playClick();
  };

  const handleSubmitReport = async () => {
    if (!question || !reportReason.trim() || reportSending) return;
    setReportSending(true);
    setReportFeedback(null);
    try {
      await reportQuestionIssue({
        questionId: question.id,
        questionText: localized?.question ?? question.question,
        reason: reportReason.trim(),
        reporterName: playerName,
      });
      setReportFeedback('گزارش شما با موفقیت ثبت شد و برای مالک ارسال گردید.');
      setReportReason('');
      window.setTimeout(() => {
        setReportModalOpen(false);
        setReportFeedback(null);
      }, 1100);
    } catch (err) {
      setReportFeedback(err instanceof Error ? err.message : 'ثبت گزارش انجام نشد.');
    } finally {
      setReportSending(false);
    }
  };

  if (!question || !localized) return null;

  const progressRatio = isSpeedMode
    ? (timeLeft / 45) * 100
    : ((currentIdx + (answered ? 1 : 0)) / questions.length) * 100;
  const timeRatio = Math.max(0, Math.min(100, (timeLeft / maxTimeForCurrent) * 100));
  const isUrgent = !answered && timeLeft <= 5;
  const isCorrect = selectedOption === question.correctIndex;

  return (
    <div className="animate-screen-enter flex min-h-dvh w-full flex-col px-3.5 py-3.5 sm:px-6 max-w-xl mx-auto">
      <ConfettiBurst triggerKey={confettiKey} count={hasVipEffects ? 44 : 26} />

      {/* Top HUD */}
      <header className="flex items-center justify-between gap-2 mb-2.5">
        <button
          type="button"
          onClick={() => setExitModalOpen(true)}
          aria-label={ui.exitGame}
          className="btn-3d btn-3d-purple flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
        >
          <ArrowRight className="h-5 w-5" />
        </button>

        <div className="flex-1 min-w-0 px-2">
          <div className="flex items-center justify-between text-xs font-bold text-cyan-200 mb-1 tabular-nums">
            <span className="truncate">
              {isBossMode && bossStage
                ? bossStage.name
                : isSpeedMode
                  ? 'مسابقه سرعتی'
                  : isEndlessMode
                    ? 'مسابقه بی‌پایان'
                    : isBotMode && botOpponent
                      ? botOpponent.name
                      : `${getCategoryTitle(category)} · ${diffConfig.title}`}
            </span>
            <span className="shrink-0 mr-2">
              {isSpeedMode
                ? `${toFa(correctCount)} درست`
                : isEndlessMode
                  ? `سؤال ${toFa(currentIdx + 1)}`
                  : `${toFa(currentIdx + 1)} از ${toFa(questions.length)}`}
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-indigo-950/75 border border-cyan-300/30">
            <div
              className="h-full rounded-full bg-gradient-to-l from-yellow-300 via-cyan-300 to-violet-400 transition-all duration-300"
              style={{ width: `${progressRatio}%` }}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleSound}
          aria-label={soundOn ? ui.soundMute : ui.soundUnmute}
          className="btn-3d btn-3d-purple flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
        >
          {soundOn ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5 text-rose-200" />}
        </button>
      </header>

      {/* Boss HP Banner OR Bot Duel Banner */}
      {isBossMode && bossStage && (
        <div className={`mb-2 rounded-2xl border-2 border-rose-300/70 bg-gradient-to-l ${bossStage.skinColor} p-2.5 flex items-center gap-3 transition-transform ${bossHitFlash ? 'scale-95 brightness-150' : ''}`}>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-950/55 text-yellow-200">
            <Skull className="h-6 w-6" />
          </span>
          <div className="flex-1">
            <div className="flex justify-between text-xs font-black text-white mb-1 tabular-nums">
              <span>{bossStage.name}</span>
              <span>{toFa(bossHp)} / {toFa(bossStage.maxHp)} جان</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-indigo-950/65">
              <div
                className="h-full rounded-full bg-gradient-to-l from-yellow-300 to-rose-400 transition-all duration-300"
                style={{ width: `${(bossHp / bossStage.maxHp) * 100}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {isBotMode && botOpponent && (
        <div className="mb-2 flex items-center justify-between gap-2 rounded-2xl bg-indigo-950/80 border border-fuchsia-300/45 px-3 py-2 text-xs font-black">
          <div className="flex items-center gap-2 text-cyan-200 tabular-nums">
            <span>شما: {formatFaNumber(score)}</span>
          </div>
          <div className="flex items-center gap-1.5 text-fuchsia-200 tabular-nums">
            <Bot className="h-4 w-4" />
            <span>{botOpponent.name}: {formatFaNumber(botScore)}</span>
            {botAnsweredCurrent && !answered && (
              <span className="text-[10px] text-amber-300">(پاسخ داد)</span>
            )}
          </div>
        </div>
      )}

      {/* Score / Lives / Timer Row */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2 rounded-2xl bg-indigo-950/75 border border-violet-300/35 px-3 py-1.5 tabular-nums">
          <span className="text-xs font-bold text-violet-200">امتیاز</span>
          <span className="text-base sm:text-lg font-black text-amber-300">{formatFaNumber(score)}</span>
        </div>

        {(isEndlessMode || isBossMode) ? (
          <div className="flex items-center gap-1 rounded-2xl bg-indigo-950/75 border border-rose-300/40 px-2.5 py-1.5" aria-label={`جان: ${toFa(lives)}`}>
            {[1, 2, 3].map((h) => (
              <Heart
                key={h}
                className={`h-5 w-5 transition-all ${
                  h <= lives ? 'fill-rose-400 text-rose-200' : 'text-indigo-500/40'
                }`}
              />
            ))}
          </div>
        ) : streak >= 2 ? (
          <div className="animate-pop-in flex items-center gap-1 rounded-2xl bg-gradient-to-l from-amber-500 to-orange-500 border border-yellow-200 px-3 py-1 text-xs font-black text-indigo-950 tabular-nums">
            <Flame className="h-4 w-4 fill-indigo-950" />
            <span>{toFa(streak)}×</span>
          </div>
        ) : null}

        <div
          className={`flex items-center gap-1.5 rounded-2xl border-2 px-3 py-1 font-black tabular-nums ${
            isUrgent
              ? 'animate-timer-pulse bg-rose-600 border-rose-200 text-white'
              : 'bg-indigo-950/75 border-cyan-300/50 text-cyan-200'
          }`}
        >
          <Clock className="h-4 w-4" />
          <span className="text-base sm:text-lg">{toFa(Math.ceil(timeLeft))}</span>
        </div>
      </div>

      {/* Timer Bar */}
      <div className="h-2 w-full overflow-hidden rounded-full bg-indigo-950/80 mb-2">
        <div
          className={`h-full rounded-full transition-all duration-100 ${
            timeRatio > 50
              ? 'bg-gradient-to-l from-cyan-300 to-emerald-400'
              : timeRatio > 25
                ? 'bg-gradient-to-l from-yellow-300 to-amber-500'
                : 'bg-gradient-to-l from-rose-400 to-red-600'
          }`}
          style={{ width: `${timeRatio}%` }}
        />
      </div>

      {/* Quizzy */}
      <div className="flex items-center justify-center my-0.5 min-h-[100px]">
        <QuizzyMascot
          mood={mood}
          size="sm"
          equipped={equipped}
          speech={speech || undefined}
          onTap={() => {
            soundEngine.playQuizzyTap();
            setMood(answered ? mood : 'surprised');
            window.setTimeout(() => {
              if (!answered) setMood('thinking');
            }, 850);
          }}
        />
      </div>

      {/* Question Card (+ optional visual SVG or real Audio player) */}
      <section className="glass-stage rounded-3xl p-4 sm:p-5 mb-3 text-center relative">
        <div className="flex items-center justify-between gap-2 mb-2">
          <button
            type="button"
            onClick={handleToggleFavorite}
            aria-label={isFav ? 'حذف از ذخیره‌شده‌ها' : 'ذخیره سؤال'}
            className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-black transition-colors ${
              isFav
                ? 'border-amber-300 bg-amber-400/25 text-amber-200'
                : 'border-white/20 bg-indigo-950/50 text-indigo-100 hover:bg-indigo-900/60'
            }`}
          >
            <Bookmark className={`h-3.5 w-3.5 ${isFav ? 'fill-amber-300 text-amber-300' : ''}`} />
            <span>{isFav ? 'ذخیره‌شده' : 'ذخیره'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setReportFeedback(null);
              setReportModalOpen(true);
            }}
            aria-label={ui.reportQuestionBtn}
            className="inline-flex items-center gap-1 rounded-xl border border-rose-300/35 bg-rose-950/35 px-2.5 py-1 text-[11px] font-black text-rose-200 hover:bg-rose-900/50"
          >
            <Flag className="h-3.5 w-3.5" />
            <span>گزارش</span>
          </button>
        </div>

        {question.visual && (
          <VisualPuzzleCard
            kind={question.visual.kind}
            seed={question.visual.seed}
            flagCode={question.visual.flagCode}
          />
        )}

        {question.audio && (
          <button
            type="button"
            onClick={() => soundEngine.playAudioCue(question.audio!)}
            className="btn-3d btn-3d-cyan mx-auto mb-3 inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-sm font-black"
          >
            <Play className="h-4 w-4 fill-teal-950" />
            <span>{question.audio.label ?? 'پخش صدا'}</span>
          </button>
        )}

        <h2
          key={question.id}
          className="animate-screen-enter text-base sm:text-xl font-extrabold text-white leading-relaxed"
        >
          {localized.question}
        </h2>

        {hintVisible && !answered && (
          <div className="mt-2.5 rounded-2xl border border-amber-300/55 bg-amber-950/60 px-3 py-2 text-xs font-bold text-amber-100 flex items-start gap-2 text-right">
            <Lightbulb className="h-4 w-4 shrink-0 text-amber-300 mt-0.5" />
            <span>{derivedHint}</span>
          </div>
        )}
      </section>

      {/* 4 Options */}
      <div className="grid grid-cols-1 gap-2.5 mb-2.5">
        {localized.options.map((opt, idx) => {
          const isRemoved = removedOptions.includes(idx);
          const isSelected = selectedOption === idx;
          const isRightOption = idx === question.correctIndex;

          let styleClass = 'btn-3d-option';
          if (answered) {
            if (isRightOption) styleClass = 'btn-3d-green';
            else if (isSelected && !isRightOption) styleClass = 'btn-3d-red';
            else styleClass = 'btn-3d-option opacity-45';
          } else if (isRemoved) {
            styleClass = 'btn-3d-option opacity-25 line-through';
          }

          return (
            <button
              key={`${question.id}-${idx}`}
              type="button"
              disabled={answered || isRemoved}
              onClick={() => handleSelectOption(idx)}
              className={`btn-3d ${styleClass} flex min-h-[54px] w-full items-center justify-between gap-3 rounded-2xl px-4 py-2.5 text-right`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-sm font-black ${
                    answered && isRightOption
                      ? 'bg-emerald-950/25 text-emerald-950'
                      : answered && isSelected
                        ? 'bg-white/25 text-white'
                        : 'bg-cyan-400/20 border border-cyan-300/40 text-cyan-200'
                  }`}
                >
                  {OPTION_LETTERS[idx]}
                </span>
                <span className="text-sm sm:text-base font-bold leading-snug">{opt}</span>
              </span>
              {answered && isRightOption && <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-950" />}
              {answered && isSelected && !isRightOption && <XCircle className="h-6 w-6 shrink-0 text-white" />}
            </button>
          );
        })}
      </div>

      {/* Powerups / Next */}
      {!answered ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-auto pt-1 pb-2">
          <button
            type="button"
            disabled={!canUseFifty}
            onClick={handleUseFifty}
            className={`btn-3d flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl px-2.5 text-[11px] sm:text-xs font-extrabold ${
              !canUseFifty ? 'bg-indigo-950/50 border border-white/15 text-white/35 cursor-not-allowed' : 'btn-3d-blue'
            }`}
          >
            <Scissors className="h-3.5 w-3.5 shrink-0" />
            <span>{isOwnerVerified ? '۵۰/۵۰ (∞)' : '۵۰/۵۰'}</span>
          </button>

          <button
            type="button"
            disabled={!canUseTimeBoost}
            onClick={handleUseTimeBoost}
            className={`btn-3d flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl px-2.5 text-[11px] sm:text-xs font-extrabold ${
              !canUseTimeBoost ? 'bg-indigo-950/50 border border-white/15 text-white/35 cursor-not-allowed' : 'btn-3d-cyan'
            }`}
          >
            <TimerReset className="h-3.5 w-3.5 shrink-0" />
            <span>{isOwnerVerified ? 'زمان (∞)' : '+۸ ثانیه'}</span>
          </button>

          <button
            type="button"
            disabled={!canUseHint}
            onClick={handleUseHint}
            className={`btn-3d flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl px-2.5 text-[11px] sm:text-xs font-extrabold ${
              !canUseHint ? 'bg-indigo-950/50 border border-white/15 text-white/35 cursor-not-allowed' : 'btn-3d-gold'
            }`}
          >
            <Lightbulb className="h-3.5 w-3.5 shrink-0" />
            <span>{isOwnerVerified ? 'راهنما (∞)' : 'راهنما'}</span>
          </button>

          <button
            type="button"
            disabled={!canUseSkip}
            onClick={handleUseSkip}
            className={`btn-3d flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl px-2.5 text-[11px] sm:text-xs font-extrabold ${
              !canUseSkip ? 'bg-indigo-950/50 border border-white/15 text-white/35 cursor-not-allowed' : 'btn-3d-purple'
            }`}
          >
            <SkipForward className="h-3.5 w-3.5 shrink-0" />
            <span>{isOwnerVerified ? 'رد کردن (∞)' : 'رد کردن'}</span>
          </button>
        </div>
      ) : !isSpeedMode ? (
        <div className="animate-pop-in mt-auto pb-2 flex flex-col gap-2.5">
          <div
            className={`rounded-2xl border-2 p-3 text-right ${
              isCorrect
                ? hasVipEffects
                  ? 'bg-gradient-to-l from-amber-950/90 via-emerald-950/90 to-purple-950/90 border-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.45)] text-amber-50'
                  : 'bg-emerald-950/85 border-emerald-300/75 text-emerald-50'
                : 'bg-rose-950/85 border-rose-300/75 text-rose-50'
            }`}
          >
            <div className="text-xs sm:text-sm font-black mb-1 flex items-center gap-1.5">
              {isCorrect ? (
                <>
                  <CheckCircle2 className={`h-4 w-4 ${hasVipEffects ? 'text-amber-300' : 'text-emerald-300'}`} />
                  پاسخ صحیح! (+{formatFaNumber(lastPointsEarned)} امتیاز)
                  {hasVipEffects && (
                    <span className="mr-auto rounded-full border border-amber-300/70 bg-amber-400/20 px-2 py-0.5 text-[10px] font-black text-amber-200">
                      VIP
                    </span>
                  )}
                </>
              ) : (
                <>
                  <XCircle className="h-4 w-4 text-rose-300" />
                  پاسخ صحیح: {localized.options[question.correctIndex]}
                </>
              )}
            </div>
            <p className="text-xs leading-relaxed text-white/90">{localized.explanation}</p>
          </div>

          <button
            type="button"
            onClick={handleNext}
            className="btn-3d btn-3d-gold flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl px-5 text-lg font-black"
          >
            <span>
              {(isBossMode && bossHp <= 0) ||
              ((isEndlessMode || isBossMode) && lives <= 0) ||
              currentIdx + 1 >= questions.length
                ? 'مشاهده نتیجه'
                : 'سؤال بعدی'}
            </span>
            <ArrowLeft className="h-5 w-5" />
          </button>
        </div>
      ) : null}

      {reportModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-indigo-950/80 p-4 backdrop-blur-sm"
          onClick={() => setReportModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl border-2 border-rose-300/50 bg-[#1e1248] p-5 text-right shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 text-rose-200 font-black mb-2">
              <Flag className="h-5 w-5" />
              <span>گزارش خطای سؤال</span>
            </div>
            <p className="text-xs text-violet-200/90 mb-3 line-clamp-2">{localized.question}</p>
            <textarea
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              rows={3}
              maxLength={300}
              placeholder="مشکل سؤال یا گزینه صحیح را کوتاه بنویسید..."
              className="w-full rounded-2xl border border-violet-300/35 bg-indigo-950/80 p-3 text-sm text-white placeholder:text-violet-300/50 focus:border-cyan-300 focus:outline-none mb-2"
            />
            {reportFeedback && (
              <div className="mb-2 rounded-xl bg-indigo-950/90 border border-cyan-300/35 px-3 py-2 text-xs font-bold text-cyan-200">
                {reportFeedback}
              </div>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                disabled={reportSending || reportReason.trim().length < 3}
                onClick={handleSubmitReport}
                className="btn-3d btn-3d-red flex-1 rounded-2xl py-2.5 text-sm font-black disabled:opacity-50"
              >
                {reportSending ? 'در حال ارسال...' : 'ارسال گزارش'}
              </button>
              <button
                type="button"
                onClick={() => setReportModalOpen(false)}
                className="btn-3d btn-3d-purple rounded-2xl px-4 py-2.5 text-sm font-black"
              >
                انصراف
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={exitModalOpen}
        title="از مسابقه خارج می‌شی؟"
        message="اگر الان خارج بشی، امتیاز این دور ذخیره نمی‌شه."
        confirmLabel="بله، خروج"
        cancelLabel="ادامه بازی"
        onConfirm={() => {
          setExitModalOpen(false);
          onExit();
        }}
        onCancel={() => setExitModalOpen(false)}
      />
    </div>
  );
}
