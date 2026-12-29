/**
 * What the family screens do, in one place.
 *
 * Each operation follows the same shape: change what this phone can change on
 * its own, queue the part the server has to hear, and let the queue send it
 * when there is a network. Nothing here throws, and nothing here blocks the
 * app: a person with no connection gets the same screens with a line that says
 * what is waiting.
 */
import { dateKey } from '../dayKey';
import { call as rawCall, apiConfigured, type CallResult, type Credentials } from './client';
import { normaliseCode } from './codes';
import { derivePasswordKey, randomSecret, sha256Hex } from './crypto';
import { mergeSync, type SyncData } from './merge';
import { due, enqueue, onOffline, onRefused, onSent, parked, retryParked } from './outbox';
import { useFamily } from './store';
import type { Account, Link, Relation } from './types';

export type OpResult<T> = { ok: true; data: T } | { ok: false; code: string };

/**
 * Whether this phone holds anything the server would accept for the account.
 *
 * An account with no session and no device secret can never authenticate: the
 * bearer would be an id and an empty string, the worker answers 401, and every
 * screen then has to decide what that means. Asked once, here.
 */
export const canAuthenticate = (account: { secret?: string; session?: string } | null): boolean =>
  Boolean(account && (account.session || account.secret));

const credentials = () => {
  const account = useFamily.getState().account;
  return account ? { id: account.id, secret: account.secret, session: account.session } : null;
};

/**
 * Every call goes through here, so one rule holds for all of them: a 401 means
 * the server has forgotten this account, and that is remembered until a call
 * succeeds. It is not offline, and no screen may say it is.
 */
async function call<T>(
  action: string,
  payload: Record<string, unknown> = {},
  auth: Credentials | null = null,
): Promise<CallResult<T>> {
  const res = await rawCall<T>(action, payload, auth);
  const store = useFamily.getState();
  if (res.ok) {
    if (store.authLost) store.setAuthLost(false);
  } else if (res.kind === 'refused' && res.code === 'unauthorized') {
    store.setAuthLost(true);
  }
  return res;
}

const nowIso = () => new Date().toISOString();

/* ------------------------------- the account ------------------------------- */

/**
 * The email way in.
 *
 * Signing up still hands back a code and a recovery code, because those are the
 * second door: a family member with no email to hand can still be given the code
 * and still restore the account. What is new is that the same account can be
 * signed into on any phone with the address and the password, and that a
 * forgotten password is recoverable without anyone's help.
 */

interface SignedIn {
  account_id: string;
  code: string;
  name?: string;
  email?: string;
  verified?: boolean;
  session?: string;
  recovery_code?: string;
}

const accountFrom = (data: SignedIn, email?: string): Account => ({
  id: data.account_id,
  code: data.code,
  name: data.name ?? '',
  secret: '',
  session: data.session ?? '',
  email: data.email ?? email ?? '',
  verified: Boolean(data.verified),
  recoveryShown: false,
  createdAt: nowIso(),
});

export async function signUpWithEmail(
  name: string,
  email: string,
  password: string,
): Promise<OpResult<{ account: Account; recoveryCode: string; mail: string }>> {
  const clean = name.trim().slice(0, 24);
  const address = email.trim().toLowerCase();
  if (!clean) return { ok: false, code: 'invalid_name' };
  const res = await call<SignedIn & { recovery_code: string; mail?: string }>('account.signup', {
    name: clean,
    email: address,
    password_key: await derivePasswordKey(password, address),
  });
  if (!res.ok) return { ok: false, code: res.code };
  const account = accountFrom({ ...res.data, name: clean }, address);
  useFamily.getState().setAccount(account);
  return {
    ok: true,
    data: { account, recoveryCode: res.data.recovery_code, mail: res.data.mail ?? 'sent' },
  };
}

