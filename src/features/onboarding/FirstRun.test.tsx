// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useSettings } from '../../app/store';

const ensurePermission = vi.fn(async () => 'ok' as const);
const sendTestNotification = vi.fn(async () => ({ ok: true }));

vi.mock('../../lib/notifications', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../lib/notifications')>();
  return {
    ...actual,
    ensurePermission: () => ensurePermission(),
    sendTestNotification: () => sendTestNotification(),
  };
});

const { FirstRun } = await import('./FirstRun');

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
/** the city step is not passed until the reader confirms or picks a city */
const confirmCity = () => click(/أنا في القاهرة/);

beforeEach(() => {
  ensurePermission.mockClear();
  sendTestNotification.mockClear();
  useSettings.setState({
    onboarded: false,
    habits: [],
    habitLog: {},
    habitReminderOn: false,
    city: { name: 'القاهرة', lat: 30.0444, lng: 31.2357 },
  });
});
afterEach(cleanup);

describe('first run', () => {
  it('opens on the city step, not a welcome carousel', () => {
    render(<FirstRun />);
    expect(screen.getByRole('heading', { name: 'مدينتك' })).toBeTruthy();
    expect(screen.getByText(/خطوة 1 من 4/)).toBeTruthy();
  });

  it('does not move on from the city step until the reader confirms a city', () => {
    render(<FirstRun />);
    const next = screen.getByRole('button', { name: 'التالي' }) as HTMLButtonElement;
    expect(next.disabled).toBe(true);
    expect(screen.getByText('إنت في القاهرة؟')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /أنا في القاهرة/ }));
    expect((screen.getByRole('button', { name: 'التالي' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('counts a city picked from the list as the answer', () => {
    render(<FirstRun />);
    fireEvent.click(screen.getByRole('button', { name: /اختار مدينة تانية/ }));
    // the sheet is real and in front of the reader, not a dim overlay
    expect(screen.getByRole('button', { name: /استخدم موقعي/ })).toBeTruthy();
  });

  it('skips everything without asking for any permission', () => {
    render(<FirstRun />);
    click('تخطي الآن');
    expect(useSettings.getState().onboarded).toBe(true);
    expect(ensurePermission).not.toHaveBeenCalled();
  });

  it('walks the four steps and finishes on ابدأ', async () => {
    render(<FirstRun />);
    confirmCity();
    click('التالي');
    expect(await screen.findByRole('heading', { name: 'طريقة حساب المواقيت' })).toBeTruthy();
    click('التالي');
    expect(await screen.findByRole('heading', { name: 'تنبيهات الصلاة' })).toBeTruthy();
    click('التالي');
    expect(await screen.findByRole('heading', { name: 'خطتك الأولى' })).toBeTruthy();
    // still no permission prompt just because the steps are on screen
    expect(ensurePermission).not.toHaveBeenCalled();
    click('ابدأ');
    await waitFor(() => expect(useSettings.getState().onboarded).toBe(true));
  });

  it('turns the questionnaire answers into habits when the plan step finishes', async () => {
    render(<FirstRun />);
    confirmCity();
    click('التالي');
    click('التالي');
    click('التالي');
    await screen.findByRole('heading', { name: 'خطتك الأولى' });
    // nothing is answered for the reader: the plan is empty until they choose
    expect(screen.getByText('مفيش عادات لسه في خطتك')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'صفحة في اليوم' }));
    expect(screen.getByText('عادة واحدة في خطتك')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'صدقة' }));
    fireEvent.click(screen.getByRole('button', { name: 'بعد الفجر' }));
    expect(screen.getByText('عادتين في خطتك')).toBeTruthy();
    click('ابدأ');
    const habits = useSettings.getState().habits;
    expect(habits.map((h) => h.name)).toEqual(['ورد القرآن — صفحة', 'صدقة']);
    expect(habits[0].reminder).toEqual({ hour: 5, minute: 30 });
    await waitFor(() => expect(useSettings.getState().onboarded).toBe(true));
  });

  it('leaves the habits page empty when the plan step is skipped', async () => {
    render(<FirstRun />);
    confirmCity();
    click('التالي');
    click('التالي');
    click('التالي');
    await screen.findByRole('heading', { name: 'خطتك الأولى' });
    click('تخطي الآن');
    expect(useSettings.getState().habits).toHaveLength(0);
    expect(useSettings.getState().onboarded).toBe(true);
  });

  it('asks for the notification permission only after the enable button is tapped', async () => {
    render(<FirstRun />);
    confirmCity();
    click('التالي');
    click('التالي');
    await screen.findByRole('heading', { name: 'تنبيهات الصلاة' });
    click('شغّل التنبيهات وجرّبها');
    await waitFor(() => expect(ensurePermission).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(sendTestNotification).toHaveBeenCalledTimes(1));
    expect(screen.getByText(/هتوصلك تجربة/)).toBeTruthy();
  });

  it('shows the app mark and offers one way out, not two', () => {
    render(<FirstRun />);
    expect(screen.getByText('نور')).toBeTruthy();
    expect(screen.getByText('مواقيت وأذكار ومصحف')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /تخطي/ })).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'تعديل لاحقًا' })).toBeNull();
  });
});
