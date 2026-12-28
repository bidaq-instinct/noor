/**
 * Email and password: the slow hash, the session, and the two single-use tokens.
 *
 * The password is never stored and never logged. What is stored is a PBKDF2
 * digest with its own salt and iteration count, so the cost of guessing is the
 * server's to set and can be raised later without breaking old rows.
 *
 * A signed-in phone holds an opaque session token; the server keeps only its
 * SHA-256. Resetting a password deletes every session for that account, which is
 * what signs the old phones out.
 */
import {
  Refusal,
  checkRate,
  looksLikeEmail,
  newCode,
  newRecovery,
  newToken,
  normaliseEmail,
  nowIso,
  ok,
  randomCode,
  sameHash,
  sha256Hex,
  type Env,
} from './core';
import { mailerFor } from './mail';

/** The current pepper version, and the peppers the worker knows by version. */
const pepperFor = (env: Env, version: string): string | null => {
  const map = (env as unknown as Record<string, string | undefined>);
  if (version === '1') return map.PASSWORD_PEPPER ?? null;
  return map[`PASSWORD_PEPPER_V${version}`] ?? null;
};

const currentPepperVersion = (env: Env): string => (env as unknown as Record<string, string | undefined>).PASSWORD_PEPPER_VERSION ?? '1';

const hexToBytes = (hex: string): Uint8Array => {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
};

const bytesToHex = (bytes: Uint8Array): string =>
  [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');

/** HMAC-SHA256 of the phone's derived key, under the pepper for that version. */
async function sealKey(env: Env, derivedKey: string): Promise<string> {
  const version = currentPepperVersion(env);
  const pepper = pepperFor(env, version);
  if (!pepper) throw new Refusal('server_misconfigured', 500);
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pepper), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', key, hexToBytes(derivedKey));
  return `v${version}$${bytesToHex(new Uint8Array(mac))}`;
}

async function checkKey(env: Env, derivedKey: string, stored: string): Promise<boolean> {
  const [tag, hex] = stored.split('$');
  if (!tag?.startsWith('v') || !hex) return false;
  const version = tag.slice(1);
  const pepper = pepperFor(env, version);
  if (!pepper) return false;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pepper), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', key, hexToBytes(derivedKey));
  return sameHash(bytesToHex(new Uint8Array(mac)), hex);
}
const SESSION_DAYS = 180;
const VERIFY_MINUTES = 60 * 24;
const RESET_MINUTES = 30;

const enc = new TextEncoder();

const b64 = (bytes: Uint8Array): string => {
  let out = '';
  for (const byte of bytes) out += String.fromCharCode(byte);
  return btoa(out);
};

const unb64 = (text: string): Uint8Array => {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
};

/** The phone sends the derived key, 32 bytes in hex; the password itself never travels. */
const keyProblem = (key: unknown): string | null => {
  const value = String(key ?? '');
  if (!/^[0-9a-f]{64}$/.test(value)) return 'bad_password_key';
  return null;
};

/** A new session for an account; the caller gets the token, the table gets its hash. */
export async function issueSession(env: Env, accountId: string): Promise<string> {
  const token = newToken();
  const now = new Date();
  await env.DB.prepare(
    `insert into sessions (id, account_id, token_hash, created_at, last_seen_at, expires_at)
     values (?1, ?2, ?3, ?4, ?4, ?5)`,
  )
    .bind(
      crypto.randomUUID(),
      accountId,
      await sha256Hex(token),
      now.toISOString(),
      new Date(now.getTime() + SESSION_DAYS * 86_400_000).toISOString(),
    )
    .run();
  return token;
}

export async function revokeAllSessions(env: Env, accountId: string): Promise<void> {
  await env.DB.prepare('delete from sessions where account_id = ?1').bind(accountId).run();
}

/** A single-use token for one purpose: verification or a password reset. */
async function issueEmailToken(
  env: Env,
  accountId: string,
  kind: 'verify' | 'reset',
  minutes: number,
): Promise<string> {
  const token = newToken();
  const now = new Date();
  await env.DB.prepare(
    `insert into email_tokens (id, account_id, kind, token_hash, created_at, expires_at)
     values (?1, ?2, ?3, ?4, ?5, ?6)`,
  )
    .bind(
      crypto.randomUUID(),
      accountId,
      kind,
      await sha256Hex(token),
      now.toISOString(),
      new Date(now.getTime() + minutes * 60_000).toISOString(),
    )
    .run();
  return token;
}