export async function signInWithEmail(email: string, password: string): Promise<OpResult<{ account: Account }>> {
  const address = email.trim().toLowerCase();
  const res = await call<SignedIn>('account.login', {
    email: address,
    password_key: await derivePasswordKey(password, address),
  });
  if (!res.ok) return { ok: false, code: res.code };
  const account = accountFrom({ ...res.data }, address);
  useFamily.getState().setAccount(account);
  return { ok: true, data: { account } };
}

/** The link in the mail. Works without being signed in: the token is the proof. */
export async function confirmEmail(token: string): Promise<OpResult<{ verified: boolean }>> {
  const res = await call<{ verified: boolean }>('account.verify', { token: token.trim() });
  if (!res.ok) return { ok: false, code: res.code };
  useFamily.getState().patchAccount({ verified: true });
  return { ok: true, data: { verified: true } };
}

export async function resendVerification(): Promise<OpResult<{ mail: string }>> {
  const auth = credentials();
  if (!auth) return { ok: false, code: 'no_account' };
  const res = await call<{ mail: string }>('account.resend', {}, auth);
  if (!res.ok) return { ok: false, code: res.code };
  return { ok: true, data: { mail: res.data.mail } };
}

/** Asks for a reset link. The server answers the same way whether or not the address exists. */
export async function requestPasswordReset(email: string): Promise<OpResult<{ sent: true }>> {
  const res = await call<{ sent: true }>('password.reset.request', { email: email.trim().toLowerCase() });
  if (!res.ok) return { ok: false, code: res.code };
  return { ok: true, data: { sent: true } };
}

/** The new password. Every old session dies on the server; this phone gets a fresh one. */
export async function resetPassword(token: string, password: string): Promise<OpResult<{ account: Account }>> {
  // the reset link is mailed to the address, and that address is the salt
  const previous = useFamily.getState().account;
  const address = (previous?.email ?? '').trim().toLowerCase();
  const res = await call<SignedIn>('password.reset.confirm', {
    token: token.trim(),
    password_key: await derivePasswordKey(password, address || 'noor'),
  });
  if (!res.ok) return { ok: false, code: res.code };
  const account: Account = {
    ...(previous ?? {
      id: res.data.account_id,
      code: '',
      name: '',
      secret: '',
      recoveryShown: false,
      createdAt: nowIso(),
    }),
    id: res.data.account_id,
    session: res.data.session ?? '',
    secret: '',
    verified: true,
  };
  useFamily.getState().setAccount(account);
  return { ok: true, data: { account } };
}

export async function changePassword(current: string, next: string): Promise<OpResult<{ changed: true }>> {
  const auth = credentials();
  if (!auth) return { ok: false, code: 'no_account' };
  const address = (useFamily.getState().account?.email ?? '').trim().toLowerCase();
  const res = await call<{ changed: true; session: string }>(
    'password.change',
    {
      current: await derivePasswordKey(current, address || 'noor'),
      password_key: await derivePasswordKey(next, address || 'noor'),
    },
    auth,
  );
  if (!res.ok) return { ok: false, code: res.code };
  useFamily.getState().patchAccount({ session: res.data.session, secret: '' });
  return { ok: true, data: { changed: true } };
}

/** Leaves this phone. The account and its links stay on the server for the next sign-in. */
export async function signOut(): Promise<OpResult<{ signedOut: true }>> {
  const auth = credentials();
  if (auth && canAuthenticate(auth)) await call('account.logout', {}, auth);
  useFamily.getState().clearAccount();
  return { ok: true, data: { signedOut: true } };
}


export async function createAccount(name: string): Promise<OpResult<{ account: Account; recoveryCode: string }>> {
  const clean = name.trim().slice(0, 24);
  if (!clean) return { ok: false, code: 'invalid_name' };
  const secret = randomSecret();
  const res = await call<{ account_id: string; code: string; recovery_code: string }>('account.create', {
    name: clean,
    secret_hash: sha256Hex(secret),
  });
  if (!res.ok) return { ok: false, code: res.code };
  const account: Account = {
    id: res.data.account_id,
    code: normaliseCode(res.data.code),
    name: clean,
    secret,
    recoveryShown: false,
    createdAt: nowIso(),
  };
  useFamily.getState().setAccount(account);
  return { ok: true, data: { account, recoveryCode: res.data.recovery_code } };
}

