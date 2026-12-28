/**
 * The family server: one function, one action per call.
 *
 * Deploy with `supabase functions deploy link --no-verify-jwt`, and set
 * FAMILY_SERVICE_KEY (the project's service_role key) in the function's
 * secrets. The key never leaves this process: the app only ever sees an
 * account id and a device secret it made itself.
 *
 * The rules are the ones the design document's contract states: a request is
 * invisible until it is accepted, a refusal costs a week's cooldown, a revoke
 * is one-sided and instant, and the only thing two linked people share is a
 * golden-day count plus a cheer.
 */
import { createClient } from 'npm:@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SERVICE_KEY = Deno.env.get('FAMILY_SERVICE_KEY') ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const db = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const RELATIONS = new Set([
  'father', 'mother', 'brother', 'sister', 'son', 'daughter', 'wife', 'husband', 'other',
]);

/** Requests per hour, per account (or per IP before there is one). */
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

const CORS = {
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

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...CORS },
  });

const ok = (data: unknown, status = 200) => json({ ok: true, data }, status);
const fail = (code: string, status: number) => json({ ok: false, error: { code, message: code } }, status);

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Constant-time compare of two hex digests. */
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

/** Four and four, with the dash where a person would put it. */
const newCode = (): string => {
  const body = randomCode(8);
  return `${body.slice(0, 4)}-${body.slice(4)}`;
};

const newRecovery = (): string => {
  const body = randomCode(12);
  return `${body.slice(0, 4)}-${body.slice(4, 8)}-${body.slice(8, 12)}`;
};

async function resolve(request: Request): Promise<{ id: string; name: string } | null> {
  const header = request.headers.get('authorization') ?? '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7);
  const dot = token.indexOf('.');
  if (dot <= 0) return null;
  const id = token.slice(0, dot);
  const secret = token.slice(dot + 1);
  if (!/^[0-9a-f-]{36}$/.test(id) || secret.length < 20) return null;
  const { data } = await db.from('accounts').select('id, name, secret_hash').eq('id', id).maybeSingle();
  if (!data) return null;
  const hash = await sha256Hex(secret);
  if (!sameHash(hash, data.secret_hash)) return null;
  await db.from('accounts').update({ last_seen_at: new Date().toISOString() }).eq('id', id);
  return { id: data.id, name: data.name };
}

/** The hour counter, when the database has one. Never blocks on its absence. */
async function checkRate(key: string, limit: number): Promise<void> {
  const { data, error } = await db.rpc('hit', { p_key: key, p_limit: limit });
  if (error) return;
  if (Number(data) > limit) throw new Refusal('rate_limited', 429);
}

const liveLink = async (me: string, them: string) =>
  db
    .from('links')
    .select('id, status')
    .or(`and(requester_id.eq.${me},target_id.eq.${them}),and(requester_id.eq.${them},target_id.eq.${me})`)
    .in('status', ['pending', 'accepted'])
    .maybeSingle();

const cooldown = async (me: string, them: string) => {
  const since = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
  const { data } = await db
    .from('links')
    .select('id')
    .eq('requester_id', me)
    .eq('target_id', them)
    .eq('status', 'declined')
    .gte('decided_at', since)
    .maybeSingle();
  return Boolean(data);
};

