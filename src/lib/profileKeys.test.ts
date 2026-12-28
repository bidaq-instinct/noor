import { describe, expect, it } from 'vitest';
import { DATA_DEFAULTS } from '../app/store';
import { GLOBAL_KEYS, PERSONAL_KEYS } from './profiles';

/**
 * One test, one job: every stored field is either a person's or the phone's,
 * never both and never neither. A field left out of both lists is a field that
 * leaks from one person to the next on the next switch.
 */
describe('the stored fields, split between the person and the phone', () => {
  const stored = Object.keys(DATA_DEFAULTS);
  const personal = new Set<string>(PERSONAL_KEYS);
  const global = new Set<string>(GLOBAL_KEYS);

  it('covers every stored field', () => {
    const missing = stored.filter((key) => !personal.has(key) && !global.has(key));
    expect(missing).toEqual([]);
  });

  it('never lists one field twice', () => {
    expect([...PERSONAL_KEYS].filter((key) => global.has(key))).toEqual([]);
    expect(new Set(PERSONAL_KEYS).size).toBe(PERSONAL_KEYS.length);
    expect(new Set(GLOBAL_KEYS).size).toBe(GLOBAL_KEYS.length);
  });

  it('lists nothing the store does not store', () => {
    const unknown = [...PERSONAL_KEYS, ...GLOBAL_KEYS].filter((key) => !stored.includes(key));
    expect(unknown).toEqual([]);
  });

  it('keeps the day’s ledger and plan with the person, and the phone’s settings global', () => {
    for (const key of ['taskSeeds', 'taskLog', 'taskPlan', 'extrasOff', 'adhkarSets', 'adhkarProgress', 'custom', 'notes']) {
      expect(personal.has(key)).toBe(true);
    }
    for (const key of ['theme', 'city', 'notif', 'profiles', 'activeProfileId']) {
      expect(global.has(key)).toBe(true);
    }
  });
});
