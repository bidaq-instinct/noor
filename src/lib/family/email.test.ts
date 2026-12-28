import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bearer } from './client';
import {
  changePassword,
  confirmEmail,
  requestPasswordReset,
  resendVerification,
  resetPassword,
  signInWithEmail,
  signOut,
  signUpWithEmail,
} from './ops';
import { useFamily } from './store';

/** Every call the app makes, answered from one table: action name to reply. */
let replies: Record<string, { status: number; body: unknown }> = {};
let seen: { action: string; auth: string | null; payload: Record<string, unknown> }[] = [];

const install = () => {
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    const payload = JSON.parse(String(init.body)) as { action: string; payload: Record<string, unknown> };
    const headers = (init.headers ?? {}) as Record<string, string>;
    seen.push({ action: payload.action, auth: headers.authorization ?? null, payload: payload.payload });
    const reply = replies[payload.action] ?? { status: 404, body: { ok: false, error: { code: 'unknown' } } };
    return new Response(JSON.stringify(reply.body), {
      status: reply.status,
      headers: { 'content-type': 'application/json' },
    });
  });
};

beforeEach(() => {
  vi.stubEnv('VITE_FAMILY_API', 'https://example.test/family');
  seen = [];
  replies = {};
  useFamily.getState().clearAccount();
  install();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const signedUp = {
  status: 201,
  body: {
    ok: true,
    data: {
      account_id: 'a1',
      code: 'AAAA-BBBB',
      recovery_code: 'RRRR-RRRR-RRRR',
      session: 'SESSION-A',
      email: 'mohamed@example.com',
      verified: false,
      mail: 'sent',
    },
  },
};

describe('the email way in', () => {
  it('sends a session instead of a device secret', () => {
    expect(bearer({ id: 'a1', secret: 'device', session: 'SESSION-A' })).toBe('SESSION-A');
    expect(bearer({ id: 'a1', secret: 'device' })).toBe('a1.device');
  });

  it('signs up and keeps the session, the address and the unverified state', async () => {
    replies['account.signup'] = signedUp;
    const res = await signUpWithEmail('محمد', 'mohamed@example.com', 'first-password-1');
    expect(res.ok).toBe(true);
    const account = useFamily.getState().account;
    expect(account?.session).toBe('SESSION-A');
    expect(account?.email).toBe('mohamed@example.com');
    expect(account?.verified).toBe(false);
    expect(account?.secret).toBe('');
    expect(seen[0].payload.name).toBe('محمد');
    expect(seen[0].payload.email).toBe('mohamed@example.com');
    // the password itself never leaves the phone: a 32-byte key in hex does
    expect(seen[0].payload.password).toBeUndefined();
    expect(String(seen[0].payload.password_key)).toMatch(/^[0-9a-f]{64}$/);
  });

  it('tells the person when the address is already taken', async () => {
    replies['account.signup'] = { status: 409, body: { ok: false, error: { code: 'email_taken' } } };
    expect(await signUpWithEmail('محمد', 'mohamed@example.com', 'first-password-1')).toEqual({
      ok: false,
      code: 'email_taken',
    });
    expect(useFamily.getState().account).toBeNull();
  });

  it('signs in on a fresh phone and holds only the session', async () => {
    replies['account.login'] = {
      status: 200,
      body: {
        ok: true,
        data: { account_id: 'a1', code: 'AAAA-BBBB', name: 'محمد', email: 'mohamed@example.com', verified: true, session: 'SESSION-B' },
      },
    };
    const res = await signInWithEmail('Mohamed@Example.com', 'first-password-1');
    expect(res.ok).toBe(true);
    const account = useFamily.getState().account;
    expect(account?.session).toBe('SESSION-B');
    expect(account?.secret).toBe('');
    expect(seen[0].payload.email).toBe('mohamed@example.com');
  });

  it('keeps a wrong password as a refusal with the server’s own code', async () => {
    replies['account.login'] = { status: 401, body: { ok: false, error: { code: 'bad_credentials' } } };
    expect(await signInWithEmail('mohamed@example.com', 'nope')).toEqual({ ok: false, code: 'unauthorized' });
  });

  it('marks the address verified when the mailed link is opened', async () => {
    replies['account.signup'] = signedUp;
    await signUpWithEmail('محمد', 'mohamed@example.com', 'first-password-1');
    replies['account.verify'] = { status: 200, body: { ok: true, data: { verified: true } } };
    expect(await confirmEmail('TOKEN-1234567890')).toEqual({ ok: true, data: { verified: true } });
    expect(useFamily.getState().account?.verified).toBe(true);
  });

  it('resends the confirmation mail for the signed-in account', async () => {
    replies['account.signup'] = signedUp;
    await signUpWithEmail('محمد', 'mohamed@example.com', 'first-password-1');
    replies['account.resend'] = { status: 200, body: { ok: true, data: { mail: 'sent' } } };
    expect(await resendVerification()).toEqual({ ok: true, data: { mail: 'sent' } });
    expect(seen.at(-1)?.auth).toBe('Bearer SESSION-A');
  });

  it('asks for a reset without saying whether the address exists', async () => {
    replies['password.reset.request'] = { status: 200, body: { ok: true, data: { sent: true } } };
    expect(await requestPasswordReset('ghost@example.com')).toEqual({ ok: true, data: { sent: true } });
    expect(seen[0].payload).toEqual({ email: 'ghost@example.com' });
  });

  it('sets the new password and keeps the fresh session, dropping the device secret', async () => {
    useFamily.getState().setAccount({
      id: 'a1',
      code: 'AAAA-BBBB',
      name: 'محمد',
      secret: 'device',
      email: 'mohamed@example.com',
      verified: true,
      recoveryShown: true,
      createdAt: '2026-01-01T00:00:00.000Z',
    });
    replies['password.reset.confirm'] = {
      status: 200,
      body: { ok: true, data: { account_id: 'a1', session: 'SESSION-C' } },
    };
    const res = await resetPassword('TOKEN-1234567890', 'second-password-2');
    expect(res.ok).toBe(true);
    const account = useFamily.getState().account;
    expect(account?.session).toBe('SESSION-C');
    expect(account?.secret).toBe('');
    expect(account?.code).toBe('AAAA-BBBB');
  });

  it('changes the password with the session as the bearer', async () => {
    replies['account.signup'] = signedUp;
    await signUpWithEmail('محمد', 'mohamed@example.com', 'first-password-1');
    replies['password.change'] = { status: 200, body: { ok: true, data: { changed: true, session: 'SESSION-D' } } };
    expect(await changePassword('first-password-1', 'second-password-2')).toEqual({
      ok: true,
      data: { changed: true },
    });
    expect(seen.at(-1)?.auth).toBe('Bearer SESSION-A');
    expect(useFamily.getState().account?.session).toBe('SESSION-D');
  });

  it('signs out by dropping the account from this phone', async () => {
    replies['account.signup'] = signedUp;
    await signUpWithEmail('محمد', 'mohamed@example.com', 'first-password-1');
    replies['account.logout'] = { status: 200, body: { ok: true, data: { signed_out: true } } };
    expect(await signOut()).toEqual({ ok: true, data: { signedOut: true } });
    expect(useFamily.getState().account).toBeNull();
  });
});
