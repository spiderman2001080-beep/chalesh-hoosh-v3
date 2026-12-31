import {
  AppearanceConfig,
  AppThemeId,
  ThemeCustomColors,
  WallpaperFilters,
} from '../types/game';

export type CanonicalThemeId =
  | 'neon_purple'
  | 'cosmic_purple'
  | 'ocean_cyan'
  | 'royal_gold'
  | 'emerald_arena'
  | 'fiery_red'
  | 'minimal_white'
  | 'crystal_glass'
  | 'cyberpunk'
  | 'galactic';

export interface ThemePalette {
  bgColor: string;
  bgSecondary: string;
  surface: string;
  surfaceElevated: string;
  primary: string;
  secondary: string;
  accent: string;
  button: string;
  text: string;
  textMuted: string;
  topBar: string;
  bottomNav: string;
  borderColor: string;
  panelOpacity: number;
  glassBlurPx: number;
}

export interface AppThemeConfig {
  id: CanonicalThemeId;
  labelFa: string;
  labelEn: string;
  descFa: string;
  descEn: string;
  isLight: boolean;
  swatchClass: string;
  previewGradient: string;
  overlayGradient: string;
  bgColor: string;
  navBg: string;
  palette: ThemePalette;
}

export const DEFAULT_WALLPAPER_FILTERS: WallpaperFilters = {
  darkness: 38,
  brightness: 95,
  blur: 0,
  opacity: 92,
};

