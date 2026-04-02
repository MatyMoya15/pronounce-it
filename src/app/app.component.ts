import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DailyWordsComponent } from './features/daily-words/daily-words.component';
import { PracticeModeComponent } from './features/practice-mode/practice-mode.component';
import { SettingsComponent } from './features/settings/settings.component';
import { ProgressService } from './core/services/progress.service';
import { Capacitor } from '@capacitor/core';

type Tab = 'learn' | 'practice' | 'settings';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, DailyWordsComponent, PracticeModeComponent, SettingsComponent],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss'],
})
export class AppComponent
{
  activeTab = signal<Tab>('learn');
  readonly reviewDueCount = this.progressService.reviewDueCount;

  constructor(private progressService: ProgressService) { }

  setTab(tab: Tab): void
  {
    this.activeTab.set(tab);
  }
async testAudio(): Promise<void> {
  alert('step 1');
  try {
    const { TextToSpeech } = await import('@capacitor-community/text-to-speech');
    alert('step 2 - plugin loaded');
    await TextToSpeech.speak({
      text: 'hello world',
      lang: 'en-US',
      rate: 1.0,
      pitch: 1.0,
      volume: 1.0,
    });
    alert('step 3 - speak called');
  } catch (e: any) {
    alert('ERROR: ' + e.message);
  }
}
}