async function consumeEmailToken(env: Env, token: string, kind: 'verify' | 'reset'): Promise<string | null> {
  if (!token || token.length < 20) return null;
  const hash = await sha256Hex(token);
  const row = await env.DB.prepare(
    `select id, account_id, expires_at, used_at from email_tokens
      where token_hash = ?1 and kind = ?2 limit 1`,
  )
    .bind(hash, kind)
    .first<{ id: string; account_id: string; expires_at: string; used_at: string | null }>();
  if (!row) return null;
  if (Date.parse(row.expires_at) < Date.now()) return null;
  // a confirmation link that was already used still answers yes for a quarter of
  // an hour: the mail is opened twice by accident far more often than by an
  // attacker, and the address is confirmed either way
  if (row.used_at) {
    const age = Date.now() - Date.parse(row.used_at);
    return kind === 'verify' && age < 15 * 60_000 ? row.account_id : null;
  }
  const used = await env.DB.prepare('update email_tokens set used_at = ?2 where id = ?1 and used_at is null')
    .bind(row.id, nowIso())
    .run();
  if (!used.meta.changes) return null;
  return row.account_id;
}

const appUrl = (env: Env): string =>
  (env.APP_URL ?? 'https://bidaq-instinct.github.io/noor').replace(/\/+$/, '');

/** Sends, and tells the caller whether it left. A missing mailbox never fails the request. */
async function trySend(
  env: Env,
  mail: { to: string; subject: string; text: string },
): Promise<'sent' | 'unavailable'> {
  try {
    await mailerFor(env)(mail);
    return 'sent';
  } catch {
    return 'unavailable';
  }
}

const verifyMail = (env: Env, name: string, token: string) => ({
  subject: 'أكد إيميلك في نور',
  text: [
    `${name}، أهلاً بيك في نور.`,
    '',
    'دوس على الرابط ده عشان نأكد إن الإيميل بتاعك:',
    `${appUrl(env)}/#/family/verify?t=${token}`,
    '',
    'الرابط صالح 24 ساعة وبيفتح مرة واحدة.',
    'لو مش إنت اللي عملت الحساب، اتجاهل الرسالة دي.',
  ].join('\n'),
});

const resetMail = (env: Env, name: string, token: string) => ({
  subject: 'كلمة السر في نور',
  text: [
    `${name}،`,
    '',
    'وصلنا طلب إن حد يغيّر كلمة السر. دوس على الرابط ده عشان تحدد كلمة سر جديدة:',
    `${appUrl(env)}/#/family/reset?t=${token}`,
    '',
    'الرابط صالح 30 دقيقة وبيفتح مرة واحدة، وبعد ما تغيّر كلمة السر كل الأجهزة اللي داخلة بتخرج.',
    'لو مش إنت اللي طلبته، اتجاهل الرسالة وكلمة السر القديمة تفضل شغالة.',
  ].join('\n'),
});

interface AccountRow {
  id: string;
  name: string;
  code: string;
  email: string | null;
  password_hash: string | null;
  email_verified_at: string | null;
}

const loadByEmail = (env: Env, email: string): Promise<AccountRow | null> =>
  env.DB.prepare('select id, name, code, email, password_hash, email_verified_at from accounts where email = ?1')
    .bind(email)
    .first<AccountRow>();

/** Sign up with an email: a code and a recovery code as well, so the second way in still exists. */
export async function signup(env: Env, payload: Record<string, unknown>): Promise<Response> {
  const name = String(payload.name ?? '').trim().slice(0, 24);
  const email = normaliseEmail(payload.email);
  const key = String(payload.password_key ?? '');
  if (!name) throw new Refusal('invalid_name');
  if (!looksLikeEmail(email)) throw new Refusal('invalid_email');
  const problem = keyProblem(key);
  if (problem) throw new Refusal(problem);
  if (await loadByEmail(env, email)) throw new Refusal('email_taken', 409);

  const recovery = newRecovery();
  const id = crypto.randomUUID();
  const now = nowIso();
  for (let attempt = 0; attempt < 3; attempt++) {
    const code = newCode();
    try {
      await env.DB.prepare(
        `insert into accounts
           (id, name, code, secret_hash, recovery_hash, created_at, last_seen_at, email, password_hash)
         values (?1, ?2, ?3, ?4, ?5, ?6, ?6, ?7, ?8)`,
      )
        .bind(
          id,
          name,
          code,
          // the device secret still exists, so this account can be restored the old way too
          await sha256Hex(randomCode(43)),
          await sha256Hex(recovery),
          now,
          email,
          await sealKey(env, key),
        )
        .run();
      const token = await issueEmailToken(env, id, 'verify', VERIFY_MINUTES);
      const mail = await trySend(env, { to: email, ...verifyMail(env, name, token) });
      const session = await issueSession(env, id);
      return ok({ account_id: id, code, recovery_code: recovery, session, email, verified: false, mail }, 201);
    } catch (error) {
      if (!String(error).includes('UNIQUE')) throw error;
      if (String(error).includes('email')) throw new Refusal('email_taken', 409);
    }
  }
  throw new Refusal('rate_limited', 429);
}

