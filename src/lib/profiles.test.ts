import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PROFILE_NAME,
  MAX_PROFILE_NAME,
  MAX_PROFILES,
  PERSONAL_KEYS,
  cleanProfileName,
  emptyPersonal,
  firstProfile,
  newProfileId,
  normaliseProfileData,
  normaliseProfiles,
  snapshotPersonal,
} from './profiles';

describe('profiles', () => {
  it('starts with one profile called أنا', () => {
    const profile = firstProfile();
    expect(profile.id).toBe('p1');
    expect(profile.name).toBe(DEFAULT_PROFILE_NAME);
  });

  it('cleans a name and never lets it be empty or long', () => {
    expect(cleanProfileName('  ماما  ')).toBe('ماما');
    expect(cleanProfileName('   ')).toBe(DEFAULT_PROFILE_NAME);
    expect(cleanProfileName(42 as unknown as string)).toBe(DEFAULT_PROFILE_NAME);
    expect(cleanProfileName('ا'.repeat(60)).length).toBe(MAX_PROFILE_NAME);
  });

  it('keeps valid stored profiles and drops junk', () => {
    const out = normaliseProfiles([
      { id: 'p1', name: 'أنا' },
      { id: 'p1', name: 'مكرر' },
      { id: '', name: 'بلا هوية' },
      'خربان',
      { id: 'p2', name: 'ماما' },
    ]);
    expect(out).toEqual([
      { id: 'p1', name: 'أنا' },
      { id: 'p2', name: 'ماما' },
    ]);
  });

  it('never normalises more profiles than the phone allows', () => {
    const many = Array.from({ length: MAX_PROFILES + 4 }, (_, i) => ({ id: `p${i}`, name: `فرد ${i}` }));
    expect(normaliseProfiles(many)).toHaveLength(MAX_PROFILES);
  });

  it('takes exactly the personal fields as a snapshot', () => {
    const state = { habits: [1], theme: 'dark', prayerLog: { d: 1 }, city: { name: 'x' } };
    const snapshot = snapshotPersonal(state);
    expect(Object.keys(snapshot).sort()).toEqual([...PERSONAL_KEYS].sort());
    expect(snapshot.habits).toEqual([1]);
    expect('theme' in snapshot).toBe(false);
  });

  it('drops snapshots for profiles that do not exist, and non-personal junk', () => {
    const profiles = [{ id: 'p1', name: 'أنا' }];
    const out = normaliseProfileData(
      { p1: { habits: [], theme: 'dark' }, ghost: { habits: [] }, p2: 'خربان' },
      profiles,
    );
    expect(out).toEqual({ p1: { habits: [] } });
  });

  it('gives a new person empty data, never a reference to the defaults', () => {
    const defaults = { habits: [], habitLog: {}, theme: 'dark' };
    const empty = emptyPersonal(defaults);
    expect(empty.habits).toEqual([]);
    expect('theme' in empty).toBe(false);
    (empty.habits as unknown[]).push('x');
    expect(defaults.habits).toEqual([]);
  });

  it('makes ids that do not collide', () => {
    const existing = [{ id: newProfileId([], 5), name: 'أ' }];
    expect(newProfileId(existing, 5)).not.toBe(existing[0].id);
  });
});
