import { describe, expect, it } from 'vitest';
import { ADHKAR_MIN_COUNT, WIRD_MIN_PAGES, doneTasks, taskSignals } from './taskSignals';
import type { PrayerLog } from './prayerLog';

const day = '2026-12-27';
const allPrayed = { fajr: 'prayed', dhuhr: 'prayed', asr: 'prayed', maghrib: 'prayed', isha: 'prayed' } as const;

const base = {
  day,
  prayerLog: {} as PrayerLog,
  adhkarDay: day,
  adhkarSets: [] as string[],
  khatma: null as { log: Record<string, number> } | null,
};

describe('when a task counts as done', () => {
  it('is nothing on a day with nothing in it', () => {
    expect(doneTasks(taskSignals(base))).toEqual([]);
  });

  it('wants all five prayers, not four', () => {
    const four = { ...allPrayed } as Record<string, string>;
    delete four.isha;
    expect(taskSignals({ ...base, prayerLog: { [day]: four as never } }).prayers).toBe(false);
    expect(taskSignals({ ...base, prayerLog: { [day]: allPrayed } }).prayers).toBe(true);
  });

  it('counts a missed prayer as not done', () => {
    const log = { ...allPrayed, asr: 'missed' } as never;
    expect(taskSignals({ ...base, prayerLog: { [day]: log } }).prayers).toBe(false);
  });

  it('counts a finished set, not a single dhikr, and only from its own day', () => {
    const set = ['أذكار الصباح والمساء'];
    expect(taskSignals({ ...base, adhkarSets: set.slice(0, ADHKAR_MIN_COUNT) }).adhkar).toBe(true);
    expect(taskSignals({ ...base, adhkarSets: [] }).adhkar).toBe(false);
    expect(taskSignals({ ...base, adhkarDay: '2026-12-26', adhkarSets: set }).adhkar).toBe(false);
  });

  it('reads the wird from the khatma day log', () => {
    expect(taskSignals({ ...base, khatma: { log: { [day]: WIRD_MIN_PAGES } } }).wird).toBe(true);
    expect(taskSignals({ ...base, khatma: { log: { '2026-12-26': 20 } } }).wird).toBe(false);
    expect(taskSignals({ ...base, khatma: null }).wird).toBe(false);
  });

  it('lists the done tasks in the card order', () => {
    const signals = taskSignals({
      ...base,
      prayerLog: { [day]: allPrayed },
      khatma: { log: { [day]: 1 } },
    });
    expect(doneTasks(signals)).toEqual(['prayers', 'wird']);
  });
});
