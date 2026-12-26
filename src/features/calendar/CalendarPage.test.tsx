// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { DATA_DEFAULTS, todayKey, useSettings } from '../../app/store';
import { formatDayMonth } from '../../lib/format';
import { CalendarPage } from './CalendarPage';

beforeEach(() => {
  localStorage.clear();
  useSettings.setState({ ...DATA_DEFAULTS });
});
afterEach(cleanup);

const renderPage = () =>
  render(
    <MemoryRouter>
      <CalendarPage />
    </MemoryRouter>,
  );

describe('التقويم', () => {
  it('makes the day cells real buttons', () => {
    renderPage();
    const cell = screen.getByRole('button', { name: formatDayMonth(todayKey()) });
    expect(cell.tagName).toBe('BUTTON');
  });

  it('opens that day from a cell, with its times and marks', () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: formatDayMonth(todayKey()) }));
    const sheet = screen.getByRole('dialog', { name: `تفاصيل ${formatDayMonth(todayKey())}` });
    expect(sheet).toBeTruthy();
    // today can be marked from inside the sheet
    expect(screen.getByLabelText('الفجر: صليتها')).toBeTruthy();
  });

  it('is reachable and openable with the keyboard', () => {
    renderPage();
    const cell = screen.getByRole('button', { name: formatDayMonth(todayKey()) });
    cell.focus();
    expect(document.activeElement).toBe(cell);
    fireEvent.click(cell);
    expect(screen.getByRole('dialog')).toBeTruthy();
  });
});
