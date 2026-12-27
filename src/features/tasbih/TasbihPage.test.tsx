// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { DATA_DEFAULTS, useSettings } from '../../app/store';
import { TasbihPage } from './TasbihPage';

const renderPage = () =>
  render(
    <MemoryRouter>
      <TasbihPage />
    </MemoryRouter>,
  );

const count = () => useSettings.getState().tasbih.count;

beforeEach(() => {
  localStorage.clear();
  useSettings.setState({ ...DATA_DEFAULTS, tasbih: { ...DATA_DEFAULTS.tasbih, count: 0, total: 0, target: 33 } });
});
afterEach(cleanup);

describe('السبحة', () => {
  it('counts a tap on the circle at once, and writes the burst once', () => {
    vi.useFakeTimers();
    renderPage();
    const circle = screen.getByLabelText('عدّ التسبيحة');
    fireEvent.click(circle);
    fireEvent.click(circle);
    fireEvent.click(circle);
    // the number on the circle moves under the finger
    expect(screen.getByText('3')).toBeTruthy();
    // and storage is written once, at the end of the burst, not once per bead
    expect(count()).toBe(0);
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(count()).toBe(3);
    vi.useRealTimers();
  });

  it('writes the beads before the app goes away', () => {
    renderPage();
    const circle = screen.getByLabelText('عدّ التسبيحة');
    fireEvent.click(circle);
    fireEvent.click(circle);
    window.dispatchEvent(new Event('pagehide'));
    expect(count()).toBe(2);
  });

  it('keeps the ring inside the tap target and out of the way of the finger', () => {
    renderPage();
    const circle = screen.getByLabelText('عدّ التسبيحة');
    const ring = circle.querySelector('svg');
    // the ring is drawn inside the button, so a tap anywhere on the circle is a tap on the button
    expect(ring).toBeTruthy();
    expect(ring!.getAttribute('class')).toContain('pointer-events-none');
    expect(ring!.getAttribute('aria-hidden')).toBe('true');
    // and the finger gets feedback on the circle it lands on
    expect(circle.className).toContain('active:scale');
    expect(circle.className).toContain('touch-manipulation');
  });

  it('shows the new count on the circle', () => {
    renderPage();
    fireEvent.click(screen.getByLabelText('عدّ التسبيحة'));
    expect(screen.getByText('1')).toBeTruthy();
  });

  it('resets back to zero', () => {
    renderPage();
    fireEvent.click(screen.getByLabelText('عدّ التسبيحة'));
    fireEvent.click(screen.getByRole('button', { name: /ابدأ من جديد/ }));
    expect(count()).toBe(0);
    expect(screen.getByText('ابدأ')).toBeTruthy();
  });
});
