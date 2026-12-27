// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { HabitsPage } from './HabitsPage';
import { todayKey, useSettings } from '../../app/store';
import { addDaysToKey } from '../../lib/dayKey';
import { formatDayMonth } from '../../lib/format';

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
    // the name appears twice now: once as a chip under today's ring and once in the grid
    expect(screen.getAllByText('ورد القرآن').length).toBeGreaterThan(0);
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

  it('adds a habit from the sheet', () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'أضف عادة' }));
    const input = screen.getByLabelText('اسم العادة');
    fireEvent.change(input, { target: { value: 'رياضة' } });
    fireEvent.click(screen.getByRole('button', { name: 'أضف العادة' }));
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

  it('opens that day from the prayers row instead of sending everyone to Home', () => {
    renderPage();
    const today = todayKey();
    const cell = screen.getByLabelText(`الصلوات الخمس ${today}`);
    expect(cell.tagName).toBe('BUTTON');
    fireEvent.click(cell);
    expect(screen.getByRole('dialog', { name: new RegExp(formatDayMonth(today)) })).toBeTruthy();
  });

  it('explains the three cell states under the grid', () => {
    renderPage();
    expect(screen.getByText(/✓ تم · ✕ استراحة/)).toBeTruthy();
  });
});
