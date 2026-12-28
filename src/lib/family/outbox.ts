/**
 * The outbox: what the phone has decided but the server has not heard yet.
 *
 * Every action that changes something on the other phone goes through here, so
 * a link made on a train and a cheer sent in a tunnel are not lost and are not
 * sent twice. The rules are the contract's (design doc 9.8): dedupe by
 * action + subject, requests before cheers, backoff then park, and a refusal
 * from the server is final.
 */
import type { OutboxAction, OutboxItem } from './types';

/** 2s, 10s, 1m, 5m, 15m: five tries, then the item waits for a person. */
export const BACKOFF_MS = [2_000, 10_000, 60_000, 300_000, 900_000];
export const MAX_ATTEMPTS = 5;

/** Requests go out before anything that depends on them. */
const PRIORITY: Record<OutboxAction, number> = {
  'link.request': 0,
  'link.decide': 1,
  'link.revoke': 2,
  'streak.push': 3,
  'streak.visible': 4,
  'cheer.send': 5,
};

/** Two items with the same key are the same intent, sent once. */
export function keyFor(action: OutboxAction, payload: Record<string, unknown>): string {
  switch (action) {
    case 'streak.push':
      return 'streak.push';
    case 'link.request':
      return `link.request:${String(payload.code ?? '')}`;
    case 'cheer.send':
      return `cheer.send:${String(payload.link_id ?? '')}:${String(payload.day ?? '')}`;
    default:
      return `${action}:${String(payload.link_id ?? '')}`;
  }
}

/**
 * Adds an intent, or refreshes the one already queued for it.
 *
 * A newer payload wins (the streak has moved on since the first try), the
 * attempt count resets because this is a fresh intent, and a revoke throws away
 * a decision still waiting for that same link: nothing that was about to be
 * accepted should be sent after the person changed their mind.
 */
export function enqueue(
  list: OutboxItem[],
  action: OutboxAction,
  payload: Record<string, unknown>,
  now = Date.now(),
): OutboxItem[] {
  const key = keyFor(action, payload);
  const rest = list.filter((item) => {
    if (item.key === key) return false;
    if (action === 'link.revoke' && item.key === `link.decide:${String(payload.link_id ?? '')}`) return false;
    return true;
  });
  return [...rest, { key, action, payload, createdAt: now, attempts: 0, nextTryAt: now }];
}

/** The order to send in: dependencies first, then the oldest intent. */
export function sendOrder(list: OutboxItem[]): OutboxItem[] {
  return [...list].sort((a, b) => PRIORITY[a.action] - PRIORITY[b.action] || a.createdAt - b.createdAt);
}

/** Items that may be tried right now. */
export function due(list: OutboxItem[], now = Date.now()): OutboxItem[] {
  return sendOrder(list).filter((item) => item.attempts < MAX_ATTEMPTS && item.nextTryAt <= now);
}

/** Anything left over: still queued, but not being retried on its own. */
export const parked = (list: OutboxItem[]): OutboxItem[] => list.filter((item) => item.attempts >= MAX_ATTEMPTS);

/** The server took it: the intent is done. */
export const onSent = (list: OutboxItem[], key: string): OutboxItem[] => list.filter((item) => item.key !== key);

/** The server said no, in a way retrying cannot fix: drop it, and say why. */
export const onRefused = (list: OutboxItem[], key: string): OutboxItem[] => list.filter((item) => item.key !== key);

/** Could not reach the server: try again later, and stop after five tries. */
export function onOffline(list: OutboxItem[], key: string, now = Date.now()): OutboxItem[] {
  return list.map((item) => {
    if (item.key !== key) return item;
    const attempts = item.attempts + 1;
    const wait = BACKOFF_MS[Math.min(attempts, BACKOFF_MS.length) - 1];
    return { ...item, attempts, nextTryAt: now + wait };
  });
}

/** Wakes a parked item up: the person asked, or the app came back to the front. */
export function retryParked(list: OutboxItem[], now = Date.now()): OutboxItem[] {
  return list.map((item) => (item.attempts >= MAX_ATTEMPTS ? { ...item, attempts: 0, nextTryAt: now } : item));
}
