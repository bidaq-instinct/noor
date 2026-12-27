// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { Countdown } from './Countdown';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-26T20:00:00+02:00'));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('Countdown', () => {
  it('counts seconds on its own tick', () => {
    const to = new Date('2026-12-26T20:01:05+02:00');
    render(<Countdown to={to} />);
    expect(screen.getByText('1 د 5 ث')).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(screen.getByText('1 د 2 ث')).toBeTruthy();
  });

  it('tells the page when the time is up, once', () => {
    const onDone = vi.fn();
    render(<Countdown to={new Date('2026-12-26T20:00:02+02:00')} onDone={onDone} />);
    expect(onDone).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(screen.getByText('0 ث')).toBeTruthy();
  });
});
