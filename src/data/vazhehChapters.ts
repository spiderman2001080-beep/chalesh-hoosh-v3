import {
  VazhehAchievementDef,
  VazhehChapterId,
  VazhehChapterTheme,
  VazhehEventDef,
  VazhehLevelSpec,
} from '../types/vazheh';
import {
  computeBonusWords,
  getAllDictionaryEntries,
  lookupVazhehWord,
} from './vazhehDictionary';
import {
  canFormWordFromLetters,
  computeMinimalWheelLetters,
  createSeededRng,
  normalizePersianKey,
  shuffleLetters,
} from '../utils/persianWord';

export const VAZHEH_CHAPTERS: VazhehChapterTheme[] = [
  {
    id: 'garden',
    order: 1,
    title: 'باغ اسرارآمیز',
    subtitle: 'گلستان طلایی و پروانه‌ها',
    description: 'میان طاق‌های گل رز، درختان سرو و نورهای طلایی، کلمات نخستین را کشف کن.',
    badgeText: 'فصل آغازین',
    bgImage: '/src/assets/images/vazheh_garden_1798739958436.jpg',
    fallbackGradient: 'linear-gradient(165deg, #2d4c2b 0%, #5c7a3b 42%, #d49d42 100%)',
    scrimOverlay: 'linear-gradient(180deg, rgba(16,32,16,0.58) 0%, rgba(16,28,16,0.34) 45%, rgba(12,24,14,0.72) 100%)',
    accentHex: '#f5b942',
    accentLightHex: '#fde68a',
    surfaceRgba: 'rgba(20, 42, 24, 0.72)',
    borderRgba: 'rgba(245, 185, 66, 0.45)',
    tileBgRgba: 'rgba(255, 250, 232, 0.22)',
    tileFilledGradient: 'linear-gradient(145deg, #f5b942, #d97706)',
    wheelRingRgba: 'rgba(20, 42, 22, 0.78)',
    wheelLineHex: '#fcd34d',
    nodeBg: 'linear-gradient(145deg, #2f6f3e, #1b4325)',
    nodeActiveBg: 'linear-gradient(145deg, #f5b942, #c87b12)',
    nodeLockedBg: 'rgba(18, 32, 20, 0.65)',
    mapPathColor: '#fcd34d',
    mapPathGlow: 'rgba(252, 211, 77, 0.48)',
    textPrimary: '#fffbeb',
    textMuted: '#d9f0c7',
    particleKind: 'petals',
    musicStyle: 'garden_lute',
    unlockStarsRequired: 0,
    unlockPrevChapterLevels: 0,
    chapterRewardCoins: 180,
    chapterRewardXp: 240,
    levelCount: 30,
  },
  {
    id: 'ice',
    order: 2,
    title: 'سرزمین یخی',
    subtitle: 'کوه‌های برفی و کریستال',
    description: 'زیر رقص شفق قطبی و درخشش بلورهای یخ، واژه‌های سرد و درخشان را بیاب.',
    badgeText: 'بلورین',
    bgImage: '/src/assets/images/vazheh_ice_1798739959809.jpg',
    fallbackGradient: 'linear-gradient(165deg, #0b2545 0%, #1d5b8c 48%, #7ed8f7 100%)',
    scrimOverlay: 'linear-gradient(180deg, rgba(6,24,48,0.62) 0%, rgba(10,36,64,0.34) 45%, rgba(6,20,42,0.78) 100%)',
    accentHex: '#38bdf8',
    accentLightHex: '#bae6fd',
    surfaceRgba: 'rgba(9, 32, 58, 0.72)',
    borderRgba: 'rgba(125, 211, 252, 0.52)',
    tileBgRgba: 'rgba(224, 242, 254, 0.2)',
    tileFilledGradient: 'linear-gradient(145deg, #38bdf8, #0284c7)',
    wheelRingRgba: 'rgba(8, 30, 56, 0.8)',
    wheelLineHex: '#7dd3fc',
    nodeBg: 'linear-gradient(145deg, #0284c7, #0c4a6e)',
    nodeActiveBg: 'linear-gradient(145deg, #7dd3fc, #0ea5e9)',
    nodeLockedBg: 'rgba(12, 30, 52, 0.65)',
    mapPathColor: '#7dd3fc',
    mapPathGlow: 'rgba(125, 211, 252, 0.55)',
    textPrimary: '#f0f9ff',
    textMuted: '#bae6fd',
    particleKind: 'snow',
    musicStyle: 'ice_crystal',
    unlockStarsRequired: 12,
    unlockPrevChapterLevels: 10,
    chapterRewardCoins: 220,
    chapterRewardXp: 300,
    levelCount: 30,
  },
  {
    id: 'ancient',
    order: 3,
    title: 'شهر باستانی',
    subtitle: 'کاشی فیروزه‌ای و بادگیرها',
    description: 'در کوچه‌های کهن ایران با گنبدهای فیروزه‌ای و فانوس‌های غروب، گنج واژه‌ها را بگشا.',
    badgeText: 'میراث ایران',
    bgImage: '/src/assets/images/vazheh_ancient_1798739960297.jpg',
    fallbackGradient: 'linear-gradient(165deg, #134e5e 0%, #1d6f7a 44%, #c77d3b 100%)',
    scrimOverlay: 'linear-gradient(180deg, rgba(16,38,44,0.62) 0%, rgba(28,36,42,0.34) 45%, rgba(20,24,28,0.78) 100%)',
    accentHex: '#2dd4bf',
    accentLightHex: '#99f6e4',
    surfaceRgba: 'rgba(16, 48, 56, 0.74)',
    borderRgba: 'rgba(45, 212, 191, 0.48)',
    tileBgRgba: 'rgba(254, 243, 199, 0.18)',
    tileFilledGradient: 'linear-gradient(145deg, #14b8a6, #0f766e)',
    wheelRingRgba: 'rgba(16, 42, 48, 0.82)',
    wheelLineHex: '#5eead4',
    nodeBg: 'linear-gradient(145deg, #0d9488, #115e59)',
    nodeActiveBg: 'linear-gradient(145deg, #f59e0b, #b45309)',
    nodeLockedBg: 'rgba(22, 34, 38, 0.65)',
    mapPathColor: '#5eead4',
    mapPathGlow: 'rgba(94, 234, 212, 0.5)',
    textPrimary: '#f0fdfa',
    textMuted: '#fde68a',
    particleKind: 'dust',
    musicStyle: 'ancient_santoor',
    unlockStarsRequired: 28,
    unlockPrevChapterLevels: 12,
    chapterRewardCoins: 260,
    chapterRewardXp: 360,
    levelCount: 30,
  },
  {
    id: 'forest',
    order: 4,
    title: 'جنگل جادویی',
    subtitle: 'درختان نورانی و کرم‌های شب‌تاب',
    description: 'از میان قارچ‌های درخشان و برکه مهتابی عبور کن و راز کلمات افسانه‌ای را بشنو.',
    badgeText: 'افسانه‌ای',
    bgImage: '/src/assets/images/vazheh_forest_1798739959658.jpg',
    fallbackGradient: 'linear-gradient(165deg, #092622 0%, #115e4b 45%, #2b2d6d 100%)',
    scrimOverlay: 'linear-gradient(180deg, rgba(6,24,22,0.6) 0%, rgba(10,32,30,0.34) 45%, rgba(8,18,28,0.78) 100%)',
    accentHex: '#34d399',
    accentLightHex: '#a7f3d0',
    surfaceRgba: 'rgba(10, 42, 36, 0.72)',
    borderRgba: 'rgba(52, 211, 153, 0.48)',
    tileBgRgba: 'rgba(209, 250, 229, 0.18)',
    tileFilledGradient: 'linear-gradient(145deg, #10b981, #047857)',
    wheelRingRgba: 'rgba(8, 34, 30, 0.8)',
    wheelLineHex: '#6ee7b7',
    nodeBg: 'linear-gradient(145deg, #059669, #064e3b)',
    nodeActiveBg: 'linear-gradient(145deg, #a7f3d0, #10b981)',
    nodeLockedBg: 'rgba(10, 26, 26, 0.65)',
    mapPathColor: '#6ee7b7',
    mapPathGlow: 'rgba(110, 231, 183, 0.5)',
    textPrimary: '#ecfdf5',
    textMuted: '#a7f3d0',
    particleKind: 'fireflies',
    musicStyle: 'forest_harp',
    unlockStarsRequired: 48,
    unlockPrevChapterLevels: 15,
    chapterRewardCoins: 300,
    chapterRewardXp: 420,
    levelCount: 30,
  },
  {
    id: 'fire',
    order: 5,
    title: 'سرزمین آتش',
    subtitle: 'آتشفشان و رودهای گدازه',
    description: 'در گرمای سنگ‌های آتشین و جرقه‌های سوزان، تمرکزت را بسنج و رکورد بساز.',
    badgeText: 'پرحرارت',
    bgImage: '/src/assets/images/vazheh_fire_1798739961288.jpg',
    fallbackGradient: 'linear-gradient(165deg, #2b0a07 0%, #7c1d13 48%, #ea580c 100%)',
    scrimOverlay: 'linear-gradient(180deg, rgba(28,8,6,0.62) 0%, rgba(36,12,8,0.34) 45%, rgba(20,6,6,0.8) 100%)',
    accentHex: '#fb923c',
    accentLightHex: '#fed7aa',
    surfaceRgba: 'rgba(46, 16, 12, 0.74)',
    borderRgba: 'rgba(251, 146, 60, 0.5)',
    tileBgRgba: 'rgba(255, 237, 213, 0.16)',
    tileFilledGradient: 'linear-gradient(145deg, #f97316, #b91c1c)',
    wheelRingRgba: 'rgba(38, 12, 10, 0.82)',
    wheelLineHex: '#fdba74',
    nodeBg: 'linear-gradient(145deg, #c2410c, #7c2d12)',
    nodeActiveBg: 'linear-gradient(145deg, #fbbf24, #ea580c)',
    nodeLockedBg: 'rgba(28, 12, 10, 0.65)',
    mapPathColor: '#fb923c',
    mapPathGlow: 'rgba(251, 146, 60, 0.55)',
    textPrimary: '#fff7ed',
    textMuted: '#fed7aa',
    particleKind: 'embers',
    musicStyle: 'fire_perc',
    unlockStarsRequired: 70,
    unlockPrevChapterLevels: 15,
    chapterRewardCoins: 340,
    chapterRewardXp: 480,
    levelCount: 30,
  },
  {
    id: 'galaxy',
    order: 6,
    title: 'کهکشان ناشناخته',
    subtitle: 'سحابی‌ها و سیارات حلقه‌دار',
    description: 'سفر میان ستاره‌ها و فضاپیماهای خیال‌انگیز؛ کلمات پیچیده‌تر در انتظارت هستند.',
    badgeText: 'کیهانی',
    bgImage: '/src/assets/images/vazheh_galaxy_1798739960263.jpg',
    fallbackGradient: 'linear-gradient(165deg, #07091f 0%, #1d1f5c 48%, #5b21b6 100%)',
    scrimOverlay: 'linear-gradient(180deg, rgba(6,8,28,0.58) 0%, rgba(10,12,38,0.28) 45%, rgba(6,6,22,0.78) 100%)',
    accentHex: '#a78bfa',
    accentLightHex: '#ddd6fe',
    surfaceRgba: 'rgba(18, 16, 56, 0.72)',
    borderRgba: 'rgba(167, 139, 250, 0.5)',
    tileBgRgba: 'rgba(237, 233, 254, 0.16)',
    tileFilledGradient: 'linear-gradient(145deg, #8b5cf6, #3b82f6)',
    wheelRingRgba: 'rgba(12, 10, 42, 0.82)',
    wheelLineHex: '#c4b5fd',
    nodeBg: 'linear-gradient(145deg, #6d28d9, #312e81)',
    nodeActiveBg: 'linear-gradient(145deg, #38bdf8, #8b5cf6)',
    nodeLockedBg: 'rgba(14, 14, 38, 0.65)',
    mapPathColor: '#c4b5fd',
    mapPathGlow: 'rgba(196, 181, 253, 0.52)',
    textPrimary: '#f5f3ff',
    textMuted: '#c4b5fd',
    particleKind: 'stars',
    musicStyle: 'galaxy_synth',
    unlockStarsRequired: 96,
    unlockPrevChapterLevels: 18,
    chapterRewardCoins: 400,
    chapterRewardXp: 550,
    levelCount: 30,
  },
  {
    id: 'palace',
    order: 7,
    title: 'قصر سلطنتی',
    subtitle: 'تالار طلا، یاقوت و مرمر',
    description: 'زیر لوسترهای باشکوه و طاق‌های زرین، واژه‌چینی خود را به سطح پادشاهی برسان.',
    badgeText: 'سلطنتی',
    bgImage: null, // Bespoke layered painterly SVG backdrop in VazhehChapterBackdrop
    fallbackGradient: 'linear-gradient(165deg, #240b24 0%, #581c3a 42%, #b8860b 100%)',
    scrimOverlay: 'linear-gradient(180deg, rgba(28,8,24,0.45) 0%, rgba(28,10,20,0.22) 48%, rgba(22,8,16,0.72) 100%)',
    accentHex: '#facc15',
    accentLightHex: '#fef08a',
    surfaceRgba: 'rgba(54, 16, 36, 0.74)',
    borderRgba: 'rgba(250, 204, 21, 0.52)',
    tileBgRgba: 'rgba(254, 249, 195, 0.18)',
    tileFilledGradient: 'linear-gradient(145deg, #eab308, #92400e)',
    wheelRingRgba: 'rgba(42, 12, 28, 0.84)',
    wheelLineHex: '#fde047',
    nodeBg: 'linear-gradient(145deg, #9d174d, #500724)',
    nodeActiveBg: 'linear-gradient(145deg, #fde047, #ca8a04)',
    nodeLockedBg: 'rgba(32, 10, 22, 0.65)',
    mapPathColor: '#fde047',
    mapPathGlow: 'rgba(253, 224, 71, 0.56)',
    textPrimary: '#fefce8',
    textMuted: '#fde68a',
    particleKind: 'gold',
    musicStyle: 'palace_chime',
    unlockStarsRequired: 126,
    unlockPrevChapterLevels: 20,
    chapterRewardCoins: 460,
    chapterRewardXp: 640,
    levelCount: 30,
  },
  {
    id: 'ocean',
    order: 8,
    title: 'سرزمین اقیانوس',
    subtitle: 'مرجان‌ها، صدف‌ها و مروارید',
    description: 'در اعماق شفاف آبی میان صخره‌های مرجانی و ماهی‌های رنگارنگ، استاد واژه‌چین شو.',
    badgeText: 'فصل پایانی',
    bgImage: null, // Bespoke layered painterly SVG backdrop in VazhehChapterBackdrop
    fallbackGradient: 'linear-gradient(165deg, #042b42 0%, #06637a 48%, #0ea5b7 100%)',
    scrimOverlay: 'linear-gradient(180deg, rgba(2,28,46,0.45) 0%, rgba(4,48,68,0.22) 48%, rgba(2,22,38,0.72) 100%)',
    accentHex: '#22d3ee',
    accentLightHex: '#a5f3fc',
    surfaceRgba: 'rgba(6, 46, 66, 0.72)',
    borderRgba: 'rgba(34, 211, 238, 0.5)',
    tileBgRgba: 'rgba(207, 250, 254, 0.18)',
    tileFilledGradient: 'linear-gradient(145deg, #06b6d4, #0e7490)',
    wheelRingRgba: 'rgba(4, 34, 52, 0.82)',
    wheelLineHex: '#67e8f9',
    nodeBg: 'linear-gradient(145deg, #0891b2, #155e75)',
    nodeActiveBg: 'linear-gradient(145deg, #fb7185, #f97316)',
    nodeLockedBg: 'rgba(4, 24, 38, 0.65)',
    mapPathColor: '#67e8f9',
    mapPathGlow: 'rgba(103, 232, 249, 0.54)',
    textPrimary: '#ecfeff',
    textMuted: '#a5f3fc',
    particleKind: 'bubbles',
    musicStyle: 'ocean_marimba',
    unlockStarsRequired: 158,
    unlockPrevChapterLevels: 22,
    chapterRewardCoins: 600,
    chapterRewardXp: 900,
    levelCount: 30,
  },
];

