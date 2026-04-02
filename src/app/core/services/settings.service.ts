import { Injectable, signal } from '@angular/core';
import { WordCategory } from '../models/word-bank.data';

const STORAGE_KEY = 'eng_settings';

export interface AppSettings {
  activeCategories: WordCategory[];
  dailyCount: number;
}

const DEFAULT_SETTINGS: AppSettings = {
  activeCategories: ['travel', 'dev-general', 'dev-technical', 'slang', 'social', 'verbs', 'adjectives'],
  dailyCount: 10,
};

@Injectable({ providedIn: 'root' })
export class SettingsService {
  private _settings = signal<AppSettings>(this.load());

  readonly settings = this._settings.asReadonly();

  private load(): AppSettings {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    } catch {}
    return { ...DEFAULT_SETTINGS };
  }

  toggleCategory(category: WordCategory): void {
    this._settings.update((s) => {
      const active = s.activeCategories.includes(category)
        ? s.activeCategories.filter((c) => c !== category)
        : [...s.activeCategories, category];
      // Always keep at least one active
      const safe = active.length > 0 ? active : s.activeCategories;
      return { ...s, activeCategories: safe };
    });
    this.persist();
  }

  isActive(category: WordCategory): boolean {
    return this._settings().activeCategories.includes(category);
  }

  getActiveCategories(): WordCategory[] {
    return this._settings().activeCategories;
  }

  private persist(): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this._settings()));
  }
}