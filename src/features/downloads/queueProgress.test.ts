import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../lib/audioCache', () => ({
  cacheAudio: vi.fn(),
  cachedCount: vi.fn().mockResolvedValue(0),
  deleteAudio: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('../../lib/retry', () => ({
  withRetry: async (fn: () => Promise<unknown>) => fn(),
}));
vi.mock('../quran/useQuran', () => ({
  loadQuran: () => Promise.resolve({ surahs: [] }),
}));

import { coalesce, PROGRESS_MS } from './queue';

afterEach(() => {
  vi.useRealTimers();
});

describe('download progress is coalesced (audit 16.3)', () => {
  it('turns a burst of ticks into one update that carries the newest count', () => {
    vi.useFakeTimers();
    const seen: number[] = [];
    const p = coalesce<number>((v) => seen.push(v));
    for (let i = 1; i <= 20; i++) p.push(i);
    // the first tick of a run is shown at once, the rest wait for the window
    expect(seen).toEqual([1]);
    vi.advanceTimersByTime(PROGRESS_MS);
    expect(seen).toEqual([1, 20]);
  });

  it('never drops the last tick: the newest count is what lands', () => {
    vi.useFakeTimers();
    const seen: number[] = [];
    const p = coalesce<number>((v) => seen.push(v), 250);
    p.push(1);
    p.push(7);
    vi.advanceTimersByTime(249);
    expect(seen).toEqual([1]);
    p.push(9);
    vi.advanceTimersByTime(1);
    expect(seen).toEqual([1, 9]);
    // nothing is left behind once the window has closed
    vi.advanceTimersByTime(1000);
    expect(seen).toEqual([1, 9]);
  });

  it('flush delivers the pending count now and does not hold the next tick back', () => {
    vi.useFakeTimers();
    const seen: number[] = [];
    const p = coalesce<number>((v) => seen.push(v));
    p.push(1);
    p.push(2);
    p.flush();
    expect(seen).toEqual([1, 2]);
    // the next surah's first tick is shown immediately, not 250 ms late
    p.push(3);
    expect(seen).toEqual([1, 2, 3]);
    vi.advanceTimersByTime(1000);
    expect(seen).toEqual([1, 2, 3]);
  });

  it('keeps ticking after the window: updates keep arriving while a download runs', () => {
    vi.useFakeTimers();
    const seen: number[] = [];
    const p = coalesce<number>((v) => seen.push(v));
    p.push(1);
    for (let i = 2; i <= 40; i++) {
      p.push(i);
      vi.advanceTimersByTime(16);
    }
    p.flush();
    // ~640 ms of ticks: a handful of updates, and the final count is the last one
    expect(seen.length).toBeGreaterThan(1);
    expect(seen.length).toBeLessThan(8);
    expect(seen[seen.length - 1]).toBe(40);
  });
});