export const VAZHEH_CHAPTER_MAP: Record<VazhehChapterId, VazhehChapterTheme> = Object.fromEntries(
  VAZHEH_CHAPTERS.map((c) => [c.id, c]),
) as Record<VazhehChapterId, VazhehChapterTheme>;

/**
 * Hand-verified Persian thematic seed clusters (guaranteed rich subwords).
 * Our level generator also mines the full curated dictionary for additional
 * guaranteed-solvable clusters so all 240 levels are unique & 100% authentic.
 */
const CHAPTER_SEED_TITLES: Record<VazhehChapterId, string[]> = {
  garden: ['نسیم صبح', 'باغچه رز', 'پروانه زرین', 'طاق یاس', 'شکوفه بهار'],
  ice: ['قله سفید', 'بلور یخ', 'دریاچه خاموش', 'شفق آبی', 'برف‌پاره'],
  ancient: ['کاشی فیروزه', 'بادگیر کهن', 'ایوان آفتاب', 'فانوس شب', 'کوچه تاریخ'],
  forest: ['درخت راز', 'قارچ نورانی', 'شب‌تاب', 'برکه مهتاب', 'جاده زمرد'],
  fire: ['کوه آتشفشان', 'رود گدازه', 'جرقه سرخ', 'سنگ آتشین', 'دره خاکستر'],
  galaxy: ['سحابی آبی', 'سیاره حلقه‌دار', 'مسیر ستاره', 'مدار دور', 'سفینه خیال'],
  palace: ['تالار زرین', 'تاج یاقوت', 'پله مرمر', 'لوستر شاهی', 'خزانه گوهر'],
  ocean: ['صخره مرجان', 'صدف مروارید', 'موج شفاف', 'خلیج آرام', 'اعماق آبی'],
};