export const APP_THEMES: AppThemeConfig[] = [
  {
    id: 'cosmic_purple',
    labelFa: 'مشکی و بنفش فضایی',
    labelEn: 'Space Black & Purple',
    descFa: 'تم اصلی کیهانی با کنتراست بالا',
    descEn: 'Original cosmic dark purple',
    isLight: false,
    swatchClass: 'from-violet-600 via-purple-900 to-slate-950',
    previewGradient: 'linear-gradient(135deg, #0c0620 0%, #241259 52%, #6d28d9 100%)',
    overlayGradient:
      'radial-gradient(circle at 20% 20%, rgba(168,85,247,0.24), transparent 55%), radial-gradient(circle at 80% 80%, rgba(34,211,238,0.18), transparent 55%)',
    bgColor: '#13092f',
    navBg: 'bg-[#1a1045]/95',
    palette: {
      bgColor: '#13092f',
      bgSecondary: '#211252',
      surface: '#26175d',
      surfaceElevated: '#362180',
      primary: '#7c3aed',
      secondary: '#06b6d4',
      accent: '#fbbf24',
      button: '#f59e0b',
      text: '#f8fafc',
      textMuted: '#c7d2fe',
      topBar: '#1a1045',
      bottomNav: '#160d3b',
      borderColor: 'rgba(167, 139, 250, 0.38)',
      panelOpacity: 0.88,
      glassBlurPx: 14,
    },
  },
  {
    id: 'neon_purple',
    labelFa: 'بنفش نئونی',
    labelEn: 'Neon Purple',
    descFa: 'درخشش ارغوانی و آبی الکتریک',
    descEn: 'Electric magenta & violet glow',
    isLight: false,
    swatchClass: 'from-fuchsia-500 via-purple-600 to-violet-950',
    previewGradient: 'linear-gradient(135deg, #1b0436 0%, #581c87 48%, #d946ef 100%)',
    overlayGradient:
      'radial-gradient(circle at 18% 18%, rgba(232,121,249,0.3), transparent 52%), radial-gradient(circle at 82% 82%, rgba(56,189,248,0.24), transparent 54%)',
    bgColor: '#180533',
    navBg: 'bg-[#210744]/95',
    palette: {
      bgColor: '#180533',
      bgSecondary: '#2b0957',
      surface: '#2d0c59',
      surfaceElevated: '#441282',
      primary: '#c026d3',
      secondary: '#38bdf8',
      accent: '#f472b6',
      button: '#d946ef',
      text: '#fdf4ff',
      textMuted: '#f0abfc',
      topBar: '#220747',
      bottomNav: '#1b0539',
      borderColor: 'rgba(232, 121, 249, 0.45)',
      panelOpacity: 0.86,
      glassBlurPx: 16,
    },
  },
  {
    id: 'ocean_cyan',
    labelFa: 'آبی اقیانوسی',
    labelEn: 'Ocean Blue',
    descFa: 'اعماق آبی فیروزه‌ای و آرامش‌بخش',
    descEn: 'Deep sea cyan and cobalt',
    isLight: false,
    swatchClass: 'from-cyan-400 via-sky-600 to-blue-950',
    previewGradient: 'linear-gradient(135deg, #06182c 0%, #0c4a6e 52%, #06b6d4 100%)',
    overlayGradient:
      'radial-gradient(circle at 20% 20%, rgba(56,189,248,0.28), transparent 55%), radial-gradient(circle at 80% 85%, rgba(45,212,191,0.22), transparent 55%)',
    bgColor: '#071b33',
    navBg: 'bg-[#0b1e38]/95',
    palette: {
      bgColor: '#071b33',
      bgSecondary: '#0c2c52',
      surface: '#0d2f52',
      surfaceElevated: '#124372',
      primary: '#0284c7',
      secondary: '#2dd4bf',
      accent: '#38bdf8',
      button: '#06b6d4',
      text: '#f0f9ff',
      textMuted: '#bae6fd',
      topBar: '#0a2442',
      bottomNav: '#071d36',
      borderColor: 'rgba(103, 232, 249, 0.38)',
      panelOpacity: 0.86,
      glassBlurPx: 14,
    },
  },
  {
    id: 'royal_gold',
    labelFa: 'طلایی سلطنتی',
    labelEn: 'Royal Gold',
    descFa: 'شکوه مشکی و طلای کهربایی',
    descEn: 'Obsidian black with warm gold',
    isLight: false,
    swatchClass: 'from-amber-300 via-yellow-600 to-stone-950',
    previewGradient: 'linear-gradient(135deg, #171108 0%, #422c0c 52%, #d97706 100%)',
    overlayGradient:
      'radial-gradient(circle at 24% 16%, rgba(251,191,36,0.26), transparent 52%), radial-gradient(circle at 78% 82%, rgba(217,119,6,0.18), transparent 55%)',
    bgColor: '#161007',
    navBg: 'bg-[#1f1609]/95',
    palette: {
      bgColor: '#161007',
      bgSecondary: '#2a1d0c',
      surface: '#2b1e0c',
      surfaceElevated: '#412d10',
      primary: '#b45309',
      secondary: '#eab308',
      accent: '#fde047',
      button: '#f59e0b',
      text: '#fffbeb',
      textMuted: '#fde68a',
      topBar: '#201608',
      bottomNav: '#181107',
      borderColor: 'rgba(251, 191, 36, 0.42)',
      panelOpacity: 0.9,
      glassBlurPx: 14,
    },
  },
  {
    id: 'emerald_arena',
    labelFa: 'سبز زمردی',
    labelEn: 'Emerald Green',
    descFa: 'سبز جواهری و یشمی پرانرژی',
    descEn: 'Jewel emerald & deep teal',
    isLight: false,
    swatchClass: 'from-emerald-400 via-teal-600 to-slate-950',
    previewGradient: 'linear-gradient(135deg, #041d18 0%, #065f46 52%, #10b981 100%)',
    overlayGradient:
      'radial-gradient(circle at 20% 20%, rgba(52,211,153,0.26), transparent 55%), radial-gradient(circle at 85% 80%, rgba(45,212,191,0.18), transparent 55%)',
    bgColor: '#051f1a',
    navBg: 'bg-[#081f1f]/95',
    palette: {
      bgColor: '#051f1a',
      bgSecondary: '#0a332b',
      surface: '#0a322a',
      surfaceElevated: '#10493e',
      primary: '#059669',
      secondary: '#14b8a6',
      accent: '#6ee7b7',
      button: '#10b981',
      text: '#ecfdf5',
      textMuted: '#a7f3d0',
      topBar: '#072721',
      bottomNav: '#051d18',
      borderColor: 'rgba(110, 231, 183, 0.36)',
      panelOpacity: 0.88,
      glassBlurPx: 14,
    },
  },
  {
    id: 'fiery_red',
    labelFa: 'قرمز آتشین',
    labelEn: 'Fiery Red',
    descFa: 'سرخ یاقوتی و نارنجی شعله‌ور',
    descEn: 'Crimson flame and obsidian',
    isLight: false,
    swatchClass: 'from-rose-500 via-red-700 to-neutral-950',
    previewGradient: 'linear-gradient(135deg, #1f070a 0%, #7f1d1d 52%, #ef4444 100%)',
    overlayGradient:
      'radial-gradient(circle at 20% 20%, rgba(248,113,113,0.26), transparent 52%), radial-gradient(circle at 82% 80%, rgba(251,146,60,0.22), transparent 55%)',
    bgColor: '#1f080b',
    navBg: 'bg-[#290a0e]/95',
    palette: {
      bgColor: '#1f080b',
      bgSecondary: '#360d13',
      surface: '#3a0e14',
      surfaceElevated: '#54141d',
      primary: '#dc2626',
      secondary: '#f97316',
      accent: '#fda4af',
      button: '#ef4444',
      text: '#fff1f2',
      textMuted: '#fecdd3',
      topBar: '#2a0a0e',
      bottomNav: '#21080b',
      borderColor: 'rgba(251, 113, 133, 0.42)',
      panelOpacity: 0.88,
      glassBlurPx: 14,
    },
  },
  {
    id: 'minimal_white',
    labelFa: 'سفید مینیمال',
    labelEn: 'Minimal White',
    descFa: 'تم روشن، تمیز و خوانای روز',
    descEn: 'Clean crisp daylight light mode',
    isLight: true,
    swatchClass: 'from-white via-slate-200 to-indigo-200',
    previewGradient: 'linear-gradient(135deg, #f8fafc 0%, #e2e8f0 55%, #dbeafe 100%)',
    overlayGradient:
      'radial-gradient(circle at 18% 15%, rgba(99,102,241,0.12), transparent 55%), radial-gradient(circle at 85% 82%, rgba(14,165,233,0.12), transparent 55%)',
    bgColor: '#f1f5f9',
    navBg: 'bg-white/95',
    palette: {
      bgColor: '#f1f5f9',
      bgSecondary: '#e2e8f0',
      surface: '#ffffff',
      surfaceElevated: '#f8fafc',
      primary: '#4f46e5',
      secondary: '#0284c7',
      accent: '#d97706',
      button: '#4f46e5',
      text: '#0f172a',
      textMuted: '#475569',
      topBar: '#ffffff',
      bottomNav: '#ffffff',
      borderColor: 'rgba(15, 23, 42, 0.14)',
      panelOpacity: 0.92,
      glassBlurPx: 14,
    },
  },
  {
    id: 'crystal_glass',
    labelFa: 'شیشه‌ای و کریستالی',
    labelEn: 'Crystal Glass',
    descFa: 'پنل‌های نیمه‌شفاف و مات مدرن',
    descEn: 'Frosted translucent acrylic ice',
    isLight: false,
    swatchClass: 'from-sky-200 via-indigo-400 to-slate-800',
    previewGradient: 'linear-gradient(135deg, #0f172a 0%, #1e3a5f 45%, #7dd3fc 100%)',
    overlayGradient:
      'radial-gradient(circle at 15% 20%, rgba(186,230,253,0.28), transparent 50%), radial-gradient(circle at 82% 75%, rgba(196,181,253,0.24), transparent 54%)',
    bgColor: '#0f1c30',
    navBg: 'bg-[#11223b]/80',
    palette: {
      bgColor: '#0f1c30',
      bgSecondary: '#192e4d',
      surface: '#1e3659',
      surfaceElevated: '#2b4a75',
      primary: '#38bdf8',
      secondary: '#a78bfa',
      accent: '#e0f2fe',
      button: '#0ea5e9',
      text: '#f8fafc',
      textMuted: '#cbd5e1',
      topBar: '#12243e',
      bottomNav: '#102036',
      borderColor: 'rgba(224, 242, 254, 0.34)',
      panelOpacity: 0.56,
      glassBlurPx: 22,
    },
  },
  {
    id: 'cyberpunk',
    labelFa: 'سایبرپانک',
    labelEn: 'Cyberpunk',
    descFa: 'کنتراست تند زرد، سرخابی و فیروزه‌ای',
    descEn: 'High-voltage yellow & cyan',
    isLight: false,
    swatchClass: 'from-yellow-300 via-pink-600 to-slate-950',
    previewGradient: 'linear-gradient(135deg, #090714 0%, #2e0838 50%, #00e5ff 100%)',
    overlayGradient:
      'radial-gradient(circle at 18% 20%, rgba(255,0,128,0.26), transparent 52%), radial-gradient(circle at 84% 78%, rgba(0,229,255,0.24), transparent 54%)',
    bgColor: '#090717',
    navBg: 'bg-[#110a24]/95',
    palette: {
      bgColor: '#090717',
      bgSecondary: '#1a0c30',
      surface: '#180d33',
      surfaceElevated: '#281450',
      primary: '#ec4899',
      secondary: '#00d9ff',
      accent: '#facc15',
      button: '#facc15',
      text: '#f8fafc',
      textMuted: '#a5f3fc',
      topBar: '#120a26',
      bottomNav: '#0e081f',
      borderColor: 'rgba(0, 217, 255, 0.45)',
      panelOpacity: 0.88,
      glassBlurPx: 14,
    },
  },
  {
    id: 'galactic',
    labelFa: 'کهکشانی',
    labelEn: 'Galactic',
    descFa: 'سحابی نیلی، ستاره‌ای و ژرف',
    descEn: 'Deep nebula indigo & stardust',
    isLight: false,
    swatchClass: 'from-indigo-400 via-fuchsia-700 to-slate-950',
    previewGradient: 'linear-gradient(135deg, #04051a 0%, #1e1b4b 48%, #7e22ce 100%)',
    overlayGradient:
      'radial-gradient(circle at 16% 14%, rgba(129,140,248,0.28), transparent 52%), radial-gradient(circle at 82% 24%, rgba(232,121,249,0.22), transparent 50%), radial-gradient(circle at 50% 85%, rgba(56,189,248,0.18), transparent 56%)',
    bgColor: '#060721',
    navBg: 'bg-[#0b0d33]/95',
    palette: {
      bgColor: '#060721',
      bgSecondary: '#111442',
      surface: '#121542',
      surfaceElevated: '#1f2366',
      primary: '#6366f1',
      secondary: '#a855f7',
      accent: '#67e8f9',
      button: '#818cf8',
      text: '#eef2ff',
      textMuted: '#c7d2fe',
      topBar: '#0a0c2e',
      bottomNav: '#080926',
      borderColor: 'rgba(129, 140, 248, 0.4)',
      panelOpacity: 0.85,
      glassBlurPx: 16,
    },
  },
];

