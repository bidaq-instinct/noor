import { describe, expect, it } from 'vitest';
import {
  DAILY_TASKS,
  EMPTY_TASK_SEEDS,
  PATH_MILESTONES,
  SEEDS_ALL_THREE,
  TASK_IDS,
  daySeeds,
  ledgerSeeds,
  normaliseTaskSeeds,
  openTaskSeeds,
  payTasks,
  seedsBalanceNow,
  seedsEarnedNow,
  taskPaidOn,
} from './taskSeeds';
import { EMPTY_GARDEN, SEEDS_PER_GOLDEN_DAY, STRUCTURES, type GardenState } from './garden';

const day = '2026-12-27';

describe('the three tasks', () => {
  it('is three, one of each thing he already does', () => {
    expect(TASK_IDS).toEqual(['prayers', 'adhkar', 'wird']);
    expect(DAILY_TASKS).toHaveLength(3);
    expect(DAILY_TASKS.every((task) => task.seed === 1)).toBe(true);
  });

  it('pays one seed per task and one more when all three are in, four at most', () => {
    let seeds = EMPTY_TASK_SEEDS;
    seeds = payTasks(seeds, day, ['prayers']);
    expect(ledgerSeeds(seeds)).toBe(1);
    seeds = payTasks(seeds, day, ['prayers', 'adhkar']);
    expect(ledgerSeeds(seeds)).toBe(2);
    expect(daySeeds(seeds, day)).toEqual({ paid: 2, bonus: false });
    seeds = payTasks(seeds, day, TASK_IDS);
    expect(ledgerSeeds(seeds)).toBe(3 + SEEDS_ALL_THREE);
    expect(daySeeds(seeds, day)).toEqual({ paid: 3, bonus: true });
  });

  it('never pays the same task twice on a day', () => {
    const once = payTasks(EMPTY_TASK_SEEDS, day, ['prayers']);
    const twice = payTasks(once, day, ['prayers']);
    expect(twice).toBe(once);
    expect(ledgerSeeds(twice)).toBe(1);
  });

  it('keeps the seed when a task is unchecked, and pays nothing when it is checked again', () => {
    const paid = payTasks(EMPTY_TASK_SEEDS, day, TASK_IDS);
    // the log says nothing is done any more; the ledger does not care
    const afterUncheck = payTasks(paid, day, []);
    expect(afterUncheck).toBe(paid);
    expect(taskPaidOn(afterUncheck, day, 'prayers')).toBe(true);
    const afterRecheck = payTasks(afterUncheck, day, TASK_IDS);
    expect(afterRecheck).toBe(paid);
    expect(ledgerSeeds(afterRecheck)).toBe(4);
  });

  it('pays the bonus once, and only on the day all three paid', () => {
    let seeds = payTasks(EMPTY_TASK_SEEDS, day, ['prayers', 'adhkar']);
    expect(seeds.bonus).toEqual([]);
    seeds = payTasks(seeds, day, ['wird']);
    expect(seeds.bonus).toEqual([day]);
    seeds = payTasks(seeds, day, TASK_IDS);
    expect(seeds.bonus).toEqual([day]);
  });

  it('counts each day on its own', () => {
    let seeds = payTasks(EMPTY_TASK_SEEDS, '2026-12-26', TASK_IDS);
    seeds = payTasks(seeds, day, ['prayers']);
    expect(ledgerSeeds(seeds)).toBe(4 + 1);
    expect(daySeeds(seeds, '2026-12-26')).toEqual({ paid: 3, bonus: true });
    expect(daySeeds(seeds, day)).toEqual({ paid: 1, bonus: false });
  });

  it('ignores a task id it does not know', () => {
    const seeds = payTasks(EMPTY_TASK_SEEDS, day, ['prayers', 'sleep' as never]);
    expect(ledgerSeeds(seeds)).toBe(1);
  });
});

describe('the ledger opening', () => {
  it('opens on exactly the balance the record had already earned', () => {
    const garden: GardenState = { built: ['path'], decor: [{ id: 'jasmine', day: '2026-12-20' }] };
    const goldenDays = 5;
    const before = goldenDays * SEEDS_PER_GOLDEN_DAY - (STRUCTURES[0].price + 4);
    const seeds = openTaskSeeds(goldenDays);
    expect(seedsEarnedNow(seeds)).toBe(goldenDays * SEEDS_PER_GOLDEN_DAY);
    expect(seedsBalanceNow(seeds, garden)).toBe(before);
  });

  it('opens on nothing for a fresh install, and an empty garden owes nothing', () => {
    expect(seedsBalanceNow(openTaskSeeds(0), EMPTY_GARDEN)).toBe(0);
    expect(seedsBalanceNow(EMPTY_TASK_SEEDS, EMPTY_GARDEN)).toBe(0);
  });

  it('adds the new seeds on top of the opening, and spends the same way as before', () => {
    const seeds = payTasks(openTaskSeeds(2), day, TASK_IDS); // opening 6 + 4
    expect(seedsEarnedNow(seeds)).toBe(2 * SEEDS_PER_GOLDEN_DAY + 4);
    expect(seedsBalanceNow(seeds, EMPTY_GARDEN)).toBe(10);
    const spent: GardenState = { built: ['path'], decor: [] }; // 6 seeds
    expect(seedsBalanceNow(seeds, spent)).toBe(4);
  });

  it('never goes below zero when a garden was somehow overspent', () => {
    const overspent: GardenState = { built: STRUCTURES.map((s) => s.id), decor: [] };
    expect(seedsBalanceNow(openTaskSeeds(0), overspent)).toBe(0);
  });
});

describe('reading a stored ledger back', () => {
  it('keeps every paid task and every bonus', () => {
    const stored = { openingEarned: 9, paid: { [day]: ['prayers', 'wird'] }, bonus: ['2026-12-26'] };
    const seeds = normaliseTaskSeeds(stored);
    expect(seeds).toEqual({ openingEarned: 9, paid: { [day]: ['prayers', 'wird'] }, bonus: ['2026-12-26'] });
  });

  it('drops what it cannot trust and keeps the rest', () => {
    const seeds = normaliseTaskSeeds({
      openingEarned: -4,
      paid: { [day]: ['prayers', 'sleep', 7], bad: 'no' },
      bonus: ['2026-12-26', '2026-12-26', 5],
    });
    expect(seeds.openingEarned).toBe(0);
    expect(seeds.paid).toEqual({ [day]: ['prayers'] });
    expect(seeds.bonus).toEqual(['2026-12-26']);
  });

  it('reads anything that is not a ledger as an empty one', () => {
    expect(normaliseTaskSeeds(null)).toEqual(EMPTY_TASK_SEEDS);
    expect(normaliseTaskSeeds('ledger')).toEqual(EMPTY_TASK_SEEDS);
    expect(normaliseTaskSeeds([])).toEqual(EMPTY_TASK_SEEDS);
  });
});

describe('the month path', () => {
  it('has four milestones inside one hijri month', () => {
    expect([...PATH_MILESTONES]).toEqual([7, 14, 21, 30]);
  });
});
