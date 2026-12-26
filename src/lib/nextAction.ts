/**
 * «الخطوة الجاية» — one useful action, computed from what the app already knows.
 *
 * Pure and deterministic: the same state and the same clock always give the same
 * answer, and nothing here reads the store, the DOM or the network. The caller
 * passes in what it has; the engine decides what, if anything, is worth
 * suggesting right now.
 *
 * Priority rules, in order (first match wins):
 *   1. A prayer whose window is open and that is not marked → mark it.
 *   2. Untouched adhkar inside the morning or the evening window → the adhkar.
 *   3. A khatma running with today's portion unfinished → the portion.
 *   4. A habit today that is neither done nor deliberately rested → that habit.
 *   5. Memorisation reviews due → the reviews.
 *   6. Nothing pending and the reader has been reading → carry on reading.
 *   7. A brand-new install with nothing at all → one habit to start with.
 *   8. Otherwise → no action. The app is allowed to say nothing.
 *
 * It never invents guilt: an unmarked prayer is only suggested while its window
 * is open, a missed one is never mentioned, and «no action» is a real answer.
 */
import { toArabicDigits } from './format';
import type { Habit, HabitLog } from './habits';
import { markOf } from './habits';
import type { PrayerKey } from '../types';
import type { PrayerLog } from './prayerLog';

/** the five tracked prayers; sunrise is not one of them */
export type TrackedPrayer = Exclude<PrayerKey, 'sunrise'>;

export interface NextActionPrayer {
  key: TrackedPrayer;
  name: string;
  at: Date;
}

export interface NextActionState {
  now: Date;
  /** today's prayers in order, sunrise excluded */
  prayers: NextActionPrayer[];
  prayerLog: PrayerLog;
  today: string;
  /** how many adhkar were counted today; 0 means untouched */
  adhkarCountedToday: number;
  habits: Habit[];
  habitLog: HabitLog;
  khatma: { read: number[]; targetDays: number; startedAt: string } | null;
  /** today's khatma portion: pages still to read, 0 when it is done */
  khatmaPagesLeft: number;
  /** reviews the memorisation plan says are due today */
  hifzDue: number;
  /** true once the reader has marked a position or opened a page */
  hasReading: boolean;
}

export type NextActionId = 'prayer' | 'adhkar' | 'khatma' | 'habit' | 'review' | 'read' | 'start' | 'none';

export interface NextAction {
  id: NextActionId;
  title: string;
  detail: string;
  /** where the card goes; absent when there is nothing to do */
  to?: string;
}

export const NO_ACTION: NextAction = { id: 'none', title: 'مفيش حاجة مستعجلة', detail: 'النهارده ماشي تمام' };

/** The prayer whose window is open now, or null between windows. */
export function openPrayer(state: Pick<NextActionState, 'now' | 'prayers'>): NextActionPrayer | null {
  let open: NextActionPrayer | null = null;
  for (const prayer of state.prayers) {
    if (prayer.at.getTime() <= state.now.getTime()) open = prayer;
  }
  return open;
}

/** Morning is Fajr to noon; evening is 4pm to 11pm. */
export function adhkarWindow(hour: number): 'morning' | 'evening' | null {
  if (hour >= 4 && hour < 12) return 'morning';
  if (hour >= 16 && hour < 23) return 'evening';
  return null;
}

const doneToday = (log: PrayerLog, day: string, key: TrackedPrayer) =>
  log[day]?.[key] === 'prayed' || log[day]?.[key] === 'missed';

export function getNextAction(state: NextActionState): NextAction {
  const hour = state.now.getHours();

  // 1. a prayer whose time has come and is not marked
  const prayer = openPrayer(state);
  if (prayer && !doneToday(state.prayerLog, state.today, prayer.key)) {
    return {
      id: 'prayer',
      title: `وقت ${prayer.name}`,
      detail: 'لسه ما علّمتش إنك صليتها',
      to: '/',
    };
  }

  // 2. adhkar, but only inside their window and only when untouched today
  const window = adhkarWindow(hour);
  if (window && state.adhkarCountedToday === 0) {
    return {
      id: 'adhkar',
      title: window === 'morning' ? 'أذكار الصباح' : 'أذكار المساء',
      detail: 'لسه ما بدأتش أذكار النهارده',
      to: '/adhkar',
    };
  }

  // 3. the khatma portion
  if (state.khatma && state.khatmaPagesLeft > 0) {
    return {
      id: 'khatma',
      title: 'ورد الختمة',
      detail: `فاضل ${toArabicDigits(state.khatmaPagesLeft)} صفحة النهارده`,
      to: '/khatma',
    };
  }

  // 4. a habit that is neither done nor rested today
  const pending = state.habits.filter(
    (habit) => !habit.archived && markOf(state.habitLog, state.today, habit.id) === undefined,
  );
  if (pending.length === 1) {
    return { id: 'habit', title: pending[0].name, detail: 'فاضلة النهارده', to: '/habits' };
  }
  if (pending.length > 1) {
    return {
      id: 'habit',
      title: `فاضل ${toArabicDigits(pending.length)} عادات`,
      detail: `أولها: ${pending[0].name}`,
      to: '/habits',
    };
  }

  // 5. memorisation reviews
  if (state.hifzDue > 0) {
    return { id: 'review', title: 'مراجعة الحفظ', detail: `عندك ${toArabicDigits(state.hifzDue)} مراجعة مستحقة`, to: '/hifz' };
  }

  // 6. nothing pending: carry on reading, if there is a place to carry on from
  if (state.hasReading) {
    return { id: 'read', title: 'كمّل قراءتك', detail: 'مفيش حاجة فاضلة النهارده', to: '/mushaf/1' };
  }

  // 7. a brand-new install
  if (!state.habits.length && !state.khatma && state.adhkarCountedToday === 0) {
    return { id: 'start', title: 'ابدأ بعادة واحدة', detail: 'اختار عادة صغيرة تبدأ بيها', to: '/habits' };
  }

  // 8. silence is a valid answer
  return NO_ACTION;
}
