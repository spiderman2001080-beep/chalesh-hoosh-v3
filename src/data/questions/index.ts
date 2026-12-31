import { Difficulty, Question, SelectionCategoryId } from '../../types/game';
import { shuffleArray } from '../../utils/persian';
import { getSeenQuestionIds } from '../../utils/questionBank';
import { FLAG_QUESTIONS } from './flagQuestions';
import { GENERAL_AND_SCIENCE_QUESTIONS } from './generalAndScience';
import { GEOGRAPHY_AND_HISTORY_QUESTIONS } from './geographyAndHistory';
import { MOVIES_AND_GAMES_QUESTIONS } from './moviesAndGames';
import { RIDDLES_AND_SPORTS_QUESTIONS } from './riddlesAndSports';
import { VISUAL_AND_AUDIO_QUESTIONS } from './visualAndAudio';

const dynamicApprovedQuestions: Question[] = [];

export function registerApprovedCommunityQuestions(questions: Question[]): void {
  dynamicApprovedQuestions.length = 0;
  const existingIds = new Set([
    ...GENERAL_AND_SCIENCE_QUESTIONS,
    ...GEOGRAPHY_AND_HISTORY_QUESTIONS,
    ...MOVIES_AND_GAMES_QUESTIONS,
    ...RIDDLES_AND_SPORTS_QUESTIONS,
    ...VISUAL_AND_AUDIO_QUESTIONS,
    ...FLAG_QUESTIONS,
  ].map((q) => q.id));

  for (const q of questions) {
    if (!existingIds.has(q.id)) {
      dynamicApprovedQuestions.push(q);
      existingIds.add(q.id);
    }
  }
}

export const STANDARD_QUESTIONS: Question[] = [
  ...GENERAL_AND_SCIENCE_QUESTIONS,
  ...GEOGRAPHY_AND_HISTORY_QUESTIONS,
  ...MOVIES_AND_GAMES_QUESTIONS,
  ...RIDDLES_AND_SPORTS_QUESTIONS,
];

export const ALL_QUESTIONS: Question[] = [
  ...STANDARD_QUESTIONS,
  ...VISUAL_AND_AUDIO_QUESTIONS,
  ...FLAG_QUESTIONS,
];

export function getAllAvailableQuestions(): Question[] {
  return [...ALL_QUESTIONS, ...dynamicApprovedQuestions];
}

export function getQuestionById(id: string): Question | undefined {
  return getAllAvailableQuestions().find((q) => q.id === id);
}

export function shuffleQuestionOptions(q: Question): Question {
  const tagged = q.options.map((text, idx) => ({
    text,
    textEn: q.optionsEn ? q.optionsEn[idx] : undefined,
    isCorrect: idx === q.correctIndex,
  }));
  const shuffled = shuffleArray(tagged);
  const newCorrectIndex = shuffled.findIndex((item) => item.isCorrect) as 0 | 1 | 2 | 3;

  return {
    ...q,
    options: [
      shuffled[0].text,
      shuffled[1].text,
      shuffled[2].text,
      shuffled[3].text,
    ],
    ...(q.optionsEn
      ? {
          optionsEn: [
            shuffled[0].textEn || shuffled[0].text,
            shuffled[1].textEn || shuffled[1].text,
            shuffled[2].textEn || shuffled[2].text,
            shuffled[3].textEn || shuffled[3].text,
          ] as [string, string, string, string],
        }
      : {}),
    correctIndex: newCorrectIndex,
  };
}

export function buildRoundQuestions(
  category: SelectionCategoryId,
  difficulty: Difficulty,
  count: number,
  avoidIds: string[] = [],
): Question[] {
  const avoidSet = new Set([...getSeenQuestionIds(), ...avoidIds]);
  const allPool = [...STANDARD_QUESTIONS, ...FLAG_QUESTIONS, ...dynamicApprovedQuestions];
  let pool: Question[];

  if (category === 'mixed') {
    pool = allPool.filter((q) => q.difficulty === difficulty);
  } else {
    pool = allPool.filter(
      (q) => q.category === category && q.difficulty === difficulty,
    );
  }

  // Strictly prefer unseen questions first to prevent repetition across sessions
  const unseen = pool.filter((q) => !avoidSet.has(q.id));
  if (unseen.length >= count) {
    pool = unseen;
  } else if (unseen.length > 0) {
    const seen = shuffleArray(pool.filter((q) => avoidSet.has(q.id)));
    pool = [...shuffleArray(unseen), ...seen];
  }

  if (pool.length < count) {
    const extras = allPool.filter(
      (q) =>
        (category === 'mixed' || q.category === category) &&
        q.difficulty !== difficulty,
    );
    const unseenExtras = shuffleArray(extras.filter((q) => !avoidSet.has(q.id)));
    const seenExtras = shuffleArray(extras.filter((q) => avoidSet.has(q.id)));
    pool = [...pool, ...unseenExtras, ...seenExtras];
  }

  // Deduplicate by id just in case
  const dedup: Question[] = [];
  const added = new Set<string>();
  for (const q of shuffleArray(pool)) {
    if (!added.has(q.id)) {
      dedup.push(q);
      added.add(q.id);
    }
    if (dedup.length >= count) break;
  }
  return dedup.map(shuffleQuestionOptions);
}

