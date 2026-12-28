import { describe, expect, it } from 'vitest';
import { mergeSync, type SyncData } from './merge';
import type { FamilyState } from './types';

const ME = 'acc-me';
const THEM = 'acc-them';

const empty = (): FamilyState => ({
  account: {
    id: ME,
    code: 'AAAAA-BBBBB',
    name: 'أنا',
    secret: 's',
    recoveryShown: true,
    createdAt: '2026-12-01T00:00:00Z',
  },
  links: [],
  cheers: [],
  outbox: [],
  cursor: { links: null, cheers: null },
  lastSyncAt: null,
});

const link = (over: Partial<SyncData['links'][0]> = {}): SyncData['links'][0] => ({
  id: 'L1',
  status: 'accepted',
  relation: 'brother',
  other: { id: THEM, name: 'محمد', code: 'CCCCC-DDDDD' },
  i_share_streak: true,
  they_share_streak: true,
  created_at: '2026-12-20T10:00:00Z',
  decided_at: '2026-12-20T11:00:00Z',
  revoked_at: null,
  ...over,
});

const data = (over: Partial<SyncData> = {}): SyncData => ({
  links: [link()],
  streaks: [{ account_id: THEM, days: 8, updated_at: '2026-12-28T05:00:00Z' }],
  cheers: [{ id: 'C1', link_id: 'L1', from_id: THEM, day: '2026-12-28', created_at: '2026-12-28T06:00:00Z' }],
  cursor: { links: '2026-12-28T06:00:00Z', cheers: '2026-12-28T06:00:00Z' },
  ...over,
});

describe('folding a sync answer in', () => {
  it('adds the link and the number they share', () => {
    const next = mergeSync(empty(), data(), ME);
    expect(next.links).toHaveLength(1);
    expect(next.links[0]).toMatchObject({ id: 'L1', otherName: 'محمد', status: 'accepted', theirDays: 8 });
    expect(next.cursor.links).toBe('2026-12-28T06:00:00Z');
  });

  it('drops their number when they stop sharing, rather than keeping a stale one', () => {
    const first = mergeSync(empty(), data(), ME);
    const next = mergeSync(first, data({ links: [link({ they_share_streak: false })], streaks: [] }), ME);
    expect(next.links[0].theirDays).toBeNull();
  });

  it('marks a cheer from the other side as theirs, not mine', () => {
    expect(mergeSync(empty(), data(), ME).cheers[0].mine).toBe(false);
  });

  it('leaves a link alone when the answer does not mention it', () => {
    const first = mergeSync(empty(), data(), ME);
    const next = mergeSync(first, data({ links: [], cheers: [], streaks: [] }), ME);
    expect(next.links).toHaveLength(1);
  });

  it('keeps a revoked link as revoked, which is how a break travels', () => {
    const first = mergeSync(empty(), data(), ME);
    const next = mergeSync(
      first,
      data({ links: [link({ status: 'revoked', revoked_at: '2026-12-28T07:00:00Z' })] }),
      ME,
    );
    expect(next.links[0].status).toBe('revoked');
  });

  it('replaces a row this phone made while offline with the real one', () => {
    const state = empty();
    state.links = [
      {
        id: 'local:CCCCC-DDDDD',
        otherId: '',
        otherName: '',
        otherCode: 'CCCCC-DDDDD',
        relation: 'brother',
        status: 'pending',
        iShareStreak: true,
        theyShareStreak: true,
        incoming: false,
        createdAt: '2026-12-28T04:00:00Z',
        local: true,
      },
    ];
    const next = mergeSync(state, data({ links: [link({ status: 'pending' })] }), ME);
    expect(next.links).toHaveLength(1);
    expect(next.links[0].id).toBe('L1');
    expect(next.links[0].local).toBeUndefined();
  });

  it('does not add the same cheer twice', () => {
    const first = mergeSync(empty(), data(), ME);
    expect(mergeSync(first, data(), ME).cheers).toHaveLength(1);
  });
});
