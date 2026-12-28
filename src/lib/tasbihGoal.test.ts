import { describe, expect, it } from 'vitest';
import { GOAL_MAX, GOAL_MIN, clampGoal, goalFor, goalNote, normaliseBeadHistory, recentBeads } from './tasbihGoal';

describe('the growing goal', () => {
  it('falls back to 33 until there is enough history', () => {
    const info = goalFor({ '2026-12-25': 100, '2026-12-26': 100 }, '2026-12-26');
    expect(info.fallback).toBe(true);
    expect(info.goal).toBe(GOAL_MIN);
  });

  it('grows from the average of the days that had beads', () => {
    const history = { '2026-12-24': 100, '2026-12-25': 100, '2026-12-26': 100 };
    const info = goalFor(history, '2026-12-26');
    expect(info.fallback).toBe(false);
    expect(info.average).toBe(100);
    expect(info.goal).toBe(110);
  });

  it('ignores days with no beads instead of averaging them in', () => {
    const history = { '2026-12-23': 33, '2026-12-24': 33, '2026-12-26': 33, '2026-12-25': 0 };
    const info = goalFor(history, '2026-12-26');
    expect(info.days).toBe(3);
    expect(info.average).toBe(33);
    expect(info.goal).toBe(44); // 36.3 rounded up to the next 11
  });

  it('only looks at the last seven days', () => {
    const history = { '2026-01-01': 500, '2026-12-24': 11, '2026-12-25': 11, '2026-12-26': 11 };
    const info = goalFor(history, '2026-12-26');
    expect(info.average).toBe(11);
    expect(info.goal).toBe(GOAL_MIN);
  });

  it('clamps at both ends', () => {
    expect(clampGoal(5)).toBe(GOAL_MIN);
    expect(clampGoal(9999)).toBe(GOAL_MAX);
    expect(clampGoal(Number.NaN)).toBe(GOAL_MIN);
  });

  it('explains itself in one line', () => {
    expect(goalNote({ goal: 33, average: 0, days: 0, fallback: true })).toContain('33');
    expect(goalNote({ goal: 110, average: 100, days: 3, fallback: false })).toContain('110');
  });
});

describe('bead history', () => {
  it('keeps only real days with a positive count', () => {
    expect(
      normaliseBeadHistory({ '2026-12-26': 12, '2026-12-25': 0, nope: 5, '2026-12-24': -3, '2026-12-23': 'x' }),
    ).toEqual({ '2026-12-26': 12 });
    expect(normaliseBeadHistory(null)).toEqual({});
  });

  it('reads the last week in order', () => {
    const history = { '2026-12-20': 1, '2026-12-26': 7 };
    expect(recentBeads(history, '2026-12-26', 7)).toEqual([1, 0, 0, 0, 0, 0, 7]);
  });
});
