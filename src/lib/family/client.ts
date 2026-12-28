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
  secret: string;
}

export type CallResult<T> =
  | { ok: true; data: T }
  | { ok: false; kind: 'refused'; code: string }
  | { ok: false; kind: 'offline'; code: 'offline' };

/** Where the function lives; empty means this build has no server at all. */
export const API_BASE: string = (import.meta.env?.VITE_FAMILY_API as string | undefined)?.replace(/\/+$/, '') ?? '';

export const apiConfigured = (base = API_BASE): boolean => base.length > 0;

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
  const base = (opts.base ?? API_BASE).replace(/\/+$/, '');
  if (!base) return { ok: false, kind: 'offline', code: 'offline' };
  const doFetch = opts.fetchImpl ?? fetch;
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), opts.timeoutMs ?? TIMEOUT_MS) : null;
  try {
    const res = await doFetch(base, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(auth ? { authorization: `Bearer ${auth.id}.${auth.secret}` } : {}),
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
