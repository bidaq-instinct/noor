import { describe, expect, it } from 'vitest';
import { ASMA_COUNT, ASMA_NAMES, ASMA_SOURCE } from './asmas';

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
});
