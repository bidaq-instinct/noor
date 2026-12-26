// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { DATA_DEFAULTS, useSettings } from '../../app/store';

const native = { value: false };
vi.mock('../../lib/notifications', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../lib/notifications')>();
  return { ...actual, isNative: () => native.value };
});

const { DhikrRemindersSection } = await import('./DhikrRemindersSection');

beforeEach(() => {
  localStorage.clear();
  useSettings.setState({ ...DATA_DEFAULTS });
});
afterEach(cleanup);

describe('the adhkar reminder rows on the web', () => {
  it('locks the switches and says why, instead of leaving live controls that never fire', () => {
    render(<DhikrRemindersSection />);
    const switches = screen.getAllByRole('checkbox') as HTMLInputElement[];
    expect(switches.length).toBeGreaterThan(0);
    for (const input of switches) expect(input.disabled).toBe(true);
    expect(screen.getByText(/بتتبعت من تطبيق الأندرويد بس/)).toBeTruthy();
  });

  it('leaves them working on the phone', () => {
    native.value = true;
    render(<DhikrRemindersSection />);
    for (const input of screen.getAllByRole('checkbox') as HTMLInputElement[]) {
      expect(input.disabled).toBe(false);
    }
    expect(screen.queryByText(/بتتبعت من تطبيق الأندرويد بس/)).toBeNull();
  });
});
