import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from './Icon';

/** Back button + page title, the same shape on every inner screen. */
export function PageHeader({
  title,
  subtitle,
  to,
  action,
}: {
  title: string;
  subtitle?: ReactNode;
  /** where to go when there is no history to step back into */
  to: string;
  action?: ReactNode;
}) {
  const navigate = useNavigate();
  return (
    <div className="flex items-center gap-2.5">
      <button
        type="button"
        onClick={() => {
          // back means back: a reader who arrived from الأذكار returns to الأذكار,
          // and only a cold open falls back to the screen this header names
          const idx = (window.history.state?.idx as number | undefined) ?? 0;
          if (idx > 0) navigate(-1);
          else navigate(to);
        }}
        aria-label="رجوع"
        className="grid h-11 w-11 shrink-0 place-items-center rounded-[var(--radius-md)] border border-line bg-card text-ink active:bg-surface-2"
      >
        <Icon name="back" size={18} />
      </button>
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-[var(--text-md)] font-bold leading-tight">{title}</h1>
        {subtitle ? (
          <p className="mt-0.5 line-clamp-2 text-[var(--text-xs)] leading-snug text-muted">{subtitle}</p>
        ) : null}
      </div>
      {action}
    </div>
  );
}
