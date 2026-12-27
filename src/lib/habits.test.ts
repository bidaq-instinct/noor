import { describe, expect, it } from 'vitest';
import {
  PRAYERS_HABIT_ID,
  activeHabits,
  goldenDay,
  goldenStreak,
  habitStreak,
  markOf,
  monthStats,
  nextMark,
  normaliseHabitLog,
  normaliseHabits,
  setHabitMark,
  weekDays,
  weekStart,
  type Habit,
  type HabitLog,
} from './habits';
import type { PrayerLog } from './prayerLog';

const habit = (id: string, order = 1, name = id): Habit => ({ id, name, order, createdAt: '2026-12-01' });

/** all five prayers prayed on that day */
const prayedAll = (days: string[]): PrayerLog => {
  const log: PrayerLog = {};
  for (const day of days) log[day] = { fajr: 'prayed', dhuhr: 'prayed', asr: 'prayed', maghrib: 'prayed', isha: 'prayed' };
  return log;
};

describe('week keys', () => {
  it('starts the week on Saturday', () => {
    // 2026-12-26 is a Saturday
    expect(weekStart('2026-12-26')).toBe('2026-12-26');
    expect(weekStart('2026-12-27')).toBe('2026-12-26');
    expect(weekStart('2027-01-01')).toBe('2026-12-26');
    expect(weekDays('2026-12-29')).toEqual([
      '2026-12-26',
      '2026-12-27',
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
    ]);
  });
});

describe('cell cycle', () => {
  it('goes empty -> done -> skipped -> empty', () => {
    expect(nextMark(undefined)).toBe('done');
    expect(nextMark('done')).toBe('skipped');
    expect(nextMark('skipped')).toBeNull();
  });

  it('writes and clears a mark without touching other days', () => {
    let log: HabitLog = {};
    log = setHabitMark(log, '2026-12-26', 'a', 'done');
    log = setHabitMark(log, '2026-12-26', 'b', 'skipped');
    expect(markOf(log, '2026-12-26', 'a')).toBe('done');
    log = setHabitMark(log, '2026-12-26', 'a', null);
    expect(markOf(log, '2026-12-26', 'a')).toBeUndefined();
    expect(markOf(log, '2026-12-26', 'b')).toBe('skipped');
    log = setHabitMark(log, '2026-12-26', 'b', null);
    expect(log).toEqual({});
  });

  it('ignores the built-in prayers row and bad days', () => {
    const log = setHabitMark({}, '2026-12-26', PRAYERS_HABIT_ID, 'done');
    expect(log).toEqual({});
    expect(setHabitMark({}, '26-12-2026', 'a', 'done')).toEqual({});
  });
});

describe('habit streaks', () => {
  it('counts consecutive done days back from today', () => {
    let log: HabitLog = {};
    for (const day of ['2026-12-24', '2026-12-25', '2026-12-26']) log = setHabitMark(log, day, 'a', 'done');
    expect(habitStreak(habit('a'), log, '2026-12-26')).toBe(3);
  });

  it('does not fall to zero in the morning when today is still empty', () => {
    let log: HabitLog = {};
    for (const day of ['2026-12-24', '2026-12-25']) log = setHabitMark(log, day, 'a', 'done');
    expect(habitStreak(habit('a'), log, '2026-12-26')).toBe(2);
  });

  it('crosses a month boundary', () => {
    let log: HabitLog = {};
    for (const day of ['2026-11-29', '2026-11-30', '2026-12-01']) log = setHabitMark(log, day, 'a', 'done');
    expect(habitStreak(habit('a'), log, '2026-12-01')).toBe(3);
  });

  it('keeps the chain alive across a skipped day without counting it', () => {
    let log: HabitLog = {};
    log = setHabitMark(log, '2026-12-23', 'a', 'done');
    log = setHabitMark(log, '2026-12-24', 'a', 'done');
    log = setHabitMark(log, '2026-12-25', 'a', 'skipped');
    log = setHabitMark(log, '2026-12-26', 'a', 'done');
    expect(habitStreak(habit('a'), log, '2026-12-26')).toBe(3);
  });

  it('stops at an empty day', () => {
    let log: HabitLog = {};
    log = setHabitMark(log, '2026-12-20', 'a', 'done');
    log = setHabitMark(log, '2026-12-26', 'a', 'done');
    expect(habitStreak(habit('a'), log, '2026-12-26')).toBe(1);
  });
});

