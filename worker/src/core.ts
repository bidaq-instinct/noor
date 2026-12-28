/** Shared plumbing: the JSON envelope, the refusals, and the small hashes. */

export interface Env {
  DB: D1Database;
  /** The Gmail account the mail goes out from, and its app password. */
  GMAIL_USER?: string;
  GMAIL_APP_PASSWORD?: string;
  /** The address the links in those mails point at. */
  APP_URL?: string;
  /** Tests replace the mailer here; production leaves it out and SMTP is used. */
  mailer?: Mailer;
}

export type Mail = { to: string; subject: string; text: string };
export type Mailer = (mail: Mail) => Promise<void>;

export const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

export const CORS: Record<string, string> = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, content-type',
  'access-control-allow-methods': 'POST, OPTIONS',
};

export class Refusal extends Error {
  constructor(
    readonly code: string,
    readonly status = 400,
  ) {
    super(code);
  }
}

export const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...CORS },
  });

export const ok = (data: unknown, status = 200): Response => json({ ok: true, data }, status);
export const fail = (code: string, status: number): Response =>
  json({ ok: false, error: { code, message: code } }, status);

export const nowIso = (): string => new Date().toISOString();

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function sameHash(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export const randomCode = (length: number): string => {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (const byte of bytes) out += ALPHABET[byte % 32];
  return out;
};

export const newCode = (): string => {
  const body = randomCode(8);
  return `${body.slice(0, 4)}-${body.slice(4)}`;
};

export const newRecovery = (): string => {
  const body = randomCode(12);
  return `${body.slice(0, 4)}-${body.slice(4, 8)}-${body.slice(8, 12)}`;
};

/** An opaque bearer token: 32 random bytes, base32, so it survives a copy by hand. */
export const newToken = (): string => randomCode(52);

export const normaliseEmail = (value: unknown): string => String(value ?? '').trim().toLowerCase();

export const looksLikeEmail = (email: string): boolean =>
  /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 254;

/** The hour counter: one row per key, reset when the window has passed. */
export async function checkRate(env: Env, key: string, limit: number): Promise<void> {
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

export const bytesToB64 = (bytes: Uint8Array): string => {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
};

export const utf8ToB64 = (text: string): string => bytesToB64(new TextEncoder().encode(text));
