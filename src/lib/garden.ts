/**
 * الحديقة — the garden the golden days grow.
 *
 * The garden is green: plants, water, a path, a tree, and the mosque in its
 * middle. Nothing here is fetched and there is no image asset; the page draws
 * every part as plain SVG in Noor's own colours.
 *
 * Two things grow by themselves from the record the app already keeps:
 *   - the tree, and the mosque, from the number of golden days;
 *   - one small plant per golden day, from the habit and prayer logs.
 *
 * بذور (seeds) are a separate currency, not XP: they are earned from golden days
 * only, and they buy what the record cannot grow — structures and decorations.
 * The balance is never stored. It is earned minus spent, so it can never drift
 * away from the days that earned it, and it can never go below zero.
 */
import { goldenDay, type Habit, type HabitLog } from './habits';
import type { PrayerLog } from './prayerLog';

/** Seeds one golden day is worth. */
export const SEEDS_PER_GOLDEN_DAY = 3;

export interface GardenPurchase {
  /** the decoration's id from DECORATIONS */
  id: string;
  /** the day it was bought, for the "جديد" mark and nothing else */
  day: string;
}

/** What the garden keeps: only what was bought, never a balance. */
export interface GardenState {
  /** structure ids, in the order they were built */
  built: string[];
  /** decorations, in the order they were placed */
  decor: GardenPurchase[];
}

export const EMPTY_GARDEN: GardenState = { built: [], decor: [] };

/** A structure the «ابنِ» action raises, one at a time and in this order. */
export interface Structure {
  id: string;
  name: string;
  price: number;
  /** one line about what it adds to the garden */
  note: string;
}

export const STRUCTURES: Structure[] = [
  { id: 'path', name: 'ممشى', price: 6, note: 'طريق من الباب لحد المسجد' },
  { id: 'stream', name: 'ساقية', price: 12, note: 'ميّة جارية على جنب الحديقة' },
  { id: 'bench', name: 'مقعد', price: 18, note: 'مقعد تحت الشجرة' },
  { id: 'wall', name: 'سور', price: 30, note: 'سور طوب حوالين الحديقة' },
  { id: 'gate', name: 'بوابة', price: 45, note: 'بوابة خضرا على أول الممشى' },
];

export type DecorKind = 'palm' | 'tree' | 'bush' | 'flower' | 'lamp' | 'stone';

/** A decoration placed around the tree, priced in seeds. */
export interface Decoration {
  id: string;
  name: string;
  price: number;
  kind: DecorKind;
  /** how many of this one the garden can hold */
  max: number;
}

export const DECORATIONS: Decoration[] = [
  { id: 'palm', name: 'نخلة', price: 8, kind: 'palm', max: 2 },
  { id: 'lemon', name: 'شجرة ليمون', price: 10, kind: 'tree', max: 2 },
  { id: 'jasmine', name: 'ياسمين', price: 4, kind: 'bush', max: 3 },
  { id: 'roses', name: 'ورد', price: 3, kind: 'flower', max: 3 },
  { id: 'lamp', name: 'فانوس', price: 5, kind: 'lamp', max: 2 },
  { id: 'seat', name: 'حجر للجلوس', price: 6, kind: 'stone', max: 2 },
];

export const decorationById = (id: string): Decoration | undefined => DECORATIONS.find((d) => d.id === id);

/** Golden days the logs hold, counted once, never capped: the count is the record. */
/** Every golden day the record holds, up to and including `today`, oldest first. */
export function goldenDaysList(
  habits: Habit[],
  log: HabitLog,
  prayerLog: PrayerLog,
  today: string,
): string[] {
  const days = new Set<string>([...Object.keys(log), ...Object.keys(prayerLog)]);
  return [...days].filter((day) => day <= today && goldenDay(habits, log, prayerLog, day)).sort();
}

export function goldenDaysCount(
  habits: Habit[],
  log: HabitLog,
  prayerLog: PrayerLog,
  today: string,
): number {
  return goldenDaysList(habits, log, prayerLog, today).length;
}

/** Seeds the golden days have earned so far. */
export const seedsEarned = (goldenDays: number): number => Math.max(0, goldenDays) * SEEDS_PER_GOLDEN_DAY;

/** Seeds already spent, from the purchases themselves. */
export function seedsSpent(garden: GardenState): number {
  let spent = 0;
  for (const id of garden.built) {
    const structure = STRUCTURES.find((s) => s.id === id);
    if (structure) spent += structure.price;
  }
  for (const purchase of garden.decor) {
    const decoration = decorationById(purchase.id);
    if (decoration) spent += decoration.price;
  }
  return spent;
}

/**
 * The balance. It is derived, and clamped at zero: a payload that somehow
 * records more spending than the days paid for reads as empty, never as a debt.
 */
export function seedsBalance(goldenDays: number, garden: GardenState): number {
  return Math.max(0, seedsEarned(goldenDays) - seedsSpent(garden));
}

/** The next structure «ابنِ» raises, or null when the garden is complete. */
export function nextStructure(garden: GardenState): Structure | null {
  return STRUCTURES.find((s) => !garden.built.includes(s.id)) ?? null;
}

