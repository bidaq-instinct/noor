/**
 * When a task counts as done, read from what the app already knows.
 *
 * The three tasks are not a checklist of their own: each one reads the screen
 * where the thing is actually done, so nothing is marked twice. This file is
 * the only place that decides what "done" means, so the two rules he has not
 * settled yet are one line each, here, and nowhere else.
 */
import { TRACKED_PRAYERS, type PrayerLog } from './prayerLog';
import type { TaskId } from './taskSeeds';

/**
 * الأذكار: how much of the adhkar counts as done. He has not said yet whether
 * the morning set alone is enough or both sets are; until he does, one dhikr
 * counted today counts, which keeps the task doable every day.
 */
export const ADHKAR_MIN_COUNT = 1;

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
  adhkarProgress: Record<string, number>;
  khatma: { log: Record<string, number> } | null;
}

/** Which of the day's tasks the record already answers yes to. */
export function taskSignals({ day, prayerLog, adhkarDay, adhkarProgress, khatma }: SignalInput): TaskSignals {
  const marks = prayerLog[day] ?? {};
  const adhkarCount =
    adhkarDay === day ? Object.values(adhkarProgress).reduce((total, n) => total + n, 0) : 0;
  return {
    prayers: TRACKED_PRAYERS.every((prayer) => marks[prayer] === 'prayed'),
    adhkar: adhkarCount >= ADHKAR_MIN_COUNT,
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
