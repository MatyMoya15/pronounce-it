export interface Phonetic {
  text?: string;
  audio?: string;
}

export interface Definition {
  definition: string;
  example?: string;
}

export interface Meaning {
  partOfSpeech: string;
  definitions: Definition[];
}

export interface Word {
  id: string;
  word: string;
  phonetic?: string;
  phonetics?: Phonetic[];
  meanings: Meaning[];
  category: 'travel' | 'dev-general' | 'dev-technical' | 'slang' | 'social' | 'verbs' | 'adjectives';
  addedDate: string;

  // Legacy (kept for migration)
  isLearned: boolean;
  needsReview: boolean;

  // SM-2 Spaced Repetition fields
  sm2: SM2Data;
}

export interface SM2Data {
  interval: number;       // days until next review
  repetitions: number;    // number of successful reviews
  easeFactor: number;     // difficulty multiplier (starts at 2.5)
  nextReviewDate: string; // ISO date string
  lastReviewDate?: string;
}

export interface DailySession {
  date: string;
  words: Word[];
  completedCount: number;
}

export interface ReviewSession {
  date: string;
  dueWords: Word[];
}

export const DEFAULT_SM2: SM2Data = {
  interval: 1,
  repetitions: 0,
  easeFactor: 2.5,
  nextReviewDate: new Date().toISOString().split('T')[0],
};