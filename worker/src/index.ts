/**
 * The family server, on a Worker with D1.
 *
 * Same contract as the Supabase function in supabase/functions/link: one POST,
 * one action, a bearer token of account id plus device secret. D1 has no row
 * level security, so the ownership checks that RLS would have done are here, in
 * the queries themselves: every statement is scoped to the account that proved
 * it owns the token.
 */
export interface Env {
  DB: D1Database;
}

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const RELATIONS = new Set([
  'father', 'mother', 'brother', 'sister', 'son', 'daughter', 'wife', 'husband', 'other',
]);

const LIMITS: Record<string, number> = {
  'account.create': 3,
  'account.restore': 5,
  'link.lookup': 60,
  'link.request': 20,
  'link.decide': 60,
  'link.revoke': 60,
  'streak.push': 60,
  'streak.visible': 60,
  'cheer.send': 60,
  sync: 120,
};

const CORS: Record<string, string> = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, content-type',
  'access-control-allow-methods': 'POST, OPTIONS',
};

class Refusal extends Error {
  constructor(
    readonly code: string,
    readonly status = 400,
  ) {
    super(code);
  }
}

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...CORS },
  });

const ok = (data: unknown, status = 200): Response => json({ ok: true, data }, status);
const fail = (code: string, status: number): Response => json({ ok: false, error: { code, message: code } }, status);

