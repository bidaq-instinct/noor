import { describe, expect, it } from 'vitest';
import { milestonesFor, pathState } from './rewardsPath';

const days = (n: number, from = 1): string[] =>
  Array.from({ length: n }, (_, i) => `2026-12-${String(from + i).padStart(2, '0')}`);

describe('the month path', () => {
  it('has four milestones, the last one being the month itself', () => {
    expect(milestonesFor(30).map((m) => m.days)).toEqual([7, 14, 21, 30]);
    expect(milestonesFor(29).map((m) => m.days)).toEqual([7, 14, 21, 29]);
  });

  it('counts only golden days inside this month, and only up to today', () => {
    const month = days(30);
    const golden = ['2026-12-01', '2026-12-02', '2026-12-05', '2026-11-30', '2026-12-20'];
    const path = pathState(golden, month, '2026-12-10');
    expect(path.golden).toBe(3); // the 20th is still ahead, the 30th of November is another month
  });

  it('reaches a milestone exactly on its number, and no sooner', () => {
    const month = days(30);
    const six = pathState(days(6), month, '2026-12-30');
    expect(six.milestones[0].reached).toBe(false);
    expect(six.milestones[0].missing).toBe(1);
    const seven = pathState(days(7), month, '2026-12-30');
    expect(seven.milestones[0].reached).toBe(true);
    expect(seven.milestones[1].reached).toBe(false);
    expect(seven.next?.days).toBe(14);
  });

  it('says nothing is next once the month is complete', () => {
    const month = days(30);
    const path = pathState(month, month, '2026-12-30');
    expect(path.milestones.every((m) => m.reached)).toBe(true);
    expect(path.next).toBeNull();
  });

  it('counts the days still ahead, today included', () => {
    const month = days(30);
    expect(pathState([], month, '2026-12-28').left).toBe(3);
  });

  it('never reaches the last milestone early in a 29-day month', () => {
    const month = days(29);
    const path = pathState(month.slice(0, 28), month, '2026-12-29');
    expect(path.milestones[3].days).toBe(29);
    expect(path.milestones[3].reached).toBe(false);
    expect(path.milestones[3].missing).toBe(1);
  });
});
