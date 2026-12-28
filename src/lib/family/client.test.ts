import { describe, expect, it } from 'vitest';
import { call } from './client';

const base = 'https://example.test/functions/v1/link';

const respond = (status: number, body: unknown): typeof fetch =>
  (async () =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json' },
    })) as typeof fetch;

describe('the one door to the server', () => {
  it('has no server at all when no address is configured', async () => {
    expect(await call('sync', {}, null, { base: '' })).toEqual({ ok: false, kind: 'offline', code: 'offline' });
  });

  it('reads a success envelope', async () => {
    const res = await call<{ name: string }>('link.lookup', { code: 'A' }, null, {
      base,
      fetchImpl: respond(200, { ok: true, data: { name: 'محمد' } }),
    });
    expect(res).toEqual({ ok: true, data: { name: 'محمد' } });
  });

  it('treats a refused action as an answer, not an outage', async () => {
    const res = await call('link.request', {}, null, {
      base,
      fetchImpl: respond(409, { ok: false, error: { code: 'already_linked' } }),
    });
    expect(res).toEqual({ ok: false, kind: 'refused', code: 'already_linked' });
  });

  it('treats a paused free project as no network, because it comes back', async () => {
    expect(await call('sync', {}, null, { base, fetchImpl: respond(540, {}) })).toEqual({
      ok: false,
      kind: 'offline',
      code: 'offline',
    });
  });

  it('treats a server error as no network', async () => {
    expect(await call('sync', {}, null, { base, fetchImpl: respond(503, {}) })).toEqual({
      ok: false,
      kind: 'offline',
      code: 'offline',
    });
  });

  it('treats a thrown fetch as no network', async () => {
    const boom = (async () => {
      throw new TypeError('Failed to fetch');
    }) as typeof fetch;
    expect(await call('sync', {}, null, { base, fetchImpl: boom })).toEqual({
      ok: false,
      kind: 'offline',
      code: 'offline',
    });
  });

  it('keeps a 401 as a refusal so the app can offer a restore', async () => {
    expect(await call('sync', {}, null, { base, fetchImpl: respond(401, { ok: false }) })).toEqual({
      ok: false,
      kind: 'refused',
      code: 'unauthorized',
    });
  });

  it('sends the version, the action and the bearer token', async () => {
    let seen: { body?: string; auth?: string } = {};
    const spy = (async (_url: string, init?: RequestInit) => {
      seen = { body: String(init?.body), auth: (init?.headers as Record<string, string>)?.authorization };
      return new Response(JSON.stringify({ ok: true, data: {} }), { status: 200 });
    }) as unknown as typeof fetch;
    await call('streak.push', { days: 3 }, { id: 'acc', secret: 'sec' }, { base, fetchImpl: spy });
    expect(JSON.parse(seen.body ?? '{}')).toEqual({ v: 1, action: 'streak.push', payload: { days: 3 } });
    expect(seen.auth).toBe('Bearer acc.sec');
  });
});