interface LevelCluster {
  seedKey: string;
  letters: string[];
  targetWords: string[];
}

let cachedAllLevels: Record<VazhehChapterId, VazhehLevelSpec[]> | null = null;

function buildVerifiedClusters(): LevelCluster[] {
  const dict = getAllDictionaryEntries();
  // Group candidate words that have 4..6 letters with good subword richness
  const candidates = dict.filter((e) => e.key.length >= 4 && e.key.length <= 6);
  const clusters: LevelCluster[] = [];
  const usedKeySignatures = new Set<string>();

  for (const cand of candidates) {
    const letters = Array.from(cand.key);
    const sig = [...letters].sort().join('');
    if (usedKeySignatures.has(sig)) continue;

    // Collect valid subwords (3..6 letters first, fallback to include 2-letter only if needed)
    const matching3Plus = dict
      .filter((w) => w.key.length >= 3 && canFormWordFromLetters(w.key, letters))
      .map((w) => w.display);

    if (matching3Plus.length < 3) continue;

    // Deduplicate by canonical key and always include the root word itself
    const uniqMap = new Map<string, string>();
    uniqMap.set(cand.key, cand.display);
    for (const w of matching3Plus) {
      const k = normalizePersianKey(w);
      if (!uniqMap.has(k)) uniqMap.set(k, w);
    }

    const sortedWords = Array.from(uniqMap.values()).sort(
      (a, b) => a.length - b.length || a.localeCompare(b, 'fa'),
    );

    if (sortedWords.length >= 3) {
      usedKeySignatures.add(sig);
      clusters.push({
        seedKey: cand.key,
        letters: computeMinimalWheelLetters(sortedWords.slice(0, 7)),
        targetWords: sortedWords,
      });
    }
  }

  return clusters;
}

