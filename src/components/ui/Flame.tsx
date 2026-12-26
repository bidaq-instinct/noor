/**
 * A small flame that takes the colour of the streak tier, so the tier reads at
 * a glance instead of relying on an emoji that never changes colour.
 */
export function Flame({ color, size = 11 }: { color: string; size?: number }) {
  return (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className="shrink-0"
      style={{ display: 'inline-block', verticalAlign: '-1px' }}
    >
      <path
        d="M12 2c.4 2.9-.6 4.6-1.9 6.1C8.4 10.2 7 11.9 7 14.3A5 5 0 0 0 12 19.3a5 5 0 0 0 5-5c0-1.9-.8-3.4-1.8-4.8-.5.9-1.1 1.5-2 1.9.6-2.6.3-5.6-1.2-9.4Z"
        fill={color}
      />
    </svg>
  );
}
