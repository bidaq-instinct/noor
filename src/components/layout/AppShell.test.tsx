// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AppShell } from './AppShell';

afterEach(cleanup);

function Broken(): never {
  throw new Error('شاشة بايظة');
}

const renderShell = () =>
  render(
    <MemoryRouter initialEntries={['/broken']}>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="broken" element={<Broken />} />
          <Route path="ok" element={<p>شاشة سليمة</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );

describe('one broken screen', () => {
  it('shows the error inside the shell, with the way out still on screen', () => {
    renderShell();
    expect(screen.getByText('حصل خطأ في الشاشة دي')).toBeTruthy();
    // the bar is still there: the app did not go down with the screen
    expect(screen.getByRole('navigation')).toBeTruthy();
  });

  it('clears the error when the reader moves to another screen', () => {
    renderShell();
    fireEvent.click(screen.getByRole('link', { name: /القرآن/ }));
    expect(screen.queryByText('حصل خطأ في الشاشة دي')).toBeNull();
  });
});
