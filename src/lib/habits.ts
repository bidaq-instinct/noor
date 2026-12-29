/**
 * Habits and the golden day.
 *
 * A habit is something the user checks off once a day. A day is "golden" when
 * every active habit is done and the five prayers are marked prayed. Nothing
 * here touches the network or the DOM: it is all derived from the two local
 * logs (habits and the prayer tracker), so it can be tested on its own.
 *
 * Day keys are local calendar days ("YYYY-MM-DD", see lib/dayKey.ts), the same
 * keys the prayer tracker and the adhkar counters already use.
 */
import { addDaysToKey, daysBetweenKeys } from './dayKey';
import { TRACKED_PRAYERS, dayCounts, type PrayerLog } from './prayerLog';
import { normaliseHabitReminder } from './habitReminders';

export type HabitMark = 'done' | 'skipped';

/** day key -> habit id -> mark. An empty cell has no entry at all. */
export type HabitLog = Record<string, Record<string, HabitMark>>;

export interface Habit {
  id: string;
  name: string;
  /** display order, lowest first */
  order: number;
  /** local day the habit was created, "YYYY-MM-DD" */
  createdAt: string;
  /** hidden from the grid and from the golden-day rule, never deleted data */
  archived?: boolean;
  /** optional daily reminder time; absent means no reminder for this habit */
  reminder?: { hour: number; minute: number };
  /**
   * The weekdays the habit is due on: 0 = Saturday … 6 = Friday, the grid's own
   * order. Absent or empty means every day, which is what every habit made
   * before this existed is.
   */
  days?: number[];
  /**
   * The day `days` took effect. Before it the habit was due every day, so a
   * change of plan never re-judges a day that has already been lived.
   */
  daysSince?: string;
  /**
   * The first day the habit counts. Absent means it counts from the beginning,
   * which is how every habit made before this existed already behaved.
   */
  startsOn?: string;
  /**
   * The day the start day was chosen. The start only governs days from here on,
   * so choosing a start can never reach back into a day already lived.
   */
  startsSince?: string;
}

export const EMPTY_HABITS: Habit[] = [];
export const EMPTY_HABIT_LOG: HabitLog = {};

/** The prayer row is built in: it is the prayer tracker, shown beside the habits. */
export const PRAYERS_HABIT_ID = '__prayers';
export const PRAYERS_HABIT_NAME = 'الصلوات الخمس';

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_NAME = 40;
/** 0 = Sunday ... 6 = Saturday. The Egyptian week starts on Saturday. */
const WEEK_START = 6;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Accepts anything a stored payload or an old backup may hold. */
export function normaliseHabits(value: unknown): Habit[] {
  if (!Array.isArray(value)) return [];
  const out: Habit[] = [];
  const seen = new Set<string>();
  for (const raw of value) {
    if (!isObject(raw)) continue;
    if (typeof raw.id !== 'string' || !raw.id) continue;
    if (raw.id === PRAYERS_HABIT_ID) continue;
    if (typeof raw.name !== 'string' || !raw.name.trim()) continue;
    if (seen.has(raw.id)) continue;
    seen.add(raw.id);
    out.push({
      id: raw.id,
      name: raw.name.trim().slice(0, MAX_NAME),
      order: typeof raw.order === 'number' && Number.isFinite(raw.order) ? raw.order : out.length,
      createdAt: typeof raw.createdAt === 'string' && DAY_RE.test(raw.createdAt) ? raw.createdAt : '1970-01-01',
      ...(raw.archived === true ? { archived: true } : {}),
      ...(normaliseHabitReminder(raw.reminder) ? { reminder: normaliseHabitReminder(raw.reminder) } : {}),
      ...(normaliseDays(raw.days) ? { days: normaliseDays(raw.days) } : {}),
      ...(typeof raw.daysSince === 'string' && DAY_RE.test(raw.daysSince) ? { daysSince: raw.daysSince } : {}),
      ...(typeof raw.startsOn === 'string' && DAY_RE.test(raw.startsOn) ? { startsOn: raw.startsOn } : {}),
      ...(typeof raw.startsSince === 'string' && DAY_RE.test(raw.startsSince) ? { startsSince: raw.startsSince } : {}),
    });
  }
  return out.sort((a, b) => a.order - b.order);
}

