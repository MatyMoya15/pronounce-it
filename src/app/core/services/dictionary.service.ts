import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, of, map } from 'rxjs';
import { Word, Meaning } from '../models/word.model';
import { WORD_BANK, WordEntry, WordCategory } from '../models/word-bank.data';

interface DictionaryApiResponse {
  word: string;
  phonetic?: string;
  phonetics?: { text?: string; audio?: string }[];
  meanings?: {
    partOfSpeech: string;
    definitions: { definition: string; example?: string }[];
  }[];
}

@Injectable({ providedIn: 'root' })
export class DictionaryService {
  private readonly API_URL = 'https://api.dictionaryapi.dev/api/v2/entries/en';

  constructor(private http: HttpClient) {}

  fetchWord(entry: WordEntry): Observable<Word | null> {
    return this.http
      .get<DictionaryApiResponse[]>(`${this.API_URL}/${entry.word}`)
      .pipe(
        map((data) => {
          const raw = data[0];
          const phonetic =
            raw.phonetic ||
            raw.phonetics?.find((p) => p.text)?.text ||
            undefined;
          const audioUrl = raw.phonetics?.find((p) => p.audio)?.audio;

          const meanings: Meaning[] = (raw.meanings || []).slice(0, 2).map((m) => ({
            partOfSpeech: m.partOfSpeech,
            definitions: m.definitions.slice(0, 2).map((d) => ({
              definition: d.definition,
              example: d.example,
            })),
          }));

          return {
            id: crypto.randomUUID(),
            word: raw.word,
            phonetic,
            phonetics: audioUrl ? [{ audio: audioUrl, text: phonetic }] : [],
            meanings,
            isLearned: false,
            needsReview: false,
            category: entry.category,
            addedDate: new Date().toISOString().split('T')[0],
          } as Word;
        }),
        catchError(() => of(null))
      );
  }

  getRandomEntries(count: number, activeCategories: WordCategory[]): WordEntry[] {
    const filtered = WORD_BANK.filter((w) => activeCategories.includes(w.category));
    const pool = filtered.length > 0 ? filtered : WORD_BANK; // fallback to all
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, count);
  }
}