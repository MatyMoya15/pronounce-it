import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SettingsService } from '../../core/services/settings.service';
import { CATEGORY_LABELS, WordCategory } from '../../core/models/word-bank.data';
import { WORD_BANK } from '../../core/models/word-bank.data';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './settings.component.html',
  styleUrls: ['./settings.component.scss'],
})
export class SettingsComponent {
  readonly categories = Object.entries(CATEGORY_LABELS) as [WordCategory, string][];
  readonly settings = this.settingsService.settings;

  constructor(private settingsService: SettingsService) {}

  toggle(category: WordCategory): void {
    this.settingsService.toggleCategory(category);
  }

  isActive(category: WordCategory): boolean {
    return this.settingsService.isActive(category);
  }

  wordCount(category: WordCategory): number {
    return WORD_BANK.filter((w) => w.category === category).length;
  }

  totalActive(): number {
    return WORD_BANK.filter((w) =>
      this.settings().activeCategories.includes(w.category)
    ).length;
  }
}