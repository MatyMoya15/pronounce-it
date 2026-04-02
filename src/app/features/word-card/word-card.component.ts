import { Component, Input, Output, EventEmitter, OnInit, OnDestroy, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Word } from '../../core/models/word.model';
import { SpeechService } from '../../core/services/speech.service';
import { SpeechRecognitionService } from '../../core/services/speech-recognition.service';
import { TranslationService } from '../../core/services/translation.service';
import { SpacedRepetitionService, SM2Quality } from '../../core/services/spaced-repetition.service';

@Component({
  selector: 'app-word-card',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './word-card.component.html',
  styleUrls: ['./word-card.component.scss'],
})
export class WordCardComponent implements OnInit, OnDestroy {
  @Input() word!: Word;
  @Input() index: number = 0;
  @Output() reviewed = new EventEmitter<{ wordId: string; quality: SM2Quality }>();

  isExpanded = false;
  isSpeaking = false;
  translation = signal<string | null>(null);
  isTranslating = signal(false);

  readonly recState = this.speechRec.state;
  readonly recTranscript = this.speechRec.transcript;
  readonly recScore = this.speechRec.score;

  constructor(
    private speechService: SpeechService,
    private speechRec: SpeechRecognitionService,
    private translationService: TranslationService,
    private srService: SpacedRepetitionService
  ) {}

  ngOnInit(): void {}

  ngOnDestroy(): void {
    this.speechRec.stop();
  }

  toggleExpand(): void {
    this.isExpanded = !this.isExpanded;
    if (this.isExpanded && this.translation() === null) {
      this.loadTranslation();
    }
    if (!this.isExpanded) {
      this.speechRec.reset();
    }
  }

  private loadTranslation(): void {
    this.isTranslating.set(true);
    this.translationService.translate(this.word.word).subscribe((result) => {
      this.translation.set(result);
      this.isTranslating.set(false);
    });
  }

  speak(event: Event): void {
    event.stopPropagation();
    const audioUrl = this.word.phonetics?.[0]?.audio;
    if (audioUrl) {
      this.speechService.playAudio(audioUrl, this.word.word);
    } else {
      this.speechService.speak(this.word.word);
    }
    this.isSpeaking = true;
    setTimeout(() => (this.isSpeaking = false), 1200);
  }

  async startListening(event: Event): Promise<void> {
    event.stopPropagation();
    try {
      await this.speechRec.listen(this.word.word);
    } catch {
      // error already reflected in state signal
    }
  }

  stopListening(event: Event): void {
    event.stopPropagation();
    this.speechRec.stop();
  }

  retryListening(event: Event): void {
    event.stopPropagation();
    this.speechRec.reset();
  }

  onLearned(event: Event): void {
    event.stopPropagation();
    const quality: SM2Quality = this.recScore() !== null
      ? this.srService.qualityFromVoiceScore(this.recScore()!)
      : 4;
    this.reviewed.emit({ wordId: this.word.id, quality });
  }

  onReview(event: Event): void {
    event.stopPropagation();
    this.reviewed.emit({ wordId: this.word.id, quality: 1 });
  }

  getCategoryLabel(): string {
    const labels: Record<string, string> = {
      technical: '⚙️ Tech',
      slang: '🇺🇸 Slang',
      general: '📖 General',
    };
    return labels[this.word.category] ?? this.word.category;
  }

  getCategoryClass(): string {
    return `category--${this.word.category}`;
  }

  getScoreClass(): string {
    const s = this.recScore();
    if (s === null) return '';
    if (s >= 75) return 'score--great';
    if (s >= 50) return 'score--ok';
    return 'score--low';
  }

  getScoreLabel(): string {
    const s = this.recScore();
    if (s === null) return '';
    if (s >= 90) return 'Perfect! 🎉';
    if (s >= 75) return 'Great! 👍';
    if (s >= 50) return 'Getting there 💪';
    return 'Keep practicing 🔁';
  }

  get isLearned(): boolean {
    return this.word.sm2.repetitions > 0 && this.word.isLearned;
  }
}