const nowIso = (): string => new Date().toISOString();

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function sameHash(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const randomCode = (length: number): string => {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (const byte of bytes) out += ALPHABET[byte % 32];
  return out;
};

const newCode = (): string => {
  const body = randomCode(8);
  return `${body.slice(0, 4)}-${body.slice(4)}`;
};

const newRecovery = (): string => {
  const body = randomCode(12);
  return `${body.slice(0, 4)}-${body.slice(4, 8)}-${body.slice(8, 12)}`;
};

/** The token: account id, a dot, the device secret it hashed at sign-up. */
async function authenticate(env: Env, request: Request): Promise<{ id: string; name: string } | null> {
  const header = request.headers.get('authorization') ?? '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7);
  const dot = token.indexOf('.');
  if (dot <= 0) return null;
  const id = token.slice(0, dot);
  const secret = token.slice(dot + 1);
  if (!/^[0-9a-f-]{36}$/.test(id) || secret.length < 20) return null;
  const row = await env.DB.prepare('select id, name, secret_hash from accounts where id = ?1').bind(id).first<{
    id: string;
    name: string;
    secret_hash: string;
  }>();
  if (!row) return null;
  if (!sameHash(await sha256Hex(secret), row.secret_hash)) return null;
  await env.DB.prepare('update accounts set last_seen_at = ?2 where id = ?1').bind(id, nowIso()).run();
  return { id: row.id, name: row.name };
}

/** The hour counter: one row per key, reset when the window has passed. */
async function checkRate(env: Env, key: string, limit: number): Promise<void> {
  const now = nowIso();
  const row = await env.DB.prepare(
    `insert into hits (key, window_start, count) values (?1, ?2, 1)
     on conflict(key) do update set
       count = case when hits.window_start < ?3 then 1 else hits.count + 1 end,
       window_start = case when hits.window_start < ?3 then ?2 else hits.window_start end
     returning count`,
  )
    .bind(key, now, new Date(Date.now() - 3600_000).toISOString())
    .first<{ count: number }>();
  if (row && row.count > limit) throw new Refusal('rate_limited', 429);
}

interface LinkRow {
  id: string;
  status: string;
  requester_id: string;
  target_id: string;
  requester_shares_streak: number;
  target_shares_streak: number;
}

const loadLink = (env: Env, id: string): Promise<LinkRow | null> =>
  env.DB.prepare(
    `select id, status, requester_id, target_id, requester_shares_streak, target_shares_streak
       from links where id = ?1`,
  )
    .bind(id)
    .first<LinkRow>();

async function createAccount(env: Env, payload: Record<string, unknown>): Promise<Response> {
  const name = String(payload.name ?? '').trim().slice(0, 24);
  const secretHash = String(payload.secret_hash ?? '');
  if (!name) throw new Refusal('invalid_name');
  if (!/^[0-9a-f]{64}$/.test(secretHash)) throw new Refusal('bad_request');
  const recovery = newRecovery();
  const recoveryHash = await sha256Hex(recovery);
  const id = crypto.randomUUID();
  const now = nowIso();
  for (let attempt = 0; attempt < 3; attempt++) {
    const code = newCode();
    try {
      await env.DB.prepare(
        `insert into accounts (id, name, code, secret_hash, recovery_hash, created_at, last_seen_at)
         values (?1, ?2, ?3, ?4, ?5, ?6, ?6)`,
      )
        .bind(id, name, code, secretHash, recoveryHash, now)
        .run();
      return ok({ account_id: id, code, recovery_code: recovery }, 201);
    } catch (error) {
      if (!String(error).includes('UNIQUE')) throw error;
    }
  }
  throw new Refusal('rate_limited', 429);
}

async function restoreAccount(env: Env, payload: Record<string, unknown>): Promise<Response> {
  const code = String(payload.code ?? '').toUpperCase();
  const recovery = String(payload.recovery_code ?? '').trim().toUpperCase();
  const secretHash = String(payload.secret_hash ?? '');
  if (!/^[0-9a-f]{64}$/.test(secretHash)) throw new Refusal('bad_request');
  const row = await env.DB.prepare('select id, code, recovery_hash from accounts where code = ?1')
    .bind(code)
    .first<{ id: string; code: string; recovery_hash: string }>();
  const matches = row ? sameHash(await sha256Hex(recovery), row.recovery_hash) : false;
  if (!row || !matches) throw new Refusal('bad_recovery', 404);
  await env.DB.prepare('update accounts set secret_hash = ?2, last_seen_at = ?3 where id = ?1')
    .bind(row.id, secretHash, nowIso())
    .run();
  return ok({ account_id: row.id, code: row.code });
}

const livePair = (env: Env, me: string, them: string) =>
  env.DB.prepare(
    `select id from links
      where ((requester_id = ?1 and target_id = ?2) or (requester_id = ?2 and target_id = ?1))
        and status in ('pending','accepted') limit 1`,
  )
    .bind(me, them)
    .first<{ id: string }>();

const cooling = async (env: Env, me: string, them: string): Promise<boolean> => {
  const row = await env.DB.prepare(
    `select id from links where requester_id = ?1 and target_id = ?2 and status = 'declined'
       and decided_at >= ?3 limit 1`,
  )
    .bind(me, them, new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString())
    .first<{ id: string }>();
  return Boolean(row);
};

async function findTarget(env: Env, me: string, code: string): Promise<{ id: string; name: string }> {
  const target = await env.DB.prepare('select id, name from accounts where code = ?1')
    .bind(code)
    .first<{ id: string; name: string }>();
  if (!target) throw new Refusal('bad_code', 404);
  if (target.id === me) throw new Refusal('self_link', 409);
  if (await livePair(env, me, target.id)) throw new Refusal('already_linked', 409);
  if (await cooling(env, me, target.id)) throw new Refusal('cooldown', 429);
  return target;
}

async function requestLink(env: Env, me: string, payload: Record<string, unknown>): Promise<Response> {
  const relation = String(payload.relation ?? 'other');
  if (!RELATIONS.has(relation)) throw new Refusal('bad_request');
  const target = await findTarget(env, me, String(payload.code ?? '').toUpperCase());
  const id = crypto.randomUUID();
  const now = nowIso();
  try {
    await env.DB.prepare(
      `insert into links (id, requester_id, target_id, relation, created_at, updated_at)
       values (?1, ?2, ?3, ?4, ?5, ?5)`,
    )
      .bind(id, me, target.id, relation, now)
      .run();
  } catch (error) {
    if (String(error).includes('UNIQUE')) throw new Refusal('already_linked', 409);
    throw error;
  }
  return ok({ link_id: id, status: 'pending' }, 201);
}

async function decideLink(env: Env, me: string, payload: Record<string, unknown>): Promise<Response> {
  const linkId = String(payload.link_id ?? '');
  const accept = payload.accept === true;
  const share = payload.share_streak !== false;
  const result = await env.DB.prepare(
    `update links set status = ?3, decided_at = ?4, target_shares_streak = ?5
      where id = ?1 and target_id = ?2 and status = 'pending'`,
  )
    .bind(linkId, me, accept ? 'accepted' : 'declined', nowIso(), share ? 1 : 0)
    .run();
  if (!result.meta.changes) throw new Refusal('not_pending', 409);
  return ok({ link_id: linkId, status: accept ? 'accepted' : 'declined' });
}

async function revokeLink(env: Env, me: string, payload: Record<string, unknown>): Promise<Response> {
  const linkId = String(payload.link_id ?? '');
  const link = await loadLink(env, linkId);
  if (!link) throw new Refusal('not_found', 404);
  if (link.requester_id !== me && link.target_id !== me) throw new Refusal('forbidden', 403);
  if (link.status !== 'revoked') {
    await env.DB.prepare(`update links set status = 'revoked', revoked_at = ?2 where id = ?1`)
      .bind(link.id, nowIso())
      .run();
  }
  return ok({ link_id: link.id, status: 'revoked' });
}

async function pushStreak(env: Env, me: string, payload: Record<string, unknown>): Promise<Response> {
  const days = Math.max(0, Math.min(36500, Math.trunc(Number(payload.days ?? 0))));
  const seq = Math.trunc(Number(payload.seq ?? 0));
  if (!Number.isFinite(days) || !Number.isFinite(seq)) throw new Refusal('invalid_days');
  const now = nowIso();
  const row = await env.DB.prepare(
    `insert into streaks (account_id, days, seq, updated_at) values (?1, ?2, ?3, ?4)
     on conflict(account_id) do update set days = excluded.days, seq = excluded.seq, updated_at = excluded.updated_at
       where streaks.seq < excluded.seq
     returning days, updated_at`,
  )
    .bind(me, days, seq, now)
    .first<{ days: number; updated_at: string }>();
  if (row) return ok({ days: row.days, updated_at: row.updated_at });
  // a replay of something already stored answers with what is stored
  const stored = await env.DB.prepare('select days, updated_at from streaks where account_id = ?1')
    .bind(me)
    .first<{ days: number; updated_at: string }>();
  return ok({ days: stored?.days ?? 0, updated_at: stored?.updated_at ?? now });
}

async function setVisible(env: Env, me: string, payload: Record<string, unknown>): Promise<Response> {
  const linkId = String(payload.link_id ?? '');
  const visible = payload.visible === true;
  const link = await loadLink(env, linkId);
  if (!link || link.status !== 'accepted') throw new Refusal('not_found', 404);
  const mine = link.requester_id === me;
  if (!mine && link.target_id !== me) throw new Refusal('forbidden', 403);
  const column = mine ? 'requester_shares_streak' : 'target_shares_streak';
  await env.DB.prepare(`update links set ${column} = ?2 where id = ?1`)
    .bind(link.id, visible ? 1 : 0)
    .run();
  return ok({ link_id: link.id, visible });
}

async function sendCheer(env: Env, me: string, payload: Record<string, unknown>): Promise<Response> {
  const linkId = String(payload.link_id ?? '');
  const day = String(payload.day ?? '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Refusal('invalid_day');
  const now = new Date();
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const theirs = Date.parse(`${day}T00:00:00Z`);
  if (!Number.isFinite(theirs) || Math.abs(theirs - today) > 86_400_000) throw new Refusal('invalid_day');
  const link = await loadLink(env, linkId);
  if (!link) throw new Refusal('not_found', 404);
  if (link.requester_id !== me && link.target_id !== me) throw new Refusal('forbidden', 403);
  if (link.status !== 'accepted') throw new Refusal('forbidden', 403);
  const to = link.requester_id === me ? link.target_id : link.requester_id;
  const id = crypto.randomUUID();
  try {
    await env.DB.prepare(
      `insert into cheers (id, link_id, from_id, to_id, day, created_at) values (?1, ?2, ?3, ?4, ?5, ?6)`,
    )
      .bind(id, link.id, me, to, day, nowIso())
      .run();
  } catch (error) {
    if (String(error).includes('UNIQUE')) throw new Refusal('already_today', 409);
    throw error;
  }
  return ok({ cheer_id: id }, 201);
}

interface SyncLink {
  id: string;
  status: string;
  relation: string;
  requester_id: string;
  target_id: string;
  requester_shares_streak: number;
  target_shares_streak: number;
  created_at: string;
  decided_at: string | null;
  revoked_at: string | null;
  updated_at: string;
  other_id: string;
  other_name: string;
  other_code: string;
}

async function sync(env: Env, me: string, payload: Record<string, unknown>): Promise<Response> {
  const cursor = (payload.cursor ?? {}) as { links?: string | null; cheers?: string | null };
  const linkSince = cursor.links ?? '1970-01-01T00:00:00Z';
  const cheerSince = cursor.cheers ?? '1970-01-01T00:00:00Z';

  const rows = await env.DB.prepare(
    `select l.id, l.status, l.relation, l.requester_id, l.target_id,
            l.requester_shares_streak, l.target_shares_streak,
            l.created_at, l.decided_at, l.revoked_at, l.updated_at,
            a.id as other_id, a.name as other_name, a.code as other_code
       from links l
       join accounts a on a.id = case when l.requester_id = ?1 then l.target_id else l.requester_id end
      where (l.requester_id = ?1 or l.target_id = ?1) and l.updated_at > ?2
      order by l.updated_at limit 200`,
  )
    .bind(me, linkSince)
    .all<SyncLink>();

  const others = [...new Set((rows.results ?? []).map((r) => r.other_id))];
  const streaks = others.length
    ? await env.DB.prepare(
        `select account_id, days, updated_at from streaks where account_id in (${others.map(() => '?').join(',')})`,
      )
        .bind(...others)
        .all<{ account_id: string; days: number; updated_at: string }>()
    : { results: [] as { account_id: string; days: number; updated_at: string }[] };

  const links = (rows.results ?? []).map((row) => {
    const mine = row.requester_id === me;
    return {
      id: row.id,
      status: row.status,
      relation: row.relation,
      other: { id: row.other_id, name: row.other_name, code: row.other_code },
      i_share_streak: Boolean(mine ? row.requester_shares_streak : row.target_shares_streak),
      they_share_streak: Boolean(mine ? row.target_shares_streak : row.requester_shares_streak),
      created_at: row.created_at,
      decided_at: row.decided_at,
      revoked_at: row.revoked_at,
    };
  });

  const cheers = await env.DB.prepare(
    `select id, link_id, from_id, day, created_at from cheers
      where to_id = ?1 and created_at > ?2 order by created_at limit 200`,
  )
    .bind(me, cheerSince)
    .all<{ id: string; link_id: string; from_id: string; day: string; created_at: string }>();

  return ok({
    links,
    streaks: streaks.results ?? [],
    cheers: cheers.results ?? [],
    cursor: {
      links: rows.results?.length ? rows.results[rows.results.length - 1].updated_at : cursor.links ?? null,
      cheers: cheers.results?.length ? cheers.results[cheers.results.length - 1].created_at : cursor.cheers ?? null,
    },
  });
}

/** One request: version, action, payload, and the token that proves who is asking. */
export async function handle(env: Env, request: Request): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (request.method !== 'POST') return fail('bad_request', 405);

  let body: { v?: number; action?: string; payload?: Record<string, unknown> };
  try {
    body = await request.json();
  } catch {
    return fail('bad_request', 400);
  }
  if (body.v !== 1) return fail('upgrade_required', 426);
  const action = String(body.action ?? '');
  const payload = body.payload ?? {};
  if (!(action in LIMITS)) return fail('unknown_action', 400);

  try {
    const needsAuth = action !== 'account.create' && action !== 'account.restore';
    const me = needsAuth ? await authenticate(env, request) : null;
    if (needsAuth && !me) return fail('unauthorized', 401);

    const ip = request.headers.get('cf-connecting-ip') ?? 'unknown';
    await checkRate(env, me ? `acct:${me.id}:${action}` : `ip:${ip}:${action}`, LIMITS[action]);

    switch (action) {
      case 'account.create':
        return await createAccount(env, payload);
      case 'account.restore':
        return await restoreAccount(env, payload);
      case 'link.lookup': {
        const target = await findTarget(env, me!.id, String(payload.code ?? '').toUpperCase());
        return ok({ name: target.name });
      }
      case 'link.request':
        return await requestLink(env, me!.id, payload);
      case 'link.decide':
        return await decideLink(env, me!.id, payload);
      case 'link.revoke':
        return await revokeLink(env, me!.id, payload);
      case 'streak.push':
        return await pushStreak(env, me!.id, payload);
      case 'streak.visible':
        return await setVisible(env, me!.id, payload);
      case 'cheer.send':
        return await sendCheer(env, me!.id, payload);
      case 'sync':
        return await sync(env, me!.id, payload);
      default:
        return fail('unknown_action', 400);
    }
  } catch (error) {
    if (error instanceof Refusal) return fail(error.code, error.status);
    console.error('family worker failed', action, error);
    return fail('server_error', 500);
  }
}

export default {
  fetch: (request: Request, env: Env) => handle(env, request),
};
