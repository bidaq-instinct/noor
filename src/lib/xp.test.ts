import { describe, expect, it } from 'vitest';
import { XP_PER_GOLDEN_DAY, XP_PER_HABIT, XP_PER_PRAYER, levelFor, xpForDay, xpForLevel, xpSummary } from './xp';
import { setHabitMark, type Habit, type HabitLog } from './habits';
import type { PrayerLog } from './prayerLog';

const habit = (id: string): Habit => ({ id, name: id, order: 1, createdAt: '2026-12-01' });
const prayedAll = (days: string[]): PrayerLog => {
  const log: PrayerLog = {};
  for (const day of days) {
    log[day] = { fajr: 'prayed', dhuhr: 'prayed', asr: 'prayed', maghrib: 'prayed', isha: 'prayed' };
  }
  return log;
};

describe('levels', () => {
  it('starts at level 1 and needs 150 for level 2', () => {
    expect(levelFor(0)).toMatchObject({ level: 1, intoLevel: 0, levelSpan: 150, nextAt: 150 });
    expect(levelFor(149).level).toBe(1);
    expect(levelFor(150).level).toBe(2);
    expect(levelFor(449).level).toBe(2);
    expect(levelFor(450).level).toBe(3);
  });

  it('never loses a level as XP grows', () => {
    let last = 0;
    for (let xp = 0; xp < 5000; xp += 37) {
      const level = levelFor(xp).level;
      expect(level).toBeGreaterThanOrEqual(last);
      last = level;
    }
  });

  it('xpForLevel is monotone', () => {
    for (let level = 1; level < 20; level++) {
      expect(xpForLevel(level + 1)).toBeGreaterThan(xpForLevel(level));
    }
  });
});

describe('xp summary', () => {
  it('counts done habits, prayed prayers and golden days', () => {
    let log: HabitLog = {};
    log = setHabitMark(log, '2026-12-26', 'a', 'done');
    const prayerLog = prayedAll(['2026-12-26']);
    const out = xpSummary([habit('a')], log, prayerLog);
    expect(out.habitsDone).toBe(1);
    expect(out.prayersPrayed).toBe(5);
    expect(out.goldenDays).toBe(1);
    expect(out.xp).toBe(XP_PER_HABIT + 5 * XP_PER_PRAYER + XP_PER_GOLDEN_DAY);
  });

  it('a skipped habit earns nothing', () => {
    let log: HabitLog = {};
    log = setHabitMark(log, '2026-12-26', 'a', 'skipped');
    const out = xpSummary([habit('a')], log, {});
    expect(out.habitsDone).toBe(0);
    expect(out.xp).toBe(0);
  });

  it('counts today separately', () => {
    let log: HabitLog = {};
    log = setHabitMark(log, '2026-12-26', 'a', 'done');
    // habit 10 + five prayers 25 + the golden day 25
    expect(xpForDay([habit('a')], log, prayedAll(['2026-12-26']), '2026-12-26')).toBe(60);
    expect(xpForDay([habit('a')], log, {}, '2026-12-25')).toBe(0);
  });
});
