import { describe, expect, it } from 'vitest';
import {
  EXTRA_TASKS,
  EXTRA_TASK_IDS,
  SEEDS_EXTRA_SET,
  TIERS,
  extraSeedsFor,
  planForDay,
  taskCountFor,
  tierFor,
} from './taskTiers';

describe('task tiers', () => {
  it('gives 2 tasks at 0, 3 at 1–6, 4 at 7–13 and 5 at 14+', () => {
    expect(taskCountFor(0)).toBe(2);
    for (const streak of [1, 3, 6]) expect(taskCountFor(streak)).toBe(3);
    for (const streak of [7, 10, 13]) expect(taskCountFor(streak)).toBe(4);
    for (const streak of [14, 30, 400]) expect(taskCountFor(streak)).toBe(5);
  });

  it('never asks for more tasks than the pool holds', () => {
    for (const tier of TIERS) expect(tier.tasks).toBeLessThanOrEqual(EXTRA_TASKS.length);
    expect(tierFor(0).from).toBe(0);
  });

  it('reads a negative or broken streak as 0', () => {
    expect(taskCountFor(-4)).toBe(2);
    expect(taskCountFor(Number.NaN)).toBe(2);
  });

  it('gives the same day the same list, every time', () => {
    const first = planForDay(8, '2026-12-28');
    expect(planForDay(8, '2026-12-28')).toEqual(first);
    expect(planForDay(8, '2026-12-28', [])).toEqual(first);
  });

  it('gives each day its own list inside one tier', () => {
    const days = ['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31'];
    const lists = days.map((day) => planForDay(8, day).join(','));
    expect(new Set(lists).size).toBeGreaterThan(1);
  });

  it('carries the tier’s full number of tasks', () => {
    for (const streak of [0, 5, 9, 20]) {
      const plan = planForDay(streak, '2026-12-28');
      expect(plan).toHaveLength(taskCountFor(streak));
      expect(new Set(plan).size).toBe(plan.length);
    }
  });

  it('skips the tasks this person turned off and fills from the rest', () => {
    const full = planForDay(20, '2026-12-28');
    const plan = planForDay(20, '2026-12-28', full);
    // five of eight turned off: the tier's five cannot all be filled, the rest are
    expect(plan).toHaveLength(EXTRA_TASKS.length - full.length);
    expect(plan.some((id) => full.includes(id))).toBe(false);
    const one = planForDay(20, '2026-12-28', [full[0]]);
    expect(one).not.toContain(full[0]);
    // one off, seven left: the tier's five are still filled
    expect(one).toHaveLength(5);
  });

  it('pays one seed per task plus one for the whole set', () => {
    expect(extraSeedsFor([])).toBe(0);
    expect(extraSeedsFor(['tasbih'])).toBe(1 + SEEDS_EXTRA_SET);
    expect(extraSeedsFor(EXTRA_TASK_IDS.slice(0, 5))).toBe(5 + SEEDS_EXTRA_SET);
  });

  it('keeps every task id unique and routable', () => {
    expect(new Set(EXTRA_TASK_IDS).size).toBe(EXTRA_TASKS.length);
    for (const task of EXTRA_TASKS) expect(task.route.startsWith('/')).toBe(true);
  });
});
