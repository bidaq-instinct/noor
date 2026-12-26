import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SALIH_THEMES, themeById, themeOfDay, verseId, verseLabel } from './salih';
import { HADITHS } from './hadith';

interface QuranFile {
  surahs: { n: number; name: string; ayahs: string[] }[];
}

const quran = JSON.parse(readFileSync(new URL('../../public/data/quran.json', import.meta.url), 'utf-8')) as QuranFile;
const surahOf = (n: number) => quran.surahs.find((s) => s.n === n);
const hadithIds = new Set(HADITHS.map((h) => h.id));

describe('صالح themes', () => {
  it('gives every theme a verse or a hadith, and a question', () => {
    for (const theme of SALIH_THEMES) {
      expect(Boolean(theme.verse || theme.hadithId), theme.id).toBe(true);
      expect(theme.prompt.trim().length, theme.id).toBeGreaterThan(10);
      expect(theme.label.trim().length, theme.id).toBeGreaterThan(0);
    }
  });

  it('has no duplicate theme ids', () => {
    expect(new Set(SALIH_THEMES.map((t) => t.id)).size).toBe(SALIH_THEMES.length);
  });

  it('points every verse at a surah and ayah that really exist in the Qurʾan file', () => {
    for (const theme of SALIH_THEMES) {
      if (!theme.verse) continue;
      const surah = surahOf(theme.verse.surah);
      expect(surah, `${theme.id}: surah ${theme.verse.surah}`).toBeTruthy();
      const to = theme.verse.to ?? theme.verse.from;
      expect(theme.verse.from).toBeGreaterThanOrEqual(1);
      expect(to).toBeGreaterThanOrEqual(theme.verse.from);
      expect(to).toBeLessThanOrEqual(surah!.ayahs.length);
      for (let a = theme.verse.from; a <= to; a++) {
        expect(surah!.ayahs[a - 1].trim().length, `${theme.id} ${theme.verse.surah}:${a}`).toBeGreaterThan(5);
      }
    }
  });

  it('points every hadith at one of the صحيح hadiths that ship with the app', () => {
    for (const theme of SALIH_THEMES) {
      if (!theme.hadithId) continue;
      expect(hadithIds.has(theme.hadithId), `${theme.id} -> ${theme.hadithId}`).toBe(true);
    }
  });

  it('opens on the same theme all day and a different one another day', () => {
    expect(themeOfDay('2026-12-26')).toBe(themeOfDay('2026-12-26'));
    const week = new Set(
      ['2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01'].map(
        (d) => themeOfDay(d).id,
      ),
    );
    expect(week.size).toBeGreaterThan(2);
  });

  it('labels a verse the way the reader sees it', () => {
    expect(verseLabel({ surah: 2, from: 153 }, 'البقرة')).toBe('البقرة ١٥٣');
    expect(verseLabel({ surah: 94, from: 5, to: 6 }, 'الشرح')).toBe('الشرح ٥–٦');
    expect(verseId({ surah: 2, from: 153 })).toBe('2:153');
    expect(verseId({ surah: 94, from: 5, to: 6 })).toBe('94:5-6');
  });

  it('finds a theme by id', () => {
    expect(themeById('sabr')?.label).toBe('الصبر');
    expect(themeById('nope')).toBeUndefined();
  });
});