export async function restoreAccount(code: string, recoveryCode: string): Promise<OpResult<Account>> {
  const secret = randomSecret();
  const res = await call<{ account_id: string; code: string }>('account.restore', {
    code: normaliseCode(code),
    recovery_code: recoveryCode.trim().toUpperCase(),
    secret_hash: sha256Hex(secret),
  });
  if (!res.ok) return { ok: false, code: res.code };
  const account: Account = {
    id: res.data.account_id,
    code: normaliseCode(res.data.code),
    name: useFamily.getState().account?.name ?? '',
    secret,
    recoveryShown: true,
    createdAt: nowIso(),
  };
  useFamily.getState().setAccount(account);
  return { ok: true, data: account };
}

/* ---------------------------------- links ---------------------------------- */

export async function lookupPerson(code: string): Promise<OpResult<{ name: string }>> {
  const auth = credentials();
  if (!auth) return { ok: false, code: 'unauthorized' };
  const res = await call<{ name: string }>('link.lookup', { code: normaliseCode(code) }, auth);
  if (!res.ok) return { ok: false, code: res.code };
  return { ok: true, data: res.data };
}

/**
 * Asks someone to link. Online it is confirmed at once; offline the row appears
 * straight away and the request goes out with the rest of the queue.
 */
export async function requestLink(
  code: string,
  relation: Relation,
  knownName = '',
): Promise<OpResult<Link>> {
  const auth = credentials();
  if (!auth) return { ok: false, code: 'unauthorized' };
  const clean = normaliseCode(code);
  const res = await call<{ link_id: string; status: 'pending' }>('link.request', { code: clean, relation }, auth);
  if (res.ok) {
    const link: Link = {
      id: res.data.link_id,
      otherId: '',
      otherName: knownName,
      otherCode: clean,
      relation,
      status: 'pending',
      iShareStreak: true,
      theyShareStreak: true,
      incoming: false,
      createdAt: nowIso(),
    };
    useFamily.getState().upsertLink(link);
    return { ok: true, data: link };
  }
  if (res.kind === 'refused') return { ok: false, code: res.code };
  const link: Link = {
    id: `local:${clean}`,
    otherId: '',
    otherName: knownName,
    otherCode: clean,
    relation,
    status: 'pending',
    iShareStreak: true,
    theyShareStreak: true,
    incoming: false,
    createdAt: nowIso(),
    local: true,
  };
  useFamily.getState().upsertLink(link);
  useFamily.getState().setOutbox(
    enqueue(useFamily.getState().outbox, 'link.request', { code: clean, relation }),
  );
  useFamily.getState().setStatus('offline');
  return { ok: true, data: link };
}

/** Accepting or refusing is a decision the server has to arbitrate, so it needs a network. */
export async function decideLink(
  link: Link,
  accept: boolean,
  shareStreak: boolean,
): Promise<OpResult<Link>> {
  const auth = credentials();
  if (!auth) return { ok: false, code: 'unauthorized' };
  const res = await call<{ link_id: string; status: 'accepted' | 'declined' }>(
    'link.decide',
    { link_id: link.id, accept, share_streak: shareStreak },
    auth,
  );
  if (!res.ok) return { ok: false, code: res.code };
  useFamily.getState().patchLink(link.id, {
    status: res.data.status,
    iShareStreak: shareStreak,
    decidedAt: nowIso(),
  });
  return { ok: true, data: { ...link, status: res.data.status, iShareStreak: shareStreak } };
}

/**
 * Breaking a link is one-sided and instant: the row goes on this phone now, and
 * the other phone learns at its next sync. Nobody approves a revoke.
 */
