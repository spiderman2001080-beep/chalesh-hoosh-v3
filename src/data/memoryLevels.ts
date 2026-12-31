export type MemoryProMode = 'classic' | 'speed' | 'concept' | 'sequence';

export interface MemoryPairDef {
  pairId: string;
  a: string;
  b: string;
  label?: string;
}

export interface MemoryLevelSpec {
  id: string;
  number: number;
  mode: MemoryProMode;
  title: string;
  subtitle: string;
  timeLimitSec: number;
  peekMs: number;
  pairs?: MemoryPairDef[];
  sequenceGrid?: number; // 3 -> 3x3, 4 -> 4x4
  sequenceLength?: number;
  rewardCoins: number;
  rewardXp: number;
}

const EMOJI_DECK_1 = [
  ['🌙', 'ماه'],
  ['☀️', 'خورشید'],
  ['⭐', 'ستاره'],
  ['🔥', 'آتش'],
  ['💧', 'آب'],
  ['🌿', 'برگ'],
  ['💎', 'الماس'],
  ['🎵', 'موسیقی'],
  ['🚀', 'موشک'],
  ['👑', 'تاج'],
] as const;

function makeClassicPairs(count: number, offset = 0): MemoryPairDef[] {
  return Array.from({ length: count }, (_, i) => {
    const item = EMOJI_DECK_1[(i + offset) % EMOJI_DECK_1.length];
    return { pairId: `p-${i}`, a: item[0], b: item[0], label: item[1] };
  });
}

