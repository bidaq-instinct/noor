import { describe, expect, it } from 'vitest';
import { ASMA_COUNT, ASMA_MEANINGS, ASMA_NAMES, ASMA_SOURCE } from './asmas';

describe('أسماء الله الحسنى', () => {
  it('lists 99 names, the number the hadith itself gives', () => {
    expect(ASMA_COUNT).toBe(99);
    expect(ASMA_NAMES).toHaveLength(99);
  });

  it('opens the list with «الله», as this narration does', () => {
    expect(ASMA_NAMES[0]).toBe('اللَّهُ');
    expect(ASMA_SOURCE).toContain('٣٥٠٧');
  });

  it('keeps the two compound names whole instead of splitting their words', () => {
    expect(ASMA_NAMES).toContain('مَالِكُ الْمُلْكِ');
    expect(ASMA_NAMES).toContain('ذُو الْجَلاَلِ وَالإِكْرَامِ');
    expect(ASMA_NAMES).not.toContain('مَالِكُ');
    expect(ASMA_NAMES).not.toContain('ذُو');
  });

  it('has no repeated name', () => {
    expect(new Set(ASMA_NAMES).size).toBe(99);
  });

  it('has an explanation for every name, each with its place in the book', () => {
    for (let i = 1; i <= ASMA_COUNT; i++) {
      const meaning = ASMA_MEANINGS[i];
      expect(meaning, `name ${i}`).toBeTruthy();
      expect(meaning.text.trim().length).toBeGreaterThan(10);
      // one or two lines on the sheet, never a page
      expect(meaning.text.length).toBeLessThanOrEqual(160);
      expect(meaning.section.length).toBeGreaterThan(2);
      expect(meaning.page).toBeGreaterThan(0);
      expect(['ghazali', 'bayhaqi']).toContain(meaning.source);
    }
    expect(Object.keys(ASMA_MEANINGS)).toHaveLength(ASMA_COUNT);
  });

  it('never leaves an explanation unattributed', () => {
    for (const [index, meaning] of Object.entries(ASMA_MEANINGS)) {
      expect(meaning.section.trim(), `name ${index}`).not.toBe('');
      expect(meaning.text).not.toContain('http');
    }
  });
});
