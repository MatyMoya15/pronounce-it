import { Injectable, signal } from '@angular/core';
import { Capacitor } from '@capacitor/core';

export type RecognitionState = 'idle' | 'listening' | 'processing' | 'done' | 'error' | 'unsupported';

@Injectable({ providedIn: 'root' })
export class SpeechRecognitionService {
  private recognition: any = null;
  private srPlugin: any = null;
  private isNative = Capacitor.isNativePlatform();

  readonly state = signal<RecognitionState>('idle');
  readonly transcript = signal<string>('');
  readonly score = signal<number | null>(null);

  constructor() {
    if (this.isNative) {
      this.loadSrPlugin();
    } else {
      this.initWebRecognition();
    }
  }

  private async loadSrPlugin(): Promise<void> {
    try {
      const { SpeechRecognition } = await import('@capacitor-community/speech-recognition');
      this.srPlugin = SpeechRecognition;
      const { available } = await this.srPlugin.available();
      if (!available) {
        this.state.set('unsupported');
      }
    } catch {
      // Plugin not installed, fallback to web
      this.initWebRecognition();
    }
  }

  private initWebRecognition(): void {
    const SpeechRecognition =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;

    if (SpeechRecognition) {
      this.recognition = new SpeechRecognition();
      this.recognition.lang = 'en-US';
      this.recognition.continuous = false;
      this.recognition.interimResults = false;
      this.recognition.maxAlternatives = 3;
    } else {
      this.state.set('unsupported');
    }
  }

  isSupported(): boolean {
    return this.recognition !== null || this.srPlugin !== null;
  }

  async listen(targetWord: string): Promise<{ transcript: string; score: number }> {
    if (this.isNative && this.srPlugin) {
      return this.listenNative(targetWord);
    }
    return this.listenWeb(targetWord);
  }

  private async listenNative(targetWord: string): Promise<{ transcript: string; score: number }> {
    this.state.set('listening');
    this.transcript.set('');
    this.score.set(null);

    try {
      // Request permission
      await this.srPlugin.requestPermissions();

      const { matches } = await this.srPlugin.start({
        language: 'en-US',
        maxResults: 3,
        prompt: `Say: "${targetWord}"`,
        partialResults: false,
        popup: false,
      });

      this.state.set('processing');

      const allTranscripts: string[] = matches ?? [];
      const bestTranscript = allTranscripts[0]?.toLowerCase().trim() ?? '';
      const bestScore = allTranscripts.length > 0
        ? Math.max(...allTranscripts.map((t) => this.similarity(t.toLowerCase(), targetWord.toLowerCase())))
        : 0;

      this.transcript.set(bestTranscript);
      this.score.set(bestScore);
      this.state.set('done');
      return { transcript: bestTranscript, score: bestScore };
    } catch (err: any) {
      this.state.set('error');
      throw err;
    }
  }

  private listenWeb(targetWord: string): Promise<{ transcript: string; score: number }> {
    return new Promise((resolve, reject) => {
      if (!this.recognition) {
        reject(new Error('Speech recognition not supported'));
        return;
      }

      this.state.set('listening');
      this.transcript.set('');
      this.score.set(null);

      this.recognition.onresult = (event: any) => {
        this.state.set('processing');
        const results = Array.from(event.results[0]) as any[];
        const bestTranscript = results[0]?.transcript?.toLowerCase().trim() ?? '';
        const allTranscripts = results.map((r) => r.transcript.toLowerCase().trim());
        const bestScore = Math.max(
          ...allTranscripts.map((t) => this.similarity(t, targetWord.toLowerCase()))
        );
        this.transcript.set(bestTranscript);
        this.score.set(bestScore);
        this.state.set('done');
        resolve({ transcript: bestTranscript, score: bestScore });
      };

      this.recognition.onerror = (event: any) => {
        this.state.set(event.error === 'no-speech' ? 'idle' : 'error');
        reject(new Error(event.error));
      };

      this.recognition.onend = () => {
        if (this.state() === 'listening') this.state.set('idle');
      };

      this.recognition.start();
    });
  }

  stop(): void {
    if (this.isNative && this.srPlugin) {
      this.srPlugin.stop().catch(() => {});
    } else {
      this.recognition?.stop();
    }
    this.state.set('idle');
  }

  reset(): void {
    this.state.set('idle');
    this.transcript.set('');
    this.score.set(null);
  }

  similarity(a: string, b: string): number {
    if (a === b) return 100;
    if (!a || !b) return 0;
    const matrix: number[][] = Array.from({ length: a.length + 1 }, (_, i) =>
      Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
    );
    for (let i = 1; i <= a.length; i++) {
      for (let j = 1; j <= b.length; j++) {
        matrix[i][j] = a[i - 1] === b[j - 1]
          ? matrix[i - 1][j - 1]
          : 1 + Math.min(matrix[i - 1][j], matrix[i][j - 1], matrix[i - 1][j - 1]);
      }
    }
    const maxLen = Math.max(a.length, b.length);
    return Math.round((1 - matrix[a.length][b.length] / maxLen) * 100);
  }
}