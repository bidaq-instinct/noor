import { useEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

/**
 * Each screen opens at its top, and going back returns to where the reader was
 * (audit N-31).
 *
 * A push or a replace starts the new screen at the top. A pop — the back
 * gesture, the back button, the header's back control — puts the reader back at
 * the offset they left that entry at, which is what they expect after scrolling
 * a list and opening one row.
 *
 * The browser's own restoration is turned off while this is mounted, otherwise
 * it fights this on the pop and wins.
 */
export function ScrollToTop() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const offsets = useRef(new Map<string, number>());

  useEffect(() => {
    const previous = history.scrollRestoration;
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    return () => {
      if ('scrollRestoration' in history) history.scrollRestoration = previous;
    };
  }, []);

  // remember where this entry was left
  useEffect(() => {
    const key = location.key;
    const save = () => offsets.current.set(key, window.scrollY);
    window.addEventListener('scroll', save, { passive: true });
    return () => window.removeEventListener('scroll', save);
  }, [location.key]);

  useEffect(() => {
    const y = navigationType === 'POP' ? (offsets.current.get(location.key) ?? 0) : 0;
    window.scrollTo(0, y);
  }, [location.key, navigationType]);

  return null;
}