export const VALID_THEME_IDS: CanonicalThemeId[] = APP_THEMES.map((t) => t.id);

export function normalizeThemeId(id?: string): CanonicalThemeId {
  if (id === 'sunset_gold') return 'royal_gold';
  if (id === 'midnight_rose') return 'fiery_red';
  if (VALID_THEME_IDS.includes(id as CanonicalThemeId)) {
    return id as CanonicalThemeId;
  }
  return 'cosmic_purple';
}

export function getAppThemeConfig(id?: AppThemeId | string): AppThemeConfig {
  const norm = normalizeThemeId(id);
  return APP_THEMES.find((t) => t.id === norm) || APP_THEMES[0];
}

export function createDefaultAppearance(themeId: AppThemeId = 'cosmic_purple'): AppearanceConfig {
  const cfg = getAppThemeConfig(themeId);
  return {
    themeId: cfg.id,
    panelOpacity: cfg.palette.panelOpacity,
    customColors: {},
    wallpaperEnabled: true,
    wallpaperFilters: { ...DEFAULT_WALLPAPER_FILTERS },
  };
}

export function isValidHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value.trim());
}

export function sanitizeCustomColors(raw?: ThemeCustomColors | null): ThemeCustomColors {
  if (!raw || typeof raw !== 'object') return {};
  const allowedKeys: (keyof ThemeCustomColors)[] = [
    'primary',
    'secondary',
    'accent',
    'button',
    'surface',
    'text',
    'bottomNav',
    'topBar',
  ];
  const out: ThemeCustomColors = {};
  for (const k of allowedKeys) {
    if (isValidHexColor(raw[k])) {
      out[k] = raw[k]!.trim().toLowerCase();
    }
  }
  return out;
}

