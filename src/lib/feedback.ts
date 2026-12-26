/**
 * One place for "the app noticed".
 *
 * Before this, a control changed its own state and said nothing: no toast
 * outside a single screen, no aria-live anywhere, no undo for anything scarce.
 * Every confirmation in the app now goes through announce(): a screen-reader
 * user hears it in the shared live region, and when the action can be undone the
 * reader also gets one visible line with a «تراجع» button.
 *
 * Deliberately tiny and framework-free so it can be called from a store action,
 * a component or a test without any provider.
 */

export interface Announcement {
  id: number;
  message: string;
  /** when present, the reader is offered a visible undo for a few seconds */
  undo?: () => void;
  tone?: 'info' | 'error';
}

type Listener = (announcement: Announcement) => void;

let listeners = new Set<Listener>();
let seq = 0;

/** Says what happened. Returns the id so a caller can clear it if needed. */
export function announce(message: string, options: { undo?: () => void; tone?: 'info' | 'error' } = {}): number {
  const id = ++seq;
  const announcement: Announcement = { id, message, ...options };
  for (const listener of listeners) listener(announcement);
  return id;
}

export function subscribeFeedback(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Tests only: drops every listener and the counter. */
export function resetFeedback(): void {
  listeners = new Set();
  seq = 0;
}
