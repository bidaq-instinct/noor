// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { DATA_DEFAULTS, useSettings } from './store';
import { migrateState } from '../lib/migrate';

beforeEach(() => {
  localStorage.clear();
  useSettings.setState({ tawba: { mood: {}, entries: [] }, sunan: {} });
});

describe('يومياتي in the store', () => {
  it('records a mood, adds and removes an entry, ticks a sunnah', () => {
    useSettings.getState().setMood('2026-12-26', 'grateful');
    expect(useSettings.getState().tawba.mood['2026-12-26']).toBe('grateful');

    useSettings.getState().addTawba('2026-12-26', 'niyyah', 'ناوي أصلي الفجر في وقتها');
    const entry = useSettings.getState().tawba.entries[0];
    expect(entry.text).toContain('الفجر');

    useSettings.getState().removeTawba(entry.id);
    expect(useSettings.getState().tawba.entries).toHaveLength(0);

    useSettings.getState().toggleSunnah('2026-12-26', 'siwak');
    expect(useSettings.getState().sunan['2026-12-26']).toEqual(['siwak']);
    useSettings.getState().toggleSunnah('2026-12-26', 'siwak');
    expect(useSettings.getState().sunan).toEqual({});
  });
});

describe('migrating to 13', () => {
  it('gives an older payload an empty journal and an empty checklist', () => {
    const out = migrateState(
      { habits: [{ id: 'a', name: 'قرآن', order: 1, createdAt: '2026-12-01' }] },
      12,
      DATA_DEFAULTS as unknown as Record<string, unknown>,
    );
    expect(out.tawba).toEqual({ mood: {}, entries: [] });
    expect(out.sunan).toEqual({});
    expect((out.habits as unknown[]).length).toBe(1);
  });

  it('keeps a valid journal from a new backup', () => {
    const out = migrateState(
      {
        tawba: { mood: { '2026-12-26': 'calm' }, entries: [{ id: 'a', day: '2026-12-26', at: 1, prompt: 'free', text: 'x' }] },
        sunan: { '2026-12-26': ['witr'] },
      },
      13,
      DATA_DEFAULTS as unknown as Record<string, unknown>,
    );
    expect((out.tawba as { entries: unknown[] }).entries).toHaveLength(1);
    expect(out.sunan).toEqual({ '2026-12-26': ['witr'] });
  });
});
