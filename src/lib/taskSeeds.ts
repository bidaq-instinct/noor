/**
 * مهام اليوم — the three daily tasks, and the seeds they pay.
 *
 * The tasks are the things the app already asks of him: the five prayers, the
 * morning and evening adhkar, and the Quran wird. Each one pays a seed the
 * first time it is done on a day, and a day that holds all three pays one seed
 * more, so a full day is 4 and never more.
 *
 * The seeds are a ledger, not a sum over the logs, because of one rule: a seed
 * that has been taken is never taken back. Unchecking a task leaves the day's
 * seed in place, and checking it again pays nothing, so a day cannot be milked
 * by tapping a task on and off. اليوم الذهبي itself is not stored here and is
 * not stored anywhere: it stays derived from the logs, so a day whose task is
 * unchecked stops being golden on the path while the seed it already paid
 * stays in his hand.
 *
 * The ledger opens with what the record had already earned — golden days × 3 —
 * so nobody's balance moves by a seed when they update. From then on a day
 * earns through its tasks alone, which is the same three seeds it used to earn
 * for being golden, plus the one for all three.
 */
import { SEEDS_PER_GOLDEN_DAY, seedsSpent, type GardenState } from './garden';

export type TaskId = 'prayers' | 'adhkar' | 'wird';

export interface DailyTask {
  id: TaskId;
  name: string;
  /** one line under the name: what counts as done */
  note: string;
  /** seeds the task pays, once a day */
  seed: number;
  /** where the task is actually done */
  to: string;
}

export const DAILY_TASKS: DailyTask[] = [
  { id: 'prayers', name: 'الفرائض الخمس', note: 'الخمس صلوات، كل واحدة في وقتها', seed: 1, to: '/times' },
  { id: 'adhkar', name: 'أذكار الصباح والمساء', note: 'أذكار الصبح وأذكار المسا', seed: 1, to: '/adhkar' },
  { id: 'wird', name: 'ورد القرآن', note: 'الورد اللي حددته لنفسك', seed: 1, to: '/khatma' },
];

export const TASK_IDS: TaskId[] = DAILY_TASKS.map((task) => task.id);

/** Seeds a day pays once all three of its tasks are in. */
export const SEEDS_ALL_THREE = 1;

export const taskById = (id: string): DailyTask | undefined => DAILY_TASKS.find((task) => task.id === id);

export interface TaskSeeds {
  /**
   * Seeds the record had already earned the day the ledger opened: golden days
   * × 3. Frozen, so the migration cannot move a balance it has already counted.
   */
  openingEarned: number;
  /** day key -> the tasks that have already paid. Entries are only ever added. */
  paid: Record<string, TaskId[]>;
  /** day keys that have already paid the all-three bonus */
  bonus: string[];
}

export const EMPTY_TASK_SEEDS: TaskSeeds = { openingEarned: 0, paid: {}, bonus: [] };

/**
 * The ledger an install that predates it starts with. The opening is exactly
 * what the garden screen already showed — golden days × 3 — so the seeds on
 * screen before the update and after it are the same number.
 */
export const openTaskSeeds = (goldenDays: number): TaskSeeds => ({
  openingEarned: Math.max(0, goldenDays) * SEEDS_PER_GOLDEN_DAY,
  paid: {},
  bonus: [],
});

export const tasksPaidOn = (seeds: TaskSeeds, day: string): TaskId[] => seeds.paid[day] ?? [];

export const taskPaidOn = (seeds: TaskSeeds, day: string, id: TaskId): boolean =>
  tasksPaidOn(seeds, day).includes(id);

/** How many of the day's tasks have paid, and whether the bonus is in. */
export function daySeeds(seeds: TaskSeeds, day: string): { paid: number; bonus: boolean } {
  return { paid: tasksPaidOn(seeds, day).length, bonus: seeds.bonus.includes(day) };
}

/**
 * Pays the tasks that are done and not yet paid. Idempotent: a task already in
 * the ledger is not paid again, nothing is ever removed, and a day that has
 * paid its bonus never pays another one.
 */
export function payTasks(seeds: TaskSeeds, day: string, done: readonly TaskId[]): TaskSeeds {
  const paid = tasksPaidOn(seeds, day);
  const fresh = done.filter((id) => TASK_IDS.includes(id) && !paid.includes(id));
  if (!fresh.length) return seeds;
  const next = [...paid, ...fresh];
  const bonus = seeds.bonus.includes(day) || next.length < TASK_IDS.length ? seeds.bonus : [...seeds.bonus, day];
  return { ...seeds, paid: { ...seeds.paid, [day]: next }, bonus };
}

/** Seeds the ledger itself has paid: one per task, plus one per completed day. */
export const ledgerSeeds = (seeds: TaskSeeds): number =>
  Object.values(seeds.paid).reduce((total, ids) => total + ids.length, 0) + seeds.bonus.length;

/** Everything earned: the opening, and every seed the ledger has paid since. */
export const seedsEarnedNow = (seeds: TaskSeeds): number => Math.max(0, seeds.openingEarned) + ledgerSeeds(seeds);

/**
 * The balance the garden spends from. Same shape as the old derived balance —
 * earned minus spent, never below zero — with the ledger standing in for the
 * golden-day count.
 */
export function seedsBalanceNow(seeds: TaskSeeds, garden: GardenState): number {
  return Math.max(0, seedsEarnedNow(seeds) - seedsSpent(garden));
}

/** The month path's milestones, in golden days inside one hijri month. */
export const PATH_MILESTONES = [7, 14, 21, 30] as const;

/** Drops anything that is not a task id, so a hand-edited file cannot pay one. */
const cleanTaskIds = (value: unknown): TaskId[] => {
  if (!Array.isArray(value)) return [];
  const seen = new Set<TaskId>();
  for (const raw of value) {
    if (typeof raw === 'string' && TASK_IDS.includes(raw as TaskId)) seen.add(raw as TaskId);
  }
  return TASK_IDS.filter((id) => seen.has(id));
};

/** Reads a stored ledger back into shape, keeping every seed it already paid. */
export function normaliseTaskSeeds(value: unknown): TaskSeeds {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return EMPTY_TASK_SEEDS;
  const raw = value as Record<string, unknown>;
  const paid: Record<string, TaskId[]> = {};
  if (typeof raw.paid === 'object' && raw.paid !== null && !Array.isArray(raw.paid)) {
    for (const [day, ids] of Object.entries(raw.paid as Record<string, unknown>)) {
      const clean = cleanTaskIds(ids);
      if (clean.length) paid[day] = clean;
    }
  }
  const bonus = Array.isArray(raw.bonus) ? raw.bonus.filter((day): day is string => typeof day === 'string') : [];
  const opening = typeof raw.openingEarned === 'number' && Number.isFinite(raw.openingEarned) ? raw.openingEarned : 0;
  return { openingEarned: Math.max(0, opening), paid, bonus: [...new Set(bonus)] };
}

/** Reads a stored set of checks back into shape: known task ids, nothing else. */
export function normaliseTaskLog(value: unknown): Record<string, TaskId[]> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
  const out: Record<string, TaskId[]> = {};
  for (const [day, ids] of Object.entries(value as Record<string, unknown>)) {
    const clean = cleanTaskIds(ids);
    if (clean.length) out[day] = clean;
  }
  return out;
}
