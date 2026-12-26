// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { DATA_DEFAULTS, useSettings } from '../../app/store';

const FAKE = {
  surahs: [
    { n: 1, name: 'الفاتحة', type: 'مكية', ayahs: Array.from({ length: 7 }, (_, i) => `آية ${i + 1}`) },
    { n: 2, name: 'البقرة', type: 'مدنية', ayahs: Array.from({ length: 286 }, (_, i) => `آية ب ${i + 1}`) },
  ],
};

vi.mock('./useQuran', () => ({
  useQuran: () => ({ data: FAKE, error: null, loading: false }),
}));

const { MushafPage } = await import('./MushafPage');

beforeEach(() => {
  localStorage.clear();
  useSettings.setState({ ...DATA_DEFAULTS, mushafPage: 1, lastRead: { surah: 2, ayah: 255, name: 'البقرة' } });
});
afterEach(cleanup);

describe('opening a mushaf page', () => {
  it('records the page and leaves the marked position alone', async () => {
    render(
      <MemoryRouter initialEntries={['/mushaf/3']}>
        <Routes>
          <Route path="/mushaf/:page" element={<MushafPage />} />
        </Routes>
      </MemoryRouter>,
    );
    await waitFor(() => expect(useSettings.getState().mushafPage).toBe(3));
    // the position he marked on purpose is not overwritten by browsing
    expect(useSettings.getState().lastRead).toEqual({ surah: 2, ayah: 255, name: 'البقرة' });
  });
});
