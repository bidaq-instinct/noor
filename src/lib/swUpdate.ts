/**
 * New-build delivery.
 *
 * The worker takes a new build as soon as one is published (prompt mode: it
 * waits for us to say go), and this module decides *when* the page is allowed
 * to reload onto it. This is a Quran app: a reload mid-recitation, mid-hifz,
 * with a sheet open or with audio playing is worse than a build that is a few
 * hours old. So a busy page gets a quiet bar instead, and the reload happens
 * when the reader taps it.
 */

type Updater = (reload: boolean) => Promise<void>;

let updater: Updater | null = null;
let pending = false;
const listeners = new Set<(pending: boolean) => void>();

/** Wired once, from main.tsx, to the registerSW handle. */
export function setUpdater(fn: Updater) {
  updater = fn;
}

function publish(next: boolean) {
  pending = next;
  for (const fn of listeners) fn(next);
}

export function isPending() {
  return pending;
}

export function subscribePending(fn: (pending: boolean) => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/**
 * Something the reader is in the middle of. Kept deliberately small and
 * read-only: every signal here already exists in the app.
 */
export function isBusyNow(doc: Document = document, nav: Navigator = navigator): boolean {
  // any sheet or modal is open (all of them carry role="dialog")
  if (doc.querySelector('[role="dialog"]')) return true;
  // recitation or a memorisation loop is playing
  const media = nav.mediaSession;
  if (media && media.playbackState === 'playing') return true;
  for (const el of Array.from(doc.querySelectorAll('audio'))) {
    if (!el.paused && !el.ended) return true;
  }
  // memorisation mode has its own screen, and it holds unsaved progress
  if ((doc.defaultView?.location.hash ?? '').startsWith('#/hifz')) return true;
  return false;
}

async function apply() {
  if (!updater) return;
  publish(false);
  await updater(true);
}

/** A new build is ready: take it now if the page is quiet, else ask. */
export function requestUpdate() {
  if (isBusyNow()) publish(true);
  else void apply();
}

/** The reader tapped «حدّث». */
export function applyPendingUpdate() {
  void apply();
}
