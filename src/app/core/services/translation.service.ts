import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, map, of } from 'rxjs';

interface MyMemoryResponse {
  responseStatus: number;
  responseData: {
    translatedText: string;
  };
}

@Injectable({ providedIn: 'root' })
export class TranslationService {
  private readonly API_URL = 'https://api.mymemory.translated.net/get';
  private cache = new Map<string, string>();

  constructor(private http: HttpClient) {}

  translate(text: string): Observable<string | null> {
    if (this.cache.has(text)) {
      return of(this.cache.get(text)!);
    }

    const params = new URLSearchParams({
      q: text,
      langpair: 'en|es',
    });

    return this.http
      .get<MyMemoryResponse>(`${this.API_URL}?${params}`)
      .pipe(
        map((res) => {
          if (res.responseStatus === 200) {
            const translated = res.responseData.translatedText;
            this.cache.set(text, translated);
            return translated;
          }
          return null;
        }),
        catchError(() => of(null))
      );
  }
}