// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { GoldenDayPage } from './GoldenDayPage';
import { todayKey, useSettings } from '../../app/store';
import { addDaysToKey } from '../../lib/dayKey';

/**
 * One day, one set of numbers.
 *
 * The ring, the sentence under it and the squares are three ways of saying the
 * same thing, and they used to disagree: the ring counted the prayers row in
 * its total but not in its done, so it said 2 من 4 over three ticked squares.
 * These tests read the rendered page, not the functions behind it, because that
 * is where a reader would see the contradiction.
 */

const allPrayers = { fajr: 'prayed', dhuhr: 'prayed', asr: 'prayed', maghrib: 'prayed', isha: 'prayed' } as const;

const habits = [
  { id: 'a', name: 'قراءة قرآن', order: 1, createdAt: '2026-11-01' },
  { id: 'b', name: 'رياضة', order: 2, createdAt: '2026-11-01' },
  { id: 'c', name: 'صدقة', order: 3, createdAt: '2026-11-01' },
];

const renderPage = () =>
  render(
    <MemoryRouter>
      <GoldenDayPage />
    </MemoryRouter>,
  );

const squares = () => screen.getAllByTestId('day-square');
const ticked = () => squares().filter((s) => s.getAttribute('data-ticked') === 'yes').length;

beforeEach(() => {
  localStorage.clear();
  useSettings.setState({ habits, habitLog: {}, prayerLog: {}, sabrDays: [] });
});

afterEach(cleanup);

describe('اليوم الذهبي says one thing about one day', () => {
  it('counts the prayers row the same way in the ring, the sentence and the squares', () => {
    const today = todayKey();
    useSettings.setState({
      habitLog: { [today]: { a: 'done', b: 'done' } },
      prayerLog: { [today]: allPrayers },
    });
    renderPage();

    // two habits done plus the five prayers: three of four
    expect(screen.getByText(`3 من 4`)).toBeTruthy();
    // the ring already says «3 من 4»; the line under it adds only what is left
    expect(screen.getByText(`فاضل 1 على اليوم الذهبي`)).toBeTruthy();
    expect(squares()).toHaveLength(4);
    expect(ticked()).toBe(3);
  });

  it('leaves out a habit that is not due today, everywhere at once', () => {
    const today = todayKey();
    useSettings.setState({
      habits: [habits[0], habits[1], { ...habits[2], days: [0], daysSince: addDaysToKey(today, -1) }],
      habitLog: { [today]: { a: 'done' } },
      prayerLog: { [today]: allPrayers },
    });
    renderPage();

    // صدقة is not due, so the day is two of three: one habit plus the prayers
    expect(screen.getByText(`2 من 3`)).toBeTruthy();
    expect(squares()).toHaveLength(3);
    expect(ticked()).toBe(2);
  });

  it('agrees with itself on a day that is already golden', () => {
    const today = todayKey();
    useSettings.setState({
      habitLog: { [today]: { a: 'done', b: 'done', c: 'done' } },
      prayerLog: { [today]: allPrayers },
    });
    renderPage();

    expect(screen.getByText(`4 من 4`)).toBeTruthy();
    expect(screen.getByText('كل حاجة تمّت — النهارده ذهبي')).toBeTruthy();
    expect(squares()).toHaveLength(4);
    expect(ticked()).toBe(4);
  });
});
