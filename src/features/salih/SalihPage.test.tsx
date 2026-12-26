// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const FAKE = {
  surahs: [
    { n: 2, name: 'البقرة', type: 'مدنية', ayahs: Array.from({ length: 286 }, (_, i) => `آية ${i + 1}`) },
    { n: 94, name: 'الشرح', type: 'مكية', ayahs: Array.from({ length: 8 }, (_, i) => `آية الشرح ${i + 1}`) },
    { n: 14, name: 'إبراهيم', type: 'مكية', ayahs: Array.from({ length: 52 }, (_, i) => `آية إبراهيم ${i + 1}`) },
    { n: 39, name: 'الزمر', type: 'مكية', ayahs: Array.from({ length: 75 }, (_, i) => `آية الزمر ${i + 1}`) },
    { n: 93, name: 'الضحى', type: 'مكية', ayahs: Array.from({ length: 11 }, (_, i) => `آية الضحى ${i + 1}`) },
    { n: 65, name: 'الطلاق', type: 'مدنية', ayahs: Array.from({ length: 12 }, (_, i) => `آية الطلاق ${i + 1}`) },
    { n: 13, name: 'الرعد', type: 'مدنية', ayahs: Array.from({ length: 43 }, (_, i) => `آية الرعد ${i + 1}`) },
    { n: 20, name: 'طه', type: 'مكية', ayahs: Array.from({ length: 135 }, (_, i) => `آية طه ${i + 1}`) },
  ],
};

vi.mock('../quran/useQuran', () => ({
  useQuran: () => ({ data: FAKE, error: null, loading: false }),
}));

const { SalihPage } = await import('./SalihPage');

const renderPage = () =>
  render(
    <MemoryRouter>
      <SalihPage />
    </MemoryRouter>,
  );

afterEach(cleanup);

describe('صالح', () => {
  it('opens on a theme of the day with a verse read from the Qurʾan file', () => {
    renderPage();
    expect(screen.getByText('صالح')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'الصبر' })).toBeTruthy();
    expect(screen.getByText(/سورة /)).toBeTruthy();
  });

  it('shows a hadith with its collection and number when a theme has one', () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'النية' }));
    expect(screen.getByText(/إنَّما الأعمالُ بالنِّيَّات/)).toBeTruthy();
    expect(screen.getByText('صحيح البخاري، حديث ١')).toBeTruthy();
  });

  it('shows a verse range for a theme that spans two ayahs', () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'الضيق' }));
    expect(screen.getByText(/آية الشرح 5/)).toBeTruthy();
    expect(screen.getByText('سورة الشرح ٥–٦')).toBeTruthy();
  });

  it('says nothing is generated and offers the journal', () => {
    renderPage();
    expect(screen.getByText(/من غير أي نموذج ذكاء اصطناعي/)).toBeTruthy();
    expect(screen.getByText('اكتب خاطرة في يومياتي')).toBeTruthy();
  });

  it('sets the verse in the Qurʾan face, not the interface face', () => {
    renderPage();
    const verse = document.querySelector('p[dir="rtl"]') as HTMLElement;
    expect(verse).toBeTruthy();
    expect(verse.style.fontFamily).toContain('Amiri Quran');
  });
});
