// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { UpdateBar } from './UpdateBar';
import { applyPendingUpdate, isPending, requestUpdate, setUpdater } from '../../lib/swUpdate';

afterEach(() => {
  cleanup();
  document.body.innerHTML = '';
  setUpdater(() => Promise.resolve());
});

describe('UpdateBar', () => {
  it('stays out of the way when no new build is waiting', () => {
    render(<UpdateBar />);
    expect(screen.queryByText('في تحديث جديد')).toBeNull();
  });

  it('says there is a new build and reloads when tapped', () => {
    const updater = vi.fn(() => Promise.resolve());
    setUpdater(updater);
    const sheet = document.createElement('div');
    sheet.setAttribute('role', 'dialog');
    document.body.appendChild(sheet);

    render(<UpdateBar />);
    // a sheet is open, so the update waits for the reader
    act(() => requestUpdate());
    expect(screen.getByText('في تحديث جديد')).toBeTruthy();
    expect(isPending()).toBe(true);

    fireEvent.click(screen.getByRole('button'));
    expect(updater).toHaveBeenCalledWith(true);
    expect(isPending()).toBe(false);
    void applyPendingUpdate;
  });
});
