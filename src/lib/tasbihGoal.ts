/**
 * The tasbīḥ goal that grows with the user.
 *
 * The goal is derived from what the user actually did: the daily average of the
 * last week, plus a tenth, rounded up to the next multiple of 11, kept between
 * 33 and 500. Nothing is stored except the beads themselves, so the goal can
 * never drift away from the record and a restored backup brings it back.
 */
import { addDaysToKey } from './dayKey';

export const GOAL_MIN = 33;
export const GOAL_MAX = 500;
export const GOAL_GROWTH = 1.1;
export const GOAL_STEP = 11;
/** days of history needed before the goal starts moving */
export const GOAL_MIN_DAYS = 3;

export type BeadHistory = Record<string, number>;

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function normaliseBeadHistory(value: unknown): BeadHistory {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
  const out: BeadHistory = {};
  for (const [day, beads] of Object.entries(value as Record<string, unknown>)) {
    if (!DAY_RE.test(day)) continue;
    if (typeof beads !== 'number' || !Number.isFinite(beads) || beads <= 0) continue;
    out[day] = Math.floor(beads);
  }
  return out;
}

/** The last `days` days of beads, oldest first, today included. */
export function recentBeads(history: BeadHistory, today: string, days = 7): number[] {
  return Array.from({ length: days }, (_, i) => history[addDaysToKey(today, i - (days - 1))] ?? 0);
}

export interface GoalInfo {
  goal: number;
  /** daily average over the days that have any beads */
  average: number;
  /** days of history that carried beads */
  days: number;
  /** true when the goal is still the fallback because there is not enough history */
  fallback: boolean;
}

// the epsilon keeps a value that is already a multiple of the step from jumping
// a whole step because of floating point (100 * 1.1 is 110.00000000000001)
const roundUp = (value: number, step: number) => Math.ceil(value / step - 1e-9) * step;

/**
 * The goal for today. Only days with beads count towards the average, so a week
 * of not using the counter does not drag the goal to the floor, and a strong
 * week pushes it up a step.
 */
export function goalFor(history: BeadHistory, today: string, fallback = GOAL_MIN): GoalInfo {
  const week = recentBeads(history, today, 7);
  const active = week.filter((beads) => beads > 0);
  if (active.length < GOAL_MIN_DAYS) {
    return { goal: clampGoal(fallback), average: 0, days: active.length, fallback: true };
  }
  const average = active.reduce((sum, beads) => sum + beads, 0) / active.length;
  return {
    goal: clampGoal(roundUp(average * GOAL_GROWTH, GOAL_STEP)),
    average: Math.round(average),
    days: active.length,
    fallback: false,
  };
}

export function clampGoal(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return GOAL_MIN;
  return Math.min(GOAL_MAX, Math.max(GOAL_MIN, Math.round(value)));
}

/** One line under the counter saying where the number came from. */
export function goalNote(info: GoalInfo): string {
  if (info.fallback) return 'الهدف لسه 33 — امشي عليه كام يوم وهو هيكبر لوحده';
  return `متوسطك ${info.average} في اليوم على مدى ${info.days} أيام، فبقى الهدف ${info.goal}`;
}
