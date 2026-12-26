// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { ScrollToTop } from './ScrollToTop';

const scrollTo = vi.fn();
let scrollY = 0;

beforeEach(() => {
  scrollTo.mockClear();
  scrollY = 0;
  Object.defineProperty(window, 'scrollY', { configurable: true, get: () => scrollY });
  Object.defineProperty(window, 'scrollTo', { configurable: true, value: scrollTo });
});
afterEach(cleanup);

function Back() {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => navigate(-1)}>
      رجوع
    </button>
  );
}

const renderApp = () =>
  render(
    <MemoryRouter initialEntries={['/a']}>
      <ScrollToTop />
      <Back />
      <Routes>
        <Route
          path="/a"
          element={<Link to="/b">للشاشة التانية</Link>}
        />
        <Route path="/b" element={<p>الشاشة التانية</p>} />
      </Routes>
    </MemoryRouter>,
  );

describe('where a screen opens', () => {
  it('opens a pushed screen at the top', () => {
    renderApp();
    fireEvent.click(screen.getByText('للشاشة التانية'));
    expect(scrollTo).toHaveBeenLastCalledWith(0, 0);
  });

  it('returns to where the reader was when they go back', () => {
    renderApp();
    // the reader scrolls the first screen, then opens the second
    scrollY = 640;
    fireEvent.scroll(window);
    fireEvent.click(screen.getByText('للشاشة التانية'));
    scrollTo.mockClear();
    fireEvent.click(screen.getByText('رجوع'));
    expect(scrollTo).toHaveBeenLastCalledWith(0, 640);
  });
});
