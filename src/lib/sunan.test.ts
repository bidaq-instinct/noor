import { describe, expect, it } from 'vitest';
import { SUNAN, SUNAN_IDS, isSunnahDone, normaliseSunanLog, sunanProgress, toggleSunnah } from './sunan';

describe('سنن اليوم', () => {
  it('ticks and clears one item', () => {
    let log = toggleSunnah({}, '2026-12-26', 'siwak');
    expect(isSunnahDone(log, '2026-12-26', 'siwak')).toBe(true);
    log = toggleSunnah(log, '2026-12-26', 'witr');
    expect(sunanProgress(log, '2026-12-26')).toEqual({ done: 2, total: SUNAN.length });
    log = toggleSunnah(log, '2026-12-26', 'siwak');
    expect(isSunnahDone(log, '2026-12-26', 'siwak')).toBe(false);
    log = toggleSunnah(log, '2026-12-26', 'witr');
    expect(log['2026-12-26']).toBeUndefined();
  });

  it('ignores an unknown item or a bad day', () => {
    expect(toggleSunnah({}, '2026-12-26', 'nope')).toEqual({});
    expect(toggleSunnah({}, '26-12-2026', 'siwak')).toEqual({});
  });

  it('normalises a stored log', () => {
    const log = normaliseSunanLog({
      '2026-12-26': ['siwak', 'siwak', 'nope', 5],
      bad: ['siwak'],
      '2026-12-27': [],
    });
    expect(log).toEqual({ '2026-12-26': ['siwak'] });
    expect(normaliseSunanLog('nope')).toEqual({});
  });

  it('carries labels only: no hadith text, no grading', () => {
    for (const item of SUNAN) {
      expect(item.label.length).toBeGreaterThan(0);
      expect(item.hint === undefined || item.hint.length < 60).toBe(true);
    }
    expect(SUNAN_IDS.length).toBe(SUNAN.length);
  });
});
