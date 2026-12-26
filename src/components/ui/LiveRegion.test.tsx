// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { LiveRegion } from './LiveRegion';
import { announce, resetFeedback } from '../../lib/feedback';

afterEach(() => {
  cleanup();
  resetFeedback();
});

describe('LiveRegion', () => {
  it('says the message to a screen reader', () => {
    render(<LiveRegion />);
    act(() => {
      announce('اتحفظ الموضع');
    });
    expect(screen.getByRole('status').textContent).toBe('اتحفظ الموضع');
  });

  it('offers a visible undo when the action can be undone', () => {
    const undo = vi.fn();
    render(<LiveRegion />);
    act(() => {
      announce('اتحمى اليوم', { undo });
    });
    fireEvent.click(screen.getByRole('button', { name: 'تراجع' }));
    expect(undo).toHaveBeenCalledTimes(1);
    // and the line is gone after the undo
    expect(screen.queryByRole('button', { name: 'تراجع' })).toBeNull();
  });

  it('shows no undo line for a plain confirmation', () => {
    render(<LiveRegion />);
    act(() => {
      announce('اتحفظت الصلاة');
    });
    expect(screen.queryByRole('button', { name: 'تراجع' })).toBeNull();
    expect(screen.getByRole('status').textContent).toBe('اتحفظت الصلاة');
  });
});
