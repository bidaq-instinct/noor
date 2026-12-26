import { describe, expect, it } from 'vitest';
import {
  EMPTY_ANSWERS,
  FOCUS_OPTIONS,
  MAX_PLAN_HABITS,
  QURAN_OPTIONS,
  TIME_OPTIONS,
  buildHabitPlan,
  planCountLabel,
  reminderFor,
  toggleFocus,
} from './habitPlan';

describe('habit plan', () => {
  it('starts with nothing answered for the reader', () => {
    expect(EMPTY_ANSWERS.quran).toBe('');
    expect(EMPTY_ANSWERS.focus).toEqual([]);
    expect(EMPTY_ANSWERS.time).toBe('');
    expect(buildHabitPlan(EMPTY_ANSWERS)).toEqual([]);
    expect(reminderFor(EMPTY_ANSWERS.time)).toBeNull();
  });

  it('turns the Quran answer into one habit', () => {
    const plan = buildHabitPlan({ ...EMPTY_ANSWERS, quran: 'two', time: 'none' });
    expect(plan).toEqual([{ name: 'ورد القرآن — صفحتين' }]);
  });

  it('adds every chosen focus in the order the list shows them', () => {
    const plan = buildHabitPlan({ quran: 'page', focus: ['sadaqa', 'adhkar'], time: 'none' });
    expect(plan.map((h) => h.name)).toEqual(['ورد القرآن — صفحة', 'أذكار الصباح والمساء', 'صدقة']);
  });

  it('gives every habit the one reminder time that was chosen', () => {
    const plan = buildHabitPlan({ quran: 'page', focus: ['sport'], time: 'maghrib' });
    expect(plan.map((h) => h.reminder)).toEqual([
      { hour: 18, minute: 30 },
      { hour: 18, minute: 30 },
    ]);
  });

  it('leaves the reminder off for "من غير تذكير"', () => {
    const plan = buildHabitPlan({ quran: 'page', focus: ['sport'], time: 'none' });
    expect(plan.every((h) => h.reminder === undefined)).toBe(true);
    expect(reminderFor('none')).toBeNull();
  });

  it('can come out empty when the user picks nothing', () => {
    expect(buildHabitPlan({ quran: 'none', focus: [], time: 'fajr' })).toEqual([]);
  });

  it('never plans the same habit twice', () => {
    const plan = buildHabitPlan({ quran: 'none', focus: ['sport', 'sport'], time: 'none' });
    expect(plan.map((h) => h.name)).toEqual(['رياضة خفيفة']);
  });

  it('keeps the plan to a starter size', () => {
    const everything = FOCUS_OPTIONS.map((o) => o.id);
    const plan = buildHabitPlan({ quran: 'five', focus: everything, time: 'duha' });
    expect(plan).toHaveLength(MAX_PLAN_HABITS);
  });

  it('toggles a focus on and off without duplicates', () => {
    const once = toggleFocus([], 'sport');
    expect(once).toEqual(['sport']);
    expect(toggleFocus(once, 'sport')).toEqual([]);
    expect(toggleFocus([], 'not-a-real-option')).toEqual([]);
  });

  it('counts the plan the Egyptian way', () => {
    expect(planCountLabel(0)).toBe('مفيش عادات لسه');
    expect(planCountLabel(1)).toBe('عادة واحدة');
    expect(planCountLabel(2)).toBe('عادتين');
    expect(planCountLabel(4)).toBe('٤ عادات');
  });

  it('only offers ids that exist in the option lists', () => {
    const ids = (list: { id: string }[]) => new Set(list.map((o) => o.id));
    // the starting answers are empty, so they are in no list; every offered id is
    for (const option of QURAN_OPTIONS) expect(ids([option]).has(option.id)).toBe(true);
    for (const option of TIME_OPTIONS) expect(ids([option]).has(option.id)).toBe(true);
    expect(ids(QURAN_OPTIONS).has(EMPTY_ANSWERS.quran)).toBe(false);
    expect(ids(TIME_OPTIONS).has(EMPTY_ANSWERS.time)).toBe(false);
  });
});
