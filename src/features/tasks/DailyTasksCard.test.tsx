// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { DailyTasksCard } from './DailyTasksCard';
import { useSettings } from '../../app/store';
import { EMPTY_TASK_SEEDS, ledgerSeeds } from '../../lib/taskSeeds';

/**
 * The one rule that matters here: a seed, once paid, is paid. Unchecking a task
 * takes the tick off, not the seed, and checking it again pays nothing — which
 * is what stops a day from being milked by tapping the same task on and off.
 */

const task = (name: RegExp) => screen.getByRole('button', { name });

const renderCard = () =>
  render(
    <MemoryRouter>
      <DailyTasksCard />
    </MemoryRouter>,
  );

describe('مهام اليوم card', () => {
  beforeEach(() => {
    useSettings.setState({
      taskLog: {},
      taskSeeds: { ...EMPTY_TASK_SEEDS, openingEarned: 0 },
      garden: { built: [], decor: [] },
    });
  });
  afterEach(cleanup);

  it('shows the three tasks and how many are done', () => {
    renderCard();
    expect(screen.getByText('3 مهام النهارده')).toBeTruthy();
    expect(screen.getByText('0 من 3')).toBeTruthy();
    expect(screen.getByText('الفرائض الخمس')).toBeTruthy();
    expect(screen.getByText('أذكار الصباح والمساء')).toBeTruthy();
    expect(screen.getByText('ورد القرآن')).toBeTruthy();
  });

  it('pays one seed the first time a task is checked', () => {
    renderCard();
    fireEvent.click(task(/الفرائض الخمس/));
    expect(ledgerSeeds(useSettings.getState().taskSeeds)).toBe(1);
    expect(screen.getByText('1 من 3')).toBeTruthy();
  });

  it('keeps the seed when the task is unchecked, and pays nothing when it is checked again', () => {
    renderCard();
    fireEvent.click(task(/الفرائض الخمس/));
    fireEvent.click(task(/الفرائض الخمس/)); // unchecked
    expect(ledgerSeeds(useSettings.getState().taskSeeds)).toBe(1);
    expect(screen.getByText('0 من 3')).toBeTruthy();
    fireEvent.click(task(/الفرائض الخمس/)); // checked again
    expect(ledgerSeeds(useSettings.getState().taskSeeds)).toBe(1);
  });

  it('turns into the reward card when all three are done, and pays the fourth seed once', () => {
    renderCard();
    fireEvent.click(task(/الفرائض الخمس/));
    fireEvent.click(task(/أذكار الصباح والمساء/));
    fireEvent.click(task(/ورد القرآن/));
    expect(ledgerSeeds(useSettings.getState().taskSeeds)).toBe(4);
    expect(screen.getByText('يوم ذهبي')).toBeTruthy();
    expect(screen.getByText('4 بذور في الحديقة')).toBeTruthy();
    // the card is the reward now, so there is no third tick to pay again
    expect(screen.queryByText('3 مهام النهارده')).toBeNull();
    expect(ledgerSeeds(useSettings.getState().taskSeeds)).toBe(4);
  });

  it('says what the balance is good for', () => {
    useSettings.setState({ taskSeeds: { ...EMPTY_TASK_SEEDS, openingEarned: 8 } });
    renderCard();
    fireEvent.click(task(/الفرائض الخمس/));
    fireEvent.click(task(/أذكار الصباح والمساء/));
    fireEvent.click(task(/ورد القرآن/));
    expect(screen.getByText(/تكفي تبني ممشى/)).toBeTruthy();
  });
});
