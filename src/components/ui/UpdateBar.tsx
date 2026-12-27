import { useEffect, useState } from 'react';
import { applyPendingUpdate, isPending, subscribePending } from '../../lib/swUpdate';

/**
 * «في تحديث جديد» — shown only when a new build is ready and the reader is in
 * the middle of something. Tapping it is the only way the page reloads then.
 */
export function UpdateBar() {
  const [pending, setPending] = useState(isPending);
  useEffect(() => subscribePending(setPending), []);
  if (!pending) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(86px+env(safe-area-inset-bottom))] z-30 flex justify-center px-4">
      <button
        type="button"
        onClick={applyPendingUpdate}
        className="pointer-events-auto flex w-full max-w-[560px] items-center justify-between gap-3 rounded-[var(--radius-md)] bg-ink px-3.5 py-2.5 text-start text-white shadow-[var(--shadow-2)]"
      >
        <span className="min-w-0 flex-1 text-[var(--text-sm)] leading-relaxed">في تحديث جديد</span>
        <span className="shrink-0 rounded-[var(--radius-sm)] px-2 py-1 text-[var(--text-sm)] font-semibold text-gold-ink">
          حدّث
        </span>
      </button>
    </div>
  );
}
