import { describe, expect, it } from 'vitest';
import { WIDGET_HABIT_ROWS, habitWidgetPayload } from './habitWidget';
import { setHabitMark, type Habit, type HabitLog } from './habits';
import type { PrayerLog } from './prayerLog';

const habit = (id: string, order: number): Habit => ({ id, name: `عادة ${id}`, order, createdAt: '2026-12-01' });
const prayedAll = (day: string): PrayerLog => ({
  [day]: { fajr: 'prayed', dhuhr: 'prayed', asr: 'prayed', maghrib: 'prayed', isha: 'prayed' },
});

describe('the habit widget payload', () => {
  it('reports the golden day, the count and the streak', () => {
    let log: HabitLog = {};
    log = setHabitMark(log, '2026-12-26', 'a', 'done');
    const payload = habitWidgetPayload([habit('a', 1)], log, prayedAll('2026-12-26'), '2026-12-26');
    expect(payload.golden).toBe(true);
    expect(payload.done).toBe(1);
    expect(payload.total).toBe(2); // one habit plus the prayers row
    expect(payload.streak).toBe(1);
    expect(payload.items).toEqual([{ n: 'عادة a', d: true }]);
  });

  it('is not golden while a habit is missing', () => {
    const log: HabitLog = {};
    const payload = habitWidgetPayload([habit('a', 1)], log, prayedAll('2026-12-26'), '2026-12-26');
    expect(payload.golden).toBe(false);
    expect(payload.done).toBe(0);
    expect(payload.items[0].d).toBe(false);
  });

  it('keeps the widget to its rows', () => {
    const habits = Array.from({ length: WIDGET_HABIT_ROWS + 3 }, (_, i) => habit(`h${i}`, i + 1));
    const payload = habitWidgetPayload(habits, {}, {}, '2026-12-26');
    expect(payload.items).toHaveLength(WIDGET_HABIT_ROWS);
    expect(payload.total).toBe(habits.length + 1);
  });
});
