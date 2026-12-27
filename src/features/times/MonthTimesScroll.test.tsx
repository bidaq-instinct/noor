// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { MonthTimesPage } from './MonthTimesPage';

/**
 * The month used to be a seven-column table that ran off the side of a phone,
 * with a button offering the hidden columns. The table and the button are gone:
 * every day is one block and all six times are on the page at any width, so
 * there is nothing off-screen to reach for.
 */
afterEach(cleanup);

describe('month on a narrow phone', () => {
  it('shows no sideways table and no scroll affordance', () => {
    render(
      <MemoryRouter>
        <MonthTimesPage />
      </MemoryRouter>,
    );
    expect(document.querySelector('table')).toBeNull();
    expect(document.querySelector('[data-times-scroll]')).toBeNull();
    expect(screen.queryByRole('button', { name: 'شوف باقي الأوقات' })).toBeNull();
  });

  it('gives every day all six prayers', () => {
    render(
      <MemoryRouter>
        <MonthTimesPage />
      </MemoryRouter>,
    );
    const firstDay = document.querySelector('ul > li') as HTMLElement;
    const labels = [...firstDay.querySelectorAll('.grid span')].map((s) => s.textContent);
    for (const name of ['فجر', 'شروق', 'ظهر', 'عصر', 'مغرب', 'عشاء']) {
      expect(labels).toContain(name);
    }
  });
});
