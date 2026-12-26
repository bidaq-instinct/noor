/**
 * The first-run questionnaire and the starter plan it builds.
 *
 * Three questions — how much Quran, what else to build, when to be reminded —
 * turn into a handful of habits the habits page can check off from the first
 * day. Nothing here touches the network, the store or the DOM: it is a pure
 * mapping from answers to habit names and reminder times, so it can be tested
 * on its own.
 *
 * Every answer has a "nothing" option: the questionnaire never forces a habit
 * on anyone, and the whole step can be skipped like the rest of the first run.
 */
import { toArabicDigits } from './format';
import type { HabitReminderTime } from './habitReminders';

export interface PlanHabit {
  name: string;
  reminder?: HabitReminderTime;
}

export interface PlanAnswers {
  /** id from QURAN_OPTIONS */
  quran: string;
  /** ids from FOCUS_OPTIONS, in the order they are listed there */
  focus: string[];
  /** id from TIME_OPTIONS */
  time: string;
}

export interface PlanOption {
  id: string;
  label: string;
}

/** The Quran amount, as a habit name. `habit: null` means "not now". */
export const QURAN_OPTIONS: (PlanOption & { habit: string | null })[] = [
  { id: 'page', label: 'صفحة في اليوم', habit: 'ورد القرآن — صفحة' },
  { id: 'two', label: 'صفحتين', habit: 'ورد القرآن — صفحتين' },
  { id: 'five', label: 'خمس صفحات', habit: 'ورد القرآن — خمس صفحات' },
  { id: 'listen', label: 'أسمع ورد', habit: 'سماع ورد القرآن' },
  { id: 'none', label: 'مش دلوقتي', habit: null },
];

/** What else to build. Each label is the habit name as well. */
export const FOCUS_OPTIONS: (PlanOption & { habit: string })[] = [
  { id: 'adhkar', label: 'أذكار الصباح والمساء', habit: 'أذكار الصباح والمساء' },
  { id: 'sport', label: 'رياضة خفيفة', habit: 'رياضة خفيفة' },
  { id: 'sadaqa', label: 'صدقة', habit: 'صدقة' },
  { id: 'fast', label: 'صيام الاثنين والخميس', habit: 'صيام الاثنين والخميس' },
  { id: 'sleep', label: 'نوم بدري', habit: 'نوم بدري' },
  { id: 'hifz', label: 'مراجعة الحفظ', habit: 'مراجعة الحفظ' },
];

/** One reminder time for the whole plan, the way a starter plan is set up. */
export const TIME_OPTIONS: (PlanOption & { reminder: HabitReminderTime | null })[] = [
  { id: 'fajr', label: 'بعد الفجر', reminder: { hour: 5, minute: 30 } },
  { id: 'duha', label: 'الضحى', reminder: { hour: 9, minute: 0 } },
  { id: 'maghrib', label: 'بعد المغرب', reminder: { hour: 18, minute: 30 } },
  { id: 'isha', label: 'بعد العشاء', reminder: { hour: 21, minute: 30 } },
  { id: 'none', label: 'من غير تذكير', reminder: null },
];

/** The plan stays small enough to be a starter plan, not a second job. */
export const MAX_PLAN_HABITS = 5;

/**
 * Nothing is answered for the reader: the plan starts empty and stays empty
 * until they choose. A pre-ticked "صفحة في اليوم / بعد الفجر" looked like a
 * decision they had already made (audit N-39), and it created a habit with a
 * reminder time nobody asked for.
 */
export const EMPTY_ANSWERS: PlanAnswers = { quran: '', focus: [], time: '' };

/** Adds or removes one focus id, keeping the answer list free of duplicates. */
export function toggleFocus(focus: string[], id: string): string[] {
  if (focus.includes(id)) return focus.filter((f) => f !== id);
  if (!FOCUS_OPTIONS.some((o) => o.id === id)) return focus;
  return [...focus, id];
}

/** The reminder time the chosen answer means, or null for "no reminder". */
export function reminderFor(time: string): HabitReminderTime | null {
  return TIME_OPTIONS.find((o) => o.id === time)?.reminder ?? null;
}

/**
 * The habits the answers add up to: the Quran habit first, then every chosen
 * focus in the order the list shows them, all sharing the one reminder time.
 * At most MAX_PLAN_HABITS, and never the same habit twice.
 */
export function buildHabitPlan(answers: PlanAnswers): PlanHabit[] {
  const reminder = reminderFor(answers.time);
  const out: PlanHabit[] = [];
  const seen = new Set<string>();
  const push = (name: string) => {
    if (out.length >= MAX_PLAN_HABITS || seen.has(name)) return;
    seen.add(name);
    out.push(reminder ? { name, reminder } : { name });
  };

  const quran = QURAN_OPTIONS.find((o) => o.id === answers.quran);
  if (quran?.habit) push(quran.habit);
  for (const option of FOCUS_OPTIONS) {
    if (answers.focus.includes(option.id)) push(option.habit);
  }
  return out;
}

/** "عادة واحدة" / "عادتين" / "٤ عادات" — the count in the preview heading. */
export function planCountLabel(count: number): string {
  if (count === 0) return 'مفيش عادات لسه';
  if (count === 1) return 'عادة واحدة';
  if (count === 2) return 'عادتين';
  return `${toArabicDigits(count)} عادات`;
}