export function sanitizeWallpaperFilters(raw?: Partial<WallpaperFilters> | null): WallpaperFilters {
  const clamp = (v: unknown, min: number, max: number, fallback: number) => {
    const n = typeof v === 'number' && Number.isFinite(v) ? v : fallback;
    return Math.min(max, Math.max(min, Math.round(n)));
  };
  return {
    darkness: clamp(raw?.darkness, 0, 85, DEFAULT_WALLPAPER_FILTERS.darkness),
    brightness: clamp(raw?.brightness, 40, 160, DEFAULT_WALLPAPER_FILTERS.brightness),
    blur: clamp(raw?.blur, 0, 24, DEFAULT_WALLPAPER_FILTERS.blur),
    opacity: clamp(raw?.opacity, 10, 100, DEFAULT_WALLPAPER_FILTERS.opacity),
  };
}

export function normalizeAppearanceConfig(
  raw?: Partial<AppearanceConfig> | null,
  fallbackThemeId?: AppThemeId,
): AppearanceConfig {
  const themeId = normalizeThemeId(raw?.themeId || fallbackThemeId || 'cosmic_purple');
  const cfg = getAppThemeConfig(themeId);
  const rawOp = typeof raw?.panelOpacity === 'number' && Number.isFinite(raw.panelOpacity)
    ? raw.panelOpacity
    : cfg.palette.panelOpacity;
  const panelOpacity = Math.min(1, Math.max(0.25, Math.round(rawOp * 100) / 100));
  return {
    themeId,
    panelOpacity,
    customColors: sanitizeCustomColors(raw?.customColors),
    wallpaperEnabled: raw?.wallpaperEnabled !== false,
    wallpaperFilters: sanitizeWallpaperFilters(raw?.wallpaperFilters),
  };
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = isValidHexColor(hex) ? hex.slice(1) : '26175d';
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

export function hexToRgbString(hex: string): string {
  const { r, g, b } = hexToRgb(hex);
  return `${r}, ${g}, ${b}`;
}

export function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (bright + 0.05) / (dark + 0.05);
}