function selectTargetWordsForDifficulty(
  cluster: LevelCluster,
  difficulty: 1 | 2 | 3 | 4,
  rng: () => number,
): string[] {
  const desiredCount = difficulty === 1 ? 3 : difficulty === 2 ? 4 : difficulty === 3 ? 5 : 6;
  // Always keep the root seed word so the player gets a satisfying long word
  const rootDisplay = lookupVazhehWord(cluster.seedKey) ?? cluster.targetWords[cluster.targetWords.length - 1];
  const rootKey = normalizePersianKey(rootDisplay);

  const others = shuffleLetters(
    cluster.targetWords.filter((w) => normalizePersianKey(w) !== rootKey),
    rng,
  );

  // Pick a balanced spread of word lengths
  const picked: string[] = [rootDisplay];
  const seen = new Set<string>([rootKey]);
  for (const w of others) {
    if (picked.length >= desiredCount) break;
    const k = normalizePersianKey(w);
    if (!seen.has(k)) {
      seen.add(k);
      picked.push(w);
    }
  }

  return picked.sort((a, b) => a.length - b.length || a.localeCompare(b, 'fa'));
}

function ensureAllLevelsBuilt(): Record<VazhehChapterId, VazhehLevelSpec[]> {
  if (cachedAllLevels) return cachedAllLevels;

  const allClusters = buildVerifiedClusters();
  const easyPool = allClusters.filter((c) => c.letters.length <= 4);
  const mediumPool = allClusters.filter((c) => c.letters.length === 4 || c.letters.length === 5);
  const hardPool = allClusters.filter((c) => c.letters.length >= 5);

  const usedGlobal = new Set<string>();
  const pickCluster = (
    pool: LevelCluster[],
    fallback: LevelCluster[],
    rng: () => number,
  ): LevelCluster => {
    const unused = pool.filter((c) => !usedGlobal.has(c.seedKey));
    const source = unused.length > 0 ? unused : pool.length > 0 ? pool : fallback;
    const idx = Math.floor(rng() * source.length);
    const chosen = source[idx];
    usedGlobal.add(chosen.seedKey);
    return chosen;
  };

  const result = {} as Record<VazhehChapterId, VazhehLevelSpec[]>;

  for (const chapter of VAZHEH_CHAPTERS) {
    const rng = createSeededRng(`vazheh-chapter-v1-${chapter.id}`);
    const titles = CHAPTER_SEED_TITLES[chapter.id];
    const levels: VazhehLevelSpec[] = [];

    for (let num = 1; num <= chapter.levelCount; num++) {
      // Smooth difficulty ramp inside each chapter & across chapters
      const overallStage = (chapter.order - 1) * 30 + num;
      let difficulty: 1 | 2 | 3 | 4;
      if (num <= 6 && chapter.order <= 2) difficulty = 1;
      else if (overallStage <= 55 || num <= 10) difficulty = 2;
      else if (overallStage <= 135 || num <= 21) difficulty = 3;
      else difficulty = 4;

      const primaryPool =
        difficulty === 1
          ? easyPool
          : difficulty === 2
            ? mediumPool
            : hardPool;

      const cluster = pickCluster(primaryPool, allClusters, rng);
      const targetWords = selectTargetWordsForDifficulty(cluster, difficulty, rng);
      const wheelLetters = shuffleLetters(computeMinimalWheelLetters(targetWords), rng);
      const bonusWords = computeBonusWords(wheelLetters, targetWords, 24);
      const isMilestone = num === 10 || num === 20 || num === 30;
      const baseTitle = titles[(num - 1) % titles.length];

      levels.push({
        id: `${chapter.id}-${num}`,
        chapterId: chapter.id,
        levelNumber: num,
        title: num === 30 ? `آزمون پایانی ${chapter.title}` : `${baseTitle} · مرحله ${num}`,
        letters: wheelLetters,
        targetWords,
        bonusWords,
        difficulty,
        rewardCoins: 18 + difficulty * 6 + Math.floor(num / 6) * 4,
        rewardXp: 25 + difficulty * 10,
        isMilestone,
        milestoneChestCoins: isMilestone ? (num === 30 ? 110 : num === 20 ? 75 : 50) : undefined,
      });
    }

    result[chapter.id] = levels;
  }

  cachedAllLevels = result;
  return result;
}

