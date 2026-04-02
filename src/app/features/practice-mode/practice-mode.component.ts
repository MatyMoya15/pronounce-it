import { Component, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ProgressService } from '../../core/services/progress.service';
import { SpeechService } from '../../core/services/speech.service';
import { SpeechRecognitionService } from '../../core/services/speech-recognition.service';
import { SpacedRepetitionService, SM2Quality } from '../../core/services/spaced-repetition.service';
import { Word } from '../../core/models/word.model';
import { TranslationService } from '../../core/services/translation.service';

type PracticePhase = 'intro' | 'listen' | 'speak' | 'result' | 'done';

@Component({
  selector: 'app-practice-mode',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './practice-mode.component.html',
  styleUrls: ['./practice-mode.component.scss'],
})
export class PracticeModeComponent implements OnInit {
  private queue = signal<Word[]>([]);
  currentIndex = signal(0);
  phase = signal<PracticePhase>('intro');
  sessionResults = signal<{ word: string; score: number; quality: SM2Quality }[]>([]);
  translation = signal<string | null>(null);

  readonly recState = this.speechRec.state;
  readonly recScore = this.speechRec.score;
  readonly recTranscript = this.speechRec.transcript;

  readonly currentWord = computed(() => this.queue()[this.currentIndex()]);
  readonly totalWords = computed(() => this.queue().length);
  readonly progress = computed(() =>
    this.totalWords() > 0 ? Math.round((this.currentIndex() / this.totalWords()) * 100) : 0
  );

  constructor(
    private progressService: ProgressService,
    private speechService: SpeechService,
    private speechRec: SpeechRecognitionService,
    private srService: SpacedRepetitionService,
    private translationService: TranslationService
  ) {}

  ngOnInit(): void {
    const due = this.progressService.dueForReview();
    this.queue.set([...due].sort(() => Math.random() - 0.5));
  }

  get hasDueWords(): boolean {
    return this.queue().length > 0;
  }

  startSession(): void {
    this.currentIndex.set(0);
    this.sessionResults.set([]);
    this.phase.set('listen');
    this.loadTranslation();
    this.speakCurrent();
  }

  private speakCurrent(): void {
    const word = this.currentWord();
    if (!word) return;
    setTimeout(() => {
      const audio = word.phonetics?.[0]?.audio;
      if (audio) this.speechService.playAudio(audio, word.word);
      else this.speechService.speak(word.word);
    }, 300);
  }

  private loadTranslation(): void {
    this.translation.set(null);
    const word = this.currentWord();
    if (!word) return;
    this.translationService.translate(word.word).subscribe((t) => this.translation.set(t));
  }

  speakAgain(): void {
    this.speakCurrent();
  }

  goToSpeak(): void {
    this.phase.set('speak');
    this.speechRec.reset();
  }

  async startListening(): Promise<void> {
    const word = this.currentWord();
    if (!word) return;
    try {
      await this.speechRec.listen(word.word);
      this.phase.set('result');
    } catch {
      this.phase.set('result');
    }
  }

  submitResult(quality: SM2Quality): void {
    const word = this.currentWord();
    if (!word) return;

    const score = this.recScore() ?? (quality >= 3 ? 80 : 20);
    this.sessionResults.update((r) => [...r, { word: word.word, score, quality }]);
    this.progressService.applyReview(word.id, quality);

    const next = this.currentIndex() + 1;
    if (next >= this.totalWords()) {
      this.progressService.recordDailyReview(this.totalWords());
      this.phase.set('done');
    } else {
      this.currentIndex.set(next);
      this.phase.set('listen');
      this.speechRec.reset();
      this.loadTranslation();
      this.speakCurrent();
    }
  }

  retry(): void {
    this.speechRec.reset();
    this.phase.set('speak');
  }

  getScoreClass(score: number): string {
    if (score >= 75) return 'score--great';
    if (score >= 50) return 'score--ok';
    return 'score--low';
  }

  getSessionAvg(): number {
    const results = this.sessionResults();
    if (!results.length) return 0;
    return Math.round(results.reduce((a, r) => a + r.score, 0) / results.length);
  }
}