import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  HALVES_ITEM_COUNTS,
  HALVES_SECTION_TITLE,
  adhkarHalves,
  bothHalvesDone,
  halfKey,
  halfSetKey,
} from './adhkarHalves';

const data = JSON.parse(readFileSync('public/data/adhkar.json', 'utf8')) as {
  t: string;
  items: { r: number }[];
}[];

const section = data.find((s) => s.t === HALVES_SECTION_TITLE)!;

const full = (half: 'morning' | 'evening', skip?: number) => {
  const progress: Record<string, number> = {};
  HALVES_ITEM_COUNTS.forEach((count, index) => {
    if (index !== skip) progress[halfKey(index, half)] = count;
  });
  return progress;
};

describe('أذكار الصباح والمساء halves', () => {
  it('knows the counts of the section as the data file has them', () => {
    expect(section).toBeTruthy();
    expect([...HALVES_ITEM_COUNTS]).toEqual(section.items.map((item) => item.r));
  });

  it('keeps the morning on the keys the app already wrote', () => {
    expect(halfKey(3, 'morning')).toBe(`${HALVES_SECTION_TITLE}#3`);
  });

  it('gives the evening its own key space, over the same items', () => {
    expect(halfKey(3, 'evening')).not.toBe(halfKey(3, 'morning'));
    expect(halfKey(3, 'evening')).toContain(halfKey(3, 'morning'));
  });

  it('counts a pass finished only when every item reached its count', () => {
    expect(adhkarHalves(full('morning')).morningDone).toBe(true);
    expect(adhkarHalves(full('morning')).eveningDone).toBe(false);
    expect(adhkarHalves({}).morning).toEqual({ done: 0, total: section.items.length, finished: false });
  });

  it('is not done when one item is one short', () => {
    const progress = full('morning', 16);
    expect(adhkarHalves(progress).morning.done).toBe(HALVES_ITEM_COUNTS.length - 1);
    expect(adhkarHalves(progress).morningDone).toBe(false);
  });

  it('derives both from the counters alone, so un-ticking drops the pass', () => {
    const progress = { ...full('morning'), ...full('evening') };
    expect(bothHalvesDone(progress)).toBe(true);
    const back = { ...progress };
    delete back[halfKey(0, 'evening')];
    expect(bothHalvesDone(back)).toBe(false);
  });

  it('names each finished pass once', () => {
    expect(halfSetKey('morning')).not.toBe(halfSetKey('evening'));
    expect(halfSetKey('morning')).toContain(HALVES_SECTION_TITLE);
  });
});
