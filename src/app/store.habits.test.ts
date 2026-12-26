// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { DATA_DEFAULTS, useSettings } from './store';
import { migrateState } from '../lib/migrate';
import { todayKey } from './store';
import { addDaysToKey } from '../lib/dayKey';

beforeEach(() => {
  localStorage.clear();
  useSettings.setState({ habits: [], habitLog: {} });
});

describe('habit actions', () => {
  it('adds, renames and orders habits', () => {
    const s = useSettings.getState();
    s.addHabit('قرآن');
    s.addHabit('رياضة');
    let habits = useSettings.getState().habits;
    expect(habits.map((h) => h.name)).toEqual(['قرآن', 'رياضة']);
    expect(habits.map((h) => h.order)).toEqual([1, 2]);

    useSettings.getState().renameHabit(habits[0].id, 'ورد القرآن');
    habits = useSettings.getState().habits;
    expect(habits[0].name).toBe('ورد القرآن');

    useSettings.getState().moveHabit(habits[1].id, -1);
    expect(useSettings.getState().habits.map((h) => h.name)).toEqual(['رياضة', 'ورد القرآن']);
  });

  it('writes a whole starter plan in one go, with its reminder times', () => {
    useSettings.getState().applyHabitPlan([
      { name: 'ورد القرآن — صفحة', reminder: { hour: 5, minute: 30 } },
      { name: 'صدقة', reminder: { hour: 5, minute: 30 } },
    ]);
    const habits = useSettings.getState().habits;
    expect(habits.map((h) => h.name)).toEqual(['ورد القرآن — صفحة', 'صدقة']);
    expect(habits.map((h) => h.order)).toEqual([1, 2]);
    expect(habits[0].reminder).toEqual({ hour: 5, minute: 30 });
    expect(new Set(habits.map((h) => h.id)).size).toBe(2);
  });

  it('never doubles a habit the plan already added', () => {
    useSettings.getState().addHabit('صدقة');
    useSettings.getState().applyHabitPlan([{ name: 'صدقة' }, { name: 'رياضة خفيفة' }]);
    expect(useSettings.getState().habits.map((h) => h.name)).toEqual(['صدقة', 'رياضة خفيفة']);
  });

  it('leaves the reminder off when the plan has none, and drops junk entries', () => {
    useSettings.getState().applyHabitPlan([{ name: '  ' }, { name: 'نوم بدري' }]);
    const habits = useSettings.getState().habits;
    expect(habits.map((h) => h.name)).toEqual(['نوم بدري']);
    expect(habits[0].reminder).toBeUndefined();
  });

  it('ignores an empty name', () => {
    useSettings.getState().addHabit('   ');
    expect(useSettings.getState().habits).toHaveLength(0);
  });

  it('cycles a cell and drops the day once it is empty again', () => {
    useSettings.getState().addHabit('قرآن');
    const id = useSettings.getState().habits[0].id;
    const day = '2026-12-26';
    useSettings.getState().cycleHabit(day, id);
    expect(useSettings.getState().habitLog[day][id]).toBe('done');
    useSettings.getState().cycleHabit(day, id);
    expect(useSettings.getState().habitLog[day][id]).toBe('skipped');
    useSettings.getState().cycleHabit(day, id);
    expect(useSettings.getState().habitLog[day]).toBeUndefined();
  });

  it('removing a habit removes its marks everywhere', () => {
    useSettings.getState().addHabit('قرآن');
    useSettings.getState().addHabit('رياضة');
    const [first, second] = useSettings.getState().habits;
    useSettings.getState().cycleHabit('2026-12-25', first.id);
    useSettings.getState().cycleHabit('2026-12-26', first.id);
    useSettings.getState().cycleHabit('2026-12-26', second.id);
    useSettings.getState().removeHabit(first.id);
    expect(useSettings.getState().habits.map((h) => h.id)).toEqual([second.id]);
    expect(useSettings.getState().habitLog).toEqual({ '2026-12-26': { [second.id]: 'done' } });
  });
});

describe('migrating an older payload', () => {
  it('gives an older backup empty habits and keeps what it does hold', () => {
    const out = migrateState(
      { prayerLog: { '2026-12-25': { fajr: 'prayed' } }, favorites: ['x'] },
      9,
      DATA_DEFAULTS as unknown as Record<string, unknown>,
    );
    expect(out.habits).toEqual([]);
    expect(out.habitLog).toEqual({});
    expect(out.prayerLog).toEqual({ '2026-12-25': { fajr: 'prayed' } });
    expect(out.favorites).toEqual(['x']);
  });

  it('keeps valid habits from a new backup and drops junk', () => {
    const out = migrateState(
      {
        habits: [{ id: 'a', name: 'قرآن', order: 1, createdAt: '2026-12-01' }, { id: '' }],
        habitLog: { '2026-12-26': { a: 'done', b: 'weird' } },
      },
      10,
      DATA_DEFAULTS as unknown as Record<string, unknown>,
    );
    expect((out.habits as unknown[]).length).toBe(1);
    expect(out.habitLog).toEqual({ '2026-12-26': { a: 'done' } });
  });

  it('refuses to mark a day that has not come, in the store itself', () => {
    useSettings.getState().addHabit('قرآن');
    const id = useSettings.getState().habits[0].id;
    const tomorrow = addDaysToKey(todayKey(), 1);
    useSettings.getState().cycleHabit(tomorrow, id);
    expect(useSettings.getState().habitLog[tomorrow]).toBeUndefined();
    // and today still works
    useSettings.getState().cycleHabit(todayKey(), id);
    expect(useSettings.getState().habitLog[todayKey()][id]).toBe('done');
  });
});
