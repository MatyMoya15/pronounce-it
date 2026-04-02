import { Injectable } from '@angular/core';
import { SM2Data, DEFAULT_SM2 } from '../models/word.model';

// Quality ratings (like Anki):
// 0 = complete blackout
// 1 = wrong but recognized
// 2 = wrong but easy to recall
// 3 = correct with difficulty
// 4 = correct with hesitation
// 5 = perfect recall

export type SM2Quality = 0 | 1 | 2 | 3 | 4 | 5;

@Injectable({ providedIn: 'root' })
export class SpacedRepetitionService {

  /**
   * Maps user actions to SM-2 quality scores
   * "Got it!" → 4, "Need practice" → 1
   * Voice score 0-100 → mapped to 0-5
   */
  qualityFromAction(action: 'learned' | 'review'): SM2Quality {
    return action === 'learned' ? 4 : 1;
  }

  qualityFromVoiceScore(score: number): SM2Quality {
    if (score >= 90) return 5;
    if (score >= 75) return 4;
    if (score >= 60) return 3;
    if (score >= 40) return 2;
    if (score >= 20) return 1;
    return 0;
  }

  /**
   * Core SM-2 algorithm
   * Returns updated SM2Data
   */
  calculate(current: SM2Data, quality: SM2Quality): SM2Data {
    let { repetitions, easeFactor, interval } = current;

    if (quality >= 3) {
      // Correct response
      if (repetitions === 0) {
        interval = 1;
      } else if (repetitions === 1) {
        interval = 6;
      } else {
        interval = Math.round(interval * easeFactor);
      }
      repetitions++;
    } else {
      // Incorrect — reset repetitions but keep ease factor penalty
      repetitions = 0;
      interval = 1;
    }

    // Update ease factor: EF' = EF + (0.1 - (5-q) * (0.08 + (5-q) * 0.02))
    easeFactor = easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
    easeFactor = Math.max(1.3, easeFactor); // floor at 1.3

    const nextDate = new Date();
    nextDate.setDate(nextDate.getDate() + interval);

    return {
      interval,
      repetitions,
      easeFactor: parseFloat(easeFactor.toFixed(2)),
      nextReviewDate: nextDate.toISOString().split('T')[0],
      lastReviewDate: new Date().toISOString().split('T')[0],
    };
  }

  isDue(sm2: SM2Data): boolean {
    const today = new Date().toISOString().split('T')[0];
    return sm2.nextReviewDate <= today;
  }

  getDefaultSM2(): SM2Data {
    return { ...DEFAULT_SM2 };
  }

  getDueSummary(words: SM2Data[]): { due: number; upcoming: number } {
    const today = new Date().toISOString().split('T')[0];
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split('T')[0];

    return {
      due: words.filter((w) => w.nextReviewDate <= today).length,
      upcoming: words.filter((w) => w.nextReviewDate === tomorrowStr).length,
    };
  }
}