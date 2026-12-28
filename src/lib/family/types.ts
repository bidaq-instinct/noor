/**
 * The family layer: an account, the links to the people in it, the streak that
 * each link may share, and the one-tap cheer.
 *
 * Nothing here is part of the app's own data. The account lives in its own
 * storage key (`noor-account`, see store.ts), never in the settings payload, so
 * a backup file never carries a secret and the prayer log never leaves the
 * phone. The only thing that ever goes to a server is what the contract in the
 * design document says: the account's hashes, the golden-day count, and cheers.
 */

/** How the person is related to the account holder. */
export type Relation =
  | 'father'
  | 'mother'
  | 'brother'
  | 'sister'
  | 'son'
  | 'daughter'
  | 'wife'
  | 'husband'
  | 'other';

export const RELATIONS: { id: Relation; label: string }[] = [
  { id: 'father', label: 'أبوك' },
  { id: 'mother', label: 'أمك' },
  { id: 'brother', label: 'أخوك' },
  { id: 'sister', label: 'أختك' },
  { id: 'son', label: 'ابنك' },
  { id: 'daughter', label: 'بنتك' },
  { id: 'wife', label: 'مراتك' },
  { id: 'husband', label: 'جوزك' },
  { id: 'other', label: 'قريبك' },
];

export const relationLabel = (relation: Relation): string =>
  RELATIONS.find((r) => r.id === relation)?.label ?? 'قريبك';

export type LinkStatus = 'pending' | 'accepted' | 'declined' | 'revoked';

export interface Account {
  id: string;
  /** the code people type to find you, XXXXX-XXXXX */
  code: string;
  name: string;
  /**
   * The device secret, for the accounts made with a code and a recovery code.
   * Empty on an account that was signed into with an email: that one keeps a
   * session token instead, and the secret never existed on this phone.
   */
  secret: string;
  /** The session token from an email sign-in. Never sent anywhere but the bearer header. */
  session?: string;
  /** The address the account was made with, when it was. */
  email?: string;
  /** Whether that address has been confirmed yet. */
  verified?: boolean;
  /** the recovery code was shown once; this only remembers that it happened */
  recoveryShown: boolean;
  createdAt: string;
}

export interface Link {
  id: string;
  otherId: string;
  otherName: string;
  otherCode: string;
  relation: Relation;
  status: LinkStatus;
  /** am I sharing my streak on this link */
  iShareStreak: boolean;
  /** are they sharing theirs */
  theyShareStreak: boolean;
  /** they asked me, so the accept/refuse card is mine to answer */
  incoming: boolean;
  createdAt: string;
  decidedAt?: string;
  revokedAt?: string;
  /** their golden-day count, as the server last told us; null means they keep it private */
  theirDays?: number | null;
  /** when that number was last updated */
  theirAt?: string;
  /** a row that only exists on this phone until the server confirms it */
  local?: boolean;
}

export interface Cheer {
  id: string;
  linkId: string;
  fromId: string;
  day: string;
  at: string;
  /** I sent it, so it reads «شجّعته» instead of «شجّعك» */
  mine: boolean;
}

export type OutboxAction =
  | 'link.request'
  | 'link.decide'
  | 'link.revoke'
  | 'streak.push'
  | 'streak.visible'
  | 'cheer.send';

export interface OutboxItem {
  /** action + subject: sending the same thing twice is the same thing */
  key: string;
  action: OutboxAction;
  payload: Record<string, unknown>;
  createdAt: number;
  attempts: number;
  nextTryAt: number;
}

export interface Cursor {
  links: string | null;
  cheers: string | null;
}

export interface FamilyState {
  account: Account | null;
  links: Link[];
  cheers: Cheer[];
  outbox: OutboxItem[];
  cursor: Cursor;
  lastSyncAt: number | null;
}
