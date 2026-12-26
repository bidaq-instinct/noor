// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { HabitsPage } from './HabitsPage';
import { todayKey, useSettings } from '../../app/store';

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
});
