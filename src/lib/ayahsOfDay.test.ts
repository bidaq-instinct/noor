import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AYAHS_OF_DAY, ayahForDay, ayahIndex } from './ayahsOfDay';

interface Surah {
  n: number;
  name: string;
  ayahs: string[];
}

const quran = JSON.parse(
  readFileSync(new URL('../../public/data/quran.json', import.meta.url), 'utf-8'),
) as { surahs: Surah[] };
const byNumber = new Map(quran.surahs.map((s) => [s.n, s]));

describe('آية اليوم', () => {
  it('every verse is the app\u2019s own text, character for character', () => {
    for (const ayah of AYAHS_OF_DAY) {
      const surah = byNumber.get(ayah.surah);
      expect(surah, `surah ${ayah.surah} exists`).toBeTruthy();
      expect(ayah.surahName).toBe(surah!.name);
      expect(surah!.ayahs[ayah.ayah - 1], `${ayah.id} text`).toBe(ayah.text);
    }
  });

  it('points at real verses', () => {
    for (const ayah of AYAHS_OF_DAY) {
      const surah = byNumber.get(ayah.surah)!;
      expect(ayah.ayah).toBeGreaterThanOrEqual(1);
      expect(ayah.ayah).toBeLessThanOrEqual(surah.ayahs.length);
    }
  });

  it('has no duplicates and no empty text', () => {
    const ids = AYAHS_OF_DAY.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const ayah of AYAHS_OF_DAY) expect(ayah.text.trim().length).toBeGreaterThan(0);
  });

  it('gives the same verse for the same day, and rotates across days', () => {
    expect(ayahForDay('2026-12-26').id).toBe(ayahForDay('2026-12-26').id);
    const week = ['2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01'];
    const ids = new Set(week.map((d) => ayahForDay(d).id));
    expect(ids.size).toBeGreaterThan(3);
    expect(ayahIndex('2026-12-26')).toBeLessThan(AYAHS_OF_DAY.length);
  });
});
