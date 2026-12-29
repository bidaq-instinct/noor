// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = {
  native: true,
  display: 'granted' as string,
  requestResult: 'granted' as string,
  exact: 'granted' as string,
  calls: [] as string[],
  throws: false,
  openThrows: false,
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
    return { display: state.requestResult };
  },
  checkExactNotificationSetting: async () => {
    state.calls.push('exact');
    return { exact_alarm: state.exact };
  },
});

const settingsBridge = {
  openNotificationSettings: async () => {
    state.calls.push('openSettings');
    if (state.openThrows) throw new Error('no activity');
    return { ok: true };
  },
};

vi.mock('@capacitor/local-notifications', () => ({ LocalNotifications: plugin }));
vi.mock('@capacitor/core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@capacitor/core')>();
  return {
    ...actual,
    Capacitor: { ...actual.Capacitor, isNativePlatform: () => state.native },
    registerPlugin: (name: string) =>
      name === 'NoorSettings' ? settingsBridge : actual.registerPlugin(name),
  };
});

const load = () => import('./notifications');

beforeEach(() => {
  vi.resetModules();
  Object.assign(state, {
    native: true,
    display: 'granted',
    requestResult: 'granted',
    exact: 'granted',
    calls: [],
    throws: false,
    openThrows: false,
  });
});

describe('asking for the notification permission', () => {
  it('does not ask a phone that already allows notifications', async () => {
    const { ensurePermission } = await load();
    expect(await ensurePermission()).toBe('ok');
    expect(state.calls).toEqual(['check', 'exact']);
  });

  it('asks once when the phone has not granted it yet', async () => {
    state.display = 'denied';
    state.requestResult = 'granted';
    const { ensurePermission } = await load();
    expect(await ensurePermission()).toBe('ok');
    expect(state.calls).toEqual(['check', 'request', 'exact']);
  });

  it('reports denied when the request comes back refused', async () => {
    state.display = 'denied';
    state.requestResult = 'denied';
    const { ensurePermission } = await load();
    expect(await ensurePermission()).toBe('denied');
  });

  it('reports the exact-alarm gap without blocking the permission', async () => {
    state.display = 'denied';
    state.requestResult = 'granted';
    state.exact = 'denied';
    const { ensurePermission } = await load();
    expect(await ensurePermission()).toBe('exact-needed');
  });

  it('says error instead of throwing when the plugin call itself fails', async () => {
    // this used to reject out of the settings switch and leave it dead
    state.throws = true;
    const { ensurePermission } = await load();
    await expect(ensurePermission()).resolves.toBe('error');
  });
});

describe('reading the phone state without prompting', () => {
  it('never asks the phone, only reads it', async () => {
    state.display = 'denied';
    const { notificationPermission } = await load();
    expect(await notificationPermission()).toBe('denied');
    expect(state.calls).toEqual(['check']);
  });

  it('is unsupported on the web build', async () => {
    state.native = false;
    const { notificationPermission, ensurePermission, openNotificationSettings } = await load();
    expect(await notificationPermission()).toBe('unsupported');
    expect(await ensurePermission()).toBe('unsupported');
    expect(await openNotificationSettings()).toBe(false);
    expect(state.calls).toEqual([]);
  });
});

describe('the way out to the phone screen', () => {
  it('opens the app notification settings through the native bridge', async () => {
    const { openNotificationSettings } = await load();
    expect(await openNotificationSettings()).toBe(true);
    expect(state.calls).toEqual(['openSettings']);
  });

  it('returns false instead of throwing when the screen cannot be opened', async () => {
    state.openThrows = true;
    const { openNotificationSettings } = await load();
    expect(await openNotificationSettings()).toBe(false);
  });
});
