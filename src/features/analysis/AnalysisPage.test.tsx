// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AnalysisPage } from './AnalysisPage';
import { todayKey, useSettings } from '../../app/store';

const renderPage = () =>
  render(
    <MemoryRouter>
      <AnalysisPage />
    </MemoryRouter>,
  );

beforeEach(() => {
  localStorage.clear();
  useSettings.setState({
    habits: [{ id: 'h1', name: 'ورد القرآن', order: 1, createdAt: '2026-12-01' }],
    habitLog: { [todayKey()]: { h1: 'done' } },
    prayerLog: {},
    sabrDays: [],
  });
});

afterEach(() => {
  cleanup();
});

describe('AnalysisPage', () => {
  it('shows the level, the XP and the habit row', () => {
    renderPage();
    expect(screen.getByText('التحليل')).toBeTruthy();
    expect(screen.getByText('المستوى')).toBeTruthy();
    expect(screen.getByText('ورد القرآن')).toBeTruthy();
  });

  it('asks a second time before spending the monthly Sabr Day', () => {
    renderPage();
    const day = todayKey();
    const button = screen.getByLabelText(`يوم الصبر ${day}`);
    fireEvent.click(button);
    // one tap only arms it: the allowance is one a month
    expect(useSettings.getState().sabrDays).not.toContain(day);
    fireEvent.click(button);
    expect(useSettings.getState().sabrDays).toContain(day);
  });

  it('can take the protected day back', () => {
    renderPage();
    const day = todayKey();
    const button = screen.getByLabelText(`يوم الصبر ${day}`);
    fireEvent.click(button);
    fireEvent.click(button);
    expect(useSettings.getState().sabrDays).toContain(day);
    // tapping a protected day clears it, and the undo line is offered
    fireEvent.click(button);
    expect(useSettings.getState().sabrDays).not.toContain(day);
  });

  it('shows the empty state with no habits', () => {
    useSettings.setState({ habits: [], habitLog: {} });
    renderPage();
    expect(screen.getByText(/لسه مفيش عادات/)).toBeTruthy();
  });
});
