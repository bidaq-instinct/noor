import { describe, expect, it } from 'vitest';
import { bestStreak, habitStats, prayerRate, weekdayStrength } from './analysis';
import { setHabitMark, type Habit, type HabitLog } from './habits';
import type { PrayerLog } from './prayerLog';

const habit = (id: string, name = id): Habit => ({ id, name, order: 1, createdAt: '2026-12-01' });
const prayedAll = (days: string[]): PrayerLog => {
  const log: PrayerLog = {};
  for (const day of days) {
    log[day] = { fajr: 'prayed', dhuhr: 'prayed', asr: 'prayed', maghrib: 'prayed', isha: 'prayed' };
  }
  return log;
};

describe('per-habit stats', () => {
  it('counts the week, the month and the rate', () => {
    let log: HabitLog = {};
    for (const day of ['2026-12-20', '2026-12-24', '2026-12-25', '2026-12-26']) {
      log = setHabitMark(log, day, 'a', 'done');
    }
    const [row] = habitStats([habit('a')], log, '2026-12-26');
    expect(row.week).toBe(4); // 20 and 24, 25, 26 are inside the last seven days
    expect(row.month).toBe(4);
    expect(row.rate).toBe(13); // 4 of 30 days
    expect(row.current).toBe(3);
  });

  it('measures the longest run ever', () => {
    let log: HabitLog = {};
    for (const day of ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-10', '2026-12-11']) {
      log = setHabitMark(log, day, 'a', 'done');
    }
    expect(bestStreak(habit('a'), log, '2026-12-26')).toBe(3);
  });

  it('a skipped day keeps a run alive without extending it', () => {
    let log: HabitLog = {};
    for (const day of ['2026-12-01', '2026-12-02', '2026-12-04']) log = setHabitMark(log, day, 'a', 'done');
    log = setHabitMark(log, '2026-12-03', 'a', 'skipped');
    expect(bestStreak(habit('a'), log, '2026-12-26')).toBe(2);
  });
});

describe('the strongest weekday', () => {
  it('counts golden days per weekday, Saturday first', () => {
    const prayers = prayedAll(['2026-12-25', '2026-12-26']); // Friday, Saturday
    const weekdays = weekdayStrength([], {}, prayers, '2026-12-26');
    expect(weekdays[0].goldenDays).toBe(1); // Saturday
    expect(weekdays[6].goldenDays).toBe(1); // Friday
    expect(weekdays[3].goldenDays).toBe(0);
  });
});

describe('prayer consistency', () => {
  it('counts prayed prayers over the window', () => {
    const prayers = prayedAll(['2026-12-26', '2026-12-25']);
    const rate = prayerRate(prayers, '2026-12-26', 10);
    expect(rate.prayed).toBe(10);
    expect(rate.possible).toBe(50);
    expect(rate.rate).toBe(20);
  });
});