/** Keeps only real days, real habits and the two marks. */
export function normaliseHabitLog(value: unknown): HabitLog {
  if (!isObject(value)) return {};
  const out: HabitLog = {};
  for (const [day, marks] of Object.entries(value)) {
    if (!DAY_RE.test(day) || !isObject(marks)) continue;
    const clean: Record<string, HabitMark> = {};
    for (const [id, mark] of Object.entries(marks)) {
      if (id === PRAYERS_HABIT_ID) continue;
      if (mark !== 'done' && mark !== 'skipped') continue;
      clean[id] = mark;
    }
    if (Object.keys(clean).length) out[day] = clean;
  }
  return out;
}

/** The habits the grid and the golden-day rule use, in display order. */
export function activeHabits(habits: Habit[]): Habit[] {
  return habits.filter((h) => !h.archived).sort((a, b) => a.order - b.order);
}

/** Weekday names in the grid's order: 0 = Saturday … 6 = Friday. */
export const WEEKDAY_LABELS = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'] as const;

/** Keeps only real weekday numbers, sorted and without repeats. */
export function normaliseDays(value: unknown): number[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const days = [...new Set(value.filter((d): d is number => typeof d === 'number' && Number.isInteger(d) && d >= 0 && d <= 6))].sort(
    (a, b) => a - b,
  );
  return days.length ? days : undefined;
}

/** The grid's weekday index of a day key: 0 = Saturday … 6 = Friday. */
export function weekdayIndex(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  const jsDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sunday
  return (jsDay + 1) % 7;
}

/**
 * Is the habit due on this day?
 *
 * Three rules, in order, and every one of them is written so that a day that
 * has already been lived keeps the answer it already had:
 * 1. A habit that starts later is not due before it starts.
 * 2. A habit with no weekday list is due every day.
 * 3. A weekday list only governs the days from `daysSince` on; before that the
 *    habit was daily, so its history is never re-judged.
 */
export function dueOn(habit: Habit, day: string): boolean {
  // a start day only governs the days from the moment it was chosen onward
  if (habit.startsOn && habit.startsSince && day >= habit.startsSince && day < habit.startsOn) return false;
  if (!habit.days || habit.days.length === 0) return true;
  if (habit.daysSince && day < habit.daysSince) return true;
  return habit.days.includes(weekdayIndex(day));
}

/** The active habits that are due on a day, in display order. */
export function dueHabits(habits: Habit[], day: string): Habit[] {
  return activeHabits(habits).filter((h) => dueOn(h, day));
}

export function markOf(log: HabitLog, day: string, id: string): HabitMark | undefined {
  return log[day]?.[id];
}

/**
 * The next state of a cell when it is tapped: empty -> done -> skipped -> empty.
 * A skipped day is a deliberate rest: it keeps a streak alive without adding to it.
 */
export function nextMark(mark: HabitMark | undefined): HabitMark | null {
  if (mark === 'done') return 'skipped';
  if (mark === 'skipped') return null;
  return 'done';
}

export function setHabitMark(log: HabitLog, day: string, id: string, mark: HabitMark | null): HabitLog {
  if (!DAY_RE.test(day) || !id || id === PRAYERS_HABIT_ID) return log;
  const dayMarks = { ...(log[day] ?? {}) };
  if (mark) dayMarks[id] = mark;
  else delete dayMarks[id];
  const next: HabitLog = { ...log };
  if (Object.keys(dayMarks).length) next[day] = dayMarks;
  else delete next[day];
  return next;
}

/** True when all five tracked prayers are marked prayed that day. */
export function prayersDone(prayerLog: PrayerLog, day: string): boolean {
  return dayCounts(prayerLog, day).prayed === TRACKED_PRAYERS.length;
}

/**
 * Consecutive done days for one habit, ending today.
 *
 * Today only breaks the streak once it is over: while today is still empty the
 * count runs from yesterday, so the number does not fall to zero every morning.
 * A skipped day is neutral: it keeps the chain and does not extend it.
 */
