/**
 * A switch that never lies about itself.
 *
 * When the control cannot do what it promises — a notification switch on the
 * web, or a child switch under a master that is off — it is disabled, dimmed,
 * and shows the neutral colour whatever value is stored. A switch painted in
 * the accent colour under a master that is off reads as "on" (audit N-03).
 */
export function Toggle({
  on,
  onChange,
  label,
  disabled = false,
}: {
  on: boolean;
  onChange: (value: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <span
      className={'relative inline-flex h-6 w-11 shrink-0 items-center ' + ''}
    >
      <input
        type="checkbox"
        aria-label={label}
        checked={on}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden
        className={
          'absolute inset-0 rounded-full border transition-colors ' +
          (disabled
            ? 'border-line bg-surface-2'
            : on
              ? 'border-accent bg-accent'
              : 'border-line-strong bg-line-strong/70') +
          ' peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent'
        }
      />
      <span
        aria-hidden
        className={
          'absolute h-5 w-5 rounded-full border transition-all ' +
          (disabled
            ? 'start-[2px] border-line-strong bg-muted'
            : on
              ? 'start-[22px] border-accent bg-white shadow'
              : 'start-[2px] border-line-strong bg-white shadow')
        }
      />
    </span>
  );
}