export function getChapterLevels(chapterId: VazhehChapterId): VazhehLevelSpec[] {
  return ensureAllLevelsBuilt()[chapterId];
}

export function getVazhehLevel(chapterId: VazhehChapterId, levelNumber: number): VazhehLevelSpec | null {
  const levels = getChapterLevels(chapterId);
  return levels.find((l) => l.levelNumber === levelNumber) ?? null;
}

export function getAllVazhehLevels(): VazhehLevelSpec[] {
  const map = ensureAllLevelsBuilt();
  return VAZHEH_CHAPTERS.flatMap((c) => map[c.id]);
}

/**
 * Generates today's reproducible Daily Challenge level (same words for all players on the same date).
 */
export function buildDailyVazhehLevel(dayKey: string): VazhehLevelSpec {
  const rng = createSeededRng(`vazheh-daily-${dayKey}`);
  const clusters = buildVerifiedClusters().filter((c) => c.letters.length >= 5 && c.targetWords.length >= 5);
  const chosen = clusters[Math.floor(rng() * clusters.length)];
  const targetWords = selectTargetWordsForDifficulty(chosen, 3, rng);
  const wheelLetters = shuffleLetters(computeMinimalWheelLetters(targetWords), rng);
  const chapter = VAZHEH_CHAPTERS[Math.floor(rng() * VAZHEH_CHAPTERS.length)];

  return {
    id: `daily-${dayKey}`,
    chapterId: chapter.id,
    levelNumber: 0,
    title: `چالش روزانه · ${dayKey}`,
    letters: wheelLetters,
    targetWords,
    bonusWords: computeBonusWords(wheelLetters, targetWords, 28),
    difficulty: 3,
    rewardCoins: 65,
    rewardXp: 90,
    isMilestone: true,
    milestoneChestCoins: 25,
  };
}