export function buildVisualAudioQuestions(count = 10): Question[] {
  const avoidSet = new Set(getSeenQuestionIds());
  const pool = [...VISUAL_AND_AUDIO_QUESTIONS, ...FLAG_QUESTIONS];
  const unseen = shuffleArray(pool.filter((q) => !avoidSet.has(q.id)));
  const seen = shuffleArray(pool.filter((q) => avoidSet.has(q.id)));
  return [...unseen, ...seen]
    .slice(0, Math.min(count, pool.length))
    .map(shuffleQuestionOptions);
}

export function buildSpeedQuestions(count = 40): Question[] {
  const pool = [...STANDARD_QUESTIONS, ...FLAG_QUESTIONS, ...dynamicApprovedQuestions];
  const easy = shuffleArray(pool.filter((q) => q.difficulty === 'easy'));
  const med = shuffleArray(pool.filter((q) => q.difficulty === 'medium'));
  const hard = shuffleArray(pool.filter((q) => q.difficulty === 'hard'));
  return [...easy.slice(0, 18), ...med.slice(0, 14), ...hard.slice(0, 8)]
    .slice(0, count)
    .map(shuffleQuestionOptions);
}

export function buildEndlessQuestions(): Question[] {
  const pool = [...STANDARD_QUESTIONS, ...FLAG_QUESTIONS, ...dynamicApprovedQuestions];
  const easy = shuffleArray(pool.filter((q) => q.difficulty === 'easy'));
  const med = shuffleArray(pool.filter((q) => q.difficulty === 'medium'));
  const hard = shuffleArray(pool.filter((q) => q.difficulty === 'hard'));
  const visual = shuffleArray(VISUAL_AND_AUDIO_QUESTIONS.slice(0, 8));
  // Survival ramp: Easy -> Medium -> Hard -> Escalated Mix
  return [
    ...easy.slice(0, 8),
    ...visual.slice(0, 2),
    ...med.slice(0, 12),
    ...hard,
    ...easy.slice(8),
    ...med.slice(12),
  ].map(shuffleQuestionOptions);
}

export function buildBossQuestions(difficulty: Difficulty, count: number): Question[] {
  const pool = [...STANDARD_QUESTIONS, ...FLAG_QUESTIONS, ...dynamicApprovedQuestions];
  const main = shuffleArray(pool.filter((q) => q.difficulty === difficulty));
  const extras = shuffleArray(
    VISUAL_AND_AUDIO_QUESTIONS.filter((q) => q.difficulty === difficulty || difficulty !== 'easy'),
  );
  return [...extras.slice(0, 2), ...main].slice(0, count + 6).map(shuffleQuestionOptions);
}

// Deterministic seeded daily challenge so every player gets the same challenge each calendar day
function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function buildDailyQuestions(dayKey: string, count = 8): Question[] {
  const numericSeed = dayKey
    .split('')
    .reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 17);
  const rand = seededRandom(numericSeed);

  const pool = [...STANDARD_QUESTIONS, ...FLAG_QUESTIONS, ...VISUAL_AND_AUDIO_QUESTIONS.slice(0, 6)];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count).map(shuffleQuestionOptions);
}

export function buildCustomPracticeQuestions(opts: {
  categories: SelectionCategoryId[];
  difficulties: Difficulty[];
  count: number;
  onlyIds?: string[];
}): Question[] {
  const all = getAllAvailableQuestions();
  let pool: Question[];
  if (opts.onlyIds && opts.onlyIds.length > 0) {
    const idSet = new Set(opts.onlyIds);
    pool = all.filter((q) => idSet.has(q.id));
  } else {
    const useMixed = opts.categories.length === 0 || opts.categories.includes('mixed');
    const diffSet = new Set(opts.difficulties.length > 0 ? opts.difficulties : ['easy', 'medium', 'hard']);
    pool = all.filter(
      (q) =>
        (useMixed || opts.categories.includes(q.category)) &&
        diffSet.has(q.difficulty),
    );
  }
  return shuffleArray(pool)
    .slice(0, Math.max(1, Math.min(opts.count, pool.length)))
    .map(shuffleQuestionOptions);
}

export function getQuestionCountByCategory(category: SelectionCategoryId): number {
  const all = getAllAvailableQuestions();
  if (category === 'mixed') return all.length;
  return all.filter((q) => q.category === category).length;
}
