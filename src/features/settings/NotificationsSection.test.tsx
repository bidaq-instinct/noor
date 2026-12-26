// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { DATA_DEFAULTS, useSettings } from '../../app/store';

// the web build: no Capacitor, so no notification channel at all
vi.mock('../../lib/notifications', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../lib/notifications')>();
  return { ...actual, isNative: () => false };
});

const { NotificationsSection } = await import('./NotificationsSection');

const toggle = (label: string) => screen.getByLabelText(label) as HTMLInputElement;

beforeEach(() => {
  localStorage.clear();
  useSettings.setState({ ...DATA_DEFAULTS });
});
afterEach(cleanup);

describe('notifications on the web', () => {
  it('does not offer a master switch that cannot work', () => {
    render(<NotificationsSection />);
    const master = toggle('تفعيل إشعارات الصلاة والأذكار');
    expect(master.disabled).toBe(true);
    expect(screen.getByText(/مفيش إشعارات خالص/)).toBeTruthy();
  });

  it('does not show children as available under an unavailable master', () => {
    render(<NotificationsSection />);
    expect(toggle('صوت الأذان (نصر الدين طوبار)').disabled).toBe(true);
    expect(toggle('تذكيرات الأذكار').disabled).toBe(true);
    expect(toggle('تذكير ورد الختمة').disabled).toBe(true);
  });

  it('cannot be flipped from the web at all', () => {
    render(<NotificationsSection />);
    const master = toggle('تفعيل إشعارات الصلاة والأذكار');
    fireEvent.click(master);
    expect(useSettings.getState().notif.enabled).toBe(DATA_DEFAULTS.notif.enabled);
  });
});
