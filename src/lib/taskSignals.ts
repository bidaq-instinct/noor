/**
 * When a task counts as done, read from what the app already knows.
 *
 * The three tasks are not a checklist of their own: each one reads the screen
 * where the thing is actually done, so nothing is marked twice. This file is
 * the only place that decides what "done" means, so the two rules he has not
 * settled yet are one line each, here, and nowhere else.
 */
import { TRACKED_PRAYERS, type PrayerLog } from './prayerLog';
import { bothHalvesDone } from './adhkarHalves';
import { EXTRA_TASK_IDS, type ExtraTaskId } from './taskTiers';
import type { TaskId } from './taskSeeds';

/**
 * الأذكار: both passes, not one. He settled it: the morning and the evening
 * each count on their own, and the task is done when both are finished. The
 * two passes are read from the counters themselves (lib/adhkarHalves), so a
 * half that is un-ticked stops counting.
 */

/**
 * ورد القرآن: how many pages of the khatma count as the day's wird. He has not
 * said whether any page is enough or the day's own share has to be finished;
 * until he does, one page counts.
 */
export const WIRD_MIN_PAGES = 1;

export interface TaskSignals {
  prayers: boolean;
  adhkar: boolean;
  wird: boolean;
}

export interface SignalInput {
  /** the local day key being judged */
  day: string;
  prayerLog: PrayerLog;
  /** the day the adhkar counters belong to */
  adhkarDay: string;
  /** the adhkar counters: item key -> how many times it has been said */
  adhkarProgress: Record<string, number>;
  khatma: { log: Record<string, number> } | null;
}

/** Which of the day's tasks the record already answers yes to. */
export function taskSignals({ day, prayerLog, adhkarDay, adhkarProgress, khatma }: SignalInput): TaskSignals {
  const marks = prayerLog[day] ?? {};
  // counters that belong to another day cannot finish today's passes
  const adhkar = adhkarDay === day && bothHalvesDone(adhkarProgress ?? {});
  return {
    prayers: TRACKED_PRAYERS.every((prayer) => marks[prayer] === 'prayed'),
    adhkar,
    wird: (khatma?.log[day] ?? 0) >= WIRD_MIN_PAGES,
  };
}

/** The task ids the record says are done, in the order the card lists them. */
export function doneTasks(signals: TaskSignals): TaskId[] {
  const done: TaskId[] = [];
  if (signals.prayers) done.push('prayers');
  if (signals.adhkar) done.push('adhkar');
  if (signals.wird) done.push('wird');
  return done;
}

/**
 * الدرجات: what an extra task's completion means, read from the record the app
 * already keeps. Nothing here is a tick of its own — a task with no record to
 * point at is not in the pool at all (see lib/taskTiers).
 */
export interface ExtraInput {
  day: string;
  tasbih: { count: number; day: string; history: Record<string, number> };
  tawba: { mood: Record<string, string>; entries: { day: string }[] };
  sunan: Record<string, string[]>;
  hifz: { progress: Record<string, { memorisedAt: string; lastReviewed?: string }> };
}

export type ExtraSignals = Record<ExtraTaskId, boolean>;

export function extraSignals({ day, tasbih, tawba, sunan, hifz }: ExtraInput): ExtraSignals {
  const items = Object.values(hifz?.progress ?? {});
  return {
    // beads counted on the day, whether they are in the day's history or still
    // in the live counter that the history is written from
    tasbih: (tasbih?.history?.[day] ?? 0) > 0 || (tasbih?.day === day && (tasbih?.count ?? 0) > 0),
    sunan: (sunan?.[day] ?? []).length > 0,
    tawba: Boolean(tawba?.mood?.[day]) || (tawba?.entries ?? []).some((entry) => entry.day === day),
    'hifz-review': items.some((item) => item.lastReviewed === day),
    'hifz-memorise': items.some((item) => item.memorisedAt === day),
  };
}

/** The extras that are done today, in the pool's own order. */
export const doneExtras = (signals: ExtraSignals): ExtraTaskId[] =>
  EXTRA_TASK_IDS.filter((id) => signals[id]);
