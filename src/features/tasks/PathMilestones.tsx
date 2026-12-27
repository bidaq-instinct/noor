import type { PathState } from '../../lib/rewardsPath';
import { toArabicDigits } from '../../lib/format';

/**
 * The month drawn as one line: a track from the first day to the last, the four
 * milestones standing on it, and today's golden days filled in behind. Nothing
 * here is a chart — it is the same "how far along am I" the ring on اليوم الذهبي
 * answers, laid out as a road instead of a circle.
 */
export function PathMilestones({ path, total }: { path: PathState; total: number }) {
  const progress = total > 0 ? Math.min(1, path.golden / total) : 0;
  return (
    <div>
      <div className="relative h-2 rounded-full bg-surface-2">
        <div
          className="absolute inset-y-0 end-0 rounded-full bg-accent"
          style={{ width: `${progress * 100}%` }}
        />
        {path.milestones.map((milestone) => {
          const at = Math.min(100, (milestone.days / Math.max(1, total)) * 100);
          return (
            <span
              key={milestone.days}
              aria-hidden
              className={
                'absolute top-1/2 h-3 w-3 -translate-y-1/2 rounded-full border-2 ' +
                (milestone.reached ? 'border-accent bg-accent' : 'border-line bg-card')
              }
              style={{ insetInlineStart: `calc(${at}% - 6px)` }}
            />
          );
        })}
      </div>
      <div className="mt-2 flex justify-between text-[var(--text-2xs)] text-muted">
        <span className="num">{toArabicDigits(total)} يوم</span>
        <span className="num">{toArabicDigits(path.golden)} ذهبي</span>
      </div>
    </div>
  );
}
