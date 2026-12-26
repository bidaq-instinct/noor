// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { AdhkarPage } from './AdhkarPage';
import { DATA_DEFAULTS, useSettings } from '../../app/store';

/**
 * The adhkar ship in the service worker's precache. A failed fetch therefore
 * has two different meanings, and the screen used to print the network one
 * either way (audit N-26): say which case it is instead of implying the
 * adhkar need a connection.
 */
const failFetch = () => vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new Error('offline'))));

const setCache = (hit: boolean) =>
  Object.defineProperty(globalThis, 'caches', {
    configurable: true,
    value: { match: vi.fn(async () => (hit ? { ok: true } : undefined)) },
  });

beforeEach(() => {
  localStorage.clear();
  useSettings.setState({ ...DATA_DEFAULTS });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  delete (globalThis as { caches?: unknown }).caches;
  window.location.hash = '';
});

describe('when the adhkar cannot be read', () => {
  it('names the copy that is on the device instead of blaming the connection', async () => {
    setCache(true);
    failFetch();
    render(<AdhkarPage />);
    await waitFor(() => expect(screen.getByText(/محفوظة على الجهاز/)).toBeTruthy());
    expect(screen.queryByText(/اتأكد من الاتصال/)).toBeNull();
  });

  it('says the adhkar work offline once saved, when no copy is on the device yet', async () => {
    setCache(false);
    failFetch();
    render(<AdhkarPage />);
    await waitFor(() => expect(screen.getByText(/بتشتغل أوفلاين/)).toBeTruthy());
    expect(screen.queryByText(/اتأكد من الاتصال/)).toBeNull();
  });
});
