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
