import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';

@Injectable({ providedIn: 'root' })
export class SpeechService {
  private isNative = Capacitor.isNativePlatform();

  playAudio(url: string, word?: string): void {
    const text = word ?? this.extractWordFromUrl(url);
    this.speak(text);
  }

  async speak(text: string, rate = 0.85): Promise<void> {
    if (!text) return;

    if (this.isNative) {
      try {
        const { TextToSpeech } = await import('@capacitor-community/text-to-speech');
        await TextToSpeech.speak({
          text,
          lang: 'en-US',
          rate,
          pitch: 1.0,
          volume: 1.0,
        });
        return;
      } catch (e) {
        console.warn('Native TTS failed', e);
      }
    }

    // Fallback: Web Speech API (browser only)
    if ('speechSynthesis' in window) {
      const synth = window.speechSynthesis;
      if (synth.speaking) synth.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-US';
      utterance.rate = rate;
      utterance.pitch = 1;
      const voices = synth.getVoices();
      const voice = voices.find((v) => v.name.includes('Google US English')) ||
                    voices.find((v) => v.lang === 'en-US') || null;
      if (voice) utterance.voice = voice;
      synth.speak(utterance);
    }
  }

  private extractWordFromUrl(url: string): string {
    try {
      const filename = url.split('/').pop() ?? '';
      return filename.replace(/-us\.mp3|-uk\.mp3|\.mp3/g, '').replace(/-/g, ' ');
    } catch {
      return '';
    }
  }

  isSupported(): boolean {
    return this.isNative || 'speechSynthesis' in window;
  }
}