export async function revokeLink(link: Link): Promise<void> {
  if (link.local) {
    // nothing ever reached the server, so there is nothing to revoke
    useFamily.getState().dropLink(link.id);
    useFamily.getState().setOutbox(
      useFamily.getState().outbox.filter((item) => item.key !== `link.request:${link.otherCode}`),
    );
    return;
  }
  useFamily.getState().patchLink(link.id, { status: 'revoked', revokedAt: nowIso() });
  const auth = credentials();
  if (!auth) return;
  const res = await call('link.revoke', { link_id: link.id }, auth);
  if (res.ok) return;
  if (res.kind === 'refused') {
    useFamily.getState().refuse(`link.revoke:${link.id}`, res.code);
    return;
  }
  useFamily.getState().setOutbox(enqueue(useFamily.getState().outbox, 'link.revoke', { link_id: link.id }));
  useFamily.getState().setStatus('offline');
}

/** The switch on my own number: instant here, and the other phone sees it at its next sync. */
export async function setShareStreak(link: Link, visible: boolean): Promise<void> {
  useFamily.getState().patchLink(link.id, { iShareStreak: visible });
  const auth = credentials();
  if (!auth || link.local) {
    if (link.local) {
      useFamily.getState().setOutbox(
        enqueue(useFamily.getState().outbox, 'streak.visible', { link_id: link.id, visible }),
      );
    }
    return;
  }
  const res = await call('streak.visible', { link_id: link.id, visible }, auth);
  if (res.ok) return;
  if (res.kind === 'refused') {
    useFamily.getState().refuse(`streak.visible:${link.id}`, res.code);
    useFamily.getState().patchLink(link.id, { iShareStreak: !visible });
    return;
  }
  useFamily.getState().setOutbox(
    enqueue(useFamily.getState().outbox, 'streak.visible', { link_id: link.id, visible }),
  );
  useFamily.getState().setStatus('offline');
}

/* ---------------------------------- cheer ---------------------------------- */

/** One tap, one cheer, one per day. Queued first, so a tunnel cannot swallow it. */
export async function cheer(link: Link, day = dateKey()): Promise<void> {
  const auth = credentials();
  if (!auth) return;
  const key = `cheer.send:${link.id}:${day}`;
  if (useFamily.getState().sending[key]) return;
  const already = useFamily.getState().cheers.some((c) => c.mine && c.linkId === link.id && c.day === day);
  if (already) return;
  useFamily.getState().setSending(key, true);
  const res = await call<{ cheer_id: string }>('cheer.send', { link_id: link.id, day }, auth);
  if (res.ok) {
    useFamily.getState().addCheer({
      id: res.data.cheer_id,
      linkId: link.id,
      fromId: auth.id,
      day,
      at: nowIso(),
      mine: true,
    });
    useFamily.getState().setSending(key, false);
    return;
  }
  if (res.kind === 'refused') {
    useFamily.getState().setSending(key, false);
    useFamily.getState().refuse(key, res.code);
    return;
  }
  useFamily.getState().setOutbox(enqueue(useFamily.getState().outbox, 'cheer.send', { link_id: link.id, day }));
  useFamily.getState().setStatus('offline');
}

/** Did today's cheer already go out (or wait in the queue)? */
export const cheeredToday = (link: Link, day = dateKey()): boolean => {
  const state = useFamily.getState();
  return (
    state.cheers.some((c) => c.mine && c.linkId === link.id && c.day === day) ||
    state.outbox.some((item) => item.key === `cheer.send:${link.id}:${day}`)
  );
};

/* ---------------------------------- streak --------------------------------- */

/** Sends the number the app already computes. The phone is the source of truth. */
export function pushStreak(days: number): void {
  if (!canAuthenticate(useFamily.getState().account)) return;
  useFamily.getState().setOutbox(
    enqueue(useFamily.getState().outbox, 'streak.push', { days: Math.max(0, Math.trunc(days)), seq: Date.now() }),
  );
  void flush();
}

/* ------------------------------- sync and send ------------------------------ */

let flushing = false;

