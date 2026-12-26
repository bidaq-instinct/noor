/**
 * Habit reminders: one optional daily reminder per habit.
 *
 * The plan is computed locally (no network, no server) and handed to the phone's
 * own notification scheduler, the same way the prayer and dhikr reminders work.
 * Ids sit in their own band so a habit reminder can never cancel a prayer one.
 */
import { Capacitor } from '@capacitor/core';
import { addDaysToKey, dateKey } from './dayKey';
import { activeHabits, type Habit } from './habits';
import { toArabicDigits } from './format';
import { HABITS_DEST } from './notifDest';

/** How many days ahead are planned; opening the app replans the window. */
export const HABIT_REMINDER_DAYS = 30;
/** Id band for habit reminders, well clear of the prayer/dhikr ids. */
export const HABIT_REMINDER_ID_BASE = 500000;
export const HABIT_REMINDER_ID_LIMIT = 400000;
export const HABIT_CHANNEL = 'noor-habits-v1';

export interface HabitReminderTime {
  hour: number;
  minute: number;
}

/** Accepts anything a stored payload may hold; returns a real time or nothing. */
export function normaliseHabitReminder(value: unknown): HabitReminderTime | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const raw = value as Record<string, unknown>;
  const hour = raw.hour;
  const minute = raw.minute;
  if (typeof hour !== 'number' || typeof minute !== 'number') return undefined;
  if (!Number.isInteger(hour) || !Number.isInteger(minute)) return undefined;
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return undefined;
  return { hour, minute };
}

export interface PlannedHabitReminder {
  id: number;
  habitId: string;
  at: number;
  title: string;
  body: string;
}

/** The epoch ms of a habit reminder on one day. */
export function habitReminderAt(day: string, time: HabitReminderTime): number {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, time.hour, time.minute, 0, 0).getTime();
}

/**
 * Every habit reminder due in the coming `days`, soonest first. A habit with no
 * time, or an archived one, is skipped; a time already gone today is skipped too.
 */
export function planHabitReminders(habits: Habit[], now: Date, days = HABIT_REMINDER_DAYS): PlannedHabitReminder[] {
  const withTime = activeHabits(habits).filter((h) => h.reminder);
  if (!withTime.length) return [];
  const out: PlannedHabitReminder[] = [];
  const first = dateKey(now);
  let index = 0;
  for (let d = 0; d < days; d++) {
    const day = addDaysToKey(first, d);
    for (const habit of withTime) {
      const at = habitReminderAt(day, habit.reminder as HabitReminderTime);
      if (at <= now.getTime()) continue;
      out.push({
        id: HABIT_REMINDER_ID_BASE + index,
        habitId: habit.id,
        at,
        title: 'عادات النهارده',
        body: `${habit.name} لسه مستنياك — دوس تعلّمها`,
      });
      index++;
    }
  }
  return out.sort((a, b) => a.at - b.at).map((item, i) => ({ ...item, id: HABIT_REMINDER_ID_BASE + i }));
}

export type HabitReminderResult = 'unsupported' | 'ok' | 'error';

/**
 * Cancels the previous habit reminders and schedules the new plan. Turning the
 * switch off only cancels: nothing is left behind on the phone.
 */
export async function syncHabitReminders(
  habits: Habit[],
  enabled: boolean,
  now: Date = new Date(),
): Promise<HabitReminderResult> {
  if (!Capacitor.isNativePlatform()) return 'unsupported';
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    const pending = await LocalNotifications.getPending();
    const mine = pending.notifications
      .filter((n) => n.id >= HABIT_REMINDER_ID_BASE && n.id < HABIT_REMINDER_ID_BASE + HABIT_REMINDER_ID_LIMIT)
      .map((n) => ({ id: n.id }));
    if (mine.length) await LocalNotifications.cancel({ notifications: mine });
    if (!enabled) return 'ok';
    const plan = planHabitReminders(habits, now);
    if (!plan.length) return 'ok';
    await LocalNotifications.createChannel({
      id: HABIT_CHANNEL,
      name: 'تذكير العادات',
      description: 'تذكير يومي بالعادات اللي انت ظبطتها',
      importance: 3,
      visibility: 1,
    });
    await LocalNotifications.schedule({
      notifications: plan.map((item) => ({
        id: item.id,
        title: item.title,
        body: item.body,
        channelId: HABIT_CHANNEL,
        schedule: { at: new Date(item.at), allowWhileIdle: true },
        extra: HABITS_DEST,
      })),
    });
    return 'ok';
  } catch {
    return 'error';
  }
}

/** "٢١:٣٠" from a stored time, the way the rest of the app prints clocks. */
export function reminderLabel(time: HabitReminderTime): string {
  // LRI … PDI around the digits only: without it an RTL paragraph renders
  // «٠٦:٠٠» as «٠٠:٦٠» and the reader plans the wrong hour
  const digits = `${toArabicDigits(String(time.hour).padStart(2, '0'))}:${toArabicDigits(String(time.minute).padStart(2, '0'))}`;
  return `\u2066${digits}\u2069`;
}

/** "21:30" for an <input type="time"> value, which only speaks latin digits. */
export function reminderInputValue(time: HabitReminderTime): string {
  return `${String(time.hour).padStart(2, '0')}:${String(time.minute).padStart(2, '0')}`;
}

/** Parses an <input type="time"> value back into a stored time. */
export function parseReminderInput(value: string): HabitReminderTime | undefined {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return undefined;
  return normaliseHabitReminder({ hour: Number(match[1]), minute: Number(match[2]) });
}
