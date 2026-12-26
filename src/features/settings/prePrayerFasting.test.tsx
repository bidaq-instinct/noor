// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { DATA_DEFAULTS, useSettings } from '../../app/store';

/** the phone, where these reminders really are delivered */
const native = { value: true };
vi.mock('../../lib/notifications', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../lib/notifications')>();
  return { ...actual, isNative: () => native.value };
});

const { PrePrayerFastingSection } = await import('./PrePrayerFastingSection');

const stored = () => JSON.parse(localStorage.getItem('noor-settings') ?? '{}').state?.notif;

beforeEach(() => {
  native.value = true;
  localStorage.clear();
  useSettings.setState({ ...DATA_DEFAULTS });
});
afterEach(() => cleanup());

describe('the pre-prayer and fasting settings rows', () => {
  it('start switched off and say so', () => {
    render(<PrePrayerFastingSection />);
    const before = screen.getByLabelText('تذكير قبل الصلاة') as HTMLInputElement;
    expect(before.checked).toBe(false);
    expect((screen.getByLabelText('تذكير صيام الأيام البيض') as HTMLInputElement).checked).toBe(false);
    expect((screen.getByLabelText('تذكير صيام الاثنين والخميس') as HTMLInputElement).checked).toBe(false);
    // the offset controls only appear once the switch is on
    expect(screen.queryByLabelText('وقت التذكير قبل الصلاة')).toBeNull();
    expect(screen.queryByLabelText('وقت تذكير الصيام')).toBeNull();
  });

  it('turns the pre-prayer reminder on with a chosen offset and stores both', async () => {
    render(<PrePrayerFastingSection />);
    screen.getByLabelText('تذكير قبل الصلاة').click();
    await waitFor(() => expect(useSettings.getState().notif.prePrayer?.enabled).toBe(true));
    expect(useSettings.getState().notif.prePrayer?.minutes).toBe(10);
    expect(stored().prePrayer).toEqual({ enabled: true, minutes: 10 });
    // the row says what it will do
    expect(screen.getByText('قبل كل صلاة ١٠ د')).toBeTruthy();
    // and the offset control is there to change
    expect(screen.getByLabelText('وقت التذكير قبل الصلاة')).toBeTruthy();
  });

  it('keeps the fasting switches independent and stores them', async () => {
    render(<PrePrayerFastingSection />);
    screen.getByLabelText('تذكير صيام الأيام البيض').click();
    await waitFor(() => expect(useSettings.getState().notif.fasting?.whiteDays).toBe(true));
    expect(useSettings.getState().notif.fasting?.weekdays).toBe(false);
    expect(stored().fasting).toMatchObject({ whiteDays: true, weekdays: false, anchor: 'fajr' });

    screen.getByLabelText('تذكير صيام الاثنين والخميس').click();
    await waitFor(() => expect(useSettings.getState().notif.fasting?.weekdays).toBe(true));
    expect(useSettings.getState().notif.fasting?.whiteDays).toBe(true);
    // the time control appears once either switch is on
    expect(screen.getByLabelText('وقت تذكير الصيام')).toBeTruthy();
  });

  it('does not touch the reminders that were already there', async () => {
    const before = useSettings.getState().notif;
    render(<PrePrayerFastingSection />);
    screen.getByLabelText('تذكير قبل الصلاة').click();
    await waitFor(() => expect(useSettings.getState().notif.prePrayer?.enabled).toBe(true));
    const after = useSettings.getState().notif;
    expect(after.enabled).toBe(before.enabled);
    expect(after.prayers).toEqual(before.prayers);
    expect(after.dhikrReminders).toEqual(before.dhikrReminders);
    expect(after.khatma).toEqual(before.khatma);
  });

  it('locks every switch in a browser, where no reminder can be delivered', () => {
    native.value = false;
    render(<PrePrayerFastingSection />);
    for (const label of ['تذكير قبل الصلاة', 'تذكير صيام الأيام البيض', 'تذكير صيام الاثنين والخميس']) {
      const input = screen.getByLabelText(label) as HTMLInputElement;
      expect(input.disabled).toBe(true);
      // and the track is never painted in the on colour
      const track = input.parentElement?.querySelector('span[aria-hidden]');
      expect(track?.className).not.toContain('bg-accent');
    }
    expect(screen.getByText(/بتوصل من تطبيق الأندرويد بس/)).toBeTruthy();
  });
});
