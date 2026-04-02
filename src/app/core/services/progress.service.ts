import { Injectable, signal, computed } from '@angular/core';
import { Word, DailySession, SM2Data, DEFAULT_SM2 } from '../models/word.model';
import { SpacedRepetitionService, SM2Quality } from './spaced-repetition.service';

const STORAGE_KEYS = {
  SESSION: 'eng_daily_session',
  ALL_WORDS: 'eng_all_words',
  STATS: 'eng_stats',
} as const;

export interface Stats {
  totalLearned: number;
  streak: number;
  lastActiveDate: string;
  reviewHistory: { date: string; count: number }[];
}

@Injectable({ providedIn: 'root' })
export class ProgressService {
  private _session = signal<DailySession | null>(null);
  private _allWords = signal<Word[]>(this.loadAllWords());
  private _stats = signal<Stats>(this.loadStats());

  readonly session = this._session.asReadonly();
  readonly stats = this._stats.asReadonly();

  readonly learnedToday = computed(
    () => this._session()?.words.filter((w) => w.isLearned).length ?? 0
  );

  readonly dueForReview = computed(() => {
    const today = new Date().toISOString().split('T')[0];
    return this._allWords().filter(
      (w) => w.sm2.repetitions > 0 && w.sm2.nextReviewDate <= today
    );
  });

  readonly reviewDueCount = computed(() => this.dueForReview().length);

  constructor(private sr: SpacedRepetitionService) {
    this.loadTodaySession();
  }

  private today(): string {
    return new Date().toISOString().split('T')[0];
  }

  loadTodaySession(): DailySession | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.SESSION);
      if (!raw) return null;
      const session: DailySession = JSON.parse(raw);
      if (session.date === this.today()) {
        this._session.set(session);
        return session;
      }
    } catch {}
    return null;
  }

  saveSession(session: DailySession): void {
    this._session.set(session);
    localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(session));
    this.updateStreak();
  }

  applyReview(wordId: string, quality: SM2Quality): void {
    // Update in current session
    const session = this._session();
    if (session) {
      const isLearned = quality >= 3;
      const updated: DailySession = {
        ...session,
        words: session.words.map((w) =>
          w.id === wordId
            ? { ...w, isLearned, needsReview: !isLearned, sm2: this.sr.calculate(w.sm2, quality) }
            : w
        ),
        completedCount: session.completedCount + (quality >= 3 ? 1 : 0),
      };
      this._session.set(updated);
      localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(updated));
    }

    // Update in persistent word store
    this._allWords.update((words) => {
      const existing = words.find((w) => w.id === wordId);
      if (!existing) return words;
      const updated = { ...existing, sm2: this.sr.calculate(existing.sm2, quality) };
      return words.map((w) => (w.id === wordId ? updated : w));
    });
    this.persistAllWords();

    if (quality >= 3) {
      this._stats.update((s) => ({ ...s, totalLearned: s.totalLearned + 1 }));
      this.persistStats();
    }
  }

  addWordsToStore(words: Word[]): void {
    this._allWords.update((existing) => {
      const existingIds = new Set(existing.map((w) => w.id));
      const newWords = words.filter((w) => !existingIds.has(w.id));
      return [...existing, ...newWords];
    });
    this.persistAllWords();
  }

  getWordById(id: string): Word | undefined {
    return this._allWords().find((w) => w.id === id);
  }

  private updateStreak(): void {
    const stats = this._stats();
    const today = this.today();
    if (stats.lastActiveDate === today) return;
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yStr = yesterday.toISOString().split('T')[0];
    const newStreak = stats.lastActiveDate === yStr ? stats.streak + 1 : 1;
    this._stats.update((s) => ({ ...s, streak: newStreak, lastActiveDate: today }));
    this.persistStats();
  }

  recordDailyReview(count: number): void {
    const today = this.today();
    this._stats.update((s) => {
      const history = [...(s.reviewHistory ?? [])];
      const idx = history.findIndex((h) => h.date === today);
      if (idx >= 0) history[idx] = { date: today, count: history[idx].count + count };
      else history.push({ date: today, count });
      return { ...s, reviewHistory: history.slice(-30) }; // keep last 30 days
    });
    this.persistStats();
  }

  private loadAllWords(): Word[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.ALL_WORDS);
      return raw ? JSON.parse(raw) : [];
    } catch { return []; }
  }

  private loadStats(): Stats {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.STATS);
      if (raw) return JSON.parse(raw);
    } catch {}
    return { totalLearned: 0, streak: 0, lastActiveDate: '', reviewHistory: [] };
  }

  private persistAllWords(): void {
    localStorage.setItem(STORAGE_KEYS.ALL_WORDS, JSON.stringify(this._allWords()));
  }

  private persistStats(): void {
    localStorage.setItem(STORAGE_KEYS.STATS, JSON.stringify(this._stats()));
  }
}