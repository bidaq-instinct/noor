import { useCallback, useEffect, useState } from 'react';

/**
 * A Date that re-renders on an interval, and a way to pull it forward.
 *
 * The home screen reads the clock for the next prayer, the date and the day's
 * portion; all of those change at most once a minute, so it ticks once a
 * minute instead of once a second. Whatever really needs seconds (a countdown)
 * owns its own one-second tick and calls `refresh` when it runs out, so the
 * page never sits on a prayer that has already arrived.
 */
export function useClock(intervalMs = 60_000): { now: Date; refresh: () => void } {
  const [now, setNow] = useState(() => new Date());
  const refresh = useCallback(() => setNow(new Date()), []);
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return { now, refresh };
}
