// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { HabitsPage } from './HabitsPage';
import { todayKey, useSettings } from '../../app/store';
import { addDaysToKey } from '../../lib/dayKey';

const renderPage = () =>
  render(
    <MemoryRouter>
      <HabitsPage />
    </MemoryRouter>,
  );

afterEach(() => {
  cleanup();
});

beforeEach(() => {
  localStorage.clear();
  useSettings.setState({
    habits: [{ id: 'h1', name: 'ورد القرآن', order: 1, createdAt: '2026-12-01' }],
    habitLog: {},
    prayerLog: {},
  });
});

describe('HabitsPage', () => {
  it('shows the habits and the built-in prayers row', () => {
    renderPage();
    expect(screen.getByText('العادات')).toBeTruthy();
    expect(screen.getByText('ورد القرآن')).toBeTruthy();
    expect(screen.getByText('الصلوات الخمس')).toBeTruthy();
  });

  it('checks a cell off through the store', () => {
    renderPage();
    const today = todayKey();
    const cell = screen.getByLabelText(`ورد القرآن ${today}`);
    fireEvent.click(cell);
    expect(useSettings.getState().habitLog[today].h1).toBe('done');
    fireEvent.click(cell);
    expect(useSettings.getState().habitLog[today].h1).toBe('skipped');
  });

  it('adds a habit from the input', () => {
    renderPage();
    const input = screen.getByLabelText('عادة جديدة');
    fireEvent.change(input, { target: { value: 'رياضة' } });
    fireEvent.click(screen.getByLabelText('أضف'));
    expect(useSettings.getState().habits.map((h) => h.name)).toContain('رياضة');
  });

  it('closes a day that has not come yet', () => {
    renderPage();
    const tomorrow = addDaysToKey(todayKey(), 1);
    const cell = screen.getByLabelText(`ورد القرآن ${tomorrow}`) as HTMLButtonElement;
    expect(cell.disabled).toBe(true);
    fireEvent.click(cell);
    expect(useSettings.getState().habitLog[tomorrow]).toBeUndefined();
  });

  it('sends the prayers row to the home screen for today only', () => {
    renderPage();
    const today = todayKey();
    const todayCell = screen.getByLabelText(`الصلوات الخمس ${today}`);
    expect(todayCell.tagName).toBe('A');
    // every other day in the week is a state, not a link: the prayers are marked on Home
    const otherDay = document.querySelector(`[aria-label="الصلوات الخمس ${addDaysToKey(today, 1)}"]`);
    expect(otherDay?.tagName).toBe('SPAN');
  });

  it('explains the three cell states under the grid', () => {
    renderPage();
    expect(screen.getByText(/✓ تم · ✕ استراحة/)).toBeTruthy();
  });
});
