// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { DownloadsPage } from './DownloadsPage';
import { DATA_DEFAULTS, useSettings } from '../../app/store';

const SURAHS = [
  { n: 1, name: 'الفاتحة', type: 'مكية', ayahs: ['بِسْمِ'] },
  { n: 2, name: 'البقرة', type: 'مدنية', ayahs: ['الم'] },
  { n: 112, name: 'الإخلاص', type: 'مكية', ayahs: ['قل هو'] },
];
/**
 * The shape loadPageMeta reads: one entry per surah, holding the juz of each of
 * its ayahs. Surah 2 opens in juz 2 and surah 112 in juz 30, as in the real map.
 */
const META = {
  page: Array.from({ length: 114 }, () => [1]),
  juz: Array.from({ length: 114 }, (_, i) => [i + 1 === 2 ? 2 : i + 1 === 112 ? 30 : 1]),
};

beforeEach(() => {
  localStorage.clear();
  useSettings.setState({ ...DATA_DEFAULTS });
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const body = String(url).includes('pages.json') ? META : { surahs: SURAHS };
      return { ok: true, json: async () => body };
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const renderPage = () =>
  render(
    <MemoryRouter>
      <DownloadsPage />
    </MemoryRouter>,
  );

describe('the surah list', () => {
  it('groups the surahs by juz and keeps a group closed until it is opened', async () => {
    renderPage();
    expect(await screen.findByText('الجزء ١')).toBeTruthy();
    expect(screen.getByText('الجزء ٢')).toBeTruthy();
    expect(screen.getByText('الجزء ٣٠')).toBeTruthy();
    // 114 rows in one list was 7,413 px: the names are behind their group
    expect(screen.queryByText('الفاتحة')).toBeNull();
    fireEvent.click(screen.getByText('الجزء ١'));
    expect(await screen.findByText('الفاتحة')).toBeTruthy();
    expect(screen.queryByText('البقرة')).toBeNull();
  });

  it('finds a surah by name without opening its group', async () => {
    renderPage();
    await screen.findByText('الجزء ١');
    fireEvent.change(screen.getByLabelText('دوّر على سورة'), { target: { value: 'البقرة' } });
    expect(await screen.findByText('البقرة')).toBeTruthy();
    expect(screen.queryByText('الفاتحة')).toBeNull();
    expect(screen.queryByText('الجزء ١')).toBeNull();
  });

  it('finds a surah by its number, in Arabic digits', async () => {
    renderPage();
    await screen.findByText('الجزء ١');
    fireEvent.change(screen.getByLabelText('دوّر على سورة'), { target: { value: '١١٢' } });
    expect(await screen.findByText('الإخلاص')).toBeTruthy();
    expect(screen.queryByText('الفاتحة')).toBeNull();
  });

  it('says so when nothing matches instead of showing an empty list', async () => {
    renderPage();
    await screen.findByText('الجزء ١');
    fireEvent.change(screen.getByLabelText('دوّر على سورة'), { target: { value: 'الكهف' } });
    await waitFor(() => expect(screen.getByText('مفيش سورة بالاسم ده.')).toBeTruthy());
  });
});