export function isLightHex(hex: string): boolean {
  return relativeLuminance(hex) > 0.45;
}

export function shiftHexBrightness(hex: string, factor: number): string {
  const { r, g, b } = hexToRgb(hex);
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  const nr = factor >= 1 ? clamp(r + (255 - r) * (factor - 1)) : clamp(r * factor);
  const ng = factor >= 1 ? clamp(g + (255 - g) * (factor - 1)) : clamp(g * factor);
  const nb = factor >= 1 ? clamp(b + (255 - b) * (factor - 1)) : clamp(b * factor);
  return `#${nr.toString(16).padStart(2, '0')}${ng.toString(16).padStart(2, '0')}${nb.toString(16).padStart(2, '0')}`;
}

export function getReadableTextColor(bgHex: string): string {
  return relativeLuminance(bgHex) > 0.42 ? '#0f172a' : '#f8fafc';
}

export interface ResolvedTheme {
  config: AppThemeConfig;
  appearance: AppearanceConfig;
  isLightSurface: boolean;
  hasCustomColors: boolean;
  bgColor: string;
  bgSecondary: string;
  surface: string;
  surfaceElevated: string;
  primary: string;
  primaryDark: string;
  primaryText: string;
  secondary: string;
  secondaryDark: string;
  secondaryText: string;
  accent: string;
  accentDark: string;
  accentText: string;
  button: string;
  buttonDark: string;
  buttonText: string;
  text: string;
  textMuted: string;
  topBar: string;
  topBarText: string;
  bottomNav: string;
  bottomNavText: string;
  borderColor: string;
  panelOpacity: number;
  glassBlurPx: number;
  lowContrastWarning: boolean;
}

