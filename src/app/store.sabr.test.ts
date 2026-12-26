// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { DATA_DEFAULTS, useSettings } from './store';
import { migrateState } from '../lib/migrate';

beforeEach(() => {
  localStorage.clear();
  useSettings.setState({ sabrDays: [], habits: [], habitLog: {} });
});

describe('Sabr Day actions', () => {
  it('protects one day a month and clears it again', () => {
    useSettings.getState().protectSabrDay('2026-12-20');
    expect(useSettings.getState().sabrDays).toEqual(['2026-12-20']);
    useSettings.getState().protectSabrDay('2026-12-21');
    expect(useSettings.getState().sabrDays).toEqual(['2026-12-20']);
    useSettings.getState().clearSabrDay('2026-12-20');
    expect(useSettings.getState().sabrDays).toEqual([]);
  });
});

describe('migrating to 11', () => {
  it('gives an older payload an empty Sabr Day list and keeps the rest', () => {
    const out = migrateState(
      { habits: [{ id: 'a', name: 'قرآن', order: 1, createdAt: '2026-12-01' }] },
      10,
      DATA_DEFAULTS as unknown as Record<string, unknown>,
    );
    expect(out.sabrDays).toEqual([]);
    expect((out.habits as unknown[]).length).toBe(1);
  });

  it('keeps valid protected days from a new backup', () => {
    const out = migrateState(
      { sabrDays: ['2026-12-20', 'nope', '2026-12-20'] },
      11,
      DATA_DEFAULTS as unknown as Record<string, unknown>,
    );
    expect(out.sabrDays).toEqual(['2026-12-20']);
  });
});
