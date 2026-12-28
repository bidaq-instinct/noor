/**
 * الدرجات — how many extra tasks a day carries, and which ones.
 *
 * The day is built from the streak he already has, not from how he feels this
 * morning: a run of golden days earns a longer list, a broken run shortens it
 * again. The streak that decides today is the one counted up to yesterday, so
 * today's own work can never move the tier it is being judged by.
 *
 * The pick is deterministic from the day key, so the same day always yields the
 * same list: a re-render, a re-open or a restore can never reshuffle the day.
 */
export type ExtraTaskId = 'tasbih' | 'tawba' | 'sunan' | 'hifz-review' | 'hifz-memorise';

/**
 * The three tasks every day is built on, in the order they are shown. They are
 * named here as well as in lib/taskSeeds so this file can build a day's list
 * without importing the ledger that imports it; a test holds the two equal.
 */
export const BASE_TASK_IDS = ['prayers', 'adhkar', 'wird'] as const;
export type BaseTaskId = (typeof BASE_TASK_IDS)[number];
export type DayTaskId = BaseTaskId | ExtraTaskId;

export interface ExtraTask {
  id: ExtraTaskId;
  name: string;
  note: string;
  route: string;
  /** seeds the task pays, once a day */
  seed: number;
}

/**
 * The pool the day's extras are drawn from, and only tasks the app can answer
 * for itself: every one of them pays a seed because a record already exists —
 * beads counted today, a mood or a journal entry written, a sunnah ticked, an
 * ayah memorised or reviewed. A task whose only proof would be the tap on its
 * own row is not in this list.
 */
export const EXTRA_TASKS: ExtraTask[] = [
  { id: 'tasbih', name: 'تسبيح النهارده', note: 'أي عدد من التسبيح', route: '/tasbih', seed: 1 },
  { id: 'sunan', name: 'سنن اليوم', note: 'سنّة واحدة على الأقل', route: '/golden', seed: 1 },
  { id: 'tawba', name: 'يوميات التوبة', note: 'سجّل يومك أو حالتك', route: '/tawba', seed: 1 },
  { id: 'hifz-review', name: 'مراجعة حفظ', note: 'راجع آية من اللي حفظته', route: '/hifz', seed: 1 },
  { id: 'hifz-memorise', name: 'حفظ جديد', note: 'احفظ آية جديدة', route: '/hifz', seed: 1 },
];

export const EXTRA_TASK_IDS: ExtraTaskId[] = EXTRA_TASKS.map((task) => task.id);

export const extraTaskById = (id: string): ExtraTask | undefined => EXTRA_TASKS.find((task) => task.id === id);

/** Seeds a day pays once all of its extra tasks are in. */
export const SEEDS_EXTRA_SET = 1;

export interface Tier {
  /** first streak length that gets this many tasks */
  from: number;
  /** how many extra tasks the day carries */
  tasks: number;
}

/** 0 → 2, 1–6 → 3, 7–13 → 4, 14+ → 5. */
export const TIERS: Tier[] = [
  { from: 0, tasks: 2 },
  { from: 1, tasks: 3 },
  { from: 7, tasks: 4 },
  { from: 14, tasks: 5 },
];

/** The tier a streak of `streak` golden days (counted to yesterday) falls in. */
export function tierFor(streak: number): Tier {
  const days = Number.isFinite(streak) ? Math.max(0, Math.floor(streak)) : 0;
  let tier = TIERS[0];
  for (const candidate of TIERS) if (days >= candidate.from) tier = candidate;
  return tier;
}

export const taskCountFor = (streak: number): number => tierFor(streak).tasks;

/** A stable number for a string: same input, same output, on every device. */
function hash(text: string): number {
  let value = 2166136261;
  for (let i = 0; i < text.length; i++) {
    value ^= text.charCodeAt(i);
    value = Math.imul(value, 16777619);
  }
  return Math.abs(value);
}

/**
 * The day's whole list: its tier's number of tasks, built from the three base
 * tasks first and the extras filling the rest, picked from the pool by the day
 * key. A light day is therefore shorter than three tasks — it drops the tail of
 * the base three — and a heavy one adds extras. `off` are the extras this
 * person turned off: they are skipped and the list is filled from the rest of
 * the pool, so a day carries its full number while anything is left to offer.
 */
export function planForDay(streak: number, day: string, off: readonly ExtraTaskId[] = []): DayTaskId[] {
  const count = taskCountFor(streak);
  const base = BASE_TASK_IDS.slice(0, Math.min(BASE_TASK_IDS.length, count));
  const extraCount = Math.max(0, count - base.length);
  const offSet = new Set(off);
  const start = hash(day) % EXTRA_TASKS.length;
  const picked: ExtraTaskId[] = [];
  for (let step = 0; step < EXTRA_TASKS.length && picked.length < extraCount; step++) {
    const task = EXTRA_TASKS[(start + step) % EXTRA_TASKS.length];
    if (offSet.has(task.id)) continue;
    picked.push(task.id);
  }
  return [...base, ...picked];
}

/** Seeds the day's list pays: one per task, plus one for the whole set. */
export const planSeedsFor = (plan: readonly DayTaskId[]): number =>
  plan.length ? plan.length + SEEDS_EXTRA_SET : 0;

/** Reads a stored plan back into shape: known ids only, no duplicates. */
export function normaliseTaskPlan(value: unknown): Record<string, DayTaskId[]> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
  const out: Record<string, DayTaskId[]> = {};
  for (const [day, ids] of Object.entries(value as Record<string, unknown>)) {
    if (!Array.isArray(ids)) continue;
    const clean = ids.filter(
      (id): id is DayTaskId =>
        typeof id === 'string' &&
        (EXTRA_TASK_IDS.includes(id as ExtraTaskId) || BASE_TASK_IDS.includes(id as BaseTaskId)),
    );
    if (clean.length) out[day] = [...new Set(clean)];
  }
  return out;
}

/** The tasks this person turned off, read from storage. */
export function normaliseOffList(value: unknown): ExtraTaskId[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((id): id is ExtraTaskId => typeof id === 'string' && EXTRA_TASK_IDS.includes(id as ExtraTaskId)))];
}
