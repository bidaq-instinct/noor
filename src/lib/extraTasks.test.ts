import { describe, expect, it } from 'vitest';
import { doneExtras, extraSignals } from './taskSignals';
import { EXTRA_TASK_IDS } from './taskTiers';
import { EMPTY_TASK_SEEDS, ledgerSeeds, payTasks, tasksPaidOn } from './taskSeeds';

const day = '2026-12-28';

const empty = {
  day,
  tasbih: { count: 0, day, history: {} as Record<string, number> },
  tawba: { mood: {} as Record<string, string>, entries: [] as { day: string }[] },
  sunan: {} as Record<string, string[]>,
  hifz: { progress: {} as Record<string, { memorisedAt: string; lastReviewed?: string }> },
};

describe('the extra tasks, and what proves one done', () => {
  it('is nothing on a day with no record', () => {
    expect(doneExtras(extraSignals(empty))).toEqual([]);
  });

  it('reads the beads counted that day, not another day’s', () => {
    expect(extraSignals({ ...empty, tasbih: { count: 0, day, history: { [day]: 33 } } }).tasbih).toBe(true);
    expect(extraSignals({ ...empty, tasbih: { count: 0, day, history: { '2026-12-27': 33 } } }).tasbih).toBe(false);
  });

  it('reads a sunnah ticked today', () => {
    expect(extraSignals({ ...empty, sunan: { [day]: ['witr'] } }).sunan).toBe(true);
    expect(extraSignals({ ...empty, sunan: { '2026-12-27': ['witr'] } }).sunan).toBe(false);
  });

  it('reads a mood or a journal entry of that day', () => {
    expect(extraSignals({ ...empty, tawba: { mood: { [day]: 'ok' }, entries: [] } }).tawba).toBe(true);
    expect(extraSignals({ ...empty, tawba: { mood: {}, entries: [{ day }] } }).tawba).toBe(true);
    expect(extraSignals({ ...empty, tawba: { mood: {}, entries: [{ day: '2026-12-27' }] } }).tawba).toBe(false);
  });

  it('tells a review from a new memorisation, and counts neither on another day', () => {
    const reviewed = { progress: { '2:1': { memorisedAt: '2026-12-01', lastReviewed: day } } };
    const memorised = { progress: { '2:2': { memorisedAt: day } } };
    expect(extraSignals({ ...empty, hifz: reviewed })['hifz-review']).toBe(true);
    expect(extraSignals({ ...empty, hifz: reviewed })['hifz-memorise']).toBe(false);
    expect(extraSignals({ ...empty, hifz: memorised })['hifz-memorise']).toBe(true);
    const otherDay = { progress: { '2:3': { memorisedAt: '2026-12-01', lastReviewed: '2026-12-27' } } };
    expect(extraSignals({ ...empty, hifz: otherDay })['hifz-review']).toBe(false);
  });

  it('pays an extra once, and never pays it again', () => {
    const first = payTasks(EMPTY_TASK_SEEDS, day, ['tasbih'], ['tasbih', 'sunan']);
    expect(ledgerSeeds(first)).toBe(1);
    const again = payTasks(first, day, ['tasbih'], ['tasbih', 'sunan']);
    expect(ledgerSeeds(again)).toBe(1);
  });

  it('pays the set bonus only when every task of the day’s plan is in', () => {
    const plan = ['prayers', 'adhkar', 'wird', 'tasbih', 'sunan'] as const;
    const three = payTasks(EMPTY_TASK_SEEDS, day, ['prayers', 'adhkar', 'wird'], plan);
    expect(ledgerSeeds(three)).toBe(3);
    const all = payTasks(three, day, ['tasbih', 'sunan'], plan);
    // three tasks + two extras + the set
    expect(ledgerSeeds(all)).toBe(6);
  });

  it('pays nothing for a task the day did not plan', () => {
    const light = ['prayers', 'adhkar'] as const;
    const seeds = payTasks(EMPTY_TASK_SEEDS, day, ['prayers', 'adhkar', 'wird'], light);
    // wird was not on the day's list, so it neither pays nor holds the set back
    expect(tasksPaidOn(seeds, day)).toEqual(['prayers', 'adhkar']);
    expect(ledgerSeeds(seeds)).toBe(3);
  });

  it('keeps the old rule for a day that predates the tiers', () => {
    const seeds = payTasks(EMPTY_TASK_SEEDS, day, ['prayers', 'adhkar', 'wird']);
    expect(ledgerSeeds(seeds)).toBe(4);
  });

  it('pays nothing for an id it does not know', () => {
    const seeds = payTasks(EMPTY_TASK_SEEDS, day, ['nonsense' as never], []);
    expect(ledgerSeeds(seeds)).toBe(0);
  });

  it('has a pool where every task can be proved by a record', () => {
    const signals = extraSignals({
      day,
      tasbih: { count: 1, day, history: {} },
      tawba: { mood: { [day]: 'ok' }, entries: [] },
      sunan: { [day]: ['witr'] },
      hifz: { progress: { '1:1': { memorisedAt: day, lastReviewed: day } } },
    });
    expect(doneExtras(signals).sort()).toEqual([...EXTRA_TASK_IDS].sort());
  });
});