Deno.serve(async (request) => {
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
    const me = needsAuth ? await resolve(request) : null;
    if (needsAuth && !me) return fail('unauthorized', 401);

    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
    await checkRate(me ? `acct:${me.id}:${action}` : `ip:${ip}:${action}`, LIMITS[action]);

    switch (action) {
      case 'account.create': {
        const name = String(payload.name ?? '').trim().slice(0, 24);
        const secretHash = String(payload.secret_hash ?? '');
        if (!name) throw new Refusal('invalid_name');
        if (!/^[0-9a-f]{64}$/.test(secretHash)) throw new Refusal('bad_request');
        const recovery = newRecovery();
        const recoveryHash = await sha256Hex(recovery);
        for (let attempt = 0; attempt < 3; attempt++) {
          const code = newCode();
          const { data, error } = await db
            .from('accounts')
            .insert({ name, code, secret_hash: secretHash, recovery_hash: recoveryHash })
            .select('id')
            .single();
          if (!error) return ok({ account_id: data.id, code, recovery_code: recovery }, 201);
          if (error.code !== '23505') throw error;
        }
        throw new Refusal('rate_limited', 429);
      }

      case 'account.restore': {
        const code = String(payload.code ?? '').toUpperCase();
        const recovery = String(payload.recovery_code ?? '').trim().toUpperCase();
        const secretHash = String(payload.secret_hash ?? '');
        if (!/^[0-9a-f]{64}$/.test(secretHash)) throw new Refusal('bad_request');
        const { data } = await db.from('accounts').select('id, code, recovery_hash').eq('code', code).maybeSingle();
        const matches = data ? sameHash(await sha256Hex(recovery), data.recovery_hash) : false;
        // the same answer either way: no hint about which half was wrong
        if (!data || !matches) throw new Refusal('bad_recovery', 404);
        await db.from('accounts').update({ secret_hash: secretHash }).eq('id', data.id);
        return ok({ account_id: data.id, code: data.code });
      }

      case 'link.lookup': {
        const code = String(payload.code ?? '').toUpperCase();
        const { data: target } = await db.from('accounts').select('id, name').eq('code', code).maybeSingle();
        if (!target) throw new Refusal('bad_code', 404);
        if (target.id === me!.id) throw new Refusal('self_link', 409);
        if ((await liveLink(me!.id, target.id)).data) throw new Refusal('already_linked', 409);
        if (await cooldown(me!.id, target.id)) throw new Refusal('cooldown', 429);
        return ok({ name: target.name });
      }

      case 'link.request': {
        const code = String(payload.code ?? '').toUpperCase();
        const relation = String(payload.relation ?? 'other');
        if (!RELATIONS.has(relation)) throw new Refusal('bad_request');
        const { data: target } = await db.from('accounts').select('id').eq('code', code).maybeSingle();
        if (!target) throw new Refusal('bad_code', 404);
        if (target.id === me!.id) throw new Refusal('self_link', 409);
        if ((await liveLink(me!.id, target.id)).data) throw new Refusal('already_linked', 409);
        if (await cooldown(me!.id, target.id)) throw new Refusal('cooldown', 429);
        const { data, error } = await db
          .from('links')
          .insert({ requester_id: me!.id, target_id: target.id, relation })
          .select('id')
          .single();
        if (error) {
          if (error.code === '23505') throw new Refusal('already_linked', 409);
          throw error;
        }
        return ok({ link_id: data.id, status: 'pending' }, 201);
      }

      case 'link.decide': {
        const linkId = String(payload.link_id ?? '');
        const accept = payload.accept === true;
        const share = payload.share_streak !== false;
        const { data, error } = await db
          .from('links')
          .update({
            status: accept ? 'accepted' : 'declined',
            decided_at: new Date().toISOString(),
            target_shares_streak: share,
          })
          .eq('id', linkId)
          .eq('target_id', me!.id)
          .eq('status', 'pending')
          .select('id, status')
          .maybeSingle();
        if (error) throw error;
        if (!data) throw new Refusal('not_pending', 409);
        return ok({ link_id: data.id, status: data.status });
      }

      case 'link.revoke': {
        const linkId = String(payload.link_id ?? '');
        const { data: link } = await db
          .from('links')
          .select('id, status, requester_id, target_id')
          .eq('id', linkId)
          .maybeSingle();
        if (!link) throw new Refusal('not_found', 404);
        if (link.requester_id !== me!.id && link.target_id !== me!.id) throw new Refusal('forbidden', 403);
        if (link.status === 'revoked') return ok({ link_id: link.id, status: 'revoked' });
        await db.from('links').update({ status: 'revoked', revoked_at: new Date().toISOString() }).eq('id', link.id);
        return ok({ link_id: link.id, status: 'revoked' });
      }

      case 'streak.push': {
        const days = Math.max(0, Math.min(36500, Math.trunc(Number(payload.days ?? 0))));
        const seq = Math.trunc(Number(payload.seq ?? 0));
        if (!Number.isFinite(days) || !Number.isFinite(seq)) throw new Refusal('invalid_days');
        const { data: existing } = await db
          .from('streaks')
          .select('days, seq, updated_at')
          .eq('account_id', me!.id)
          .maybeSingle();
        // a replay of something already stored answers with what is stored
        if (existing && Number(existing.seq) >= seq) {
          return ok({ days: existing.days, updated_at: existing.updated_at });
        }
        const { data, error } = await db
          .from('streaks')
          .upsert(
            { account_id: me!.id, days, seq, updated_at: new Date().toISOString() },
            { onConflict: 'account_id' },
          )
          .select('days, updated_at')
          .single();
        if (error) throw error;
        return ok({ days: data.days, updated_at: data.updated_at });
      }

      case 'streak.visible': {
        const linkId = String(payload.link_id ?? '');
        const visible = payload.visible === true;
        const { data: link } = await db
          .from('links')
          .select('id, status, requester_id, target_id')
          .eq('id', linkId)
          .maybeSingle();
        if (!link || link.status !== 'accepted') throw new Refusal('not_found', 404);
        const mine = link.requester_id === me!.id;
        if (!mine && link.target_id !== me!.id) throw new Refusal('forbidden', 403);
        await db
          .from('links')
          .update(mine ? { requester_shares_streak: visible } : { target_shares_streak: visible })
          .eq('id', link.id);
        return ok({ link_id: link.id, visible });
      }

      case 'cheer.send': {
        const linkId = String(payload.link_id ?? '');
        const day = String(payload.day ?? '');
        if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Refusal('invalid_day');
        const now = new Date();
        const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
        const theirs = Date.parse(`${day}T00:00:00Z`);
        if (!Number.isFinite(theirs) || Math.abs(theirs - today) > 86400000) throw new Refusal('invalid_day');
        const { data: link } = await db
          .from('links')
          .select('id, status, requester_id, target_id')
          .eq('id', linkId)
          .maybeSingle();
        if (!link) throw new Refusal('not_found', 404);
        if (link.requester_id !== me!.id && link.target_id !== me!.id) throw new Refusal('forbidden', 403);
        if (link.status !== 'accepted') throw new Refusal('forbidden', 403);
        const to = link.requester_id === me!.id ? link.target_id : link.requester_id;
        const { data, error } = await db
          .from('cheers')
          .insert({ link_id: link.id, from_id: me!.id, to_id: to, day })
          .select('id')
          .single();
        if (error) {
          if (error.code === '23505') throw new Refusal('already_today', 409);
          throw error;
        }
        return ok({ cheer_id: data.id }, 201);
      }

      case 'sync': {
        const cursor = (payload.cursor ?? {}) as { links?: string | null; cheers?: string | null };
        const linkSince = cursor.links ?? '1970-01-01T00:00:00Z';
        const cheerSince = cursor.cheers ?? '1970-01-01T00:00:00Z';

        const { data: rows, error } = await db
          .from('links')
          .select(
            'id, status, relation, requester_id, target_id, requester_shares_streak, target_shares_streak, created_at, decided_at, revoked_at, updated_at',
          )
          .or(`requester_id.eq.${me!.id},target_id.eq.${me!.id}`)
          .gt('updated_at', linkSince)
          .order('updated_at', { ascending: true })
          .limit(200);
        if (error) throw error;

        const mineOf = (row: { requester_id: string; target_id: string }) => row.requester_id === me!.id;
        const others = [...new Set((rows ?? []).map((r) => (mineOf(r) ? r.target_id : r.requester_id)))];

        const people = others.length
          ? (await db.from('accounts').select('id, name, code').in('id', others)).data ?? []
          : [];
        const streakRows = others.length
          ? (await db.from('streaks').select('account_id, days, updated_at').in('account_id', others)).data ?? []
          : [];

        const links = (rows ?? []).map((row) => {
          const mine = mineOf(row);
          const other = people.find((p) => p.id === (mine ? row.target_id : row.requester_id));
          return {
            id: row.id,
            status: row.status,
            relation: row.relation,
            other: { id: other?.id ?? '', name: other?.name ?? '', code: other?.code ?? '' },
            i_share_streak: mine ? row.requester_shares_streak : row.target_shares_streak,
            they_share_streak: mine ? row.target_shares_streak : row.requester_shares_streak,
            created_at: row.created_at,
            decided_at: row.decided_at,
            revoked_at: row.revoked_at,
          };
        });

        const { data: cheerRows } = await db
          .from('cheers')
          .select('id, link_id, from_id, day, created_at')
          .eq('to_id', me!.id)
          .gt('created_at', cheerSince)
          .order('created_at', { ascending: true })
          .limit(200);

        return ok({
          links,
          streaks: streakRows.map((s) => ({ account_id: s.account_id, days: s.days, updated_at: s.updated_at })),
          cheers: cheerRows ?? [],
          cursor: {
            links: rows?.length ? rows[rows.length - 1].updated_at : cursor.links ?? null,
            cheers: cheerRows?.length ? cheerRows[cheerRows.length - 1].created_at : cursor.cheers ?? null,
          },
        });
      }

      default:
        return fail('unknown_action', 400);
    }
  } catch (error) {
    if (error instanceof Refusal) return fail(error.code, error.status);
    console.error('link function failed', action, error);
    return fail('server_error', 500);
  }
});
