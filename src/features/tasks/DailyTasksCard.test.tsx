// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { DailyTasksCard } from './DailyTasksCard';
import { todayKey, useSettings } from '../../app/store';
import { EMPTY_TASK_SEEDS, ledgerSeeds } from '../../lib/taskSeeds';
import { HALVES_ITEM_COUNTS, halfKey } from '../../lib/adhkarHalves';

/** Both adhkar passes finished, which is what the task now asks for. */
const bothPasses = () => {
  const progress: Record<string, number> = {};
  for (const half of ['morning', 'evening'] as const) {
    HALVES_ITEM_COUNTS.forEach((count, index) => {
      progress[halfKey(index, half)] = count;
    });
  }
  return progress;
};

/**
 * The card reads the day from the screens that already know it, and pays once.
 * Nothing here is a tick: the prayers are read from the prayer tracker, the
 * adhkar from the counters, the wird from the khatma's own day log.
 */

const day = todayKey();
const allPrayed = { fajr: 'prayed', dhuhr: 'prayed', asr: 'prayed', maghrib: 'prayed', isha: 'prayed' } as const;

const renderCard = () =>
  render(
    <MemoryRouter>
      <DailyTasksCard />
    </MemoryRouter>,
  );

beforeEach(() => {
  useSettings.setState({
    taskLog: {},
    taskPlan: {},
    extrasOff: [],
    taskSeeds: { ...EMPTY_TASK_SEEDS, openingEarned: 0 },
    garden: { built: [], decor: [] },
    prayerLog: {},
    adhkarDay: day,
    adhkarProgress: {},
    adhkarSets: [],
    khatma: null,
  });
});
afterEach(cleanup);

describe('مهام اليوم card', () => {
  it('shows a light day of two tasks on a broken streak', () => {
    renderCard();
    // no streak: the tier is 0, so the day is two tasks and still can be golden
    expect(screen.getByText('2 مهام النهارده')).toBeTruthy();
    expect(screen.getByText('0 من 2')).toBeTruthy();
    expect(ledgerSeeds(useSettings.getState().taskSeeds)).toBe(0);
  });

  it('reads the prayers from the prayer tracker, and pays that one seed', () => {
    useSettings.setState({ prayerLog: { [day]: allPrayed } });
    renderCard();
    expect(ledgerSeeds(useSettings.getState().taskSeeds)).toBe(1);
    expect(screen.getByText('1 من 2')).toBeTruthy();
  });

  it('reads the adhkar from both passes finished today, and only from their own day', () => {
    useSettings.setState({ adhkarDay: day, adhkarProgress: bothPasses() });
    renderCard();
    expect(ledgerSeeds(useSettings.getState().taskSeeds)).toBe(1);

    useSettings.setState({ taskSeeds: { ...EMPTY_TASK_SEEDS, openingEarned: 0 }, adhkarDay: '2026-12-20', adhkarProgress: bothPasses() });
    cleanup();
    renderCard();
    expect(ledgerSeeds(useSettings.getState().taskSeeds)).toBe(0);
  });

  it('reads the wird from the pages read today, on a day that carries it', () => {
    useSettings.setState({
      // a three-task day, so the wird is on the list at all
      taskPlan: { [day]: ['prayers', 'adhkar', 'wird'] },
      khatma: { startedAt: '2026-12-01', targetDays: 30, read: [1], log: { [day]: 1 }, completed: 0 },
    });
    renderCard();
    expect(ledgerSeeds(useSettings.getState().taskSeeds)).toBe(1);
  });

  it('pays the set seed once when the whole light day is in, and turns into the reward', () => {
    useSettings.setState({
      prayerLog: { [day]: allPrayed },
      adhkarProgress: bothPasses(),
    });
    renderCard();
    // two tasks + the set seed
    expect(ledgerSeeds(useSettings.getState().taskSeeds)).toBe(3);
    expect(screen.getByText('يوم ذهبي')).toBeTruthy();
    cleanup();
    renderCard();
    expect(ledgerSeeds(useSettings.getState().taskSeeds)).toBe(3);
  });

  it('keeps the seed when the record stops saying the task is done', () => {
    useSettings.setState({ prayerLog: { [day]: allPrayed } });
    renderCard();
    expect(ledgerSeeds(useSettings.getState().taskSeeds)).toBe(1);
    useSettings.setState({ prayerLog: {} });
    cleanup();
    renderCard();
    expect(ledgerSeeds(useSettings.getState().taskSeeds)).toBe(1);
    expect(screen.getByText('0 من 2')).toBeTruthy();
  });
});