describe('the golden day', () => {
  const habits = [habit('a', 1), habit('b', 2)];

  it('needs the five prayers', () => {
    let log: HabitLog = {};
    log = setHabitMark(log, '2026-12-26', 'a', 'done');
    log = setHabitMark(log, '2026-12-26', 'b', 'done');
    expect(goldenDay(habits, log, {}, '2026-12-26')).toBe(false);
    expect(goldenDay(habits, log, { '2026-12-26': { fajr: 'prayed', dhuhr: 'prayed', asr: 'prayed', maghrib: 'prayed' } }, '2026-12-26')).toBe(false);
    expect(goldenDay(habits, log, prayedAll(['2026-12-26']), '2026-12-26')).toBe(true);
  });

  it('needs every habit, and a skipped habit is not done', () => {
    let log: HabitLog = {};
    log = setHabitMark(log, '2026-12-26', 'a', 'done');
    log = setHabitMark(log, '2026-12-26', 'b', 'skipped');
    expect(goldenDay(habits, log, prayedAll(['2026-12-26']), '2026-12-26')).toBe(false);
  });

  it('with no habits at all the prayers decide it', () => {
    expect(goldenDay([], {}, prayedAll(['2026-12-26']), '2026-12-26')).toBe(true);
  });

  it('ignores archived habits', () => {
    const withArchived = [habit('a', 1), { ...habit('b', 2), archived: true }];
    let log: HabitLog = {};
    log = setHabitMark(log, '2026-12-26', 'a', 'done');
    expect(goldenDay(withArchived, log, prayedAll(['2026-12-26']), '2026-12-26')).toBe(true);
    expect(activeHabits(withArchived).map((h) => h.id)).toEqual(['a']);
  });

  it('counts consecutive golden days, today still in progress allowed', () => {
    const prayers = prayedAll(['2026-12-24', '2026-12-25', '2026-12-26']);
    let log: HabitLog = {};
    for (const day of ['2026-12-24', '2026-12-25', '2026-12-26']) log = setHabitMark(log, day, 'a', 'done');
    expect(goldenStreak([habit('a')], log, prayers, '2026-12-26')).toBe(3);
    // today not done yet: the streak runs from yesterday and does not break
    const withoutToday = setHabitMark(log, '2026-12-26', 'a', null);
    expect(goldenStreak([habit('a')], withoutToday, prayers, '2026-12-26')).toBe(2);
  });
});

describe('month stats', () => {
  const habits = [habit('a', 1)];

  it('counts only the days that have happened', () => {
    // 2026-12-10: ten days of December have happened
    const prayers = prayedAll(['2026-12-09', '2026-12-10']);
    let log: HabitLog = {};
    log = setHabitMark(log, '2026-12-10', 'a', 'done');
    const stats = monthStats(habits, log, prayers, '2026-12', '2026-12-10');
    expect(stats.days).toBe(10);
    expect(stats.goldenDays).toBe(1); // only the 10th is complete
    // 2 rows (prayers + one habit) x 10 days = 20 cells; 3 are done
    expect(stats.percent).toBe(15);
    expect(stats.rows[0]).toMatchObject({ id: PRAYERS_HABIT_ID, done: 2, total: 10 });
    expect(stats.rows[1]).toMatchObject({ id: 'a', done: 1, total: 10 });
  });

  it('counts the whole month once it is over', () => {
    const stats = monthStats([], {}, {}, '2026-11', '2026-12-26');
    expect(stats.days).toBe(30);
    expect(stats.goldenDays).toBe(0);
    expect(stats.percent).toBe(0);
  });
});

describe('normalising stored data', () => {
  it('drops junk habits and keeps the order', () => {
    const habits = normaliseHabits([
      { id: 'b', name: 'ب', order: 2, createdAt: '2026-12-02' },
      { id: 'a', name: ' أ ', order: 1, createdAt: '2026-12-01' },
      { id: PRAYERS_HABIT_ID, name: 'x', order: 3, createdAt: '2026-12-01' },
      { id: 'c' },
      'nonsense',
    ]);
    expect(habits.map((h) => h.id)).toEqual(['a', 'b']);
    expect(habits[0].name).toBe('أ');
  });

  it('keeps only real days and marks in the log', () => {
    const log = normaliseHabitLog({
      '2026-12-26': { a: 'done', b: 'skipped', c: 'nope', [PRAYERS_HABIT_ID]: 'done' },
      'nonsense': { a: 'done' },
    });
    expect(log).toEqual({ '2026-12-26': { a: 'done', b: 'skipped' } });
    expect(normaliseHabitLog(null)).toEqual({});
  });
});
