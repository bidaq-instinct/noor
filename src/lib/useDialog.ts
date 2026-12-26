import { useEffect, useRef } from 'react';

const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

/**
 * The keyboard contract every sheet in the app keeps (audit N-28).
 *
 * Escape closes it. Tab cycles inside it instead of walking into the page
 * behind it. Focus starts on the first control, so a keyboard lands inside the
 * sheet rather than on the page under it. When it closes, focus goes back to
 * whatever opened it, so the reader is where they left off.
 *
 * The sheet is a portal, so the handlers listen on the document in the capture
 * phase: the page behind must not also react to the same Escape.
 */
export function useDialog(onClose: () => void, initialFocus?: string) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusable = () => Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE));

    // a search box is the point of some sheets, so it can claim the first focus
    const preferred = initialFocus ? node.querySelector<HTMLElement>(initialFocus) : null;
    const first = preferred ?? focusable()[0];
    if (first) first.focus();
    else {
      node.setAttribute('tabindex', '-1');
      node.focus();
    }

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const items = focusable();
      if (!items.length) return;
      const firstItem = items[0];
      const lastItem = items[items.length - 1];
      const active = document.activeElement;
      if (!node.contains(active)) {
        event.preventDefault();
        firstItem.focus();
        return;
      }
      if (event.shiftKey && active === firstItem) {
        event.preventDefault();
        lastItem.focus();
      } else if (!event.shiftKey && active === lastItem) {
        event.preventDefault();
        firstItem.focus();
      }
    };

    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      opener?.focus?.();
    };
  }, [onClose, initialFocus]);

  return ref;
}
