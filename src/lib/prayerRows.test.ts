import { describe, expect, it } from 'vitest';
import { daySlots, nextPrayer, prayerRows } from './prayer';
import type { City } from '../types';

/**
 * The home card used to show only «the prayer now and the one after it», which
 * meant two rows at most and — after isha — a single row. It must always show
 * the five prayers of the day, whatever the clock says, so these cases pin the
 * card to the clock in three different places: before fajr, in the afternoon,
 * and after isha.
 */
const CITY: City = { name: 'القاهرة', lat: 30.0444, lng: 31.2357 };
const DAY = new Date(2026, 11, 27, 12, 0, 0);
const KEYS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

function rowsAt(hour: number, minute = 0) {
  const now = new Date(2026, 11, 27, hour, minute, 0);
  const slots = daySlots(DAY, CITY);
  const next = nextPrayer(now, CITY);
  return { now, rows: prayerRows(slots, now, next.slot.key), next };
}

describe('prayerRows', () => {
  it('shows all five prayers before fajr, with none of them passed', () => {
    const { rows } = rowsAt(3, 30);
    expect(rows.map((row) => row.slot.key)).toEqual(KEYS);
    expect(rows.filter((row) => row.passed)).toHaveLength(0);
    expect(rows.filter((row) => row.isNext)).toHaveLength(1);
    expect(rows.find((row) => row.isNext)?.slot.key).toBe('fajr');
  });

  it('keeps all five in the afternoon, marks what passed, and highlights the next', () => {
    const { rows } = rowsAt(15, 30);
    expect(rows.map((row) => row.slot.key)).toEqual(KEYS);
    const passed = rows.filter((row) => row.passed).map((row) => row.slot.key);
    expect(passed).toEqual(['fajr', 'dhuhr', 'asr']);
    const next = rows.find((row) => row.isNext);
    expect(next?.slot.key).toBe('maghrib');
    expect(next?.passed).toBe(false);
  });

  it('still shows all five after isha, with tomorrow fajr as the next one', () => {
    const { rows, next } = rowsAt(21, 0);
    expect(rows.map((row) => row.slot.key)).toEqual(KEYS);
    expect(rows.every((row) => row.passed)).toBe(true);
    expect(rows.filter((row) => row.isNext)).toHaveLength(1);
    expect(rows.find((row) => row.isNext)?.slot.key).toBe(next.slot.key);
  });

  it('marks exactly one prayer as «now» once the day has started', () => {
    const { rows } = rowsAt(15, 30);
    expect(rows.filter((row) => row.isCurrent)).toHaveLength(1);
    expect(rows.find((row) => row.isCurrent)?.slot.key).toBe('asr');
  });

  it('leaves sunrise out: it is a time, not a prayer', () => {
    const { rows } = rowsAt(15, 30);
    expect(rows.some((row) => row.slot.key === 'sunrise')).toBe(false);
  });
});
