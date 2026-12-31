export type NumberLevelKind = 'sliding' | 'sequence' | 'target_math';

export interface SlidingLevelSpec {
  id: string;
  number: number;
  kind: 'sliding';
  title: string;
  gridSize: 3 | 4;
  initialBoard: number[]; // 0 represents blank tile; guaranteed solvable!
  parMoves: number;
  rewardCoins: number;
  rewardXp: number;
}

export interface SequenceLevelSpec {
  id: string;
  number: number;
  kind: 'sequence';
  title: string;
  sequence: (number | null)[]; // null marks the missing slot
  answer: number;
  options: number[];
  ruleHint: string;
  explanation: string;
  rewardCoins: number;
  rewardXp: number;
}

export interface TargetMathLevelSpec {
  id: string;
  number: number;
  kind: 'target_math';
  title: string;
  numbers: number[];
  target: number;
  exampleExpr: string;
  hint: string;
  rewardCoins: number;
  rewardXp: number;
}

export type NumberLevelSpec = SlidingLevelSpec | SequenceLevelSpec | TargetMathLevelSpec;

/** Returns inversion count for solvability verification */
export function countSlidingInversions(board: number[]): number {
  const nums = board.filter((n) => n !== 0);
  let inv = 0;
  for (let i = 0; i < nums.length; i++) {
    for (let j = i + 1; j < nums.length; j++) {
      if (nums[i] > nums[j]) inv++;
    }
  }
  return inv;
}

export function isSlidingBoardSolvable(board: number[], size: 3 | 4): boolean {
  const inv = countSlidingInversions(board);
  if (size === 3) {
    return inv % 2 === 0;
  }
  const blankRowFromBottom = size - Math.floor(board.indexOf(0) / size);
  if (blankRowFromBottom % 2 === 0) return inv % 2 === 1;
  return inv % 2 === 0;
}

/** Deterministic scramble via valid legal moves from solved state -> ALWAYS solvable */
function makeScrambledBoard(size: 3 | 4, moves: number, seed: number): number[] {
  const board = Array.from({ length: size * size }, (_, i) => (i + 1) % (size * size));
  let blank = size * size - 1;
  let last = -1;
  let s = seed >>> 0;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let step = 0; step < moves; step++) {
    const r = Math.floor(blank / size);
    const c = blank % size;
    const neighbors: number[] = [];
    if (r > 0) neighbors.push(blank - size);
    if (r < size - 1) neighbors.push(blank + size);
    if (c > 0) neighbors.push(blank - 1);
    if (c < size - 1) neighbors.push(blank + 1);
    const filtered = neighbors.filter((n) => n !== last);
    const pick = filtered[Math.floor(rand() * filtered.length)] ?? neighbors[0];
    board[blank] = board[pick];
    board[pick] = 0;
    last = blank;
    blank = pick;
  }
  // Ensure not trivially already solved
  if (board.every((v, i) => v === (i + 1) % (size * size))) {
    const swapIdx = blank === size * size - 1 ? blank - 1 : blank + 1;
    board[blank] = board[swapIdx];
    board[swapIdx] = 0;
  }
  return board;
}