/** How many of one decoration the garden already holds. */
export const decorCount = (garden: GardenState, id: string): number =>
  garden.decor.filter((p) => p.id === id).length;

/** True when the decoration can still be placed and the seeds are there. */
export function canBuyDecor(garden: GardenState, balance: number, id: string): boolean {
  const decoration = decorationById(id);
  if (!decoration) return false;
  if (decorCount(garden, id) >= decoration.max) return false;
  return balance >= decoration.price;
}

export function canBuildNext(garden: GardenState, balance: number): boolean {
  const next = nextStructure(garden);
  return next ? balance >= next.price : false;
}

/**
 * The tree's stage, 0..5, from the golden days alone: it is the record that
 * grows it, not a purchase, so it can never be bought or lost.
 */
export function treeStage(goldenDays: number): number {
  if (goldenDays <= 0) return 0;
  if (goldenDays < 3) return 1;
  if (goldenDays < 7) return 2;
  if (goldenDays < 15) return 3;
  if (goldenDays < 30) return 4;
  return 5;
}

export const TREE_STAGE_NAMES = ['لسه مفيش شجرة', 'شتلة', 'شجرة صغيرة', 'شجرة', 'شجرة كبيرة', 'شجرة مزهّرة'];

export const treeStageName = (stage: number): string => TREE_STAGE_NAMES[Math.max(0, Math.min(5, stage))];

/**
 * The mosque's stage, 0..3. It is the garden's centrepiece and grows in place:
 * a place to pray first, then a mosque with palms, then one of clay with a dome
 * and a minaret. Like the tree, it comes from the days, never from seeds.
 */
export function mosqueStage(goldenDays: number): number {
  if (goldenDays < 3) return 0;
  if (goldenDays < 10) return 1;
  if (goldenDays < 25) return 2;
  return 3;
}

export const MOSQUE_STAGE_NAMES = ['لسه فاضي', 'مصلى', 'مسجد النخيل', 'مسجد الطين'];

export const mosqueStageName = (stage: number): string =>
  MOSQUE_STAGE_NAMES[Math.max(0, Math.min(3, stage))];

/** One line about the garden for the header. */
export function gardenNote(goldenDays: number, balance: number): string {
  if (goldenDays === 0) return 'أول يوم ذهبي بيطلع أول شتلة في الحديقة';
  const tree = treeStageName(treeStage(goldenDays));
  const mosque = mosqueStage(goldenDays);
  if (mosque === 0) return `${tree} — ولسه المسجد مستني ${3 - goldenDays} يوم ذهبي`;
  return `${tree} · ${mosqueStageName(mosque)} — و${balance} بذرة في إيدك`;
}

/** Where a decoration stands: a fixed slot per item, so the garden never jitters. */
export interface DecorSpot {
  x: number;
  y: number;
  scale: number;
}

/** Slots are fixed points on the drawing, handed out in the order bought. */
export const DECOR_SPOTS: DecorSpot[] = [
  { x: 292, y: 214, scale: 1 },
  { x: 62, y: 210, scale: 1 },
  { x: 250, y: 236, scale: 0.92 },
  { x: 104, y: 238, scale: 0.92 },
  { x: 312, y: 246, scale: 0.86 },
  { x: 46, y: 244, scale: 0.86 },
  { x: 274, y: 190, scale: 0.9 },
  { x: 78, y: 188, scale: 0.9 },
  { x: 220, y: 252, scale: 0.8 },
  { x: 138, y: 252, scale: 0.8 },
];

/** The decorations placed so far, with the spot each one stands on. */
export function placedDecor(garden: GardenState): { purchase: GardenPurchase; spot: DecorSpot }[] {
  return garden.decor.slice(0, DECOR_SPOTS.length).map((purchase, index) => ({
    purchase,
    spot: DECOR_SPOTS[index],
  }));
}

/**
 * Accepts anything a stored payload or an imported backup may hold. Only real
 * ids survive, in the order they were recorded, and no decoration can be placed
 * more times than the garden allows.
 */
export function normaliseGarden(value: unknown): GardenState {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return EMPTY_GARDEN;
  const raw = value as Record<string, unknown>;
  const built: string[] = [];
  if (Array.isArray(raw.built)) {
    for (const id of raw.built) {
      if (typeof id !== 'string') continue;
      if (!STRUCTURES.some((s) => s.id === id)) continue;
      if (built.includes(id)) continue;
      built.push(id);
    }
  }
  const decor: GardenPurchase[] = [];
  if (Array.isArray(raw.decor)) {
    for (const entry of raw.decor) {
      if (typeof entry !== 'object' || entry === null) continue;
      const { id, day } = entry as Record<string, unknown>;
      if (typeof id !== 'string') continue;
      const decoration = decorationById(id);
      if (!decoration) continue;
      if (decor.filter((p) => p.id === id).length >= decoration.max) continue;
      decor.push({ id, day: typeof day === 'string' ? day : '' });
    }
  }
  return { built, decor };
}