export function habitStreak(
  habit: Habit,
  log: HabitLog,
  today: string,
  protectedDays: string[] = [],
): number {
  const id = habit.id;
  let streak = 0;
  const startDone = markOf(log, today, id) === 'done' || protectedDays.includes(today) || !dueOn(habit, today);
  let day = startDone ? today : addDaysToKey(today, -1);
  for (let guard = 0; guard < 3660; guard++) {
    // a Sabr Day is neutral: the chain survives it and does not grow on it
    if (protectedDays.includes(day)) {
      day = addDaysToKey(day, -1);
      continue;
    }
    // a weekday the habit is not due on is neutral too: it cannot break a chain
    if (!dueOn(habit, day)) {
      day = addDaysToKey(day, -1);
      continue;
    }
    const mark = markOf(log, day, id);
    if (mark === 'skipped') {
      day = addDaysToKey(day, -1);
      continue;
    }
    if (mark !== 'done') break;
    streak++;
    day = addDaysToKey(day, -1);
  }
  return streak;
}

/**
 * A golden day: every habit due that day is done and the five prayers are
 * prayed. With no habits yet the prayers alone decide it, so the card is never
 * dead. A habit that is not due — a weekday it skips, or a start date later
 * than this day — does not stand in the way, and a day that has already been
 * lived keeps the answer it had before the habit's plan changed.
 */
export function goldenDay(habits: Habit[], log: HabitLog, prayerLog: PrayerLog, day: string): boolean {
  if (!prayersDone(prayerLog, day)) return false;
  return dueHabits(habits, day).every((h) => markOf(log, day, h.id) === 'done');
}

/** Consecutive golden days, with today allowed to still be in progress. */
export function goldenStreak(
  habits: Habit[],
  log: HabitLog,
  prayerLog: PrayerLog,
  today: string,
  protectedDays: string[] = [],
): number {
  let streak = 0;
  const startGolden = goldenDay(habits, log, prayerLog, today) || protectedDays.includes(today);
  let day = startGolden ? today : addDaysToKey(today, -1);
  for (let guard = 0; guard < 3660; guard++) {
    if (protectedDays.includes(day)) {
      day = addDaysToKey(day, -1);
      continue;
    }
    if (!goldenDay(habits, log, prayerLog, day)) break;
    streak++;
    day = addDaysToKey(day, -1);
  }
  return streak;
}

/**
 * Has a golden day ever happened on this phone?
 *
 * A brand-new reader and a reader whose streak broke both read a streak of 0,
 * and the screen used to tell the new one «السلسلة وقفت» — about a streak that
 * never existed. This is the question that tells them apart, answered from the
 * logs the app already keeps.
 */
export function everGolden(habits: Habit[], log: HabitLog, prayerLog: PrayerLog): boolean {
  const days = new Set<string>([...Object.keys(log), ...Object.keys(prayerLog)]);
  for (const day of days) if (goldenDay(habits, log, prayerLog, day)) return true;
  return false;
}

export interface DayProgress {
  /** active habits done today */
  done: number;
  /** active habits today plus the built-in prayers row */
  total: number;
  golden: boolean;
}

/**
 * Today's card numbers: the prayers row counts as one of the checks, so `done`
 * counts it too. The ring, the label, the squares and the map all read this one
 * object — three numbers describing one day is how they drift apart.
 */
export function dayProgress(habits: Habit[], log: HabitLog, prayerLog: PrayerLog, day: string): DayProgress {
  const due = dueHabits(habits, day);
  const done = due.filter((h) => markOf(log, day, h.id) === 'done').length + (prayersDone(prayerLog, day) ? 1 : 0);
  return { done, total: due.length + 1, golden: goldenDay(habits, log, prayerLog, day) };
}

/** The Saturday that starts the week holding `day`. */
export function weekStart(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  const back = (date.getUTCDay() - WEEK_START + 7) % 7;
  return addDaysToKey(day, -back);
}

/** The seven days of the week holding `day`, Saturday first. */
export function weekDays(day: string): string[] {
  const start = weekStart(day);
  return Array.from({ length: 7 }, (_, i) => addDaysToKey(start, i));
}

