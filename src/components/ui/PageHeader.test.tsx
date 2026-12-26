// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { PageHeader } from './PageHeader';

afterEach(cleanup);

describe('PageHeader', () => {
  it('renders the back button, title and subtitle', () => {
    render(
      <MemoryRouter>
        <PageHeader to="/settings" title="التحميل أوفلاين" subtitle="محمد صديق المنشاوي" />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('التحميل أوفلاين');
    expect(screen.getByText('محمد صديق المنشاوي')).toBeTruthy();
    const back = screen.getByLabelText('رجوع');
    expect(back.tagName).toBe('BUTTON');
    expect(back.className).toContain('h-11');
    expect(back.className).toContain('w-11');
  });

  it('falls back to the named screen when there is no history to step back into', () => {
    render(
      <MemoryRouter initialEntries={['/downloads']}>
        <Routes>
          <Route
            path="/downloads"
            element={<PageHeader to="/settings" title="التحميل أوفلاين" />}
          />
          <Route path="/settings" element={<p>الإعدادات</p>} />
        </Routes>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByLabelText('رجوع'));
    expect(screen.getByText('الإعدادات')).toBeTruthy();
  });
});