export function resolveAppearance(input?: Partial<AppearanceConfig> | null, fallbackThemeId?: AppThemeId): ResolvedTheme {
  const appearance = normalizeAppearanceConfig(input, fallbackThemeId);
  const config = getAppThemeConfig(appearance.themeId);
  const c = appearance.customColors;
  const p = config.palette;

  const surface = c.surface ?? p.surface;
  const primary = c.primary ?? p.primary;
  const secondary = c.secondary ?? p.secondary;
  const accent = c.accent ?? p.accent;
  const button = c.button ?? p.button;
  const text = c.text ?? p.text;
  const topBar = c.topBar ?? p.topBar;
  const bottomNav = c.bottomNav ?? p.bottomNav;
  const isLightSurface = isLightHex(surface);

  const bgColor = c.surface ? shiftHexBrightness(surface, isLightSurface ? 0.94 : 0.72) : p.bgColor;
  const bgSecondary = c.surface ? shiftHexBrightness(surface, isLightSurface ? 0.9 : 1.15) : p.bgSecondary;
  const surfaceElevated = c.surface ? shiftHexBrightness(surface, isLightSurface ? 0.97 : 1.24) : p.surfaceElevated;
  const textMuted = c.text
    ? isLightSurface
      ? shiftHexBrightness(text, 1.38)
      : shiftHexBrightness(text, 0.78)
    : p.textMuted;
  const borderColor = isLightSurface
    ? `rgba(${hexToRgbString(primary)}, 0.22)`
    : c.secondary
      ? `rgba(${hexToRgbString(secondary)}, 0.38)`
      : p.borderColor;

  const lowContrastWarning = contrastRatio(text, surface) < 3.2;

  return {
    config,
    appearance,
    isLightSurface,
    hasCustomColors: Object.keys(c).length > 0,
    bgColor,
    bgSecondary,
    surface,
    surfaceElevated,
    primary,
    primaryDark: shiftHexBrightness(primary, 0.65),
    primaryText: getReadableTextColor(primary),
    secondary,
    secondaryDark: shiftHexBrightness(secondary, 0.65),
    secondaryText: getReadableTextColor(secondary),
    accent,
    accentDark: shiftHexBrightness(accent, 0.68),
    accentText: getReadableTextColor(accent),
    button,
    buttonDark: shiftHexBrightness(button, 0.68),
    buttonText: getReadableTextColor(button),
    text,
    textMuted,
    topBar,
    topBarText: getReadableTextColor(topBar),
    bottomNav,
    bottomNavText: getReadableTextColor(bottomNav),
    borderColor,
    panelOpacity: appearance.panelOpacity,
    glassBlurPx: p.glassBlurPx,
    lowContrastWarning,
  };
}

