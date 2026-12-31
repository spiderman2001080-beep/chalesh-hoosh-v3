export interface DiffPoint {
  id: string;
  x: number; // 0..320 SVG coordinate
  y: number; // 0..200 SVG coordinate
  r: number; // hit radius in SVG coords
  label: string;
  kind: 'color' | 'missing' | 'shift' | 'extra';
  colorAlt?: string;
}

export interface SpotDiffLevelSpec {
  id: string;
  number: number;
  title: string;
  theme: 'courtyard' | 'night' | 'lab' | 'garden' | 'beach' | 'clockshop' | 'bazaar' | 'camp' | 'study' | 'mountain' | 'aquarium' | 'pottery';
  timeLimitSec: number;
  palette: {
    skyTop: string;
    skyBottom: string;
    ground: string;
    accent1: string;
    accent2: string;
    accent3: string;
  };
  diffs: DiffPoint[];
  rewardCoins: number;
  rewardXp: number;
}

export const SPOT_DIFF_LEVELS: SpotDiffLevelSpec[] = [
  {
    id: 'dif-1',
    number: 1,
    title: 'حیاط ایرانی',
    theme: 'courtyard',
    timeLimitSec: 75,
    palette: { skyTop: '#38bdf8', skyBottom: '#bae6fd', ground: '#d6c29f', accent1: '#0284c7', accent2: '#f59e0b', accent3: '#10b981' },
    diffs: [
      { id: 'd1', x: 64, y: 42, r: 24, label: 'رنگ خورشید', kind: 'color', colorAlt: '#fb7185' },
      { id: 'd2', x: 162, y: 146, r: 26, label: 'قو داخل حوض', kind: 'missing' },
      { id: 'd3', x: 258, y: 84, r: 24, label: 'فانوس دیوار', kind: 'color', colorAlt: '#34d399' },
    ],
    rewardCoins: 35,
    rewardXp: 40,
  },
  {
    id: 'dif-2',
    number: 2,
    title: 'شب پرستاره',
    theme: 'night',
    timeLimitSec: 75,
    palette: { skyTop: '#0f172a', skyBottom: '#312e81', ground: '#1e1b4b', accent1: '#fde047', accent2: '#a855f7', accent3: '#38bdf8' },
    diffs: [
      { id: 'd1', x: 58, y: 46, r: 24, label: 'هلال ماه', kind: 'color', colorAlt: '#f472b6' },
      { id: 'd2', x: 185, y: 36, r: 22, label: 'ستاره اضافی', kind: 'extra' },
      { id: 'd3', x: 250, y: 128, r: 26, label: 'چراغ پنجره', kind: 'missing' },
    ],
    rewardCoins: 40,
    rewardXp: 45,
  },
  {
    id: 'dif-3',
    number: 3,
    title: 'آزمایشگاه رنگین',
    theme: 'lab',
    timeLimitSec: 80,
    palette: { skyTop: '#0d3b3e', skyBottom: '#134e4a', ground: '#334155', accent1: '#2dd4bf', accent2: '#f43f5e', accent3: '#fbbf24' },
    diffs: [
      { id: 'd1', x: 66, y: 122, r: 24, label: 'رنگ مایع ارلن', kind: 'color', colorAlt: '#a855f7' },
      { id: 'd2', x: 158, y: 66, r: 22, label: 'حباب بالای ظرف', kind: 'extra' },
      { id: 'd3', x: 248, y: 122, r: 24, label: 'لوله آزمایش', kind: 'missing' },
      { id: 'd4', x: 158, y: 146, r: 22, label: 'دکمه دستگاه', kind: 'color', colorAlt: '#38bdf8' },
    ],
    rewardCoins: 45,
    rewardXp: 55,
  },
  {
    id: 'dif-4',
    number: 4,
    title: 'باغ پرندگان',
    theme: 'garden',
    timeLimitSec: 85,
    palette: { skyTop: '#60a5fa', skyBottom: '#dbeafe', ground: '#22c55e', accent1: '#fb7185', accent2: '#facc15', accent3: '#14b8a6' },
    diffs: [
      { id: 'd1', x: 78, y: 68, r: 24, label: 'پرنده روی شاخه', kind: 'color', colorAlt: '#fb923c' },
      { id: 'd2', x: 162, y: 138, r: 24, label: 'گل وسط چمن', kind: 'missing' },
      { id: 'd3', x: 244, y: 50, r: 22, label: 'ابر سفید', kind: 'extra' },
      { id: 'd4', x: 266, y: 148, r: 22, label: 'سنگ ریز', kind: 'color', colorAlt: '#a78bfa' },
    ],
    rewardCoins: 50,
    rewardXp: 60,
  },
  {
    id: 'dif-5',
    number: 5,
    title: 'ساحل آفتابی',
    theme: 'beach',
    timeLimitSec: 85,
    palette: { skyTop: '#0ea5e9', skyBottom: '#7dd3fc', ground: '#fde68a', accent1: '#ef4444', accent2: '#f59e0b', accent3: '#0284c7' },
    diffs: [
      { id: 'd1', x: 84, y: 120, r: 26, label: 'رنگ چتر ساحلی', kind: 'color', colorAlt: '#8b5cf6' },
      { id: 'd2', x: 196, y: 98, r: 22, label: 'بادبان قایق', kind: 'missing' },
      { id: 'd3', x: 264, y: 40, r: 22, label: 'مرغ دریایی', kind: 'extra' },
      { id: 'd4', x: 144, y: 162, r: 22, label: 'صدف دریایی', kind: 'color', colorAlt: '#ec4899' },
    ],
    rewardCoins: 55,
    rewardXp: 65,
  },
  {
    id: 'dif-6',
    number: 6,
    title: 'کارگاه ساعت‌ساز',
    theme: 'clockshop',
    timeLimitSec: 90,
    palette: { skyTop: '#292524', skyBottom: '#44403c', ground: '#57534e', accent1: '#fbbf24', accent2: '#38bdf8', accent3: '#fb7185' },
    diffs: [
      { id: 'd1', x: 76, y: 74, r: 24, label: 'رنگ صفحه ساعت', kind: 'color', colorAlt: '#34d399' },
      { id: 'd2', x: 168, y: 60, r: 22, label: 'چرخ‌دنده کوچک', kind: 'missing' },
      { id: 'd3', x: 256, y: 76, r: 24, label: 'زنگوله', kind: 'extra' },
      { id: 'd4', x: 122, y: 152, r: 22, label: 'پیچ‌گوشتی', kind: 'color', colorAlt: '#a855f7' },
      { id: 'd5', x: 234, y: 156, r: 22, label: 'پیچ برنجی', kind: 'missing' },
    ],
    rewardCoins: 65,
    rewardXp: 75,
  },
  {
    id: 'dif-7',
    number: 7,
    title: 'بازار سنتی',
    theme: 'bazaar',
    timeLimitSec: 90,
    palette: { skyTop: '#92400e', skyBottom: '#b45309', ground: '#78350f', accent1: '#fde047', accent2: '#14b8a6', accent3: '#f43f5e' },
    diffs: [
      { id: 'd1', x: 64, y: 58, r: 22, label: 'فانوس چپ', kind: 'color', colorAlt: '#38bdf8' },
      { id: 'd2', x: 160, y: 126, r: 24, label: 'گلدان سفالی', kind: 'missing' },
      { id: 'd3', x: 246, y: 64, r: 22, label: 'پرده رنگی', kind: 'color', colorAlt: '#a3e635' },
      { id: 'd4', x: 112, y: 162, r: 22, label: 'قالیچه کوچک', kind: 'extra' },
      { id: 'd5', x: 266, y: 146, r: 22, label: 'سینی مسی', kind: 'missing' },
    ],
    rewardCoins: 70,
    rewardXp: 80,
  },
  {
    id: 'dif-8',
    number: 8,
    title: 'کمپ جنگلی',
    theme: 'camp',
    timeLimitSec: 95,
    palette: { skyTop: '#1e3a8a', skyBottom: '#0f766e', ground: '#14532d', accent1: '#fb923c', accent2: '#facc15', accent3: '#ef4444' },
    diffs: [
      { id: 'd1', x: 90, y: 126, r: 26, label: 'رنگ چادر', kind: 'color', colorAlt: '#ec4899' },
      { id: 'd2', x: 184, y: 148, r: 22, label: 'شعله آتش', kind: 'missing' },
      { id: 'd3', x: 256, y: 50, r: 22, label: 'ستاره درخشان', kind: 'extra' },
      { id: 'd4', x: 46, y: 80, r: 22, label: 'برگ درخت', kind: 'color', colorAlt: '#fbbf24' },
      { id: 'd5', x: 258, y: 132, r: 22, label: 'قارچ کوچک', kind: 'extra' },
    ],
    rewardCoins: 75,
    rewardXp: 85,
  },
  {
    id: 'dif-9',
    number: 9,
    title: 'اتاق مطالعه',
    theme: 'study',
    timeLimitSec: 95,
    palette: { skyTop: '#312e81', skyBottom: '#4c1d95', ground: '#451a03', accent1: '#fbbf24', accent2: '#38bdf8', accent3: '#10b981' },
    diffs: [
      { id: 'd1', x: 70, y: 62, r: 24, label: 'جلد کتاب قرمز', kind: 'color', colorAlt: '#22d3ee' },
      { id: 'd2', x: 162, y: 132, r: 24, label: 'فنجان چای', kind: 'missing' },
      { id: 'd3', x: 248, y: 58, r: 22, label: 'قاب عکس', kind: 'color', colorAlt: '#f472b6' },
      { id: 'd4', x: 122, y: 160, r: 22, label: 'مداد آبی', kind: 'extra' },
      { id: 'd5', x: 248, y: 146, r: 22, label: 'آباژور', kind: 'color', colorAlt: '#a3e635' },
    ],
    rewardCoins: 80,
    rewardXp: 90,
  },
  {
    id: 'dif-10',
    number: 10,
    title: 'کوهستان برفی',
    theme: 'mountain',
    timeLimitSec: 100,
    palette: { skyTop: '#0284c7', skyBottom: '#e0f2fe', ground: '#f1f5f9', accent1: '#475569', accent2: '#f97316', accent3: '#0ea5e9' },
    diffs: [
      { id: 'd1', x: 64, y: 40, r: 22, label: 'رنگ آفتاب', kind: 'color', colorAlt: '#facc15' },
      { id: 'd2', x: 162, y: 78, r: 24, label: 'پرچم قله', kind: 'missing' },
      { id: 'd3', x: 248, y: 136, r: 22, label: 'آدم‌برفی', kind: 'extra' },
      { id: 'd4', x: 96, y: 146, r: 22, label: 'درخت کاج', kind: 'color', colorAlt: '#8b5cf6' },
      { id: 'd5', x: 214, y: 48, r: 22, label: 'ابر دوم', kind: 'missing' },
      { id: 'd6', x: 168, y: 158, r: 22, label: 'سنگ خاکستری', kind: 'color', colorAlt: '#ec4899' },
    ],
    rewardCoins: 90,
    rewardXp: 100,
  },
  {
    id: 'dif-11',
    number: 11,
    title: 'آکواریوم مرجانی',
    theme: 'aquarium',
    timeLimitSec: 100,
    palette: { skyTop: '#0369a1', skyBottom: '#0c4a6e', ground: '#0f766e', accent1: '#fb923c', accent2: '#f472b6', accent3: '#fde047' },
    diffs: [
      { id: 'd1', x: 76, y: 78, r: 24, label: 'ماهی نارنجی', kind: 'color', colorAlt: '#a3e635' },
      { id: 'd2', x: 164, y: 52, r: 22, label: 'حباب بزرگ', kind: 'extra' },
      { id: 'd3', x: 248, y: 92, r: 24, label: 'ماهی کوچک', kind: 'missing' },
      { id: 'd4', x: 104, y: 156, r: 22, label: 'ستاره دریایی', kind: 'color', colorAlt: '#38bdf8' },
      { id: 'd5', x: 214, y: 152, r: 22, label: 'گیاه آبی', kind: 'missing' },
      { id: 'd6', x: 268, y: 156, r: 22, label: 'صدف بنفش', kind: 'extra' },
    ],
    rewardCoins: 100,
    rewardXp: 115,
  },
  {
    id: 'dif-12',
    number: 12,
    title: 'کارگاه سفالگری',
    theme: 'pottery',
    timeLimitSec: 105,
    palette: { skyTop: '#7c2d12', skyBottom: '#9a3412', ground: '#44403c', accent1: '#fbbf24', accent2: '#06b6d4', accent3: '#f472b6' },
    diffs: [
      { id: 'd1', x: 66, y: 104, r: 24, label: 'رنگ کوزه چپ', kind: 'color', colorAlt: '#10b981' },
      { id: 'd2', x: 162, y: 100, r: 24, label: 'نقش کوزه وسط', kind: 'missing' },
      { id: 'd3', x: 254, y: 106, r: 24, label: 'قلم‌مو', kind: 'extra' },
      { id: 'd4', x: 116, y: 48, r: 22, label: 'طاقچه بالا', kind: 'color', colorAlt: '#38bdf8' },
      { id: 'd5', x: 216, y: 48, r: 22, label: 'کاسه آبی', kind: 'missing' },
      { id: 'd6', x: 162, y: 162, r: 22, label: 'قطره رنگ', kind: 'color', colorAlt: '#a855f7' },
      { id: 'd7', x: 44, y: 158, r: 22, label: 'توپ گلی', kind: 'extra' },
    ],
    rewardCoins: 120,
    rewardXp: 135,
  },
];
