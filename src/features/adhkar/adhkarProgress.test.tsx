// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { DATA_DEFAULTS, useSettings } from '../../app/store';
import { AdhkarPage } from './AdhkarPage';

// two sections, two items each, every item asked once
const SECTIONS = [
  { t: 'الصباح والمساء', items: [{ x: 'ذكر الصباح الأول', r: 1 }, { x: 'ذكر الصباح الثاني', r: 1 }] },
  { t: 'بعد الصلاة', items: [{ x: 'ذكر بعد الصلاة الأول', r: 1 }] },
];

beforeEach(() => {
  localStorage.clear();
  useSettings.setState({ ...DATA_DEFAULTS, adhkarProgress: {} });
  vi.stubGlobal('fetch', vi.fn(async () => ({ json: async () => SECTIONS })));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const renderPage = () =>
  render(
    <MemoryRouter>
      <AdhkarPage />
    </MemoryRouter>,
  );

describe('adhkar progress before opening', () => {
  it('shows the section size on a closed section', async () => {
    renderPage();
    await waitFor(() => expect(screen.getByText('الصباح والمساء')).toBeTruthy());
    expect(screen.getByText('2')).toBeTruthy();
    // nothing is expanded on arrival
    expect(screen.queryByText('ذكر الصباح الأول')).toBeNull();
  });

  it('counts what is done on the header without opening it', async () => {
    // one of the two morning items is complete
    useSettings.setState({ adhkarProgress: { 'الصباح والمساء#0': 1 } });
    renderPage();
    await waitFor(() => expect(screen.getByText('الصباح والمساء')).toBeTruthy());
    expect(screen.getByText('1 من 2')).toBeTruthy();
  });

  it('acknowledges a finished section quietly when it is open', async () => {
    useSettings.setState({ adhkarProgress: { 'الصباح والمساء#0': 1, 'الصباح والمساء#1': 1 } });
    renderPage();
    await waitFor(() => expect(screen.getByText('الصباح والمساء')).toBeTruthy());
    fireEvent.click(screen.getByText('الصباح والمساء'));
    expect(await screen.findByText(/خلصت القسم ده — تقبّل الله/)).toBeTruthy();
  });
});
