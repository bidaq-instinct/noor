import { describe, expect, it } from 'vitest';
import {
  OASIS_MAX_PLANTS,
  OASIS_ROW,
  dayHash,
  oasisNote,
  oasisPlants,
  oasisSummary,
  plantAge,
  plantType,
  stageFor,
} from './oasis';
import { setHabitMark, type Habit, type HabitLog } from './habits';
import type { PrayerLog } from './prayerLog';

const habit = (id: string): Habit => ({ id, name: id, order: 1, createdAt: '2026-12-01' });

const prayedAll = (day: string): PrayerLog => ({
  [day]: { fajr: 'prayed', dhuhr: 'prayed', asr: 'prayed', maghrib: 'prayed', isha: 'prayed' },
});

/** `count` consecutive golden days ending on `today`. */
function goldenRun(count: number, today: string): { log: HabitLog; prayerLog: PrayerLog } {
  let log: HabitLog = {};
  let prayerLog: PrayerLog = {};
  const [y, m, d] = today.split('-').map(Number);
  for (let i = 0; i < count; i++) {
    const date = new Date(Date.UTC(y, m - 1, d - i));
    const day = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
    log = setHabitMark(log, day, 'a', 'done');
    prayerLog = { ...prayerLog, ...prayedAll(day) };
  }
  return { log, prayerLog };
}

describe('the garden', () => {
  it('grows one plant per golden day', () => {
    const { log, prayerLog } = goldenRun(5, '2026-12-26');
    const plants = oasisPlants([habit('a')], log, prayerLog, '2026-12-26');
    expect(plants).toHaveLength(5);
    expect(plants.map((p) => p.day)).toEqual([
      '2026-12-22',
      '2026-12-23',
      '2026-12-24',
      '2026-12-25',
      '2026-12-26',
    ]);
  });

  it('grows nothing from a day that was not golden', () => {
    let log: HabitLog = {};
    log = setHabitMark(log, '2026-12-26', 'a', 'done'); // habits done, prayers not marked
    expect(oasisPlants([habit('a')], log, {}, '2026-12-26')).toHaveLength(0);
    // with no habits defined the five prayers alone make the day golden
    expect(oasisPlants([], {}, prayedAll('2026-12-26'), '2026-12-26')).toHaveLength(1);
    expect(oasisPlants([habit('a')], {}, prayedAll('2026-12-26'), '2026-12-26')).toHaveLength(0);
  });

  it('gives the same day the same plant every time', () => {
    expect(plantType('2026-12-26')).toBe(plantType('2026-12-26'));
    expect(dayHash('2026-12-26')).toBe(dayHash('2026-12-26'));
    expect(plantType('2026-12-26')).toBeLessThan(5);
    expect(plantType('2026-12-26')).toBeGreaterThanOrEqual(0);
  });

  it('matures a plant with age', () => {
    expect(plantAge('2026-12-26', '2026-12-26')).toBe(0);
    expect(plantAge('2026-12-20', '2026-12-26')).toBe(6);
    expect(stageFor(0)).toBe(0);
    expect(stageFor(3)).toBe(1);
    expect(stageFor(10)).toBe(2);
    expect(stageFor(21)).toBe(3);
    expect(stageFor(400)).toBe(3);
  });

  it('draws the newest plants and still counts the rest', () => {
    const { log, prayerLog } = goldenRun(OASIS_MAX_PLANTS + 6, '2026-12-26');
    const plants = oasisPlants([habit('a')], log, prayerLog, '2026-12-26');
    const summary = oasisSummary([habit('a')], log, prayerLog, '2026-12-26');
    expect(plants).toHaveLength(OASIS_MAX_PLANTS);
    expect(summary.goldenDays).toBe(OASIS_MAX_PLANTS + 6);
    expect(summary.drawn).toBe(OASIS_MAX_PLANTS);
    expect(plants[plants.length - 1].day).toBe('2026-12-26');
  });

  it('lays plants out in rows of twelve', () => {
    const { log, prayerLog } = goldenRun(OASIS_ROW + 3, '2026-12-26');
    const plants = oasisPlants([habit('a')], log, prayerLog, '2026-12-26');
    expect(plants[0]).toMatchObject({ row: 0, col: 0 });
    expect(plants[OASIS_ROW - 1]).toMatchObject({ row: 0, col: OASIS_ROW - 1 });
    expect(plants[OASIS_ROW]).toMatchObject({ row: 1, col: 0 });
    for (const plant of plants) {
      expect(plant.jitter).toBeGreaterThanOrEqual(0);
      expect(plant.jitter).toBeLessThanOrEqual(1);
    }
  });

  it('describes itself in one line', () => {
    const { log, prayerLog } = goldenRun(4, '2026-12-26');
    const summary = oasisSummary([habit('a')], log, prayerLog, '2026-12-26');
    expect(summary.stage).toBe(2);
    expect(oasisNote(summary)).toContain('4');
    expect(oasisNote(oasisSummary([], {}, {}, '2026-12-26'))).toContain('فاضية');
  });
});