/** Sends everything the queue is allowed to try, oldest dependency first. */
export async function flush(): Promise<void> {
  const auth = credentials();
  if (!auth || flushing) return;
  if (!apiConfigured()) {
    useFamily.getState().setStatus('offline');
    return;
  }
  // nothing queued can go out for an account the server does not accept, and a
  // 401 is not a reason to spend the queue's five tries on it
  if (!canAuthenticate(auth)) return;
  flushing = true;
  try {
    for (let guard = 0; guard < 25; guard++) {
      const item = due(useFamily.getState().outbox)[0];
      if (!item) break;
      const res = await call(item.action, item.payload, auth);
      const outbox = useFamily.getState().outbox;
      if (res.ok) {
        useFamily.getState().setOutbox(onSent(outbox, item.key));
        settle(item.action, item.payload, item.key, res.data);
        continue;
      }
      if (res.kind === 'refused' && res.code === 'unauthorized') {
        // the intent is still good; only the sign-in is missing. Keep the queue
        // and stop, instead of dropping the person's queued work as "refused".
        break;
      }
      if (res.kind === 'refused') {
        useFamily.getState().setOutbox(onRefused(outbox, item.key));
        useFamily.getState().refuse(item.key, res.code);
        settleRefused(item.action, item.payload, res.code);
        continue;
      }
      useFamily.getState().setOutbox(onOffline(outbox, item.key));
      useFamily.getState().setStatus('offline');
      break;
    }
    if (useFamily.getState().status === 'syncing') useFamily.getState().setStatus('idle');
  } finally {
    flushing = false;
  }
}

function settle(action: string, payload: Record<string, unknown>, key: string, data: unknown): void {
  const store = useFamily.getState();
  if (action === 'cheer.send') store.setSending(key, false);
  if (action === 'link.request') {
    const body = data as { link_id?: string; status?: string } | null;
    const code = String(payload.code ?? '');
    const local = store.links.find((l) => l.local && l.otherCode === code);
    if (body?.link_id && local) store.upsertLink({ ...local, id: body.link_id, local: false });
  }
}

function settleRefused(action: string, payload: Record<string, unknown>, code: string): void {
  const store = useFamily.getState();
  if (action === 'cheer.send') {
    store.setSending(`cheer.send:${String(payload.link_id)}:${String(payload.day)}`, false);
  }
  if (action === 'link.request') {
    const target = String(payload.code ?? '');
    const local = store.links.find((l) => l.local && l.otherCode === target);
    if (local) store.dropLink(local.id);
  }
  if (action === 'link.revoke') {
    // the server says there is nothing to revoke: the row is already gone
    const id = String(payload.link_id ?? '');
    if (id) store.dropLink(id);
  }
  void code;
}

/** Pulls what changed on the other phones. Safe to call whenever the screen opens. */
export async function syncNow(): Promise<void> {
  const state = useFamily.getState();
  const auth = credentials();
  if (!auth) return;
  if (!apiConfigured()) {
    state.setStatus('offline');
    return;
  }
  if (!canAuthenticate(auth)) return;
  state.setStatus('syncing');
  const res = await call<SyncData>('sync', { cursor: state.cursor }, auth);
  if (res.ok) {
    useFamily.setState(mergeSync(useFamily.getState(), res.data, auth.id));
    useFamily.getState().setStatus('idle');
  } else if (res.kind === 'refused' && res.code === 'unauthorized') {
    // the server does not know this account: that is a sign-in problem, not a
    // missing network, and the screen says so instead of «مستني النت»
    useFamily.getState().setStatus('idle');
  } else {
    useFamily.getState().setStatus('offline');
  }
}

/** Opening the family screen: retry what was parked, push, then pull. */
export async function startSession(streakDays: number): Promise<void> {
  const state = useFamily.getState();
  if (!canAuthenticate(state.account)) return;
  state.setOutbox(retryParked(state.outbox));
  pushStreak(streakDays);
  await flush();
  await syncNow();
}

/** How many things are waiting to be sent. */
export const pendingCount = (): number => useFamily.getState().outbox.length;
export const hasParked = (): boolean => parked(useFamily.getState().outbox).length > 0;
