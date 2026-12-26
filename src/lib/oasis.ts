/**
 * الواحة — the garden that grows one plant per golden day.
 *
 * The whole garden is derived from the two logs the app already keeps: a day
 * that earned a golden day grows a plant, the plant's shape comes from the day
 * key so the same day always grows the same plant, and it matures with age.
 * Nothing is stored, nothing is fetched, and there is no image asset: the page
 * draws it as plain SVG.
 */
import { addDaysToKey, daysBetweenKeys } from './dayKey';
import { goldenDay, type Habit, type HabitLog } from './habits';
import type { PrayerLog } from './prayerLog';

/** How many plants the garden draws; older ones beyond this stay counted, not drawn. */
export const OASIS_MAX_PLANTS = 84;
/** How many plants fit on one row of the drawing. */
export const OASIS_ROW = 12;
/** Growth stages: 0 sprout, 1 young, 2 grown, 3 flowering. */
export const OASIS_STAGES = 4;

export interface Plant {
  day: string;
  /** 0..4, decides the colour */
  type: number;
  /** 0..3 */
  stage: number;
  row: number;
  col: number;
  /** 0..1, a stable sideways nudge so rows do not look printed */
  jitter: number;
}

/** A small stable hash of a day key: same day, same plant, on every device. */
export function dayHash(day: string): number {
  let hash = 2166136261;
  for (const char of day) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

export const plantType = (day: string): number => dayHash(day) % 5;

/** 0 on the day itself, 1 the next day, and so on. */
export const plantAge = (day: string, today: string): number => Math.max(0, daysBetweenKeys(day, today));

/** A plant is a sprout on its first day and flowers after three weeks. */
export function stageFor(age: number): number {
  if (age >= 21) return 3;
  if (age >= 10) return 2;
  if (age >= 3) return 1;
  return 0;
}

/**
 * Every golden day in the logs, newest last, capped to the newest `max` days so
 * the drawing stays light. The cap is on the drawing, never on the count.
 */
export function oasisPlants(
  habits: Habit[],
  log: HabitLog,
  prayerLog: PrayerLog,
  today: string,
  max = OASIS_MAX_PLANTS,
): Plant[] {
  const days = new Set<string>([...Object.keys(log), ...Object.keys(prayerLog)]);
  const golden = [...days].filter((day) => day <= today && goldenDay(habits, log, prayerLog, day)).sort();
  const shown = golden.slice(Math.max(0, golden.length - max));
  return shown.map((day, index) => ({
    day,
    type: plantType(day),
    stage: stageFor(plantAge(day, today)),
    row: Math.floor(index / OASIS_ROW),
    col: index % OASIS_ROW,
    jitter: (dayHash(day) % 100) / 100,
  }));
}

export interface OasisSummary {
  /** every golden day the logs hold */
  goldenDays: number;
  /** how many of them are drawn */
  drawn: number;
  /** plants that have reached the flowering stage */
  flowering: number;
  /** the whole garden's stage, for one line of copy: 0 empty .. 4 lush */
  stage: number;
}

export function oasisSummary(
  habits: Habit[],
  log: HabitLog,
  prayerLog: PrayerLog,
  today: string,
  max = OASIS_MAX_PLANTS,
): OasisSummary {
  const days = new Set<string>([...Object.keys(log), ...Object.keys(prayerLog)]);
  let goldenDays = 0;
  for (const day of days) {
    if (day <= today && goldenDay(habits, log, prayerLog, day)) goldenDays++;
  }
  const plants = oasisPlants(habits, log, prayerLog, today, max);
  const flowering = plants.filter((plant) => plant.stage === 3).length;
  const stage = goldenDays === 0 ? 0 : goldenDays < 3 ? 1 : goldenDays < 10 ? 2 : goldenDays < 30 ? 3 : 4;
  return { goldenDays, drawn: plants.length, flowering, stage };
}

/** One plain sentence about the garden, no religious text. */
export function oasisNote(summary: OasisSummary): string {
  if (summary.goldenDays === 0) return 'لسه الأرض فاضية — أول يوم ذهبي بيطلع أول نبته';
  if (summary.goldenDays === 1) return 'في نبته واحدة في الواحة — كمّل وهي كبر';
  return `${summary.goldenDays} يوم ذهبي = ${summary.goldenDays} نبته، منهم ${summary.flowering} مزهّر`;
}

/** The colour of one plant type: a stem and a bloom. */
export const PLANT_COLORS: { stem: string; bloom: string }[] = [
  { stem: '#2f7d5c', bloom: '#e9c46a' },
  { stem: '#3f7f4f', bloom: '#e76f51' },
  { stem: '#2c6e63', bloom: '#a8c686' },
  { stem: '#37694f', bloom: '#f2cc8f' },
  { stem: '#3b7a57', bloom: '#d8a7ca' },
];

/** A day label for the tooltip on a plant, "٢٦/١٢". */
export const plantLabel = (day: string): string =>
  `${Number(day.slice(8, 10))}/${Number(day.slice(5, 7))}`;

/** The day `index` golden days before today, used by tests and the empty state. */
export const dayBefore = (today: string, index: number): string => addDaysToKey(today, -index);
