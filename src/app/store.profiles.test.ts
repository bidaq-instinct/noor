// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { DATA_DEFAULTS, useSettings } from './store';
import { migrateState } from '../lib/migrate';
import { GLOBAL_KEYS, PERSONAL_KEYS } from '../lib/profiles';
import { EMPTY_TASK_SEEDS, seedsBalanceNow } from '../lib/taskSeeds';

beforeEach(() => {
  localStorage.clear();
  useSettings.setState({
    habits: [],
    habitLog: {},
    prayerLog: {},
    profiles: [{ id: 'p1', name: 'أنا' }],
    activeProfileId: 'p1',
    profileData: {},
  });
});

const habitsOf = () => useSettings.getState().habits.map((h) => h.name);

describe('family mode', () => {
  it('puts what is already stored on the first profile when an older install is opened', () => {
    const out = migrateState(
      {
        habits: [{ id: 'a', name: 'ورد القرآن', order: 1, createdAt: '2026-12-01' }],
        habitLog: { '2026-12-26': { a: 'done' } },
        prayerLog: { '2026-12-26': { fajr: 'prayed' } },
        theme: 'dark',
      },
      13,
      DATA_DEFAULTS as unknown as Record<string, unknown>,
    ) as Record<string, unknown>;

    expect(out.profiles).toEqual([{ id: 'p1', name: 'أنا' }]);
    expect(out.activeProfileId).toBe('p1');
    expect(out.profileData).toEqual({});
    // nothing moved: the person's data is still exactly where it was
    expect((out.habits as { name: string }[])[0].name).toBe('ورد القرآن');
    expect(out.habitLog).toEqual({ '2026-12-26': { a: 'done' } });
    expect(out.prayerLog).toEqual({ '2026-12-26': { fajr: 'prayed' } });
    expect(out.theme).toBe('dark');
  });

  it('never leaves the store without a profile, even from a broken payload', () => {
    const out = migrateState(
      { profiles: [], activeProfileId: 'ghost' },
      14,
      DATA_DEFAULTS as unknown as Record<string, unknown>,
    ) as Record<string, unknown>;
    expect((out.profiles as unknown[]).length).toBe(1);
    expect(out.activeProfileId).toBe('p1');
  });

  it('gives a new person an empty tracker and keeps the first one intact', () => {
    useSettings.getState().addHabit('ورد القرآن');
    useSettings.getState().cycleHabit('2026-12-26', useSettings.getState().habits[0].id);
    const firstId = useSettings.getState().activeProfileId;

    useSettings.getState().addProfile('ماما');

    const state = useSettings.getState();
    expect(state.profiles.map((p) => p.name)).toEqual(['أنا', 'ماما']);
    expect(state.activeProfileId).not.toBe(firstId);
    expect(state.habits).toEqual([]);
    expect(state.habitLog).toEqual({});
    // the first person's work is parked, not lost
    expect((state.profileData[firstId].habits as { name: string }[])[0].name).toBe('ورد القرآن');
    const parkedLog = state.profileData[firstId].habitLog as Record<string, Record<string, string>>;
    expect(Object.values(parkedLog['2026-12-26'])).toEqual(['done']);
  });

  it('switches back without mixing the two people', () => {
    useSettings.getState().addHabit('ورد القرآن');
    const firstId = useSettings.getState().activeProfileId;
    useSettings.getState().addProfile('ماما');
    useSettings.getState().addHabit('رياضة');

    useSettings.getState().switchProfile(firstId);
    expect(habitsOf()).toEqual(['ورد القرآن']);

    const secondId = useSettings.getState().profiles[1].id;
    useSettings.getState().switchProfile(secondId);
    expect(habitsOf()).toEqual(['رياضة']);

    // the active person is never also parked in profileData
    const state = useSettings.getState();
    expect(state.profileData[secondId]).toBeUndefined();
    expect(state.profileData[firstId]).toBeDefined();
  });

  it('renames a person and refuses to remove the last one', () => {
    const firstId = useSettings.getState().activeProfileId;
    useSettings.getState().renameProfile(firstId, 'بابا');
    expect(useSettings.getState().profiles[0].name).toBe('بابا');
    useSettings.getState().removeProfile(firstId);
    expect(useSettings.getState().profiles).toHaveLength(1);
  });

  it('removing the active person hands the phone to the next one with their own data', () => {
    useSettings.getState().addHabit('ورد القرآن');
    const firstId = useSettings.getState().activeProfileId;
    useSettings.getState().addProfile('ماما');
    useSettings.getState().addHabit('رياضة');
    const secondId = useSettings.getState().activeProfileId;

    useSettings.getState().removeProfile(secondId);

    const state = useSettings.getState();
    expect(state.profiles.map((p) => p.name)).toEqual(['أنا']);
    expect(state.activeProfileId).toBe(firstId);
    expect(habitsOf()).toEqual(['ورد القرآن']);
    expect(state.profileData[secondId]).toBeUndefined();
  });

  it('does not switch to a profile that is not there', () => {
    useSettings.getState().switchProfile('ghost');
    expect(useSettings.getState().activeProfileId).toBe('p1');
  });

  it('files every stored field under one person or the phone, never both and never neither', () => {
    const stored = Object.keys(DATA_DEFAULTS);
    const personal = new Set<string>(PERSONAL_KEYS);
    const global = new Set<string>(GLOBAL_KEYS);
    // a field in neither list stays flat across a switch, so the person
    // arriving inherits it and the person leaving loses it
    expect(stored.filter((key) => !personal.has(key) && !global.has(key))).toEqual([]);
    expect(stored.filter((key) => personal.has(key) && global.has(key))).toEqual([]);
    // and a list entry that no longer exists is a stale promise
    expect([...personal].filter((key) => !stored.includes(key))).toEqual([]);
    expect([...global].filter((key) => !stored.includes(key))).toEqual([]);
  });

  it('starts a new person with an empty seed ledger, and cannot spend the first one’s seeds', () => {
    useSettings.setState({
      garden: { built: [], decor: [] },
      taskSeeds: { openingEarned: 27, paid: {}, bonus: [] },
      taskLog: {},
    });
    const firstId = useSettings.getState().activeProfileId;
    expect(seedsBalanceNow(useSettings.getState().taskSeeds, useSettings.getState().garden)).toBe(27);

    useSettings.getState().addProfile('ماما');

    const second = useSettings.getState();
    expect(second.taskSeeds).toEqual(EMPTY_TASK_SEEDS);
    expect(second.garden).toEqual({ built: [], decor: [] });
    expect(second.taskLog).toEqual({});
    // nothing to spend: the ledger it inherited before this fix would have
    // bought the first person's seeds into the second person's garden
    useSettings.getState().buildNext();
    expect(useSettings.getState().garden.built).toEqual([]);

    useSettings.getState().switchProfile(firstId);
    const back = useSettings.getState();
    expect(back.taskSeeds.openingEarned).toBe(27);
    expect(seedsBalanceNow(back.taskSeeds, back.garden)).toBe(27);
  });

  it('keeps the adhkar sets and the day’s tasks with the person who did them', () => {
    useSettings.setState({
      adhkarSets: ['الصباح والمساء'],
      taskLog: { '2026-12-27': ['prayers'] },
    });
    const firstId = useSettings.getState().activeProfileId;

    useSettings.getState().addProfile('ماما');
    expect(useSettings.getState().adhkarSets).toEqual([]);
    expect(useSettings.getState().taskLog).toEqual({});

    useSettings.getState().switchProfile(firstId);
    expect(useSettings.getState().adhkarSets).toEqual(['الصباح والمساء']);
    expect(useSettings.getState().taskLog['2026-12-27']).toEqual(['prayers']);
  });

  it('fills a parked person from before the seed ledger with a blank person’s fields', () => {
    const out = migrateState(
      {
        profiles: [{ id: 'p1', name: 'أنا' }, { id: 'p2', name: 'ماما' }],
        activeProfileId: 'p1',
        profileData: { p2: { habits: [{ id: 'a', name: 'رياضة', order: 1, createdAt: '2026-12-01' }] } },
        taskSeeds: { openingEarned: 9, paid: {}, bonus: [] },
      },
      18,
      DATA_DEFAULTS as unknown as Record<string, unknown>,
    ) as Record<string, unknown>;

    const parked = (out.profileData as Record<string, Record<string, unknown>>).p2;
    expect(parked.taskSeeds).toEqual(EMPTY_TASK_SEEDS);
    expect(parked.taskLog).toEqual({});
    expect(parked.adhkarSets).toEqual([]);
    expect(parked.custom).toEqual([]);
    // and nothing the person already had is touched
    expect((parked.habits as { name: string }[])[0].name).toBe('رياضة');
  });
});
