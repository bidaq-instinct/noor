// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { useSettings } from '../../app/store';
import { qiblaBearing } from '../../lib/qibla';

const { QiblaPage } = await import('./QiblaPage');

const stop = vi.fn();
const fakeStream = { getTracks: () => [{ stop }] };

const renderPage = () =>
  render(
    <MemoryRouter>
      <QiblaPage />
    </MemoryRouter>,
  );

const setCamera = (impl: (() => Promise<unknown>) | null) => {
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: impl ? { getUserMedia: impl } : undefined,
  });
};

beforeEach(() => {
  stop.mockClear();
  useSettings.setState({ city: { name: 'القاهرة', lat: 30.0444, lng: 31.2357 } });
});
afterEach(() => {
  cleanup();
  setCamera(null);
});

/** a phone that has a compass: jsdom has no DeviceOrientationEvent at all */
const installCompass = () => {
  class FakeOrientation extends Event {
    webkitCompassHeading: number;
    constructor(heading: number) {
      super('deviceorientation');
      this.webkitCompassHeading = heading;
    }
  }
  Object.defineProperty(window, 'DeviceOrientationEvent', {
    configurable: true,
    value: FakeOrientation,
  });
  return (heading: number) => window.dispatchEvent(new FakeOrientation(heading));
};

const bearing = qiblaBearing(30.0444, 31.2357);

describe('القبلة والكاميرا', () => {
  it('does not touch the camera until the button is tapped', () => {
    const getUserMedia = vi.fn(async () => fakeStream);
    setCamera(getUserMedia);
    renderPage();
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /شغّل الكاميرا/ })).toBeTruthy();
  });

  it('shows the camera behind the dial and stops it when closed', async () => {
    const getUserMedia = vi.fn(async () => fakeStream);
    setCamera(getUserMedia);
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: /شغّل الكاميرا/ }));
    await waitFor(() => expect(getUserMedia).toHaveBeenCalledTimes(1));
    expect(await screen.findByLabelText('صورة الكاميرا')).toBeTruthy();
    fireEvent.click(await screen.findByRole('button', { name: /اقفل الكاميرا/ }));
    expect(stop).toHaveBeenCalled();
  });

  it('says so when the camera permission is refused, and keeps the dial working', async () => {
    setCamera(async () => {
      throw new Error('denied');
    });
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: /شغّل الكاميرا/ }));
    expect(await screen.findByText(/إذن الكاميرا ما اتفتحش/)).toBeTruthy();
    expect(screen.getByText('شغّل البوصلة')).toBeTruthy();
  });

  it('says so when the device has no camera to give', () => {
    setCamera(null);
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: /شغّل الكاميرا/ }));
    expect(screen.getByText(/مش بيدّي كاميرا/)).toBeTruthy();
  });

  it('says so when the compass is not available instead of staying silent', async () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'شغّل البوصلة' }));
    // jsdom has no DeviceOrientationEvent, which is the "no compass" case
    expect(await screen.findByText(/مفيهوش حساس بوصلة/)).toBeTruthy();
  });

  it('says it is lined up when the phone points at the qibla, and stops saying it when it drifts', async () => {
    const point = installCompass();
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'شغّل البوصلة' }));
    point(bearing + 1);
    expect(await screen.findByText(/متوازي مع القبلة/)).toBeTruthy();
    expect(screen.queryByText(/البوصلة شغالة/)).toBeNull();
    point(bearing + 90);
    expect(await screen.findByText(/البوصلة شغالة/)).toBeTruthy();
    expect(screen.queryByText(/متوازي مع القبلة/)).toBeNull();
  });
});
