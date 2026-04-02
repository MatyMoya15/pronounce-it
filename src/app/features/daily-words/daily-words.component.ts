import { Component, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { forkJoin } from 'rxjs';
import { Word, DailySession } from '../../core/models/word.model';
import { DictionaryService } from '../../core/services/dictionary.service';
import { ProgressService } from '../../core/services/progress.service';
import { SpacedRepetitionService, SM2Quality } from '../../core/services/spaced-repetition.service';
import { SettingsService } from '../../core/services/settings.service';
import { WordCardComponent } from '../word-card/word-card.component';

@Component({
  selector: 'app-daily-words',
  standalone: true,
  imports: [CommonModule, WordCardComponent],
  templateUrl: './daily-words.component.html',
  styleUrls: ['./daily-words.component.scss'],
})
export class DailyWordsComponent implements OnInit {
  words = signal<Word[]>([]);
  isLoading = signal(true);
  hasError = signal(false);

  readonly DAILY_COUNT = 10;
  readonly stats = this.progressService.stats;
  readonly reviewDueCount = this.progressService.reviewDueCount;

  learnedCount = computed(() => this.words().filter((w) => w.isLearned).length);
  progress = computed(() =>
    this.words().length > 0
      ? Math.round((this.learnedCount() / this.words().length) * 100)
      : 0
  );

  constructor(
    private dictionaryService: DictionaryService,
    private progressService: ProgressService,
    private srService: SpacedRepetitionService,
    private settingsService: SettingsService
  ) {}

  ngOnInit(): void {
    this.loadSession();
  }

  private loadSession(): void {
    const existing = this.progressService.loadTodaySession();
    if (existing?.words.length) {
      this.words.set(existing.words);
      this.isLoading.set(false);
      return;
    }
    this.fetchNewWords();
  }

  private fetchNewWords(): void {
    this.isLoading.set(true);
    this.hasError.set(false);

    const activeCategories = this.settingsService.getActiveCategories();
    const entries = this.dictionaryService.getRandomEntries(this.DAILY_COUNT, activeCategories);
    const requests = entries.map((e) => this.dictionaryService.fetchWord(e));

    forkJoin(requests).subscribe({
      next: (results) => {
        const validWords = results
          .filter((w): w is Word => w !== null && w.meanings.length > 0)
          .map((w) => ({ ...w, sm2: this.srService.getDefaultSM2() }));

        if (validWords.length === 0) {
          this.hasError.set(true);
        } else {
          this.words.set(validWords);
          this.progressService.addWordsToStore(validWords);
          const session: DailySession = {
            date: new Date().toISOString().split('T')[0],
            words: validWords,
            completedCount: 0,
          };
          this.progressService.saveSession(session);
        }
        this.isLoading.set(false);
      },
      error: () => {
        this.hasError.set(true);
        this.isLoading.set(false);
      },
    });
  }

  onReviewed(event: { wordId: string; quality: SM2Quality }): void {
    this.progressService.applyReview(event.wordId, event.quality);
    const isLearned = event.quality >= 3;
    this.words.update((ws) =>
      ws.map((w) =>
        w.id === event.wordId
          ? { ...w, isLearned, needsReview: !isLearned, sm2: this.srService.calculate(w.sm2, event.quality) }
          : w
      )
    );
  }

  refresh(): void {
    this.fetchNewWords();
  }

  trackByWordId(_: number, word: Word): string {
    return word.id;
  }

  getTodayDate(): string {
    return new Date().toLocaleDateString('en-US', {
      weekday: 'long', month: 'long', day: 'numeric',
    });
  }
}