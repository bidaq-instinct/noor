/**
 * The analysis page's arithmetic: per-habit rates, the strongest weekday, and
 * how consistent the prayers are. Pure functions over the two logs.
 */
import { addDaysToKey } from './dayKey';
import { TRACKED_PRAYERS, dayCounts, type PrayerLog } from './prayerLog';
import {
  activeHabits,
  goldenDay,
  habitStreak,
  markOf,
  type Habit,
  type HabitLog,
} from './habits';

export interface HabitStat {
  id: string;
  name: string;
  /** done days in the last 7 */
  week: number;
  /** done days in the last 30 */
  month: number;
  /** 0..100 over the last 30 days */
  rate: number;
  current: number;
  best: number;
}

const windowDays = (today: string, days: number): string[] =>
  Array.from({ length: days }, (_, i) => addDaysToKey(today, i - (days - 1)));

/** The longest run of done days a habit has ever had. */
export function bestStreak(log: HabitLog, id: string, today: string): number {
  const days = Object.keys(log).filter((d) => d <= today).sort();
  let best = 0;
  let run = 0;
  let previous: string | null = null;
  for (const day of days) {
    const mark = markOf(log, day, id);
    if (mark === 'skipped') continue; // neutral: the run survives, it does not grow
    if (mark !== 'done') {
      run = 0;
      previous = day;
      continue;
    }
    if (previous && addDaysToKey(previous, 1) !== day) run = 0;
    run++;
    previous = day;
    if (run > best) best = run;
  }
  return best;
}

export function habitStats(
  habits: Habit[],
  log: HabitLog,
  today: string,
  protectedDays: string[] = [],
): HabitStat[] {
  const week = windowDays(today, 7);
  const month = windowDays(today, 30);
  return activeHabits(habits).map((habit) => {
    const weekDone = week.filter((d) => markOf(log, d, habit.id) === 'done').length;
    const monthDone = month.filter((d) => markOf(log, d, habit.id) === 'done').length;
    return {
      id: habit.id,
      name: habit.name,
      week: weekDone,
      month: monthDone,
      rate: Math.round((monthDone / month.length) * 100),
      current: habitStreak(log, habit.id, today, protectedDays),
      best: bestStreak(log, habit.id, today),
    };
  });
}

export interface WeekdayStat {
  /** 0 = Saturday ... 6 = Friday, the order the grid uses */
  index: number;
  goldenDays: number;
}

/** Which weekday your golden days land on most, over the last `days` days. */
export function weekdayStrength(
  habits: Habit[],
  log: HabitLog,
  prayerLog: PrayerLog,
  today: string,
  days = 60,
): WeekdayStat[] {
  const out: WeekdayStat[] = Array.from({ length: 7 }, (_, index) => ({ index, goldenDays: 0 }));
  for (const day of windowDays(today, days)) {
    if (!goldenDay(habits, log, prayerLog, day)) continue;
    const [y, m, d] = day.split('-').map(Number);
    const jsDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sunday
    const index = (jsDay + 1) % 7; // 0 = Saturday
    out[index].goldenDays++;
  }
  return out;
}

export interface PrayerRate {
  /** 0..100 of the five prayers marked prayed over the window */
  rate: number;
  prayed: number;
  possible: number;
  days: number;
}

export function prayerRate(prayerLog: PrayerLog, today: string, days = 30): PrayerRate {
  const window = windowDays(today, days);
  let prayed = 0;
  for (const day of window) prayed += dayCounts(prayerLog, day).prayed;
  const possible = days * TRACKED_PRAYERS.length;
  return { rate: Math.round((prayed / possible) * 100), prayed, possible, days };
}
