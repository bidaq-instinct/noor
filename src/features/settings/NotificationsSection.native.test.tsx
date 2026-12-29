// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

const state = {
  display: 'granted' as string,
  requestResult: 'granted' as string,
  calls: [] as string[],
  throws: false,
};


/**
 * Capacitor hands back a proxy whose `then` throws the moment it is awaited
 * ("LocalNotifications.then() is not implemented"). Mirroring that is what makes
 * these tests catch the regression that killed the switch: awaiting the plugin
 * object itself instead of one of its methods.
 */
const asCapacitorProxy = <T extends object>(target: T): T =>
  new Proxy(target, {
    get(obj, prop) {
      if (prop === 'then') {
        return (_ok: unknown, fail: (e: Error) => void) =>
          fail(new Error('"LocalNotifications.then()" is not implemented on android'));
      }
      return Reflect.get(obj, prop);
    },
  });

const plugin = asCapacitorProxy({
  checkPermissions: async () => {
    state.calls.push('check');
    if (state.throws) throw new Error('bridge is gone');
    return { display: state.display };
  },
  requestPermissions: async () => {
    state.calls.push('request');
    state.display = state.requestResult;
    return { display: state.requestResult };
  },
  checkExactNotificationSetting: async () => ({ exact_alarm: 'granted' }),
  changeExactNotificationSetting: async () => ({}),
  createChannel: async () => ({}),
  getPending: async () => ({ notifications: [] }),
  cancel: async () => ({}),
  schedule: async () => ({}),
  addListener: async () => ({ remove: async () => {} }),
});

const settingsBridge = {
  openNotificationSettings: async () => {
    state.calls.push('openSettings');
    return { ok: true };
  },
};

vi.mock('@capacitor/local-notifications', () => ({ LocalNotifications: plugin }));
vi.mock('@capacitor/core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@capacitor/core')>();
  return {
    ...actual,
    Capacitor: { ...actual.Capacitor, isNativePlatform: () => true },
    registerPlugin: (name: string) =>
      name === 'NoorSettings' ? settingsBridge : actual.registerPlugin(name),
  };
});

const { useSettings } = await import('../../app/store');
const { NotificationsSection } = await import('./NotificationsSection');

const master = () => screen.getByLabelText('تفعيل إشعارات الصلاة والأذكار') as HTMLInputElement;
const settingsButton = () => screen.queryByRole('button', { name: 'افتح إعدادات إشعارات نور' });
const settle = () => new Promise((r) => setTimeout(r, 20));

beforeEach(() => {
  localStorage.clear();
  Object.assign(state, { display: 'granted', requestResult: 'granted', calls: [], throws: false });
  useSettings.setState({ notif: { ...useSettings.getState().notif, enabled: false } });
});
afterEach(cleanup);

describe('the notifications switch', () => {
  it('turns on when the phone allows notifications', async () => {
    state.display = 'denied';
    state.requestResult = 'granted';
    render(<NotificationsSection />);
    fireEvent.click(master());
    await settle();
    expect(useSettings.getState().notif.enabled).toBe(true);
    expect(settingsButton()).toBeNull();
  });

  it('never just does nothing: a refused request offers the phone screen right under the switch', async () => {
    // the state MIUI leaves a fresh install in: the request comes back denied and
    // the app can never ask again, so the switch alone cannot turn it on
    state.display = 'denied';
    state.requestResult = 'denied';
    render(<NotificationsSection />);
    fireEvent.click(master());
    await settle();
    expect(useSettings.getState().notif.enabled).toBe(false);
    expect(settingsButton()).not.toBeNull();
  });

  it('says so and offers the phone screen when the plugin call itself throws', async () => {
    // a rejected plugin call used to leave the switch dead with no message at all
    state.throws = true;
    render(<NotificationsSection />);
    fireEvent.click(master());
    await settle();
    expect(useSettings.getState().notif.enabled).toBe(false);
    expect(settingsButton()).not.toBeNull();
  });

  it('the offered button opens the phone notification settings', async () => {
    state.display = 'denied';
    state.requestResult = 'denied';
    render(<NotificationsSection />);
    fireEvent.click(master());
    await settle();
    fireEvent.click(settingsButton()!);
    await settle();
    expect(state.calls).toContain('openSettings');
  });

  it('a saved "on" over a phone that blocks the app reads off, with the way out shown', async () => {
    state.display = 'denied';
    useSettings.setState({ notif: { ...useSettings.getState().notif, enabled: true } });
    render(<NotificationsSection />);
    await settle();
    expect(master().checked).toBe(false);
    expect(settingsButton()).not.toBeNull();
  });

  it('turns off without asking the phone anything', async () => {
    useSettings.setState({ notif: { ...useSettings.getState().notif, enabled: true } });
    render(<NotificationsSection />);
    await settle();
    fireEvent.click(master());
    await settle();
    expect(useSettings.getState().notif.enabled).toBe(false);
    expect(state.calls).not.toContain('request');
  });
});
