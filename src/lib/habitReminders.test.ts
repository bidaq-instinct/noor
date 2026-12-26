import { describe, expect, it } from 'vitest';
import {
  HABIT_REMINDER_ID_BASE,
  habitReminderAt,
  normaliseHabitReminder,
  parseReminderInput,
  planHabitReminders,
  reminderInputValue,
  reminderLabel,
} from './habitReminders';
import type { Habit } from './habits';

const habit = (id: string, reminder?: { hour: number; minute: number }, archived = false): Habit => ({
  id,
  name: `عادة ${id}`,
  order: 1,
  createdAt: '2026-12-01',
  ...(reminder ? { reminder } : {}),
  ...(archived ? { archived: true } : {}),
});

const at = (iso: string) => new Date(iso);

describe('reminder times', () => {
  it('accepts a real time and rejects junk', () => {
    expect(normaliseHabitReminder({ hour: 21, minute: 30 })).toEqual({ hour: 21, minute: 30 });
    expect(normaliseHabitReminder({ hour: 24, minute: 0 })).toBeUndefined();
    expect(normaliseHabitReminder({ hour: 9.5, minute: 0 })).toBeUndefined();
    expect(normaliseHabitReminder({ hour: '9', minute: 0 })).toBeUndefined();
    expect(normaliseHabitReminder(null)).toBeUndefined();
  });

  it('round-trips through the time input', () => {
    expect(reminderInputValue({ hour: 7, minute: 5 })).toBe('07:05');
    expect(parseReminderInput('07:05')).toEqual({ hour: 7, minute: 5 });
    expect(parseReminderInput('')).toBeUndefined();
    expect(parseReminderInput('25:00')).toBeUndefined();
  });

  it('isolates the digits so an RTL paragraph cannot flip the time', () => {
    expect(reminderLabel({ hour: 6, minute: 0 })).toBe('\u2066٠٦:٠٠\u2069');
  });

  it('prints Arabic-Indic digits', () => {
    expect(reminderLabel({ hour: 21, minute: 5 })).toContain('٢١:٠٥');
  });

  it('puts the reminder on the right local moment', () => {
    const ms = habitReminderAt('2026-12-26', { hour: 21, minute: 30 });
    const d = new Date(ms);
    expect(d.getFullYear()).toBe(2026);
    expect(d.getMonth()).toBe(11);
    expect(d.getDate()).toBe(26);
    expect(d.getHours()).toBe(21);
    expect(d.getMinutes()).toBe(30);
  });
});

describe('planning', () => {
  it('skips habits with no time and archived habits', () => {
    const habits = [habit('a', { hour: 20, minute: 0 }), habit('b'), habit('c', { hour: 20, minute: 0 }, true)];
    const plan = planHabitReminders(habits, at('2026-12-26T10:00:00'), 3);
    expect(plan).toHaveLength(3); // one habit, three days
    expect(plan.every((p) => p.habitId === 'a')).toBe(true);
  });

  it('skips a time that has already gone today', () => {
    const habits = [habit('a', { hour: 8, minute: 0 })];
    const plan = planHabitReminders(habits, at('2026-12-26T10:00:00'), 2);
    expect(plan).toHaveLength(1);
    expect(new Date(plan[0].at).getDate()).toBe(27);
  });

  it('is soonest first with ids in the habit band', () => {
    const habits = [habit('a', { hour: 21, minute: 0 }), habit('b', { hour: 6, minute: 0 })];
    const plan = planHabitReminders(habits, at('2026-12-26T10:00:00'), 2);
    // the 6:00 one has already gone today: 21:00 today, then both tomorrow
    expect(plan.length).toBe(3);
    for (let i = 1; i < plan.length; i++) expect(plan[i].at).toBeGreaterThanOrEqual(plan[i - 1].at);
    expect(plan[0].id).toBe(HABIT_REMINDER_ID_BASE);
    expect(new Set(plan.map((p) => p.id)).size).toBe(plan.length);
  });

  it('names the habit in the body', () => {
    const plan = planHabitReminders([habit('a', { hour: 21, minute: 0 })], at('2026-12-26T10:00:00'), 1);
    expect(plan[0].body).toContain('عادة a');
  });
});