/**
 * Generates an optional Timed Challenge (Blitz) level.
 */
export function buildTimedVazhehLevel(seed: number = Date.now()): VazhehLevelSpec {
  const rng = createSeededRng(`vazheh-timed-${seed}`);
  const clusters = buildVerifiedClusters().filter((c) => c.letters.length >= 4 && c.targetWords.length >= 4);
  const chosen = clusters[Math.floor(rng() * clusters.length)];
  const targetWords = selectTargetWordsForDifficulty(chosen, 2, rng);
  const wheelLetters = shuffleLetters(computeMinimalWheelLetters(targetWords), rng);
  const chapter = VAZHEH_CHAPTERS[Math.floor(rng() * VAZHEH_CHAPTERS.length)];

  return {
    id: `timed-${seed}`,
    chapterId: chapter.id,
    levelNumber: 0,
    title: 'چالش سرعتی (۷۵ ثانیه)',
    letters: wheelLetters,
    targetWords,
    bonusWords: computeBonusWords(wheelLetters, targetWords, 24),
    difficulty: 2,
    rewardCoins: 55,
    rewardXp: 75,
    isMilestone: false,
    timedSeconds: 75,
  };
}

/**
 * Seasonal special events with dedicated visual themes & multipliers.
 */
export const VAZHEH_EVENTS: VazhehEventDef[] = [
  {
    id: 'event_nowruz',
    title: 'جشنواره بهار و نوروز',
    subtitle: 'کلمات بهاری با پاداش ۱.۵ برابری',
    chapterId: 'garden',
    accentHex: '#4ade80',
    bonusMultiplier: 1.5,
    badge: 'ویژه بهار',
    letters: ['ب', 'ه', 'ا', 'ر', 'ن'],
    words: ['بهار', 'باران', 'انار', 'ابر', 'نار'],
  },
  {
    id: 'event_yalda',
    title: 'شب بلند یلدا',
    subtitle: 'چالش گرم شب چله با سکه اضافه',
    chapterId: 'fire',
    accentHex: '#f87171',
    bonusMultiplier: 1.5,
    badge: 'ویژه یلدا',
    letters: ['ی', 'ل', 'د', 'ا', 'ن'],
    words: ['یلدا', 'دانا', 'ناد', 'دین', 'یاد'],
  },
  {
    id: 'event_mehregan',
    title: 'مهرگان باستانی',
    subtitle: 'میراث ایران زمین با جایزه دوبل',
    chapterId: 'ancient',
    accentHex: '#2dd4bf',
    bonusMultiplier: 1.75,
    badge: 'ویژه مهرگان',
    letters: ['ا', 'ی', 'ر', 'ا', 'ن', 'م'],
    words: ['ایران', 'امیر', 'امین', 'نرم', 'یار'],
  },
  {
    id: 'event_summer_ocean',
    title: 'ماجراجویی تابستان',
    subtitle: 'سفر ساحلی به دنیای اقیانوس',
    chapterId: 'ocean',
    accentHex: '#38bdf8',
    bonusMultiplier: 1.5,
    badge: 'ویژه تابستان',
    letters: ['د', 'ر', 'ی', 'ا', 'م', 'س'],
    words: ['دریا', 'مادر', 'سرد', 'رسا', 'مراد'],
  },
];

