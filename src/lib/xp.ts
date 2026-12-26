/**
 * XP and levels, derived — never stored.
 *
 * Everything here is recomputed from the two logs the app already keeps, so a
 * level can never drift away from the record that earned it, and a restored
 * backup brings its level with it.
 */
import { TRACKED_PRAYERS, dayCounts, type PrayerLog } from './prayerLog';
import { activeHabits, goldenDay, markOf, type Habit, type HabitLog } from './habits';

export const XP_PER_HABIT = 10;
export const XP_PER_PRAYER = 5;
export const XP_PER_GOLDEN_DAY = 25;

/** Total XP needed to reach a level: 0, 150, 450, 900, 1500, ... */
export function xpForLevel(level: number): number {
  if (level <= 1) return 0;
  return (150 * (level - 1) * level) / 2;
}

export interface LevelInfo {
  level: number;
  /** XP earned inside the current level */
  intoLevel: number;
  /** XP the current level spans */
  levelSpan: number;
  /** total XP at which the next level starts */
  nextAt: number;
}

export function levelFor(xp: number): LevelInfo {
  let level = 1;
  while (level < 99 && xp >= xpForLevel(level + 1)) level++;
  const start = xpForLevel(level);
  const nextAt = xpForLevel(level + 1);
  return { level, intoLevel: xp - start, levelSpan: nextAt - start, nextAt };
}

export interface XpSummary extends LevelInfo {
  xp: number;
  habitsDone: number;
  prayersPrayed: number;
  goldenDays: number;
  /** 0..1, for the progress bar */
  progress: number;
}

/**
 * Totals over every day the logs hold. A protected (Sabr) day earns nothing and
 * costs nothing: it is not a done habit and not a prayed prayer.
 */
export function xpSummary(habits: Habit[], log: HabitLog, prayerLog: PrayerLog): XpSummary {
  const active = activeHabits(habits);
  let habitsDone = 0;
  let prayersPrayed = 0;
  let goldenDays = 0;
  for (const [day, marks] of Object.entries(log)) {
    for (const habit of active) {
      if (marks[habit.id] === 'done') habitsDone++;
    }
    if (goldenDay(habits, log, prayerLog, day)) goldenDays++;
  }
  // prayers are counted from the prayer log, including days with no habit marks
  for (const day of Object.keys(prayerLog)) {
    const counts = dayCounts(prayerLog, day);
    prayersPrayed += Math.min(counts.prayed, TRACKED_PRAYERS.length);
  }
  // a habit marked done on a day the prayer log has no entry still counted above;
  // make sure the mark loop and the prayer loop never overlap
  const xp = habitsDone * XP_PER_HABIT + prayersPrayed * XP_PER_PRAYER + goldenDays * XP_PER_GOLDEN_DAY;
  const info = levelFor(xp);
  return {
    xp,
    habitsDone,
    prayersPrayed,
    goldenDays,
    ...info,
    progress: info.levelSpan ? Math.min(1, info.intoLevel / info.levelSpan) : 0,
  };
}

/** Today's share of XP, for a small "+N" on the home screen later. */
export function xpForDay(habits: Habit[], log: HabitLog, prayerLog: PrayerLog, day: string): number {
  const habitsDone = activeHabits(habits).filter((h) => markOf(log, day, h.id) === 'done').length;
  const prayers = dayCounts(prayerLog, day).prayed;
  const golden = goldenDay(habits, log, prayerLog, day) ? 1 : 0;
  return habitsDone * XP_PER_HABIT + prayers * XP_PER_PRAYER + golden * XP_PER_GOLDEN_DAY;
}
