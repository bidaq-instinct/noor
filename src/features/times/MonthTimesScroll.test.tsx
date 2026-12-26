// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { MonthTimesPage } from './MonthTimesPage';

/**
 * jsdom has no layout, so the scroller reports the numbers a phone would:
 * a table wider than the box it sits in. The affordance must follow those
 * numbers, not a fixed assumption that the month always fits.
 */
function sizeScroller(scrollWidth: number, clientWidth: number) {
  const proto = window.HTMLElement.prototype;
  Object.defineProperty(proto, 'scrollWidth', {
    configurable: true,
    get(this: HTMLElement) {
      return this.hasAttribute('data-times-scroll') ? scrollWidth : 0;
    },
  });
  Object.defineProperty(proto, 'clientWidth', {
    configurable: true,
    get(this: HTMLElement) {
      return this.hasAttribute('data-times-scroll') ? clientWidth : 0;
    },
  });
}

beforeEach(() => {
  sizeScroller(426, 356);
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  delete (window.HTMLElement.prototype as unknown as Record<string, unknown>).scrollWidth;
  delete (window.HTMLElement.prototype as unknown as Record<string, unknown>).clientWidth;
});

describe('month table on a narrow phone', () => {
  it('offers the hidden column while part of the table is off-screen', () => {
    render(
      <MemoryRouter>
        <MonthTimesPage />
      </MemoryRouter>,
    );
    const scroller = document.querySelector('[data-times-scroll]') as HTMLElement;
    expect(scroller.getAttribute('data-more')).toBe('1');
    expect(screen.getByRole('button', { name: 'شوف باقي الأوقات' })).toBeTruthy();
  });

  it('puts the affordance away once the reader has reached the end', () => {
    render(
      <MemoryRouter>
        <MonthTimesPage />
      </MemoryRouter>,
    );
    const scroller = document.querySelector('[data-times-scroll]') as HTMLElement;
    Object.defineProperty(scroller, 'scrollLeft', { configurable: true, value: -70 });
    fireEvent.scroll(scroller);
    expect(scroller.getAttribute('data-more')).toBe('0');
    expect(screen.queryByRole('button', { name: 'شوف باقي الأوقات' })).toBeNull();
  });
});
