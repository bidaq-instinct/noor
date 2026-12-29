/**
 * What a screen draws while its code is still arriving.
 *
 * Every route is its own chunk, so the first visit to one has a gap while the
 * browser fetches it. That gap used to be the word «بنحمّل…» alone on an empty
 * page, which reads as a broken screen rather than a screen on its way. This
 * draws the shape almost every screen in نور shares — the header row and two
 * cards — in the app's own colours, so the page keeps its geometry and the
 * content simply lands in it.
 */
export function ScreenSkeleton() {
  return (
    <div className="space-y-3" data-testid="screen-skeleton">
      <span className="sr-only">بنجهّز الشاشة…</span>
      <div className="flex items-center gap-2.5" aria-hidden>
        <div className="h-11 w-11 shrink-0 animate-pulse rounded-[var(--radius-md)] border border-line bg-card" />
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="h-4 w-28 animate-pulse rounded-full bg-line/70" />
          <div className="h-3 w-44 animate-pulse rounded-full bg-line/40" />
        </div>
      </div>
      {[0, 1].map((card) => (
        <div
          key={card}
          aria-hidden
          className="rounded-[var(--radius-lg)] border border-line bg-card p-4 shadow-[var(--shadow-1)]"
        >
          <div className="h-3.5 w-24 animate-pulse rounded-full bg-line/70" />
          <div className="mt-3 h-3 w-full animate-pulse rounded-full bg-line/40" />
          <div className="mt-2 h-3 w-3/4 animate-pulse rounded-full bg-line/40" />
          <div className="mt-4 h-11 w-full animate-pulse rounded-[var(--radius-md)] bg-surface-2" />
        </div>
      ))}
    </div>
  );
}
