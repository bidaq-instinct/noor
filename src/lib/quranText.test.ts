import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { displayAyahText, hasStoredBasmala, storedBasmalaWords } from './quranText';

const BASMALA = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ';

describe('quranText', () => {
  it('knows which ayahs carry the basmala in storage', () => {
    expect(hasStoredBasmala(2, 1)).toBe(true);
    expect(hasStoredBasmala(114, 1)).toBe(true);
    expect(hasStoredBasmala(1, 1)).toBe(false); // al-Fatiha: the basmala is ayah 1
    expect(hasStoredBasmala(9, 1)).toBe(false); // at-Tawba has none
    expect(hasStoredBasmala(2, 2)).toBe(false);
  });

  it('drops the stored basmala for display and keeps the rest of the ayah', () => {
    const stored = `${BASMALA} الٓمٓ`;
    expect(displayAyahText(2, 1, stored)).toBe('الٓمٓ');
    expect(displayAyahText(2, 2, 'ذَٰلِكَ ٱلْكِتَـٰبُ')).toBe('ذَٰلِكَ ٱلْكِتَـٰبُ');
  });

  it('leaves an ayah alone when it does not start with the basmala', () => {
    expect(displayAyahText(2, 1, 'الٓمٓ')).toBe('الٓمٓ');
  });

  it('reads the four basmala words out of a stored ayah', () => {
    expect(storedBasmalaWords(`${BASMALA} الٓمٓ`)).toHaveLength(4);
    expect(storedBasmalaWords('الٓمٓ')).toEqual([]);
  });

  it('matches the shipped file: 112 ayah-1s carry it, 1:1 and 9:1 do not', () => {
    const quran = JSON.parse(readFileSync('public/data/quran.json', 'utf8')) as {
      surahs: { n: number; ayahs: string[] }[];
    };
    // al-Fatiha's ayah 1 *is* the basmala, so it is not one of the 112
    const carrying = quran.surahs.filter(
      (s) => s.n !== 1 && storedBasmalaWords(s.ayahs[0]).length === 4,
    );
    expect(carrying).toHaveLength(112);
    expect(carrying.some((s) => s.n === 1 || s.n === 9)).toBe(false);
    // and every screen strips it, so no ayah shows it twice (al-Fatiha keeps it:
    // there it is ayah 1, not a header)
    for (const surah of quran.surahs) {
      if (!hasStoredBasmala(surah.n, 1)) continue;
      const shown = displayAyahText(surah.n, 1, surah.ayahs[0]);
      expect(storedBasmalaWords(shown)).toEqual([]);
      expect(shown.length).toBeGreaterThan(0);
    }
  });
});
