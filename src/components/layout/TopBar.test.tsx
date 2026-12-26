// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { useSettings } from '../../app/store';
import { TopBar } from './TopBar';

const renderAt = (route: string) =>
  render(
    <MemoryRouter initialEntries={[route]}>
      <TopBar />
    </MemoryRouter>,
  );

beforeEach(() => {
  useSettings.setState({
    profiles: [{ id: 'p1', name: 'أنا' }],
    activeProfileId: 'p1',
  });
});
afterEach(cleanup);

describe('TopBar', () => {
  it('names the screen under نور instead of repeating the app name', () => {
    renderAt('/salih');
    expect(screen.getAllByText('نور')).toHaveLength(1);
    expect(screen.getByText('صالح')).toBeTruthy();
  });

  it('names the mosque screen', () => {
    renderAt('/mosques');
    expect(screen.getAllByText('نور')).toHaveLength(1);
    expect(screen.getByText('المساجد')).toBeTruthy();
  });

  it('keeps the tagline on the home screen', () => {
    renderAt('/');
    expect(screen.getByText('مواقيت وأذكار ومصحف')).toBeTruthy();
  });

  it('calls every surah screen المصحف', () => {
    renderAt('/quran/2');
    expect(screen.getByText('المصحف')).toBeTruthy();
  });

  it('shows no line at all on a route it does not know', () => {
    renderAt('/not-a-real-screen');
    expect(screen.getAllByText('نور')).toHaveLength(1);
  });
});
