import { describe, expect, it } from 'vitest';
import {
  DECORATIONS,
  EMPTY_GARDEN,
  SEEDS_PER_GOLDEN_DAY,
  STRUCTURES,
  canBuyDecor,
  canBuildNext,
  decorCount,
  goldenDaysCount,
  mosqueStage,
  mosqueStageName,
  nextStructure,
  normaliseGarden,
  seedsBalance,
  seedsEarned,
  seedsSpent,
  treeStage,
  type GardenState,
} from './garden';
import { todayKey } from '../app/store';
import type { PrayerLog } from './prayerLog';

const allPrayed = () => ({
  fajr: 'prayed' as const,
  dhuhr: 'prayed' as const,
  asr: 'prayed' as const,
  maghrib: 'prayed' as const,
  isha: 'prayed' as const,
});

/** `days` golden days, ending today, with no habits: the prayers alone are enough. */
function goldenLog(days: number): PrayerLog {
  const log: PrayerLog = {};
  const base = new Date(`${todayKey()}T12:00:00`);
  for (let i = 0; i < days; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() - i);
    log[d.toISOString().slice(0, 10)] = allPrayed();
  }
  return log;
}

describe('seeds', () => {
  it('are earned from golden days only, at a fixed rate', () => {
    expect(seedsEarned(0)).toBe(0);
    expect(seedsEarned(1)).toBe(SEEDS_PER_GOLDEN_DAY);
    expect(seedsEarned(7)).toBe(7 * SEEDS_PER_GOLDEN_DAY);
  });

  it('count the golden days from the logs, never from a stored number', () => {
    const log = goldenLog(4);
    expect(goldenDaysCount([], {}, log, todayKey())).toBe(4);
  });

  it('spend only what was actually bought', () => {
    const garden: GardenState = { built: ['path'], decor: [{ id: 'roses', day: '2026-12-01' }] };
    const path = STRUCTURES.find((s) => s.id === 'path')!;
    const roses = DECORATIONS.find((d) => d.id === 'roses')!;
    expect(seedsSpent(garden)).toBe(path.price + roses.price);
  });

  it('never go below zero, even if a payload records more spending than the days paid for', () => {
    const overspent: GardenState = {
      built: STRUCTURES.map((s) => s.id),
      decor: [{ id: 'palm', day: '2026-12-01' }],
    };
    expect(seedsSpent(overspent)).toBeGreaterThan(seedsEarned(2));
    expect(seedsBalance(2, overspent)).toBe(0);
    expect(seedsBalance(0, EMPTY_GARDEN)).toBe(0);
  });

  it('refuse a purchase the balance cannot cover', () => {
    const balance = seedsBalance(1, EMPTY_GARDEN); // 3 seeds
    expect(canBuyDecor(EMPTY_GARDEN, balance, 'roses')).toBe(true); // 3
    expect(canBuyDecor(EMPTY_GARDEN, balance, 'jasmine')).toBe(false); // 4
    expect(canBuildNext(EMPTY_GARDEN, balance)).toBe(false); // the first structure costs 6
  });

  it('stop at the number of each decoration the garden holds', () => {
    const roses = DECORATIONS.find((d) => d.id === 'roses')!;
    const full: GardenState = {
      built: [],
      decor: Array.from({ length: roses.max }, () => ({ id: 'roses', day: '2026-12-01' })),
    };
    expect(decorCount(full, 'roses')).toBe(roses.max);
    expect(canBuyDecor(full, 999, 'roses')).toBe(false);
  });
});

describe('the garden grows from the record', () => {
  it('raises the structures in order and stops when they are all built', () => {
    let garden: GardenState = EMPTY_GARDEN;
    const order: string[] = [];
    for (let i = 0; i < STRUCTURES.length + 2; i++) {
      const next = nextStructure(garden);
      if (!next) break;
      order.push(next.id);
      garden = { ...garden, built: [...garden.built, next.id] };
    }
    expect(order).toEqual(STRUCTURES.map((s) => s.id));
    expect(nextStructure(garden)).toBeNull();
  });

  it('grows the tree and the mosque by thresholds of golden days', () => {
    expect([0, 1, 2, 3, 6, 7, 14, 15, 29, 30].map(treeStage)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4, 5]);
    expect([0, 2, 3, 9, 10, 24, 25].map(mosqueStage)).toEqual([0, 0, 1, 1, 2, 2, 3]);
    expect(mosqueStageName(3)).toBe('مسجد الطين');
  });
});

describe('normaliseGarden', () => {
  it('keeps only ids the garden knows, in the order recorded', () => {
    expect(normaliseGarden({ built: ['stream', 'nope', 'path', 'path'], decor: [] })).toEqual({
      built: ['stream', 'path'],
      decor: [],
    });
  });

  it('drops a decoration beyond its limit and any it does not know', () => {
    const garden = normaliseGarden({
      built: [],
      decor: [
        { id: 'palm', day: '2026-12-01' },
        { id: 'palm', day: '2026-12-02' },
        { id: 'palm', day: '2026-12-03' },
        { id: 'spaceship', day: '2026-12-04' },
      ],
    });
    expect(garden.decor).toHaveLength(2);
    expect(garden.decor.every((p) => p.id === 'palm')).toBe(true);
  });

  it('turns anything that is not a garden into an empty one', () => {
    expect(normaliseGarden(null)).toEqual(EMPTY_GARDEN);
    expect(normaliseGarden('نخلة')).toEqual(EMPTY_GARDEN);
    expect(normaliseGarden([1, 2])).toEqual(EMPTY_GARDEN);
  });
});