export function applyThemeToDocument(resolved: ResolvedTheme): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const s = root.style;

  root.dataset.themeId = resolved.config.id;
  root.dataset.themeMode = resolved.isLightSurface ? 'light' : 'dark';
  root.dataset.themeCustom = resolved.hasCustomColors ? 'true' : 'false';
  root.classList.toggle('theme-light', resolved.isLightSurface);
  root.classList.toggle('theme-dark', !resolved.isLightSurface);
  root.classList.toggle('dark', !resolved.isLightSurface);

  s.setProperty('--t-bg', resolved.bgColor);
  s.setProperty('--t-bg-secondary', resolved.bgSecondary);
  s.setProperty('--t-surface', resolved.surface);
  s.setProperty('--t-surface-rgb', hexToRgbString(resolved.surface));
  s.setProperty('--t-surface-elevated', resolved.surfaceElevated);
  s.setProperty('--t-surface-elevated-rgb', hexToRgbString(resolved.surfaceElevated));
  s.setProperty('--t-surface-alpha', String(resolved.panelOpacity));
  s.setProperty('--t-surface-alpha-strong', String(Math.min(0.98, resolved.panelOpacity + 0.08)));
  s.setProperty('--t-glass-blur', `${resolved.glassBlurPx}px`);
  s.setProperty('--t-border', resolved.borderColor);

  s.setProperty('--t-primary', resolved.primary);
  s.setProperty('--t-primary-rgb', hexToRgbString(resolved.primary));
  s.setProperty('--t-primary-light', shiftHexBrightness(resolved.primary, 1.24));
  s.setProperty('--t-primary-dark', resolved.primaryDark);
  s.setProperty('--t-primary-text', resolved.primaryText);

  s.setProperty('--t-secondary', resolved.secondary);
  s.setProperty('--t-secondary-rgb', hexToRgbString(resolved.secondary));
  s.setProperty('--t-secondary-light', shiftHexBrightness(resolved.secondary, 1.24));
  s.setProperty('--t-secondary-dark', resolved.secondaryDark);
  s.setProperty('--t-secondary-text', resolved.secondaryText);

  s.setProperty('--t-accent', resolved.accent);
  s.setProperty('--t-accent-rgb', hexToRgbString(resolved.accent));
  s.setProperty('--t-accent-light', shiftHexBrightness(resolved.accent, 1.25));
  s.setProperty('--t-accent-dark', resolved.accentDark);
  s.setProperty('--t-accent-text', resolved.accentText);

  s.setProperty('--t-button', resolved.button);
  s.setProperty('--t-button-rgb', hexToRgbString(resolved.button));
  s.setProperty('--t-button-light', shiftHexBrightness(resolved.button, 1.28));
  s.setProperty('--t-button-dark', resolved.buttonDark);
  s.setProperty('--t-button-text', resolved.buttonText);

  s.setProperty('--t-text', resolved.text);
  s.setProperty('--t-text-rgb', hexToRgbString(resolved.text));
  s.setProperty('--t-text-muted', resolved.textMuted);

  s.setProperty('--t-top-bar', resolved.topBar);
  s.setProperty('--t-top-bar-rgb', hexToRgbString(resolved.topBar));
  s.setProperty('--t-top-bar-text', resolved.topBarText);

  s.setProperty('--t-bottom-nav', resolved.bottomNav);
  s.setProperty('--t-bottom-nav-rgb', hexToRgbString(resolved.bottomNav));
  s.setProperty('--t-bottom-nav-text', resolved.bottomNavText);

  s.setProperty('--t-input-bg', resolved.isLightSurface ? `rgba(255, 255, 255, ${Math.max(0.82, resolved.panelOpacity)})` : `rgba(${hexToRgbString(resolved.bgColor)}, ${Math.max(0.62, resolved.panelOpacity * 0.9)})`);
  s.setProperty('--t-input-text', resolved.text);
  s.setProperty('--t-overlay-gradient', resolved.config.overlayGradient);
  s.setProperty('--t-shadow', resolved.isLightSurface ? '0 14px 32px -12px rgba(15, 23, 42, 0.16)' : '0 20px 44px -12px rgba(0, 0, 0, 0.65)');
  s.setProperty('--t-title-shadow', resolved.isLightSurface ? 'drop-shadow(0 2px 0 rgba(15, 23, 42, 0.16)) drop-shadow(0 8px 18px rgba(79, 70, 229, 0.22))' : 'drop-shadow(0 3px 0 rgba(0,0,0,0.45)) drop-shadow(0 6px 0 rgba(0,0,0,0.35)) drop-shadow(0 12px 24px rgba(0,0,0,0.35))');

  // Keep <meta name="theme-color"> synchronized for Android Chrome / WebView
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', resolved.topBar);
  }
}
