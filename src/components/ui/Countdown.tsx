import { useEffect, useRef } from 'react';
import { useNow } from '../../hooks/useNow';
import { countdown } from '../../lib/format';

/**
 * A live countdown, and only the countdown.
 *
 * It owns the one-second tick so the screen around it does not redraw every
 * second, and when it reaches zero it tells the page, which moves on to the
 * next prayer. The number on screen is recomputed from the real clock on every
 * tick, so it never goes stale while the page around it ticks more slowly.
 */
export function Countdown({
  to,
  onDone,
  className,
}: {
  to: Date;
  onDone?: () => void;
  className?: string;
}) {
  const now = useNow(1000);
  const remaining = to.getTime() - now.getTime();
  const fired = useRef(false);

  useEffect(() => {
    if (remaining > 0) {
      fired.current = false;
      return;
    }
    if (fired.current) return;
    fired.current = true;
    onDone?.();
  }, [remaining, onDone]);

  return <span className={className}>{countdown(remaining).label}</span>;
}