/** First and last day of the month holding `monthKey` ("YYYY-MM"). */
export function monthBounds(monthKey: string): { first: string; last: string } {
  const [y, m] = monthKey.split('-').map(Number);
  const first = `${monthKey}-01`;
  const lastDate = new Date(Date.UTC(y, m, 0));
  return { first, last: `${monthKey}-${String(lastDate.getUTCDate()).padStart(2, '0')}` };
}

export interface HabitMonthRow {
  id: string;
  name: string;
  done: number;
  total: number;
}

export interface HabitMonthStats {
  goldenDays: number;
  /** done cells over possible cells, counted on the days that have happened */
  percent: number;
  /** days counted: from the first of the month up to today, or the whole month once it is over */
  days: number;
  rows: HabitMonthRow[];
}

/**
 * The month strip: how many golden days, how full the grid is, and each row's
 * own count. Only days that have already happened count towards the percentage,
 * so a fresh month does not open at 3%.
 */
export function monthStats(
  habits: Habit[],
  log: HabitLog,
  prayerLog: PrayerLog,
  monthKey: string,
  today: string,
): HabitMonthStats {
  const { first, last } = monthBounds(monthKey);
  const end = today < last ? today : last;
  const days = Math.max(0, daysBetweenKeys(first, end) + 1);
  const active = activeHabits(habits);
  let goldenDays = 0;
  let doneCells = 0;
  const rows: HabitMonthRow[] = [
    { id: PRAYERS_HABIT_ID, name: PRAYERS_HABIT_NAME, done: 0, total: days },
    ...active.map((h) => ({ id: h.id, name: h.name, done: 0, total: 0 })),
  ];
  for (let i = 0; i < days; i++) {
    const day = addDaysToKey(first, i);
    if (goldenDay(habits, log, prayerLog, day)) goldenDays++;
    if (prayersDone(prayerLog, day)) {
      doneCells++;
      rows[0].done++;
    }
    for (let r = 0; r < active.length; r++) {
      // a weekday the habit skips is not a cell it could have filled
      if (!dueOn(active[r], day)) continue;
      rows[r + 1].total++;
      if (markOf(log, day, active[r].id) === 'done') {
        doneCells++;
        rows[r + 1].done++;
      }
    }
  }
  const possible = rows.reduce((sum, row) => sum + row.total, 0);
  return {
    goldenDays,
    percent: possible ? Math.round((doneCells / possible) * 100) : 0,
    days,
    rows,
  };
}

/** Suggested starter habits, offered on the empty screen. */
export const STARTER_HABITS = ['قراءة قرآن', 'رياضة', 'صدقة'] as const;

/**
 * The month as the weeks it is made of, Saturday first.
 *
 * Every row is seven day keys; the days that belong to the neighbouring months
 * are included so the grid is square, and `inMonth` says which is which. The
 * week grid, the month map and the week tabs all read from here, so they can
 * never disagree about what week it is.
 */
export interface MonthWeek {
  /** the Saturday the week starts on */
  start: string;
  /** seven day keys, Saturday first */
  days: string[];
  /** which of those days fall inside the month */
  inMonth: boolean[];
}

export function monthWeeks(monthKey: string): MonthWeek[] {
  const { first, last } = monthBounds(monthKey);
  const weeks: MonthWeek[] = [];
  let start = weekStart(first);
  for (let guard = 0; guard < 6; guard++) {
    const days = weekDays(start);
    weeks.push({ start, days, inMonth: days.map((day) => day >= first && day <= last) });
    if (days[6] >= last) break;
    start = addDaysToKey(start, 7);
  }
  return weeks;
}

/** A short id that stays unique on this device without any server. */
export function newHabitId(existing: Habit[], seed = Date.now()): string {
  const taken = new Set(existing.map((h) => h.id));
  for (let n = 0; n < 1000; n++) {
    const id = `h${seed.toString(36)}${n.toString(36)}`;
    if (!taken.has(id)) return id;
  }
  return `h${seed.toString(36)}x`;
}
