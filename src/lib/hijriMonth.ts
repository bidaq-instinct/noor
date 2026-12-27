/**
 * The hijri month as the path counts it.
 *
 * The path follows the month the app already shows in its headers, Umm al-Qura
 * with the user's own day adjustment, so a man who moves the date by a day sees
 * the path move with it. A hijri month is 29 days or 30, never a fixed number,
 * so nothing here assumes 30: the month is walked out day by day and its length
 * is whatever the calendar says it is.
 */
import { dateKey } from './dayKey';
import { hijriNumbers } from './hijri';

export interface HijriMonth {
  year: number;
  month: number;
  /** the month's day keys, first to last: 29 or 30 of them */
  days: string[];
  /** where today sits in `days`, or -1 when the anchor is not in the month */
  todayIndex: number;
}

/** The hijri day number of a gregorian date, with the user's adjustment applied. */
const hijriOf = (date: Date, offsetDays: number) => hijriNumbers(date, offsetDays);

/**
 * The hijri month that holds `anchor`, day by day. The walk is bounded: a month
 * cannot be longer than 31 days, so a calendar that disagrees with itself can
 * never spin here.
 */
export function hijriMonthOf(anchor: Date, offsetDays = 0): HijriMonth {
  const here = hijriOf(anchor, offsetDays);

  // back to the first of this hijri month
  const first = new Date(anchor);
  for (let back = 1; back <= 31; back++) {
    const candidate = new Date(anchor);
    candidate.setDate(candidate.getDate() - back);
    const n = hijriOf(candidate, offsetDays);
    if (n.day === 1 && n.month === here.month && n.year === here.year) {
      first.setTime(candidate.getTime());
      break;
    }
  }

  const days: string[] = [];
  const cursor = new Date(first);
  for (let i = 0; i < 31; i++) {
    const n = hijriOf(cursor, offsetDays);
    if (n.month !== here.month || n.year !== here.year) break;
    days.push(dateKey(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }

  const anchorKey = dateKey(anchor);
  return { year: here.year, month: here.month, days, todayIndex: days.indexOf(anchorKey) };
}
