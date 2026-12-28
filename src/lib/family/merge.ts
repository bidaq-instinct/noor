/**
 * Folding a sync answer into what the phone already has.
 *
 * The server sends what changed, not a snapshot, so the rule is: a row that
 * arrives wins, a row that is missing is left alone, and a link that was
 * revoked arrives as a revoked row rather than by disappearing. Their streak
 * only comes with the answer when they are still sharing it; when they stop,
 * the number is dropped rather than kept as a stale memory of them.
 */
import type { Cheer, FamilyState, Link, LinkStatus, Relation } from './types';

export interface ServerLink {
  id: string;
  status: LinkStatus;
  relation: Relation;
  other: { id: string; name: string; code: string };
  i_share_streak: boolean;
  they_share_streak: boolean;
  created_at: string;
  decided_at?: string | null;
  revoked_at?: string | null;
}

export interface ServerCheer {
  id: string;
  link_id: string;
  from_id: string;
  day: string;
  created_at: string;
}

export interface SyncData {
  links: ServerLink[];
  streaks: { account_id: string; days: number; updated_at: string }[];
  cheers: ServerCheer[];
  cursor: { links: string | null; cheers: string | null };
}

export function mergeSync(state: FamilyState, data: SyncData, meId: string): FamilyState {
  const streakOf = new Map(data.streaks.map((s) => [s.account_id, s]));
  const links: Link[] = [...state.links];

  for (const remote of data.links) {
    const at = links.findIndex((l) => l.id === remote.id);
    // a row this phone made while offline is the same link as the server's
    const localAt = at === -1 ? links.findIndex((l) => l.local && l.otherCode === remote.other.code) : -1;
    const index = at === -1 ? localAt : at;
    const previous = index === -1 ? undefined : links[index];
    const theirs = streakOf.get(remote.other.id);
    const next: Link = {
      id: remote.id,
      otherId: remote.other.id,
      otherName: remote.other.name,
      otherCode: remote.other.code,
      relation: remote.relation,
      status: remote.status,
      iShareStreak: remote.i_share_streak,
      theyShareStreak: remote.they_share_streak,
      incoming: previous?.incoming ?? false,
      createdAt: remote.created_at,
      ...(remote.decided_at ? { decidedAt: remote.decided_at } : {}),
      ...(remote.revoked_at ? { revokedAt: remote.revoked_at } : {}),
      ...(theirs && remote.they_share_streak && remote.status === 'accepted'
        ? { theirDays: theirs.days, theirAt: theirs.updated_at }
        : { theirDays: null }),
    };
    if (index === -1) links.push(next);
    else links[index] = next;
  }

  const cheers: Cheer[] = [...state.cheers];
  for (const remote of data.cheers) {
    if (cheers.some((c) => c.id === remote.id)) continue;
    cheers.push({
      id: remote.id,
      linkId: remote.link_id,
      fromId: remote.from_id,
      day: remote.day,
      at: remote.created_at,
      mine: remote.from_id === meId,
    });
  }

  return {
    ...state,
    links,
    cheers,
    cursor: { links: data.cursor.links ?? state.cursor.links, cheers: data.cursor.cheers ?? state.cursor.cheers },
    lastSyncAt: Date.now(),
  };
}
