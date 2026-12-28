import { describe, expect, it } from 'vitest';
import {
  BASE_TASK_IDS,
  EXTRA_TASKS,
  EXTRA_TASK_IDS,
  SEEDS_EXTRA_SET,
  TIERS,
  planForDay,
  planSeedsFor,
  taskCountFor,
  tierFor,
} from './taskTiers';
import { TASK_IDS } from './taskSeeds';

describe('task tiers', () => {
  it('gives 2 tasks at 0, 3 at 1–6, 4 at 7–13 and 5 at 14+', () => {
    expect(taskCountFor(0)).toBe(2);
    for (const streak of [1, 3, 6]) expect(taskCountFor(streak)).toBe(3);
    for (const streak of [7, 10, 13]) expect(taskCountFor(streak)).toBe(4);
    for (const streak of [14, 30, 400]) expect(taskCountFor(streak)).toBe(5);
  });

  it('names the tier a streak falls in', () => {
    expect(tierFor(0)).toEqual({ from: 0, tasks: 2 });
    expect(tierFor(7)).toEqual({ from: 7, tasks: 4 });
    expect(tierFor(14)).toEqual({ from: 14, tasks: 5 });
  });

  it('reads a negative or broken streak as 0', () => {
    expect(taskCountFor(-4)).toBe(2);
    expect(taskCountFor(Number.NaN)).toBe(2);
  });

  it('names the same three base tasks as the ledger does', () => {
    expect([...BASE_TASK_IDS]).toEqual([...TASK_IDS]);
  });

  it('builds a day of exactly its tier’s length, base tasks first', () => {
    for (const streak of [0, 5, 9, 20]) {
      const plan = planForDay(streak, '2026-12-28');
      expect(plan).toHaveLength(taskCountFor(streak));
      expect(new Set(plan).size).toBe(plan.length);
      expect(plan.slice(0, Math.min(3, plan.length))).toEqual([...BASE_TASK_IDS].slice(0, Math.min(3, plan.length)));
    }
  });

  it('gives a light day two tasks, so it can still be golden', () => {
    expect(planForDay(0, '2026-12-28')).toEqual(['prayers', 'adhkar']);
  });

  it('gives a heavy day the three and two extras', () => {
    const plan = planForDay(20, '2026-12-28');
    expect(plan.slice(0, 3)).toEqual([...BASE_TASK_IDS]);
    expect(plan.slice(3).every((id) => EXTRA_TASK_IDS.includes(id as never))).toBe(true);
  });

  it('gives the same day the same list, every time', () => {
    const first = planForDay(8, '2026-12-28');
    expect(planForDay(8, '2026-12-28')).toEqual(first);
    expect(planForDay(8, '2026-12-28', [])).toEqual(first);
  });

  it('gives each day its own extras inside one tier', () => {
    const days = ['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31'];
    const lists = days.map((day) => planForDay(20, day).join(','));
    expect(new Set(lists).size).toBeGreaterThan(1);
  });

  it('skips an extra this person turned off and fills from the rest', () => {
    const full = planForDay(20, '2026-12-28');
    const extras = full.slice(3) as string[];
    const one = planForDay(20, '2026-12-28', [extras[0] as never]);
    expect(one).toHaveLength(5);
    expect(one).not.toContain(extras[0]);
  });

  it('cannot fill more extras than the pool has', () => {
    const allOff = planForDay(20, '2026-12-28', [...EXTRA_TASK_IDS]);
    expect(allOff).toEqual([...BASE_TASK_IDS]);
  });

  it('pays one seed per task plus one for the whole set', () => {
    expect(planSeedsFor([])).toBe(0);
    expect(planSeedsFor(['prayers', 'adhkar'])).toBe(2 + SEEDS_EXTRA_SET);
    expect(planSeedsFor(planForDay(20, '2026-12-28'))).toBe(5 + SEEDS_EXTRA_SET);
  });

  it('keeps every task id unique and routable', () => {
    expect(new Set(EXTRA_TASK_IDS).size).toBe(EXTRA_TASKS.length);
    for (const task of EXTRA_TASKS) expect(task.route.startsWith('/')).toBe(true);
    for (const tier of TIERS) expect(tier.tasks).toBeLessThanOrEqual(BASE_TASK_IDS.length + EXTRA_TASKS.length);
  });
});
