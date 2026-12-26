// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { DATA_DEFAULTS, useSettings } from '../../app/store';
import { CityPicker } from './CityPicker';

beforeEach(() => {
  localStorage.clear();
  useSettings.setState({ ...DATA_DEFAULTS });
  vi.stubGlobal('fetch', vi.fn(async () => ({ json: async () => [{ name: 'القاهرة', lat: 30.04, lng: 31.23 }] })));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('CityPicker', () => {
  it('renders into the document body, not inside the screen that opened it', () => {
    render(
      <div id="screen">
        <CityPicker onClose={() => undefined} />
      </div>,
    );
    const dialog = screen.getByRole('dialog', { name: 'اختار المدينة' });
    // it left the screen that opened it and lives at the top of the document
    expect(dialog.closest('#screen')).toBeNull();
    expect(document.body.contains(dialog)).toBe(true);
  });

  it('takes the focus in its search box and closes on Escape', () => {
    const onClose = vi.fn();
    render(<CityPicker onClose={onClose} />);
    expect(document.activeElement).toBe(screen.getByLabelText('اسم المدينة'));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
