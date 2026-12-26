// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { OasisPage } from './OasisPage';
import { todayKey, useSettings } from '../../app/store';

const renderPage = () =>
  render(
    <MemoryRouter>
      <OasisPage />
    </MemoryRouter>,
  );

const allPrayed = () => ({
  fajr: 'prayed' as const,
  dhuhr: 'prayed' as const,
  asr: 'prayed' as const,
  maghrib: 'prayed' as const,
  isha: 'prayed' as const,
});

beforeEach(() => {
  localStorage.clear();
  useSettings.setState({ habits: [], habitLog: {}, prayerLog: {} });
});

afterEach(() => {
  cleanup();
});

describe('OasisPage', () => {
  it('shows the empty garden with its line', () => {
    renderPage();
    expect(screen.getByText('الواحة')).toBeTruthy();
    expect(screen.getByText('أول يوم ذهبي بيطلع أول نبته')).toBeTruthy();
  });

  it('draws one plant per golden day', () => {
    useSettings.setState({ prayerLog: { [todayKey()]: allPrayed() } });
    renderPage();
    expect(screen.getByText(/١ يوم ذهبي/)).toBeTruthy();
    expect(screen.getByRole('img').getAttribute('aria-label')).toContain('١');
  });
});