export const NUMBER_LEVELS: NumberLevelSpec[] = [
  {
    id: 'num-1',
    number: 1,
    kind: 'sequence',
    title: 'گام‌های دوگانه',
    sequence: [2, 4, 6, 8, null],
    answer: 10,
    options: [9, 10, 11, 12],
    ruleHint: 'هر عدد با مقدار ثابتی افزایش پیدا می‌کند.',
    explanation: 'هر بار ۲ واحد اضافه می‌شود: ۸ + ۲ = ۱۰.',
    rewardCoins: 35,
    rewardXp: 40,
  },
  {
    id: 'num-2',
    number: 2,
    kind: 'sliding',
    title: 'پازل لغزنده ۳×۳ (گرم‌کردن)',
    gridSize: 3,
    initialBoard: makeScrambledBoard(3, 14, 101),
    parMoves: 18,
    rewardCoins: 45,
    rewardXp: 50,
  },
  {
    id: 'num-3',
    number: 3,
    kind: 'target_math',
    title: 'هدف طلایی: ۱۵',
    numbers: [3, 4, 5],
    target: 15,
    exampleExpr: '3 × 5',
    hint: 'حاصل‌ضرب دو عدد یا جمع سه عدد را امتحان کن!',
    rewardCoins: 45,
    rewardXp: 50,
  },
  {
    id: 'num-4',
    number: 4,
    kind: 'sequence',
    title: 'پرش‌های دوبرابری',
    sequence: [3, 6, 12, 24, null],
    answer: 48,
    options: [36, 42, 48, 52],
    ruleHint: 'بین هر دو عدد پشت‌سرهم، نسبت ضرب ثابت است.',
    explanation: 'هر عدد دو برابر قبلی می‌شود: ۲۴ × ۲ = ۴۸.',
    rewardCoins: 45,
    rewardXp: 50,
  },
  {
    id: 'num-5',
    number: 5,
    kind: 'target_math',
    title: 'هدف طلایی: ۲۴',
    numbers: [2, 4, 6, 8],
    target: 24,
    exampleExpr: '4 × 6',
    hint: 'یک ضرب ساده می‌تواند مستقیم تو را به ۲۴ برساند.',
    rewardCoins: 50,
    rewardXp: 55,
  },
  {
    id: 'num-6',
    number: 6,
    kind: 'sliding',
    title: 'پازل لغزنده ۳×۳ (چالش)',
    gridSize: 3,
    initialBoard: makeScrambledBoard(3, 28, 202),
    parMoves: 30,
    rewardCoins: 55,
    rewardXp: 60,
  },
  {
    id: 'num-7',
    number: 7,
    kind: 'sequence',
    title: 'مربع‌های کامل',
    sequence: [1, 4, 9, 16, null],
    answer: 25,
    options: [20, 24, 25, 36],
    ruleHint: 'هر عدد حاصل‌ضرب یک شمارنده در خودش است.',
    explanation: '۱²، ۲²، ۳²، ۴² و بعدی ۵² = ۲۵.',
    rewardCoins: 55,
    rewardXp: 60,
  },
  {
    id: 'num-8',
    number: 8,
    kind: 'target_math',
    title: 'هدف طلایی: ۳۲',
    numbers: [3, 5, 7, 2],
    target: 32,
    exampleExpr: '5 × 7 − 3',
    hint: 'ابتدا ۵ را در ۷ ضرب کن و سپس تفریق را امتحان کن!',
    rewardCoins: 60,
    rewardXp: 65,
  },
  {
    id: 'num-9',
    number: 9,
    kind: 'sequence',
    title: 'الگوی فیبوناچی',
    sequence: [1, 1, 2, 3, 5, null],
    answer: 8,
    options: [6, 7, 8, 9],
    ruleHint: 'هر عدد حاصل جمع دو عدد قبل از خودش است.',
    explanation: '۳ + ۵ = ۸.',
    rewardCoins: 60,
    rewardXp: 65,
  },
  {
    id: 'num-10',
    number: 10,
    kind: 'sliding',
    title: 'پازل لغزنده ۳×۳ (حرفه‌ای)',
    gridSize: 3,
    initialBoard: makeScrambledBoard(3, 46, 303),
    parMoves: 40,
    rewardCoins: 70,
    rewardXp: 75,
  },
  {
    id: 'num-11',
    number: 11,
    kind: 'target_math',
    title: 'هدف طلایی: ۵۰',
    numbers: [4, 6, 8, 2],
    target: 50,
    exampleExpr: '6 × 8 + 2',
    hint: '۶ × ۸ بسیار نزدیک به ۵۰ است!',
    rewardCoins: 65,
    rewardXp: 70,
  },
  {
    id: 'num-12',
    number: 12,
    kind: 'sequence',
    title: 'رشد فزاینده',
    sequence: [2, 5, 10, 17, null],
    answer: 26,
    options: [24, 25, 26, 28],
    ruleHint: 'اختلاف بین جملات پشت‌سرهم اعداد فرد متوالی است.',
    explanation: '+۳، +۵، +۷، و بعدی +۹: ۱۷ + ۹ = ۲۶.',
    rewardCoins: 70,
    rewardXp: 75,
  },
  {
    id: 'num-13',
    number: 13,
    kind: 'target_math',
    title: 'هدف طلایی: ۴۱',
    numbers: [5, 7, 9, 3],
    target: 41,
    exampleExpr: '5 × 7 + 9 − 3',
    hint: 'ضرب ۵ در ۷ یعنی ۳۵؛ حالا با ۹ و ۳ به ۴۱ برس.',
    rewardCoins: 75,
    rewardXp: 80,
  },
  {
    id: 'num-14',
    number: 14,
    kind: 'sliding',
    title: 'پازل لغزنده ۴×۴ (آغاز)',
    gridSize: 4,
    initialBoard: makeScrambledBoard(4, 26, 404),
    parMoves: 42,
    rewardCoins: 85,
    rewardXp: 95,
  },
  {
    id: 'num-15',
    number: 15,
    kind: 'sequence',
    title: 'الگوی دوتایی درهم',
    sequence: [10, 20, 15, 25, 20, null],
    answer: 30,
    options: [25, 28, 30, 35],
    ruleHint: 'یک‌بار ۱۰ تا اضافه می‌شود و یک‌بار ۵ تا کم!',
    explanation: '+۱۰، −۵، +۱۰، −۵، +۱۰ ← ۲۰ + ۱۰ = ۳۰.',
    rewardCoins: 80,
    rewardXp: 90,
  },
  {
    id: 'num-16',
    number: 16,
    kind: 'target_math',
    title: 'هدف طلایی: ۷۷',
    numbers: [8, 9, 5, 10],
    target: 77,
    exampleExpr: '8 × 9 + 5',
    hint: 'ضرب دو عدد بزرگتر ۸ و ۹ عدد ۷۲ می‌دهد!',
    rewardCoins: 85,
    rewardXp: 95,
  },
  {
    id: 'num-17',
    number: 17,
    kind: 'sequence',
    title: 'مکعب‌های عددی',
    sequence: [1, 8, 27, 64, null],
    answer: 125,
    options: [96, 100, 125, 144],
    ruleHint: 'هر عدد توان سوم موقعیتش در دنباله است.',
    explanation: '۱³، ۲³، ۳³، ۴³ و بعدی ۵³ = ۱۲۵.',
    rewardCoins: 90,
    rewardXp: 100,
  },
  {
    id: 'num-18',
    number: 18,
    kind: 'sliding',
    title: 'استاد پازل ۴×۴',
    gridSize: 4,
    initialBoard: makeScrambledBoard(4, 48, 505),
    parMoves: 65,
    rewardCoins: 110,
    rewardXp: 125,
  },
];
