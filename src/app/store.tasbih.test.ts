// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DATA_DEFAULTS, todayKey, useSettings } from './store';
import { migrateState } from '../lib/migrate';

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
  process.env.TZ = 'Africa/Cairo';
  useSettings.setState({ tasbih: { count: 0, total: 0, target: 33, day: todayKey(), history: {} } });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('the bead history', () => {
  it('adds a bead to the day and keeps the total', () => {
    vi.setSystemTime(new Date('2026-12-26T10:00:00Z'));
    useSettings.getState().countTasbih();
    useSettings.getState().countTasbih();
    expect(useSettings.getState().tasbih.history['2026-12-26']).toBe(2);
    expect(useSettings.getState().tasbih.total).toBe(2);
  });

  it('starts a fresh day without losing yesterday', () => {
    vi.setSystemTime(new Date('2026-12-26T10:00:00Z'));
    useSettings.getState().countTasbih();
    vi.setSystemTime(new Date('2026-12-27T10:00:00Z'));
    useSettings.getState().countTasbih();
    expect(useSettings.getState().tasbih.history).toEqual({ '2026-12-26': 1, '2026-12-27': 1 });
    expect(useSettings.getState().tasbih.count).toBe(1);
  });
});

describe('migrating to 13', () => {
  it('gives an older tasbih payload an empty history and keeps the counters', () => {
    const out = migrateState(
      { tasbih: { count: 7, total: 70, target: 99, day: '2026-12-26' } },
      12,
      DATA_DEFAULTS as unknown as Record<string, unknown>,
    );
    const tasbih = out.tasbih as Record<string, unknown>;
    expect(tasbih.history).toEqual({});
    expect(tasbih.total).toBe(70);
    expect(tasbih.target).toBe(99);
  });

  it('keeps a valid history from a new backup and drops junk', () => {
    const out = migrateState(
      { tasbih: { count: 1, total: 1, target: 33, day: '2026-12-26', history: { '2026-12-26': 4, bad: 2 } } },
      13,
      DATA_DEFAULTS as unknown as Record<string, unknown>,
    );
    expect((out.tasbih as Record<string, unknown>).history).toEqual({ '2026-12-26': 4 });
  });
});
