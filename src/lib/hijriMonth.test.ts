import { describe, expect, it } from 'vitest';
import { hijriMonthOf } from './hijriMonth';
import { hijriNumbers } from './hijri';

/** A hijri month is 29 days or 30, never a fixed 30, and the walk says which. */
describe('hijriMonthOf', () => {
  it('walks out a whole month, every day of it', () => {
    const month = hijriMonthOf(new Date(2026, 11, 27, 12), 0);
    expect(month.days.length).toBeGreaterThanOrEqual(29);
    expect(month.days.length).toBeLessThanOrEqual(30);
    for (const day of month.days) {
      const [y, m, d] = day.split('-').map(Number);
      const n = hijriNumbers(new Date(y, m - 1, d, 12), 0);
      expect(n.month).toBe(month.month);
      expect(n.year).toBe(month.year);
    }
  });

  it('starts on the hijri first and ends on the last day of the month', () => {
    const month = hijriMonthOf(new Date(2026, 11, 27, 12), 0);
    const first = month.days[0].split('-').map(Number);
    const last = month.days[month.days.length - 1].split('-').map(Number);
    expect(hijriNumbers(new Date(first[0], first[1] - 1, first[2], 12), 0).day).toBe(1);
    expect(hijriNumbers(new Date(last[0], last[1] - 1, last[2], 12), 0).day).toBe(month.days.length);
  });

  it('knows where today sits inside it', () => {
    const anchor = new Date(2026, 11, 27, 12);
    const month = hijriMonthOf(anchor, 0);
    expect(month.days[month.todayIndex]).toBe('2026-12-27');
  });

  it('moves with the user adjustment, the same way the header does', () => {
    const anchor = new Date(2026, 11, 27, 12);
    const plain = hijriMonthOf(anchor, 0);
    const moved = hijriMonthOf(anchor, 1);
    const here = hijriNumbers(anchor, 0);
    const there = hijriNumbers(anchor, 1);
    expect(moved.month).toBe(there.month);
    if (here.month !== there.month) {
      // the day the date moves, it can land in the next month, and then the
      // path it belongs to is that month, not this one
      expect(moved.days).not.toEqual(plain.days);
    } else {
      expect(moved.days.length).toBe(plain.days.length);
    }
  });

  it('holds a 29-day month as 29 days when the calendar says so', () => {
    // walk a year of months and make sure both lengths show up, so nothing
    // quietly assumes thirty
    const lengths = new Set<number>();
    for (let i = 0; i < 12; i++) {
      const anchor = new Date(2026, i, 15, 12);
      lengths.add(hijriMonthOf(anchor, 0).days.length);
    }
    expect([...lengths].every((n) => n === 29 || n === 30)).toBe(true);
    expect(lengths.has(29)).toBe(true);
  });
});
