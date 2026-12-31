import { Screen } from '../types/game';

export const GUIDE_BOT_PREFS_KEY = 'chalesh_hoosh_guide_prefs_v1';
export const GUIDE_BOT_RESET_EVENT = 'chalesh-guide-prefs-reset';

export const MIN_GUIDE_SIZE = 44;
export const MAX_GUIDE_SIZE = 120;
export const DEFAULT_GUIDE_SIZE = 64;
export const COMPACT_MINIMIZED_SIZE = 42;

export const GAME_SCREENS: ReadonlySet<Screen> = new Set<Screen>([
  'quiz',
  'memory',
  'online',
  'vazheh',
  'escape',
  'numbers',
  'memory_pro',
  'shapes',
  'spot_diff',
]);

export interface NormalizedPos {
  rx: number;
  ry: number;
}

export interface GuideBotPrefs {
  sizePx: number;
  menuPos: NormalizedPos | null;
  gamePos: NormalizedPos | null;
  minimized: boolean;
}

export const DEFAULT_GUIDE_BOT_PREFS: GuideBotPrefs = {
  sizePx: DEFAULT_GUIDE_SIZE,
  menuPos: null,
  gamePos: null,
  minimized: false,
};

export function clampGuideSize(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_GUIDE_SIZE;
  return Math.round(Math.min(MAX_GUIDE_SIZE, Math.max(MIN_GUIDE_SIZE, value)));
}

export function clampUnit(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

export function isValidNormalizedPos(value: unknown): value is NormalizedPos {
  if (!value || typeof value !== 'object') return false;
  const v = value as { rx?: unknown; ry?: unknown };
  return (
    typeof v.rx === 'number' &&
    typeof v.ry === 'number' &&
    Number.isFinite(v.rx) &&
    Number.isFinite(v.ry)
  );
}

export function loadGuideBotPrefs(): GuideBotPrefs {
  if (typeof window === 'undefined') return { ...DEFAULT_GUIDE_BOT_PREFS };
  try {
    const raw = window.localStorage.getItem(GUIDE_BOT_PREFS_KEY);
    if (!raw) return { ...DEFAULT_GUIDE_BOT_PREFS };
    const parsed = JSON.parse(raw) as Partial<GuideBotPrefs>;
    return {
      sizePx: typeof parsed.sizePx === 'number' ? clampGuideSize(parsed.sizePx) : DEFAULT_GUIDE_SIZE,
      menuPos: isValidNormalizedPos(parsed.menuPos)
        ? { rx: clampUnit(parsed.menuPos.rx), ry: clampUnit(parsed.menuPos.ry) }
        : null,
      gamePos: isValidNormalizedPos(parsed.gamePos)
        ? { rx: clampUnit(parsed.gamePos.rx), ry: clampUnit(parsed.gamePos.ry) }
        : null,
      minimized: Boolean(parsed.minimized),
    };
  } catch {
    return { ...DEFAULT_GUIDE_BOT_PREFS };
  }
}

export function saveGuideBotPrefs(prefs: GuideBotPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      GUIDE_BOT_PREFS_KEY,
      JSON.stringify({
        sizePx: clampGuideSize(prefs.sizePx),
        menuPos: prefs.menuPos
          ? { rx: clampUnit(prefs.menuPos.rx), ry: clampUnit(prefs.menuPos.ry) }
          : null,
        gamePos: prefs.gamePos
          ? { rx: clampUnit(prefs.gamePos.rx), ry: clampUnit(prefs.gamePos.ry) }
          : null,
        minimized: Boolean(prefs.minimized),
      }),
    );
  } catch {
    // Ignore storage quota/privacy failures
  }
}

export function resetGuideBotPrefs(): GuideBotPrefs {
  const next: GuideBotPrefs = { ...DEFAULT_GUIDE_BOT_PREFS };
  saveGuideBotPrefs(next);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(GUIDE_BOT_RESET_EVENT));
  }
  return next;
}

export interface SafeBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

/**
 * Computes safe draggable pixel bounds for the floating Quizzy mascot.
 * On gameplay screens it keeps a generous bottom margin clear of letter wheels,
 * answer grids, card decks, and action bars; on hub screens it stays clear of
 * the top HUD and persistent bottom navigation bar.
 */
export function getGuideSafeBounds(
  viewportW: number,
  viewportH: number,
  sizePx: number,
  isGame: boolean,
): SafeBounds {
  const edgePad = 6;
  const minX = edgePad;
  const maxX = Math.max(edgePad, viewportW - sizePx - edgePad);
  const minY = isGame ? 56 : 74;
  const bottomReserve = isGame ? 22 : 96;
  const maxY = Math.max(minY, viewportH - sizePx - bottomReserve);
  return { minX, maxX, minY, maxY };
}

/**
 * Smart non-blocking default positions when the user has not dragged Quizzy yet.
 * - Menu/Hub: upper-left edge (clear of HomeScreen top HUD, center Quizzy hero, and bottom buttons)
 * - In-Game: top-left edge tucked right beneath the header bar (clear of playing boards/wheels/buttons)
 */
export function getDefaultGuideNormalizedPos(isGame: boolean): NormalizedPos {
  return isGame ? { rx: 0, ry: 0 } : { rx: 0, ry: 0.24 };
}

export function normalizedToPx(pos: NormalizedPos, bounds: SafeBounds): { x: number; y: number } {
  return {
    x: bounds.minX + clampUnit(pos.rx) * (bounds.maxX - bounds.minX),
    y: bounds.minY + clampUnit(pos.ry) * (bounds.maxY - bounds.minY),
  };
}

export function pxToNormalized(x: number, y: number, bounds: SafeBounds): NormalizedPos {
  const spanX = bounds.maxX - bounds.minX;
  const spanY = bounds.maxY - bounds.minY;
  return {
    rx: spanX > 0 ? clampUnit((x - bounds.minX) / spanX) : 0,
    ry: spanY > 0 ? clampUnit((y - bounds.minY) / spanY) : 0,
  };
}
