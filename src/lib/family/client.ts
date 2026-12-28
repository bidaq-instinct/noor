/**
 * The only door to the server.
 *
 * One function, one action per call, and three outcomes the app has to tell
 * apart: it worked, the server said no (and said why), or there was no server
 * to ask. The last one is not an error — it is the app's normal state, and the
 * caller queues the intent instead of showing a failure.
 */
export interface Credentials {
  id: string;
  /** the device secret; empty on an account that signs in with an email */
  secret: string;
  /** the session token from an email sign-in, when there is one */
  session?: string;
}

/** The bearer token: a session if this phone has one, otherwise id and secret. */
export const bearer = (auth: Credentials): string => auth.session ?? `${auth.id}.${auth.secret}`;

export type CallResult<T> =
  | { ok: true; data: T }
  | { ok: false; kind: 'refused'; code: string }
  | { ok: false; kind: 'offline'; code: 'offline' };

/** Where the function lives; empty means this build has no server at all. */
export const apiBase = (): string =>
  ((import.meta.env?.VITE_FAMILY_API as string | undefined) ?? '').replace(/\/+$/, '');

/** Kept for the places that want the value once; new code should ask apiBase(). */
export const API_BASE: string = apiBase();

export const apiConfigured = (base = apiBase()): boolean => base.length > 0;

const TIMEOUT_MS = 8_000;

/**
 * One call. Never throws: a thrown fetch is the same thing as no network, and
 * the app has to keep working either way.
 */
export async function call<T>(
  action: string,
  payload: Record<string, unknown> = {},
  auth: Credentials | null = null,
  opts: { base?: string; timeoutMs?: number; fetchImpl?: typeof fetch } = {},
): Promise<CallResult<T>> {
  const base = (opts.base ?? apiBase()).replace(/\/+$/, '');
  if (!base) return { ok: false, kind: 'offline', code: 'offline' };
  const doFetch = opts.fetchImpl ?? fetch;
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), opts.timeoutMs ?? TIMEOUT_MS) : null;
  try {
    const res = await doFetch(base, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(auth ? { authorization: `Bearer ${bearer(auth)}` } : {}),
      },
      body: JSON.stringify({ v: 1, action, payload }),
      ...(controller ? { signal: controller.signal } : {}),
    });
    // a paused free project answers 540; that is "come back later", not a bug
    if (res.status === 540 || res.status >= 500) return { ok: false, kind: 'offline', code: 'offline' };
    const body = (await res.json().catch(() => null)) as
      | { ok?: boolean; data?: T; error?: { code?: string } }
      | null;
    if (res.ok && body?.ok) return { ok: true, data: body.data as T };
    if (res.status === 401) return { ok: false, kind: 'refused', code: 'unauthorized' };
    if (res.status === 429 && body?.error?.code === undefined) return { ok: false, kind: 'offline', code: 'offline' };
    return { ok: false, kind: 'refused', code: body?.error?.code ?? `http_${res.status}` };
  } catch {
    // offline, aborted, DNS, TLS: all the same to the caller
    return { ok: false, kind: 'offline', code: 'offline' };
  } finally {
    if (timer) clearTimeout(timer);
  }
}
