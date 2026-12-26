// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useDialog } from './useDialog';

afterEach(cleanup);

function Sheet({ onClose }: { onClose: () => void }) {
  const ref = useDialog(onClose);
  return (
    <div ref={ref} role="dialog" aria-modal="true" aria-label="ورقة">
      <button type="button">أول</button>
      <button type="button">تاني</button>
      <button type="button" onClick={onClose}>
        اقفل
      </button>
    </div>
  );
}

const renderSheet = () => {
  const onClose = vi.fn();
  const opener = document.createElement('button');
  opener.textContent = 'فتح';
  document.body.appendChild(opener);
  opener.focus();
  render(<Sheet onClose={onClose} />);
  return { onClose, opener };
};

describe('the sheet keyboard contract', () => {
  it('takes the focus when it opens and gives it back when it closes', () => {
    const { onClose, opener } = renderSheet();
    expect(document.activeElement?.textContent).toBe('أول');
    fireEvent.click(screen.getByRole('button', { name: 'اقفل' }));
    expect(onClose).toHaveBeenCalled();
    cleanup();
    expect(document.activeElement).toBe(opener);
    opener.remove();
  });

  it('closes on Escape', () => {
    const { onClose } = renderSheet();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('keeps Tab inside the sheet instead of walking into the page behind it', () => {
    renderSheet();
    const [first, second, last] = within(screen.getByRole('dialog')).getAllByRole('button');
    last.focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(document.activeElement).toBe(first);
    first.focus();
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(last);
    second.focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    // a middle control is left to the browser
    expect(document.activeElement).toBe(second);
  });
});
