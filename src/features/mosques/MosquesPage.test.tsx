// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { useSettings } from '../../app/store';

const DATA = {
  source: 'OpenStreetMap',
  mosques: [
    { id: 'azhar', name: 'الجامع الأزهر', city: 'القاهرة', lat: 30.0457539, lng: 31.2626775 },
    { id: 'mina', name: 'مسجد الميناء', city: 'الغردقة', lat: 27.2294083, lng: 33.842947 },
    { id: 'ghost', name: 'خارج مصر', city: 'بيروت', lat: 33.7, lng: 35.9 },
  ],
};

const { MosquesPage } = await import('./MosquesPage');

const renderPage = () =>
  render(
    <MemoryRouter>
      <MosquesPage />
    </MemoryRouter>,
  );

beforeEach(() => {
  useSettings.setState({ city: { name: 'القاهرة', lat: 30.0444, lng: 31.2357 } });
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => DATA })));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('المساجد', () => {
  it('lists the mosques nearest first from the city in the settings', async () => {
    renderPage();
    expect(await screen.findByText('الجامع الأزهر')).toBeTruthy();
    const names = screen.getAllByText(/الجامع الأزهر|مسجد الميناء/).map((el) => el.textContent);
    expect(names[0]).toBe('الجامع الأزهر');
    expect(screen.getByText(/بترتّب من القاهرة/)).toBeTruthy();
  });

  it('drops a mosque outside Egypt', async () => {
    renderPage();
    await screen.findByText('الجامع الأزهر');
    expect(screen.queryByText('خارج مصر')).toBeNull();
  });

  it('links each mosque to the phone map app with its real coordinates', async () => {
    renderPage();
    await screen.findByText('الجامع الأزهر');
    const links = screen.getAllByRole('link', { name: /الخريطة/ });
    // the first card is the nearest mosque, al-Azhar, so its link carries its coordinates
    expect(links[0].getAttribute('href')).toContain('30.0457539%2C31.2626775');
  });

  it('re-sorts from the live location when the reader asks for it', async () => {
    vi.stubGlobal('navigator', {
      geolocation: {
        getCurrentPosition: (ok: (p: unknown) => void) =>
          ok({ coords: { latitude: 27.2, longitude: 33.8 } }),
      },
    });
    renderPage();
    await screen.findByText('الجامع الأزهر');
    fireEvent.click(screen.getByRole('button', { name: 'استخدم موقعي' }));
    await waitFor(() => expect(screen.getByText(/بترتّب من موقعك/)).toBeTruthy());
    const names = screen.getAllByText(/الجامع الأزهر|مسجد الميناء/).map((el) => el.textContent);
    expect(names[0]).toBe('مسجد الميناء');
  });
});
