/**
 * The home-screen habit widget, app side.
 *
 * The app works out today's golden day, the streak and the first few habits and
 * hands them to the same small native plugin the prayer widget uses. The widget
 * only draws them; with no network it still shows the last thing the app knew,
 * and a tap opens the app on the habits screen.
 */
import { Capacitor } from '@capacitor/core';
import { NoorWidget } from './prayerWidget';
import { dueHabits, goldenDay, goldenStreak, markOf, type Habit, type HabitLog } from './habits';
import type { PrayerLog } from './prayerLog';

export interface WidgetHabitItem {
  /** the habit name, as the user wrote it */
  n: string;
  /** done today */
  d: boolean;
}

export interface WidgetHabitPayload {
  golden: boolean;
  /** habits done today */
  done: number;
  /** habits plus the prayers row */
  total: number;
  /** consecutive golden days */
  streak: number;
  items: WidgetHabitItem[];
}

/** The widget has room for a handful of rows; the rest wait in the app. */
export const WIDGET_HABIT_ROWS = 5;

/** Pure: exactly what the widget draws. */
export function habitWidgetPayload(
  habits: Habit[],
  log: HabitLog,
  prayerLog: PrayerLog,
  today: string,
): WidgetHabitPayload {
  // only today's habits: a weekday a habit skips should not sit in the widget
  const due = dueHabits(habits, today);
  return {
    golden: goldenDay(habits, log, prayerLog, today),
    done: due.filter((h) => markOf(log, today, h.id) === 'done').length,
    total: due.length + 1,
    streak: goldenStreak(habits, log, prayerLog, today),
    items: due.slice(0, WIDGET_HABIT_ROWS).map((h) => ({ n: h.name, d: markOf(log, today, h.id) === 'done' })),
  };
}

export const habitWidgetSupported = (): boolean => Capacitor.getPlatform() === 'android';

/** Hands today's habits to the widget. Says what happened instead of pretending. */
export async function pushHabitWidget(
  habits: Habit[],
  log: HabitLog,
  prayerLog: PrayerLog,
  today: string,
): Promise<'updated' | 'unsupported' | 'error'> {
  if (!habitWidgetSupported()) return 'unsupported';
  try {
    await NoorWidget.updateHabits({ payload: JSON.stringify(habitWidgetPayload(habits, log, prayerLog, today)) });
    return 'updated';
  } catch {
    return 'error';
  }
}
