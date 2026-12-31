import { AppLanguage, Question } from '../types/game';

const SEEN_KEY = 'chalesh_hoosh_seen_questions_v1';
const FAVORITES_KEY = 'chalesh_hoosh_favorite_questions_v1';
const WRONG_KEY = 'chalesh_hoosh_wrong_questions_v1';

const MAX_SEEN = 1500;
const MAX_WRONG = 250;
const MAX_FAVORITES = 250;

function readIdList(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function writeIdList(key: string, list: string[], maxLen: number): void {
  try {
    localStorage.setItem(key, JSON.stringify(list.slice(-maxLen)));
  } catch {
    // ignore storage quota
  }
}

export function getSeenQuestionIds(): string[] {
  return readIdList(SEEN_KEY);
}

export function markQuestionSeen(questionId: string): void {
  if (!questionId) return;
  const list = readIdList(SEEN_KEY).filter((id) => id !== questionId);
  list.push(questionId);
  writeIdList(SEEN_KEY, list, MAX_SEEN);
}

export function resetSeenQuestions(): void {
  try {
    localStorage.removeItem(SEEN_KEY);
  } catch {
    // ignore
  }
}

export function getFavoriteQuestionIds(): string[] {
  return readIdList(FAVORITES_KEY);
}

export function toggleFavoriteQuestion(questionId: string): boolean {
  const list = readIdList(FAVORITES_KEY);
  const exists = list.includes(questionId);
  const next = exists ? list.filter((id) => id !== questionId) : [...list, questionId];
  writeIdList(FAVORITES_KEY, next, MAX_FAVORITES);
  return !exists;
}

export function isFavoriteQuestion(questionId: string): boolean {
  return readIdList(FAVORITES_KEY).includes(questionId);
}

export function getWrongQuestionIds(): string[] {
  return readIdList(WRONG_KEY);
}

export function recordWrongQuestion(questionId: string): void {
  if (!questionId) return;
  const list = readIdList(WRONG_KEY).filter((id) => id !== questionId);
  list.push(questionId);
  writeIdList(WRONG_KEY, list, MAX_WRONG);
}

export function removeWrongQuestion(questionId: string): void {
  const list = readIdList(WRONG_KEY).filter((id) => id !== questionId);
  writeIdList(WRONG_KEY, list, MAX_WRONG);
}

/**
 * Return localized question text/options/explanation/hint when available,
 * gracefully falling back to Persian canonical text if a translation is not yet authored.
 */
export function getLocalizedQuestionFields(q: Question, lang?: AppLanguage) {
  const useEn = lang && lang !== 'fa' && Boolean(q.questionEn && q.optionsEn);
  return {
    question: useEn && q.questionEn ? q.questionEn : q.question,
    options: useEn && q.optionsEn ? q.optionsEn : q.options,
    explanation: useEn && q.explanationEn ? q.explanationEn : q.explanation,
    hint: useEn && q.hintEn ? q.hintEn : q.hint,
    isTranslated: Boolean(useEn),
  };
}
