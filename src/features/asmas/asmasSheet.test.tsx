// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AsmasPage } from './AsmasPage';
import { DATA_DEFAULTS, useSettings } from '../../app/store';
import { ASMA_MEANINGS } from '../../lib/asmas';

beforeEach(() => {
  localStorage.clear();
  useSettings.setState({ ...DATA_DEFAULTS, asmaMeaning: true });
});
afterEach(cleanup);

const open = (name: string | RegExp) => {
  render(
    <MemoryRouter>
      <AsmasPage />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole('button', { name }));
};

describe('the asma sheet and its explanation', () => {
  it('shows the explanation by default, without a source line under it', () => {
    open(/الاسم ١:/);
    const meaning = ASMA_MEANINGS[1];
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByText(meaning.text)).toBeTruthy();
    // the source lives on the sources screen, not under the name
    expect(dialog.queryByText(new RegExp(meaning.section.slice(0, 12)))).toBeNull();
    expect(dialog.queryByText(new RegExp(String(meaning.page)))).toBeNull();
  });

  it('says the explanation is off, and where to turn it on, when the switch is off', () => {
    useSettings.setState({ asmaMeaning: false });
    open(/الاسم ٢:/);
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByText(/الشرح مقفول دلوقتي/)).toBeTruthy();
    expect(dialog.getByText(/إظهار الشرح/)).toBeTruthy();
    // and never claims there is no explanation when there is one
    expect(dialog.queryByText('الشرح مش متوفر.')).toBeNull();
  });

  it('remembers the switch across sessions through the store', () => {
    render(
      <MemoryRouter>
        <AsmasPage />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByLabelText('إظهار الشرح'));
    expect(useSettings.getState().asmaMeaning).toBe(false);
    const stored = JSON.parse(localStorage.getItem('noor-settings') ?? '{}');
    expect(stored.state?.asmaMeaning).toBe(false);
  });
});
