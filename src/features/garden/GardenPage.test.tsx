// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { GardenPage } from './GardenPage';
import { todayKey, useSettings } from '../../app/store';
import { EMPTY_GARDEN, SEEDS_PER_GOLDEN_DAY } from '../../lib/garden';
import { openTaskSeeds, seedsBalanceNow } from '../../lib/taskSeeds';
import type { PrayerLog } from '../../lib/prayerLog';

const renderPage = () =>
  render(
    <MemoryRouter>
      <GardenPage />
    </MemoryRouter>,
  );

const allPrayed = () => ({
  fajr: 'prayed' as const,
  dhuhr: 'prayed' as const,
  asr: 'prayed' as const,
  maghrib: 'prayed' as const,
  isha: 'prayed' as const,
});

/**
 * A record of `days` golden days. The seeds those days earned are the ledger's
 * opening, which is exactly what an install that predates the ledger carries.
 */
function withGoldenDays(days: number): PrayerLog {
  const log = goldenLog(days);
  useSettings.setState({ prayerLog: log, taskSeeds: openTaskSeeds(days) });
  return log;
}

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

beforeEach(() => {
  localStorage.clear();
  useSettings.setState({ habits: [], habitLog: {}, prayerLog: {}, garden: EMPTY_GARDEN });
});

afterEach(() => {
  cleanup();
});

describe('الحديقة', () => {
  it('starts empty, with no seeds and the mosque still a plot', () => {
    renderPage();
    expect(screen.getByText('الحديقة')).toBeTruthy();
    expect(screen.getByTestId('seeds-balance').textContent).toBe('صفر بذرة');
    expect(screen.getByText('مكان المسجد')).toBeTruthy();
    expect(screen.getByText(/لسه مفيش شجرة/)).toBeTruthy();
  });

  it('shows the seeds the golden days have earned', () => {
    withGoldenDays(2);
    renderPage();
    expect(screen.getByTestId('seeds-balance').textContent).toBe('ست بذور');
    expect(screen.getByText(/يومان ذهبيان/)).toBeTruthy();
  });

  it('builds the next structure and takes its price in seeds', () => {
    withGoldenDays(2);
    renderPage();
    fireEvent.click(screen.getByTestId('build-button'));
    fireEvent.click(screen.getByTestId('confirm-build'));
    const garden = useSettings.getState().garden;
    expect(garden.built).toEqual(['path']);
    expect(screen.getByTestId('seeds-balance').textContent).toBe('صفر بذرة');
  });

  it('places a decoration only after the confirmation', () => {
    withGoldenDays(1);
    renderPage();
    fireEvent.click(screen.getByTestId('decor-roses'));
    expect(useSettings.getState().garden.decor).toHaveLength(0);
    fireEvent.click(screen.getByTestId('confirm-decor'));
    expect(useSettings.getState().garden.decor.map((p) => p.id)).toEqual(['roses']);
    expect(screen.getByTestId('seeds-balance').textContent).toBe('صفر بذرة');
  });
});

describe('spending is atomic and can never go negative', () => {
  it('leaves the garden untouched when the seeds are not there', () => {
    withGoldenDays(1); // 3 seeds
    const before = useSettings.getState().garden;
    useSettings.getState().buyDecor('jasmine'); // costs 4
    expect(useSettings.getState().garden).toEqual(before);
    useSettings.getState().buildNext(); // costs 6
    expect(useSettings.getState().garden).toEqual(before);
  });

  it('never records a purchase the balance could not pay for, however many taps', () => {
    withGoldenDays(1); // 3 seeds
    for (let i = 0; i < 20; i++) {
      useSettings.getState().buyDecor('roses'); // 3 each, max 3 in the garden
      useSettings.getState().buyDecor('palm'); // 8 each
      useSettings.getState().buildNext();
    }
    const state = useSettings.getState();
    const balance = seedsBalanceNow(state.taskSeeds, state.garden);
    expect(balance).toBeGreaterThanOrEqual(0);
    expect(balance).toBe(3 - 3); // exactly one bunch of roses was affordable
    expect(state.garden.decor).toHaveLength(1);
    expect(state.garden.built).toHaveLength(0);
  });

  it('refuses a second copy beyond what the garden holds', () => {
    withGoldenDays(20); // plenty of seeds
    for (let i = 0; i < 10; i++) useSettings.getState().buyDecor('roses');
    expect(useSettings.getState().garden.decor).toHaveLength(3);
  });

  it('spends a golden day’s seeds once, not once per tap', () => {
    withGoldenDays(2); // 6 seeds
    useSettings.getState().buildNext(); // path, 6
    const afterFirst = useSettings.getState().garden;
    useSettings.getState().buildNext(); // stream, 12 — cannot afford
    expect(useSettings.getState().garden).toEqual(afterFirst);
    expect(seedsBalanceNow(useSettings.getState().taskSeeds, useSettings.getState().garden)).toBe(0);
    expect(SEEDS_PER_GOLDEN_DAY * 2).toBe(6);
  });
});
