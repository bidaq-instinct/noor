import { describe, expect, it } from 'vitest';
import {
  dueHabits,
  dueOn,
  goldenDay,
  habitStreak,
  monthStats,
  weekdayIndex,
  type Habit,
  type HabitLog,
} from './habits';
import { setHabitMark } from './habits';
import type { PrayerLog } from './prayerLog';

const habit = (id: string, extra: Partial<Habit> = {}): Habit => ({
  id,
  name: id,
  order: 1,
  createdAt: '2026-12-01',
  ...extra,
});

const prayedAll = (days: string[]): PrayerLog => {
  const log: PrayerLog = {};
  for (const day of days) {
    log[day] = { fajr: 'prayed', dhuhr: 'prayed', asr: 'prayed', maghrib: 'prayed', isha: 'prayed' };
  }
  return log;
};

/** 2026-12-26 is a Saturday, so it is weekday 0 in the grid's order. */
describe('which weekdays a habit is due on', () => {
  it('reads the grid index from the day key, Saturday first', () => {
    expect(weekdayIndex('2026-12-26')).toBe(0); // Saturday
    expect(weekdayIndex('2026-12-27')).toBe(1); // Sunday
    expect(weekdayIndex('2027-01-01')).toBe(6); // Friday
  });

  it('a habit with no weekday list is due every day', () => {
    const a = habit('a');
    for (const day of ['2026-12-26', '2026-12-29', '2027-01-01']) expect(dueOn(a, day)).toBe(true);
  });

  it('a weekday list governs the days it covers', () => {
    const a = habit('a', { days: [0, 4], daysSince: '2026-12-01' }); // Saturday + Wednesday
    expect(dueOn(a, '2026-12-26')).toBe(true); // Saturday
    expect(dueOn(a, '2026-12-30')).toBe(true); // Wednesday
    expect(dueOn(a, '2026-12-27')).toBe(false); // Sunday
  });

  it('before the change the habit was daily, whatever the list says', () => {
    const a = habit('a', { days: [0], daysSince: '2026-12-20' });
    expect(dueOn(a, '2026-12-19')).toBe(true); // a Sunday, but before the change
    expect(dueOn(a, '2026-12-20')).toBe(false); // Sunday, after the change
  });

  it('a habit that starts later is not due before it starts', () => {
    const a = habit('a', { startsOn: '2026-12-26', startsSince: '2026-12-20' });
    expect(dueOn(a, '2026-12-25')).toBe(false);
    expect(dueOn(a, '2026-12-26')).toBe(true);
  });

  it('lists only the habits due on the day', () => {
    const habits = [habit('a'), habit('b', { days: [0], daysSince: '2026-12-01' })];
    expect(dueHabits(habits, '2026-12-27').map((h) => h.id)).toEqual(['a']);
    expect(dueHabits(habits, '2026-12-26').map((h) => h.id)).toEqual(['a', 'b']);
  });
});

describe('a streak across the days a habit skips', () => {
  it('is not broken by a weekday the habit was never due on', () => {
    const a = habit('a', { days: [0], daysSince: '2026-12-01' }); // Saturdays only
    let log: HabitLog = {};
    for (const day of ['2026-12-05', '2026-12-12', '2026-12-19', '2026-12-26']) {
      log = setHabitMark(log, day, 'a', 'done');
    }
    expect(habitStreak(a, log, '2026-12-26')).toBe(4);
  });

  it('still stops at a due day that was missed', () => {
    const a = habit('a', { days: [0], daysSince: '2026-12-01' });
    let log: HabitLog = {};
    for (const day of ['2026-12-05', '2026-12-19', '2026-12-26']) log = setHabitMark(log, day, 'a', 'done');
    expect(habitStreak(a, log, '2026-12-26')).toBe(2);
  });
});

describe('the month figures follow the plan', () => {
  it('counts only the days a habit could have been done', () => {
    const a = habit('a', { days: [0], daysSince: '2026-11-01' }); // Saturdays only
    let log: HabitLog = {};
    for (const day of ['2026-12-05', '2026-12-12']) log = setHabitMark(log, day, 'a', 'done');
    const stats = monthStats([a], log, prayedAll([]), '2026-12', '2026-12-26');
    const row = stats.rows.find((r) => r.id === 'a');
    // four Saturdays in December up to the 26th: 5, 12, 19, 26
    expect(row?.total).toBe(4);
    expect(row?.done).toBe(2);
  });
});

describe('the golden day with a plan', () => {
  const days = ['2026-12-26', '2026-12-27'];
  const prayers = prayedAll(days);

  it('ignores a habit that is not due today', () => {
    const b = habit('b', { days: [0], daysSince: '2026-12-01' }); // Saturdays only
    // Sunday: b is not due, so the prayers alone decide it
    expect(goldenDay([b], {}, prayers, '2026-12-27')).toBe(true);
    // Saturday: b is due and not done
    expect(goldenDay([b], {}, prayers, '2026-12-26')).toBe(false);
  });
});
