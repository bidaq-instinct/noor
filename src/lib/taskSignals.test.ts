import { describe, expect, it } from 'vitest';
import { WIRD_MIN_PAGES, doneTasks, taskSignals } from './taskSignals';
import type { PrayerLog } from './prayerLog';
import { HALVES_ITEM_COUNTS, halfKey } from './adhkarHalves';

/** Every item of one pass said its full count. */
const pass = (half: 'morning' | 'evening') => {
  const progress: Record<string, number> = {};
  HALVES_ITEM_COUNTS.forEach((count, index) => {
    progress[halfKey(index, half)] = count;
  });
  return progress;
};
const bothPasses = () => ({ ...pass('morning'), ...pass('evening') });

const day = '2026-12-27';
const allPrayed = { fajr: 'prayed', dhuhr: 'prayed', asr: 'prayed', maghrib: 'prayed', isha: 'prayed' } as const;

const base = {
  day,
  prayerLog: {} as PrayerLog,
  adhkarDay: day,
  adhkarProgress: {} as Record<string, number>,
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

  it('wants the morning and the evening both, not one of them', () => {
    expect(taskSignals({ ...base, adhkarProgress: pass('morning') }).adhkar).toBe(false);
    expect(taskSignals({ ...base, adhkarProgress: pass('evening') }).adhkar).toBe(false);
    expect(taskSignals({ ...base, adhkarProgress: bothPasses() }).adhkar).toBe(true);
  });

  it('drops a pass the moment one of its items is un-ticked', () => {
    const progress = bothPasses();
    progress[halfKey(16, 'evening')] = 99; // the 100-count item, one short
    expect(taskSignals({ ...base, adhkarProgress: progress }).adhkar).toBe(false);
  });

  it('reads the counters of their own day only', () => {
    expect(taskSignals({ ...base, adhkarDay: '2026-12-26', adhkarProgress: bothPasses() }).adhkar).toBe(false);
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
      adhkarProgress: bothPasses(),
      khatma: { log: { [day]: 1 } },
    });
    expect(doneTasks(signals)).toEqual(['prayers', 'adhkar', 'wird']);
  });
});