export const MEMORY_PRO_LEVELS: MemoryLevelSpec[] = [
  {
    id: 'mem-1',
    number: 1,
    mode: 'classic',
    title: 'جفت‌های ساده',
    subtitle: '۴ جفت کارتی',
    timeLimitSec: 50,
    peekMs: 1400,
    pairs: makeClassicPairs(4, 0),
    rewardCoins: 35,
    rewardXp: 40,
  },
  {
    id: 'mem-2',
    number: 2,
    mode: 'sequence',
    title: 'الگوی نورانی ۱',
    subtitle: 'دنباله ۴ خانه روی شبکه ۳×۳',
    timeLimitSec: 45,
    peekMs: 0,
    sequenceGrid: 3,
    sequenceLength: 4,
    rewardCoins: 40,
    rewardXp: 45,
  },
  {
    id: 'mem-3',
    number: 3,
    mode: 'concept',
    title: 'تطبیق تصویر و واژه',
    subtitle: 'هر شکل را به نام فارسی‌اش وصل کن',
    timeLimitSec: 65,
    peekMs: 1600,
    pairs: [
      { pairId: 'c1', a: '🌙', b: 'ماه' },
      { pairId: 'c2', a: '☀️', b: 'خورشید' },
      { pairId: 'c3', a: '🔥', b: 'آتش' },
      { pairId: 'c4', a: '💧', b: 'آب' },
    ],
    rewardCoins: 45,
    rewardXp: 50,
  },
  {
    id: 'mem-4',
    number: 4,
    mode: 'classic',
    title: 'جفت‌های متوسط',
    subtitle: '۶ جفت کارتی',
    timeLimitSec: 70,
    peekMs: 1500,
    pairs: makeClassicPairs(6, 1),
    rewardCoins: 50,
    rewardXp: 55,
  },
  {
    id: 'mem-5',
    number: 5,
    mode: 'speed',
    title: 'حافظه برق‌آسا',
    subtitle: 'نگاه سریع و جفت‌یابی ۶ کارت',
    timeLimitSec: 42,
    peekMs: 2600,
    pairs: makeClassicPairs(6, 2),
    rewardCoins: 55,
    rewardXp: 65,
  },
  {
    id: 'mem-6',
    number: 6,
    mode: 'sequence',
    title: 'الگوی نورانی ۲',
    subtitle: 'دنباله ۵ خانه روی شبکه ۳×۳',
    timeLimitSec: 50,
    peekMs: 0,
    sequenceGrid: 3,
    sequenceLength: 5,
    rewardCoins: 55,
    rewardXp: 60,
  },
  {
    id: 'mem-7',
    number: 7,
    mode: 'concept',
    title: 'جفت‌های ریاضی',
    subtitle: 'معادله را به جوابش متصل کن',
    timeLimitSec: 80,
    peekMs: 1800,
    pairs: [
      { pairId: 'm1', a: '۶ × ۲', b: '۱۲' },
      { pairId: 'm2', a: '۳ × ۵', b: '۱۵' },
      { pairId: 'm3', a: '۴ × ۴', b: '۱۶' },
      { pairId: 'm4', a: '۸ + ۹', b: '۱۷' },
      { pairId: 'm5', a: '۳ × ۷', b: '۲۱' },
      { pairId: 'm6', a: '۴ × ۶', b: '۲۴' },
    ],
    rewardCoins: 65,
    rewardXp: 75,
  },
  {
    id: 'mem-8',
    number: 8,
    mode: 'classic',
    title: 'چالش ۸ جفت',
    subtitle: '۸ جفت کارتی',
    timeLimitSec: 95,
    peekMs: 1700,
    pairs: makeClassicPairs(8, 0),
    rewardCoins: 70,
    rewardXp: 80,
  },
  {
    id: 'mem-9',
    number: 9,
    mode: 'sequence',
    title: 'الگوی نورانی ۳',
    subtitle: 'دنباله ۶ خانه روی شبکه ۴×۴',
    timeLimitSec: 60,
    peekMs: 0,
    sequenceGrid: 4,
    sequenceLength: 6,
    rewardCoins: 75,
    rewardXp: 85,
  },
  {
    id: 'mem-10',
    number: 10,
    mode: 'speed',
    title: 'سرعت ذهن ۲',
    subtitle: '۸ جفت با زمان فشرده',
    timeLimitSec: 68,
    peekMs: 3000,
    pairs: makeClassicPairs(8, 2),
    rewardCoins: 80,
    rewardXp: 90,
  },
  {
    id: 'mem-11',
    number: 11,
    mode: 'concept',
    title: 'پایتخت‌ها و کشورها',
    subtitle: 'کشور را به پایتخت وصل کن',
    timeLimitSec: 85,
    peekMs: 2000,
    pairs: [
      { pairId: 'g1', a: 'ایران', b: 'تهران' },
      { pairId: 'g2', a: 'ژاپن', b: 'توکیو' },
      { pairId: 'g3', a: 'فرانسه', b: 'پاریس' },
      { pairId: 'g4', a: 'ترکیه', b: 'آنکارا' },
      { pairId: 'g5', a: 'مصر', b: 'قاهره' },
      { pairId: 'g6', a: 'ایتالیا', b: 'رم' },
    ],
    rewardCoins: 85,
    rewardXp: 95,
  },
  {
    id: 'mem-12',
    number: 12,
    mode: 'sequence',
    title: 'الگوی نورانی ۴',
    subtitle: 'دنباله ۷ خانه روی شبکه ۴×۴',
    timeLimitSec: 65,
    peekMs: 0,
    sequenceGrid: 4,
    sequenceLength: 7,
    rewardCoins: 90,
    rewardXp: 100,
  },
  {
    id: 'mem-13',
    number: 13,
    mode: 'classic',
    title: 'تالار استادان',
    subtitle: '۱۰ جفت کامل',
    timeLimitSec: 120,
    peekMs: 2200,
    pairs: makeClassicPairs(10, 0),
    rewardCoins: 100,
    rewardXp: 115,
  },
  {
    id: 'mem-14',
    number: 14,
    mode: 'speed',
    title: 'طوفان حافظه',
    subtitle: '۱۰ جفت سرعتی',
    timeLimitSec: 95,
    peekMs: 3600,
    pairs: makeClassicPairs(10, 1),
    rewardCoins: 110,
    rewardXp: 125,
  },
  {
    id: 'mem-15',
    number: 15,
    mode: 'sequence',
    title: 'استاد بزرگ الگو',
    subtitle: 'دنباله ۸ خانه روی شبکه ۴×۴',
    timeLimitSec: 75,
    peekMs: 0,
    sequenceGrid: 4,
    sequenceLength: 8,
    rewardCoins: 125,
    rewardXp: 140,
  },
];
