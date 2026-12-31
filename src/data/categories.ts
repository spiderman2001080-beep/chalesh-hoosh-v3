import { CategoryId, CategoryInfo, Difficulty, DifficultyConfig, SelectionCategoryId } from '../types/game';

export const CATEGORIES: CategoryInfo[] = [
  {
    id: 'general',
    title: 'اطلاعات عمومی',
    shortDesc: 'دانستنی‌های روز و جالب',
    gradient: 'from-violet-400 via-purple-500 to-indigo-600',
    bevel: '#3b0764',
    glow: 'rgba(168, 85, 247, 0.45)',
    accent: '#e9d5ff',
  },
  {
    id: 'science',
    title: 'علوم',
    shortDesc: 'فیزیک، شیمی، زیست و فضا',
    gradient: 'from-cyan-300 via-teal-500 to-blue-600',
    bevel: '#0e4f68',
    glow: 'rgba(34, 211, 238, 0.45)',
    accent: '#cffafe',
  },
  {
    id: 'geography',
    title: 'جغرافیا',
    shortDesc: 'کشورها، پایتخت‌ها و طبیعت',
    gradient: 'from-sky-400 via-blue-500 to-indigo-600',
    bevel: '#1e3a8a',
    glow: 'rgba(56, 189, 248, 0.45)',
    accent: '#bae6fd',
  },
  {
    id: 'history',
    title: 'تاریخ',
    shortDesc: 'تمدن‌ها و رویدادهای ماندگار',
    gradient: 'from-amber-300 via-yellow-500 to-orange-500',
    bevel: '#92400e',
    glow: 'rgba(250, 204, 21, 0.45)',
    accent: '#fef08a',
  },
  {
    id: 'movies',
    title: 'فیلم و سریال',
    shortDesc: 'سینما، انیمیشن و شاهکارها',
    gradient: 'from-fuchsia-400 via-purple-500 to-pink-600',
    bevel: '#701a75',
    glow: 'rgba(232, 121, 249, 0.45)',
    accent: '#f5d0fe',
  },
  {
    id: 'games',
    title: 'بازی‌های ویدیویی',
    shortDesc: 'دنیای گیم و شخصیت‌ها',
    gradient: 'from-indigo-400 via-blue-500 to-cyan-500',
    bevel: '#1e3a8a',
    glow: 'rgba(99, 102, 241, 0.45)',
    accent: '#c7d2fe',
  },
  {
    id: 'riddles',
    title: 'معما و هوش',
    shortDesc: 'چیستان و چالش‌های منطقی',
    gradient: 'from-yellow-300 via-amber-400 to-purple-500',
    bevel: '#581c87',
    glow: 'rgba(251, 191, 36, 0.45)',
    accent: '#fef9c3',
  },
  {
    id: 'sports',
    title: 'ورزش',
    shortDesc: 'فوتبال، المپیک و رکوردها',
    gradient: 'from-emerald-300 via-teal-500 to-cyan-600',
    bevel: '#115e59',
    glow: 'rgba(52, 211, 153, 0.45)',
    accent: '#a7f3d0',
  },
];

export const CATEGORY_MAP: Record<CategoryId, CategoryInfo> = CATEGORIES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<CategoryId, CategoryInfo>,
);

export function getCategoryTitle(id: SelectionCategoryId): string {
  if (id === 'mixed') return 'چالش ترکیبی';
  return CATEGORY_MAP[id]?.title ?? 'اطلاعات عمومی';
}

export const DIFFICULTIES: DifficultyConfig[] = [
  {
    id: 'easy',
    title: 'آسان',
    subtitle: 'شروع پرانرژی و دوستانه',
    timeSeconds: 20,
    basePoints: 100,
    multiplier: 1,
    gradient: 'from-emerald-400 via-teal-500 to-cyan-500',
    bevel: '#115e59',
    borderColor: 'border-emerald-200',
  },
  {
    id: 'medium',
    title: 'متوسط',
    subtitle: 'تعادل هیجان و سرعت',
    timeSeconds: 15,
    basePoints: 150,
    multiplier: 1.5,
    gradient: 'from-sky-400 via-blue-500 to-indigo-600',
    bevel: '#1e3a8a',
    borderColor: 'border-cyan-200',
  },
  {
    id: 'hard',
    title: 'سخت',
    subtitle: 'نبرد حرفه‌ای‌های هوش',
    timeSeconds: 10,
    basePoints: 200,
    multiplier: 2,
    gradient: 'from-fuchsia-500 via-purple-600 to-amber-500',
    bevel: '#4c1d95',
    borderColor: 'border-yellow-200',
  },
];

export const DIFFICULTY_MAP: Record<Difficulty, DifficultyConfig> = DIFFICULTIES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<Difficulty, DifficultyConfig>,
);