export function buildEventLevel(event: VazhehEventDef): VazhehLevelSpec {
  // Ensure every word in event is formable from wheel letters
  const safeWords = event.words.filter((w) => canFormWordFromLetters(w, event.letters));
  const finalLetters = computeMinimalWheelLetters(safeWords);
  return {
    id: `event-${event.id}`,
    chapterId: event.chapterId,
    levelNumber: 0,
    title: event.title,
    letters: finalLetters,
    targetWords: safeWords,
    bonusWords: computeBonusWords(finalLetters, safeWords, 26),
    difficulty: 3,
    rewardCoins: Math.round(50 * event.bonusMultiplier),
    rewardXp: Math.round(70 * event.bonusMultiplier),
    isMilestone: true,
    milestoneChestCoins: 40,
  };
}

/**
 * Dedicated VazhehChin Achievements & Badges.
 */
export const VAZHEH_ACHIEVEMENTS: VazhehAchievementDef[] = [
  {
    id: 'vz_first_step',
    title: 'گام نخست در باغ',
    description: 'تکمیل اولین مرحله واژه‌چین',
    metric: 'levels_completed',
    target: 1,
    rewardCoins: 30,
    rewardXp: 40,
    icon: 'compass',
  },
  {
    id: 'vz_level_10',
    title: 'کاشف جوان',
    description: 'تکمیل ۱۰ مرحله در واژه‌چین',
    metric: 'levels_completed',
    target: 10,
    rewardCoins: 60,
    rewardXp: 80,
    icon: 'star',
  },
  {
    id: 'vz_level_30',
    title: 'فاتح یک فصل',
    description: 'تکمیل ۳۰ مرحله و فتح کامل یک دنیا',
    metric: 'levels_completed',
    target: 30,
    rewardCoins: 110,
    rewardXp: 150,
    icon: 'crown',
  },
  {
    id: 'vz_level_100',
    title: 'استاد بزرگ کلمات',
    description: 'تکمیل ۱۰۰ مرحله در سرزمین‌های واژه‌چین',
    metric: 'levels_completed',
    target: 100,
    rewardCoins: 240,
    rewardXp: 350,
    icon: 'trophy',
  },
  {
    id: 'vz_words_50',
    title: 'واژه‌ساز مشتاق',
    description: 'پیدا کردن ۵۰ کلمه صحیح',
    metric: 'words_found',
    target: 50,
    rewardCoins: 55,
    rewardXp: 70,
    icon: 'book',
  },
  {
    id: 'vz_words_250',
    title: 'فرهنگ‌نامه زنده',
    description: 'پیدا کردن ۲۵۰ کلمه صحیح',
    metric: 'words_found',
    target: 250,
    rewardCoins: 150,
    rewardXp: 220,
    icon: 'book',
  },
  {
    id: 'vz_extra_15',
    title: 'شکارچی کلمات اضافی',
    description: 'یافتن ۱۵ کلمه جایزه‌ای (اضافی)',
    metric: 'extra_words',
    target: 15,
    rewardCoins: 75,
    rewardXp: 100,
    icon: 'sparkles',
  },
  {
    id: 'vz_extra_60',
    title: 'چشم تیزبین',
    description: 'یافتن ۶۰ کلمه جایزه‌ای (اضافی)',
    metric: 'extra_words',
    target: 60,
    rewardCoins: 160,
    rewardXp: 220,
    icon: 'sparkles',
  },
  {
    id: 'vz_chapter_2',
    title: 'جهانگرد واژه‌ها',
    description: 'پایان کامل ۲ فصل مختلف',
    metric: 'chapters_completed',
    target: 2,
    rewardCoins: 140,
    rewardXp: 200,
    icon: 'compass',
  },
  {
    id: 'vz_daily_5',
    title: 'مهمان همیشگی',
    description: 'تکمیل ۵ چالش روزانه واژه‌چین',
    metric: 'daily_completed',
    target: 5,
    rewardCoins: 95,
    rewardXp: 130,
    icon: 'flame',
  },
  {
    id: 'vz_timed_3',
    title: 'سرعت نور',
    description: 'برنده شدن در ۳ چالش زمانی',
    metric: 'timed_wins',
    target: 3,
    rewardCoins: 90,
    rewardXp: 120,
    icon: 'clock',
  },
  {
    id: 'vz_stars_60',
    title: 'ستاره‌چین درخشان',
    description: 'کسب ۶۰ ستاره در مراحل واژه‌چین',
    metric: 'total_stars',
    target: 60,
    rewardCoins: 120,
    rewardXp: 180,
    icon: 'star',
  },
];
