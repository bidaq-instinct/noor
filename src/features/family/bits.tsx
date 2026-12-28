/**
 * The small pieces the family screens share: a face, a streak, and the flame
 * that carries the tier's colour.
 */
import { Flame } from '../../components/ui/Flame';
import { streakText } from '../../lib/family/streak';

/** Two letters off the name, the way the mockups draw a person. */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '؟';
  if (parts.length === 1) return parts[0].slice(0, 2);
  return `${parts[0][0]} ${parts[1][0]}`;
}

export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  return (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center rounded-full bg-accent-soft font-semibold text-accent"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.34) }}
    >
      {initials(name)}
    </span>
  );
}

/** «3 أيام ذهبية»، ومعه اسم المرحلة لو فيه مرحلة تستاهل تتقال. */
export function StreakBadge({ days, muted = false }: { days: number | null | undefined; muted?: boolean }) {
  if (days === null || days === undefined) {
    return <span className="text-[var(--text-xs)] text-muted">مش بيشاركها</span>;
  }
  const text = streakText(days);
  return (
    <span className="flex items-center gap-1.5">
      <Flame color={text.color} size={13} />
      <span className="flex flex-col leading-tight">
        <span className={'text-[var(--text-sm)] font-semibold ' + (muted ? 'text-muted' : 'text-gold-ink')}>
          {text.headline}
        </span>
        {text.tier ? <span className="text-[var(--text-2xs)] text-muted">{text.tier}</span> : null}
      </span>
    </span>
  );
}
