// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { DuaPage } from './DuaPage';
import { DATA_DEFAULTS, useSettings } from '../../app/store';

const SECTIONS = [
  'الصباح والمساء',
  'بعد الصلاة',
  'النوم',
  'الاستيقاظ',
  'الهم والكرب',
  'أذكار اليوم',
  'التسبيح والاستغفار',
  'أدعية متفرقة',
  'أذكار الصلاة',
].map((t) => ({ t, items: Array.from({ length: 30 }, (_, i) => ({ x: `دعاء ${t} ${i}`, r: 1 })) }));

beforeEach(() => {
  localStorage.clear();
  useSettings.setState({ ...DATA_DEFAULTS, favorites: [] });
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ json: async () => SECTIONS })),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('DuaPage', () => {
  it('renders the groups and the duʿā text', async () => {
    render(
      <MemoryRouter>
        <DuaPage />
      </MemoryRouter>,
    );
    expect(screen.getByText('الأدعية')).toBeTruthy();
    expect((await screen.findAllByText('همّ وكرب')).length).toBeGreaterThan(0);
    // the distress group starts at section 4, item 0
    expect(screen.getByText('دعاء الهم والكرب 0')).toBeTruthy();
    // and the istighfar group includes the 100x istighfar from the morning section
    expect(screen.getByText('دعاء الصباح والمساء 21')).toBeTruthy();
  });

  it('saves a duʿā to the favourites', async () => {
    render(
      <MemoryRouter>
        <DuaPage />
      </MemoryRouter>,
    );
    const stars = await screen.findAllByLabelText('ضيف للمفضلة');
    fireEvent.click(stars[0]);
    expect(useSettings.getState().favorites.length).toBe(1);
  });

  it('shows a real empty state when nothing is saved yet, instead of a blank screen', async () => {
    render(
      <MemoryRouter>
        <DuaPage />
      </MemoryRouter>,
    );
    await screen.findAllByText('همّ وكرب');
    fireEvent.click(screen.getByRole('button', { name: /المفضلة/ }));
    expect(screen.getByText('لسه مفيش أدعية في المفضلة')).toBeTruthy();
    expect(screen.getByRole('button', { name: /رجّع كل الأدعية/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /رجّع كل الأدعية/ }));
    expect(screen.getByText('دعاء الهم والكرب 0')).toBeTruthy();
  });

  it('names the control that saves a duʿā, and counts what is saved', async () => {
    render(
      <MemoryRouter>
        <DuaPage />
      </MemoryRouter>,
    );
    await screen.findAllByText('همّ وكرب');
    expect(screen.getByText(/جنب الدعاء تحفظه في المفضلة/)).toBeTruthy();
    fireEvent.click(screen.getAllByLabelText('ضيف للمفضلة')[0]);
    expect(useSettings.getState().favorites).toHaveLength(1);
    expect(screen.getByRole('button', { name: /المفضلة \(1\)/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /المفضلة \(1\)/ }));
    expect(screen.queryByText('لسه مفيش أدعية في المفضلة')).toBeNull();
  });
});
