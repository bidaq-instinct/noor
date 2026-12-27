import { useEffect, useState } from 'react';
import { subscribeFeedback, type Announcement } from '../../lib/feedback';

/** how long the undo line stays on screen */
export const UNDO_WINDOW_MS = 8000;

/**
 * The app's one announcement surface: a polite live region for screen readers,
 * plus a quiet line with «تراجع» when the action it describes can be undone.
 * Mounted once in the shell, so every screen shares it.
 */
export function LiveRegion() {
  const [current, setCurrent] = useState<Announcement | null>(null);

  useEffect(() => subscribeFeedback(setCurrent), []);

  useEffect(() => {
    if (!current) return;
    const ttl = current.undo ? UNDO_WINDOW_MS : 3000;
    const timer = setTimeout(() => setCurrent(null), ttl);
    return () => clearTimeout(timer);
  }, [current]);

  return (
    <>
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {current?.message ?? ''}
      </div>
      {current?.undo && (
        <div className="pointer-events-none fixed inset-x-0 bottom-[calc(86px+env(safe-area-inset-bottom))] z-30 flex justify-center px-4">
          <div className="pointer-events-auto flex w-full max-w-[560px] items-center justify-between gap-3 rounded-[var(--radius-md)] bg-ink px-3.5 py-2.5 text-white shadow-[var(--shadow-2)]">
            <span className="min-w-0 flex-1 text-[var(--text-sm)] leading-relaxed">{current.message}</span>
            <button
              type="button"
              onClick={() => {
                current.undo?.();
                setCurrent(null);
              }}
              className="shrink-0 rounded-[var(--radius-sm)] px-2 py-1 text-[var(--text-sm)] font-semibold text-gold-ink"
            >
              تراجع
            </button>
          </div>
        </div>
      )}
    </>
  );
}
