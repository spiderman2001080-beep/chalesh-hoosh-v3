/**
 * Persian orthography normalization, grapheme splitting, ZWNJ handling,
 * and multiset letter-matching engine for VazhehChin.
 */

const DIACRITICS_RE = /[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
const ZWNJ_AND_SPACES_RE = /[\u200C\u200D\u200E\u200F\s\u00A0]+/g;

/**
 * Normalizes a Persian/Arabic word into its canonical matching key:
 * - Converts Arabic Kaf/Yeh/Alef variants to Persian equivalents
 * - Normalizes آ / أ / إ / ٱ → ا for forgiving word-wheel matching
 * - Converts ة → ه and ؤ → و and ئ → ی
 * - Strips diacritics, tatweel, ZWNJ, and whitespace
 */
export function normalizePersianKey(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(DIACRITICS_RE, '')
    .replace(/[\u0643\u06AA\u06AB\u06AC\u06AD]/g, 'ک') // Arabic kaf variants
    .replace(/[\u064A\u0649\u06D0\u06D1\u0620\u0678]/g, 'ی') // Arabic yeh / alef maksura
    .replace(/\u0626/g, 'ی') // ئ -> ی
    .replace(/\u0624/g, 'و') // ؤ -> و
    .replace(/[\u0622\u0623\u0625\u0671]/g, 'ا') // آ أ إ ٱ -> ا
    .replace(/[\u0629\u06C0]/g, 'ه') // ة -> ه
    .replace(/\u0621/g, '') // standalone hamza stripped for wheel matching
    .replace(ZWNJ_AND_SPACES_RE, '')
    .trim();
}

/**
 * Standardizes Persian display orthography while keeping ZWNJ and آ intact.
 */
export function standardizePersianDisplay(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(DIACRITICS_RE, '')
    .replace(/\u0643/g, 'ک')
    .replace(/[\u064A\u0649]/g, 'ی')
    .replace(/\u0629/g, 'ه')
    .trim();
}

/**
 * Splits a Persian display word into playable letter cells (skipping ZWNJ/spaces
 * so tile counts always match wheel-letter counts while preserving display form).
 */
export function splitWordCells(word: string): string[] {
  const clean = standardizePersianDisplay(word);
  const chars: string[] = [];
  for (const ch of Array.from(clean)) {
    if (ch === '\u200C' || ch === '\u200D' || /\s/.test(ch)) continue;
    chars.push(ch);
  }
  return chars;
}

/**
 * Splits a canonical key into normalized letter tokens.
 */
export function splitCanonicalLetters(word: string): string[] {
  return Array.from(normalizePersianKey(word));
}

/**
 * Builds a character frequency map for a list of letters or a word.
 */
export function buildLetterCounts(input: string[] | string): Map<string, number> {
  const counts = new Map<string, number>();
  const chars = Array.isArray(input)
    ? input.flatMap((l) => splitCanonicalLetters(l))
    : splitCanonicalLetters(input);
  for (const ch of chars) {
    counts.set(ch, (counts.get(ch) ?? 0) + 1);
  }
  return counts;
}

/**
 * Strictly checks whether `word` can be formed using the available `wheelLetters`
 * respecting letter multiplicity (repeated letters like م/ا in «مامان»).
 */
export function canFormWordFromLetters(word: string, wheelLetters: string[]): boolean {
  const wordLetters = splitCanonicalLetters(word);
  if (wordLetters.length === 0) return false;
  const available = buildLetterCounts(wheelLetters);
  for (const ch of wordLetters) {
    const remaining = available.get(ch) ?? 0;
    if (remaining <= 0) return false;
    available.set(ch, remaining - 1);
  }
  return true;
}

/**
 * Computes the minimal multiset of wheel letters required to spell ALL target words.
 */
export function computeMinimalWheelLetters(words: string[]): string[] {
  const maxNeeded = new Map<string, number>();
  for (const w of words) {
    const counts = buildLetterCounts(w);
    counts.forEach((cnt, ch) => {
      if (cnt > (maxNeeded.get(ch) ?? 0)) {
        maxNeeded.set(ch, cnt);
      }
    });
  }
  const result: string[] = [];
  maxNeeded.forEach((cnt, ch) => {
    for (let i = 0; i < cnt; i++) {
      result.push(ch);
    }
  });
  return result;
}

/**
 * Deterministic PRNG (Mulberry32) for reproducible level layouts and daily challenges.
 */
export function createSeededRng(seedInput: string | number): () => number {
  let h = 2166136261 >>> 0;
  const str = String(seedInput);
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let a = h >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Shuffles an array deterministically or randomly without mutating the original.
 */
export function shuffleLetters<T>(items: T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
