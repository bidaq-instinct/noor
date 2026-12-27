/**
 * مسار المكافآت — the month's path.
 *
 * One hijri month, four milestones, each one a number of golden days inside
 * that month. Nothing is stored: the path is read from the same logs the golden
 * day is read from, so a day that stops being golden stops counting here too.
 *
 * The last milestone is the whole month, so it is 29 or 30 depending on the
 * month the calendar is in, never a fixed 30.
 */
import { PATH_MILESTONES } from './taskSeeds';

export interface PathMilestone {
  /** golden days needed to reach it */
  days: number;
  name: string;
  /** what reaching it means */
  reward: string;
  reached: boolean;
  /** how many golden days are still missing, 0 once reached */
  missing: number;
}

/**
 * What each milestone means. It describes the month, and promises nothing the
 * app does not do: the seeds are paid by the day's tasks, and the path shows
 * where the month has got to.
 */
const NAMES: Record<number, { name: string; reward: string }> = {
  7: { name: 'أسبوع', reward: 'أول أسبوع كامل من الأيام الذهبية' },
  14: { name: 'أسبوعين', reward: 'نص الشهر، والشهر لسه قدامك' },
  21: { name: 'تلات أسابيع', reward: 'فاضل أسبوع واحد على آخر الشهر' },
};

const MONTH_END = { name: 'الشهر كامل', reward: 'الشهر كله ذهبي، واللي بعده بيبدأ من أول الطريق' };

/** The milestones for a month of this length: 7, 14, 21, then the month itself. */
export function milestonesFor(monthLength: number): { days: number; name: string; reward: string }[] {
  // the last milestone is the month itself: 29 in a 29-day month, 30 in a 30-day one
  const last = monthLength > 0 ? monthLength : PATH_MILESTONES[PATH_MILESTONES.length - 1];
  return [
    ...PATH_MILESTONES.slice(0, -1).map((days) => ({ days, ...(NAMES[days] ?? { name: '', reward: '' }) })),
    { days: last, ...MONTH_END },
  ];
}

export interface PathState {
  /** golden days inside the month so far */
  golden: number;
  /** days left in the month, today included */
  left: number;
  milestones: PathMilestone[];
  /** the next milestone still to reach, or null when the month is done */
  next: PathMilestone | null;
}

/**
 * The path for one month. `goldenDays` is every golden day key the record
 * holds; only the ones inside this month count, and only up to today.
 */
export function pathState(goldenDays: Iterable<string>, monthDays: string[], today: string): PathState {
  const inside = new Set([...goldenDays].filter((day) => monthDays.includes(day) && day <= today));
  const golden = inside.size;
  const left = monthDays.filter((day) => day >= today).length;
  const milestones = milestonesFor(monthDays.length).map((milestone) => ({
    ...milestone,
    reached: golden >= milestone.days,
    missing: Math.max(0, milestone.days - golden),
  }));
  return { golden, left, milestones, next: milestones.find((m) => !m.reached) ?? null };
}