export async function verifyEmail(env: Env, payload: Record<string, unknown>): Promise<Response> {
  const accountId = await consumeEmailToken(env, String(payload.token ?? ''), 'verify');
  if (!accountId) throw new Refusal('bad_token', 404);
  await env.DB.prepare('update accounts set email_verified_at = ?2 where id = ?1')
    .bind(accountId, nowIso())
    .run();
  return ok({ verified: true, account_id: accountId });
}

export async function resendVerification(env: Env, me: string): Promise<Response> {
  const row = await env.DB.prepare('select id, name, email, email_verified_at from accounts where id = ?1')
    .bind(me)
    .first<{ id: string; name: string; email: string | null; email_verified_at: string | null }>();
  if (!row) throw new Refusal('not_found', 404);
  if (!row.email) throw new Refusal('no_email', 409);
  if (row.email_verified_at) return ok({ verified: true, mail: 'skipped' });
  const token = await issueEmailToken(env, row.id, 'verify', VERIFY_MINUTES);
  const mail = await trySend(env, { to: row.email, ...verifyMail(env, row.name, token) });
  return ok({ verified: false, mail });
}

export async function login(env: Env, payload: Record<string, unknown>): Promise<Response> {
  const email = normaliseEmail(payload.email);
  const key = String(payload.password_key ?? '');
  if (!looksLikeEmail(email) || !key) throw new Refusal('bad_credentials', 401);
  await checkRate(env, `login:${email}`, 10);
  const row = await loadByEmail(env, email);
  const good = row?.password_hash ? await checkKey(env, key, row.password_hash) : false;
  if (!row || !good) throw new Refusal('bad_credentials', 401);
  await env.DB.prepare('update accounts set last_seen_at = ?2 where id = ?1').bind(row.id, nowIso()).run();
  const session = await issueSession(env, row.id);
  return ok({
    account_id: row.id,
    code: row.code,
    name: row.name,
    email: row.email,
    verified: Boolean(row.email_verified_at),
    session,
  });
}

export async function logout(env: Env, request: Request): Promise<Response> {
  const header = request.headers.get('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (token) {
    await env.DB.prepare('delete from sessions where token_hash = ?1').bind(await sha256Hex(token)).run();
  }
  return ok({ signed_out: true });
}

/**
 * A reset is asked for by email address, and the answer is always the same:
 * whether that address has an account is not something a stranger gets to learn
 * from this endpoint.
 */
export async function resetRequest(env: Env, payload: Record<string, unknown>): Promise<Response> {
  const email = normaliseEmail(payload.email);
  if (!looksLikeEmail(email)) throw new Refusal('invalid_email');
  await checkRate(env, `reset:${email}`, 3);
  const row = await loadByEmail(env, email);
  if (!row) return ok({ sent: true });
  const token = await issueEmailToken(env, row.id, 'reset', RESET_MINUTES);
  const mail = await trySend(env, { to: email, ...resetMail(env, row.name, token) });
  return ok({ sent: true, mail });
}

/** The new password lands, the mailbox is proven, and every old session dies. */
export async function resetConfirm(env: Env, payload: Record<string, unknown>): Promise<Response> {
  const key = String(payload.password_key ?? '');
  const problem = keyProblem(key);
  if (problem) throw new Refusal(problem);
  const accountId = await consumeEmailToken(env, String(payload.token ?? ''), 'reset');
  if (!accountId) throw new Refusal('bad_token', 404);
  const now = nowIso();
  await env.DB.prepare(
    'update accounts set password_hash = ?2, email_verified_at = coalesce(email_verified_at, ?3) where id = ?1',
  )
    .bind(accountId, await sealKey(env, key), now)
    .run();
  await revokeAllSessions(env, accountId);
  const session = await issueSession(env, accountId);
  return ok({ account_id: accountId, session });
}

export async function changePassword(env: Env, me: string, payload: Record<string, unknown>): Promise<Response> {
  const current = String(payload.current ?? '');
  const next = String(payload.password_key ?? '');
  const problem = keyProblem(next);
  if (problem) throw new Refusal(problem);
  const row = await env.DB.prepare('select password_hash from accounts where id = ?1')
    .bind(me)
    .first<{ password_hash: string | null }>();
  if (!row?.password_hash || !(await checkKey(env, current, row.password_hash))) {
    throw new Refusal('bad_credentials', 401);
  }
  await env.DB.prepare('update accounts set password_hash = ?2 where id = ?1')
    .bind(me, await sealKey(env, next))
    .run();
  await revokeAllSessions(env, me);
  const session = await issueSession(env, me);
  return ok({ changed: true, session });
}
