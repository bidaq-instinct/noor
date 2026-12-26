// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { TawbaPage } from './TawbaPage';
import { todayKey, useSettings } from '../../app/store';

const renderPage = () =>
  render(
    <MemoryRouter>
      <TawbaPage />
    </MemoryRouter>,
  );

beforeEach(() => {
  localStorage.clear();
  useSettings.setState({ tawba: { mood: {}, entries: [] }, sunan: {} });
});

afterEach(() => {
  cleanup();
});

describe('TawbaPage', () => {
  it('shows the mood row, the sunan list and the verse of the day', () => {
    renderPage();
    expect(screen.getByText('يومياتي')).toBeTruthy();
    expect(screen.getByText('سنن اليوم')).toBeTruthy();
    expect(screen.getByText('آية اليوم')).toBeTruthy();
    expect(screen.getByLabelText('السواك')).toBeTruthy();
  });

  it('records the mood and ticks a sunnah', () => {
    renderPage();
    fireEvent.click(screen.getByText('شاكر'));
    expect(useSettings.getState().tawba.mood[todayKey()]).toBe('grateful');

    fireEvent.click(screen.getByLabelText('الوتر'));
    expect(useSettings.getState().sunan[todayKey()]).toEqual(['witr']);
  });

  it('saves a journal entry from the box', () => {
    renderPage();
    const box = screen.getByLabelText('خاطرة');
    fireEvent.change(box, { target: { value: 'الحمد لله على يوم هادي' } });
    fireEvent.click(screen.getByText('احفظ'));
    expect(useSettings.getState().tawba.entries[0].text).toBe('الحمد لله على يوم هادي');
    expect(screen.getByText('الحمد لله على يوم هادي')).toBeTruthy();
  });

  it('opens the composer with the question carried in from صالح', async () => {
    const question = 'إيه أكتر حاجة محتاجة صبر في يومك دلوقتي؟';
    render(
      <MemoryRouter initialEntries={[`/tawba?draft=${encodeURIComponent(question)}`]}>
        <TawbaPage />
      </MemoryRouter>,
    );
    const box = (await screen.findByLabelText('خاطرة')) as HTMLTextAreaElement;
    expect(box.value).toBe(question);
    // and saving it keeps the words the reader arrived with
    fireEvent.click(screen.getByRole('button', { name: 'احفظ' }));
    expect(useSettings.getState().tawba.entries[0].text).toBe(question);
  });
});
