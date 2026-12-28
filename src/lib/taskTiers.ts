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
export type ExtraTaskId = 'tasbih' | 'dua' | 'hifz' | 'asmas' | 'tawba' | 'sunan' | 'analysis' | 'calendar';

export interface ExtraTask {
  id: ExtraTaskId;
  name: string;
  note: string;
  route: string;
  /** seeds the task pays, once a day */
  seed: number;
}

/** The pool the day's extras are drawn from. Order matters: it is the cycle. */
export const EXTRA_TASKS: ExtraTask[] = [
  { id: 'tasbih', name: 'تسبيح ١٠٠', note: 'ميّة تسبيحة على المسبحة', route: '/tasbih', seed: 1 },
  { id: 'dua', name: 'دعاء من الأدعية', note: 'دعاء واحد من أدعية النور', route: '/dua', seed: 1 },
  { id: 'hifz', name: 'مراجعة حفظ', note: 'راجع اللي حفظته', route: '/hifz', seed: 1 },
  { id: 'asmas', name: 'أسماء الله', note: 'اقرأ اسم ومعناه', route: '/asmas', seed: 1 },
  { id: 'tawba', name: 'يوميات التوبة', note: 'سجّل يومك بصدق', route: '/tawba', seed: 1 },
  { id: 'sunan', name: 'سنن اليوم', note: 'سنّة واحدة على الأقل', route: '/golden', seed: 1 },
  { id: 'analysis', name: 'شوف تحليلك', note: 'بصة على أسبوعك', route: '/analysis', seed: 1 },
  { id: 'calendar', name: 'المناسبات والصيام', note: 'شوف يومك في التقويم', route: '/calendar', seed: 1 },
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
 * The day's extras: as many as its tier carries, picked from the pool by the
 * day key. `off` are the tasks this person turned off; they are skipped and the
 * list is filled from the rest of the pool, so a tier always carries its full
 * number of tasks while anything is left to offer.
 */
export function planForDay(streak: number, day: string, off: readonly ExtraTaskId[] = []): ExtraTaskId[] {
  const count = taskCountFor(streak);
  const offSet = new Set(off);
  const start = hash(day) % EXTRA_TASKS.length;
  const picked: ExtraTaskId[] = [];
  for (let step = 0; step < EXTRA_TASKS.length && picked.length < count; step++) {
    const task = EXTRA_TASKS[(start + step) % EXTRA_TASKS.length];
    if (offSet.has(task.id)) continue;
    picked.push(task.id);
  }
  return picked;
}

/** Seeds the day's extra tasks pay: one each, plus one for the whole set. */
export const extraSeedsFor = (plan: readonly ExtraTaskId[]): number =>
  plan.length ? plan.length + SEEDS_EXTRA_SET : 0;

/** Reads a stored plan back into shape: known ids only, no duplicates. */
export function normaliseTaskPlan(value: unknown): Record<string, ExtraTaskId[]> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
  const out: Record<string, ExtraTaskId[]> = {};
  for (const [day, ids] of Object.entries(value as Record<string, unknown>)) {
    if (!Array.isArray(ids)) continue;
    const clean = ids.filter((id): id is ExtraTaskId => typeof id === 'string' && EXTRA_TASK_IDS.includes(id as ExtraTaskId));
    if (clean.length) out[day] = [...new Set(clean)];
  }
  return out;
}

/** The tasks this person turned off, read from storage. */
export function normaliseOffList(value: unknown): ExtraTaskId[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((id): id is ExtraTaskId => typeof id === 'string' && EXTRA_TASK_IDS.includes(id as ExtraTaskId)))];
}
