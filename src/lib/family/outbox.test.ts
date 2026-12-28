import { describe, expect, it } from 'vitest';
import {
  BACKOFF_MS,
  MAX_ATTEMPTS,
  due,
  enqueue,
  keyFor,
  onOffline,
  onRefused,
  onSent,
  parked,
  retryParked,
  sendOrder,
} from './outbox';

const T = 1_000_000;

describe('the outbox', () => {
  it('keys two cheers on the same link apart by day', () => {
    expect(keyFor('cheer.send', { link_id: 'l1', day: '2026-12-28' })).toBe('cheer.send:l1:2026-12-28');
    expect(keyFor('cheer.send', { link_id: 'l1', day: '2026-12-29' })).toBe('cheer.send:l1:2026-12-29');
  });

  it('keeps one streak push, holding the newest number', () => {
    let list = enqueue([], 'streak.push', { days: 3, seq: 1 }, T);
    list = enqueue(list, 'streak.push', { days: 4, seq: 2 }, T + 10);
    expect(list).toHaveLength(1);
    expect(list[0].payload).toEqual({ days: 4, seq: 2 });
  });

  it('sends a request before a cheer that depends on it', () => {
    const list = [
      ...enqueue([], 'cheer.send', { link_id: 'l1', day: '2026-12-28' }, T),
      ...enqueue([], 'link.request', { code: 'AAAAA-BBBBB', relation: 'brother' }, T + 5),
    ];
    expect(sendOrder(list).map((i) => i.action)).toEqual(['link.request', 'cheer.send']);
  });

  it('drops a queued decision when the link is revoked', () => {
    let list = enqueue([], 'link.decide', { link_id: 'l9', accept: true, share_streak: true }, T);
    list = enqueue(list, 'link.revoke', { link_id: 'l9' }, T + 1);
    expect(list.map((i) => i.action)).toEqual(['link.revoke']);
  });

  it('waits between tries, then stops trying', () => {
    let list = enqueue([], 'link.revoke', { link_id: 'l1' }, T);
    expect(due(list, T)).toHaveLength(1);
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) list = onOffline(list, list[0].key, T);
    expect(list[0].attempts).toBe(MAX_ATTEMPTS);
    expect(due(list, T + 60 * 60 * 1000)).toHaveLength(0);
    expect(parked(list)).toHaveLength(1);
    expect(list[0].nextTryAt).toBe(T + BACKOFF_MS[MAX_ATTEMPTS - 1]);
  });

  it('comes back when a person asks again', () => {
    let list = enqueue([], 'link.revoke', { link_id: 'l1' }, T);
    for (let i = 0; i < MAX_ATTEMPTS; i++) list = onOffline(list, list[0].key, T);
    expect(due(retryParked(list, T + 5), T + 5)).toHaveLength(1);
  });

  it('forgets what the server took or refused', () => {
    const list = enqueue([], 'cheer.send', { link_id: 'l1', day: 'd' }, T);
    expect(onSent(list, list[0].key)).toHaveLength(0);
    expect(onRefused(list, list[0].key)).toHaveLength(0);
  });

  it('does not queue the same cheer twice', () => {
    let list = enqueue([], 'cheer.send', { link_id: 'l1', day: '2026-12-28' }, T);
    list = enqueue(list, 'cheer.send', { link_id: 'l1', day: '2026-12-28' }, T + 100);
    expect(list).toHaveLength(1);
  });
});
