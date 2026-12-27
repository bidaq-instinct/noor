import { describe, expect, it } from 'vitest';
import { addDaysToKey } from './dayKey';
import { dueOn, goldenDay, type Habit, type HabitLog } from './habits';
import { migrateState } from './migrate';
import type { PrayerLog } from './prayerLog';

/**
 * The promise this file guards: adding a plan to a habit never re-judges a day
 * that has already been lived.
 *
 * The data is fixed and written out by hand, not generated, so the comparison
 * is the same on every run. The check is a real one: the same thirty days are
 * judged twice — once as the app judged them before this feature existed, and
 * once through the new rule — and the two answers have to match day for day.
 * The last block proves the new rule is actually live, so the equality above is
 * not just two copies of the same empty answer.
 */

const DAYS = Array.from({ length: 30 }, (_, i) => addDaysToKey('2026-11-01', i));

/** Two habits the way they looked before this feature: no plan, every day. */
const LEGACY_HABITS: Habit[] = [
  { id: 'quran', name: 'قراءة قرآن', order: 1, createdAt: '2026-10-01' },
  { id: 'sport', name: 'رياضة', order: 2, createdAt: '2026-10-01' },
];

/** The five prayers on the days this reader prayed them, and not on the others. */
const PRAYED = [
  '2026-11-01', '2026-11-02', '2026-11-04', '2026-11-05', '2026-11-07', '2026-11-08',
  '2026-11-09', '2026-11-11', '2026-11-12', '2026-11-14', '2026-11-15', '2026-11-16',
  '2026-11-18', '2026-11-19', '2026-11-21', '2026-11-22', '2026-11-23', '2026-11-25',
  '2026-11-26', '2026-11-28', '2026-11-29', '2026-11-30',
];

const PRAYER_LOG: PrayerLog = Object.fromEntries(
  PRAYED.map((day) => [day, { fajr: 'prayed', dhuhr: 'prayed', asr: 'prayed', maghrib: 'prayed', isha: 'prayed' }]),
);

/** Which days each habit was actually done on, written out rather than derived. */
const QURAN_DAYS = [
  '2026-11-01', '2026-11-02', '2026-11-03', '2026-11-05', '2026-11-07', '2026-11-08',
  '2026-11-09', '2026-11-10', '2026-11-12', '2026-11-14', '2026-11-15', '2026-11-16',
  '2026-11-18', '2026-11-19', '2026-11-20', '2026-11-22', '2026-11-23', '2026-11-25',
  '2026-11-26', '2026-11-28', '2026-11-30',
];
const SPORT_DAYS = ['2026-11-01', '2026-11-05', '2026-11-08', '2026-11-12', '2026-11-15', '2026-11-22', '2026-11-29'];

const LOG: HabitLog = {};
for (const day of QURAN_DAYS) LOG[day] = { ...(LOG[day] ?? {}), quran: 'done' };
for (const day of SPORT_DAYS) LOG[day] = { ...(LOG[day] ?? {}), sport: 'done' };

const judge = (habits: Habit[]): boolean[] =>
  DAYS.map((day) => goldenDay(habits, LOG, PRAYER_LOG, day));

const BEFORE = judge(LEGACY_HABITS);

describe('the golden days of a month that has already been lived', () => {
  it('has a fixture worth comparing: some golden days and some that are not', () => {
    const golden = BEFORE.filter(Boolean).length;
    expect(golden).toBeGreaterThan(0);
    expect(golden).toBeLessThan(DAYS.length);
  });

  it('does not change when a habit is given weekdays from a later day on', () => {
    // the reader decides on 1 December to keep sport for Mondays and Thursdays
    const planned = LEGACY_HABITS.map((h) =>
      h.id === 'sport' ? { ...h, days: [2, 5], daysSince: '2026-12-01' } : h,
    );
    expect(judge(planned)).toEqual(BEFORE);
  });

  it('does not change when a habit is given a start day after the month', () => {
    const planned = LEGACY_HABITS.map((h) =>
      h.id === 'sport' ? { ...h, startsOn: '2026-12-01', startsSince: '2026-12-01' } : h,
    );
    expect(judge(planned)).toEqual(BEFORE);
  });

  it('does not change when the month is read back out of an older stored payload', () => {
    // exactly what a version-15 install holds: habits with no plan at all
    const stored = {
      habits: [
        { id: 'quran', name: 'قراءة قرآن', order: 1, createdAt: '2026-10-01' },
        { id: 'sport', name: 'رياضة', order: 2, createdAt: '2026-10-01' },
      ],
      habitLog: LOG,
      prayerLog: PRAYER_LOG,
    };
    const migrated = migrateState(stored, 15, { habits: [], habitLog: {}, prayerLog: {} }) as {
      habits: Habit[];
    };
    expect(migrated.habits.map((h) => h.id)).toEqual(['quran', 'sport']);
    expect(migrated.habits.every((h) => h.days === undefined && h.daysSince === undefined && h.startsOn === undefined)).toBe(true);
    expect(judge(migrated.habits)).toEqual(BEFORE);
  });
});

describe('the plan is live from its own day on', () => {
  // December 2026: the 5th is a Saturday, the 7th a Monday, the 8th a Tuesday
  const sport = LEGACY_HABITS[1];
  const planned: Habit = { ...sport, days: [2, 5], daysSince: '2026-12-01' }; // Monday + Thursday
  const quranOnly: Habit[] = [LEGACY_HABITS[0], planned];
  const prayers = PRAYER_LOG['2026-11-30'];

  it('counts a Monday it is due on', () => {
    expect(dueOn(planned, '2026-12-07')).toBe(true);
  });

  it('lets a Tuesday pass, so the day can be golden without it', () => {
    expect(dueOn(planned, '2026-12-08')).toBe(false);
    const log: HabitLog = { '2026-12-08': { quran: 'done' } };
    const prayerLog: PrayerLog = { '2026-12-08': prayers };
    expect(goldenDay(quranOnly, log, prayerLog, '2026-12-08')).toBe(true);
  });

  it('still asks for it on a Monday', () => {
    const log: HabitLog = { '2026-12-07': { quran: 'done' } };
    const prayerLog: PrayerLog = { '2026-12-07': prayers };
    expect(goldenDay(quranOnly, log, prayerLog, '2026-12-07')).toBe(false);
  });
});
