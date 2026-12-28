// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ResetPage, SignInPage, SignUpPage, VerifyPage } from './EmailAuth';
import { useFamily } from '../../lib/family/store';

let replies: Record<string, { status: number; body: unknown }> = {};
let seen: string[] = [];

const renderAt = (path: string, element: React.ReactElement) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/family/*" element={element} />
        <Route path="*" element={element} />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
  localStorage.clear();
  useFamily.getState().clearAccount();
  seen = [];
  replies = {};
  vi.stubEnv('VITE_FAMILY_API', 'https://example.test/family');
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body)) as { action: string };
    seen.push(body.action);
    const reply = replies[body.action] ?? { status: 404, body: { ok: false, error: { code: 'unknown' } } };
    return new Response(JSON.stringify(reply.body), {
      status: reply.status,
      headers: { 'content-type': 'application/json' },
    });
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const type = (label: string | RegExp, value: string) => {
  const input = screen.getByLabelText(label) as HTMLInputElement;
  fireEvent.change(input, { target: { value } });
  return input;
};

describe('the email screens', () => {
  it('will not send a sign-up without a name', async () => {
    renderAt('/family/signup', <SignUpPage />);
    fireEvent.click(screen.getByRole('button', { name: 'أنشئ حسابي' }));
    expect(await screen.findByText('اكتب اسمك — ده اللي أهلك هيشوفوه.')).toBeTruthy();
    expect(seen).toEqual([]);
  });

  it('wants eight characters before it will take a password', async () => {
    renderAt('/family/signup', <SignUpPage />);
    type(/الاسم اللي هيظهر لأهلك/, 'محمد');
    type(/الإيميل/, 'mohamed@example.com');
    type(/كلمة السر/, 'short');
    fireEvent.click(screen.getByRole('button', { name: 'أنشئ حسابي' }));
    expect(await screen.findByText('كلمة السر 8 حروف على الأقل.')).toBeTruthy();
    expect(seen).toEqual([]);
  });

  it('shows the recovery code once the account exists', async () => {
    replies['account.signup'] = {
      status: 201,
      body: {
        ok: true,
        data: {
          account_id: 'a1',
          code: 'AAAA-BBBB',
          recovery_code: 'RRRR-RRRR-RRRR',
          session: 'S1',
          email: 'mohamed@example.com',
          verified: false,
          mail: 'sent',
        },
      },
    };
    renderAt('/family/signup', <SignUpPage />);
    type(/الاسم اللي هيظهر لأهلك/, 'محمد');
    type(/الإيميل/, 'mohamed@example.com');
    type(/كلمة السر/, 'first-password-1');
    fireEvent.click(screen.getByRole('button', { name: 'أنشئ حسابي' }));
    expect(await screen.findByText('RRRR-RRRR-RRRR')).toBeTruthy();
    expect(screen.getByText(/بعتنا رسالة تأكيد/)).toBeTruthy();
  });

  it('says the sign-in was wrong without saying which half', async () => {
    replies['account.login'] = { status: 401, body: { ok: false, error: { code: 'bad_credentials' } } };
    renderAt('/family/signin', <SignInPage />);
    type(/الإيميل/, 'mohamed@example.com');
    type(/كلمة السر/, 'nope-nope');
    fireEvent.click(screen.getByRole('button', { name: 'دخول' }));
    expect(await screen.findByText('الإيميل أو كلمة السر مش مظبوطين.')).toBeTruthy();
  });

  it('asks for a reset link and then says to look in the inbox', async () => {
    replies['password.reset.request'] = { status: 200, body: { ok: true, data: { sent: true } } };
    renderAt('/family/reset', <ResetPage />);
    type(/الإيميل/, 'mohamed@example.com');
    fireEvent.click(screen.getByRole('button', { name: 'ابعتلي رابط' }));
    expect(await screen.findByText('شوف إيميلك')).toBeTruthy();
    expect(seen).toContain('password.reset.request');
  });

  it('turns the mailed link into a new-password form', async () => {
    replies['password.reset.confirm'] = {
      status: 200,
      body: { ok: true, data: { account_id: 'a1', session: 'S2' } },
    };
    renderAt('/family/reset?t=TOKEN1234567890ABCD', <ResetPage />);
    type(/كلمة السر الجديدة/, 'second-password-2');
    fireEvent.click(screen.getByRole('button', { name: 'احفظ كلمة السر' }));
    expect(await screen.findByText('كلمة السر اتغيّرت')).toBeTruthy();
  });

  it('confirms an address from the link alone', async () => {
    replies['account.verify'] = { status: 200, body: { ok: true, data: { verified: true } } };
    renderAt('/family/verify?t=TOKEN1234567890ABCD', <VerifyPage />);
    await waitFor(() => expect(screen.getByText('إيميلك اتأكد ✓')).toBeTruthy());
    expect(seen).toEqual(['account.verify']);
  });

  it('tells the person when the confirmation link is stale', async () => {
    replies['account.verify'] = { status: 404, body: { ok: false, error: { code: 'bad_token' } } };
    renderAt('/family/verify?t=TOKEN1234567890ABCD', <VerifyPage />);
    await waitFor(() => expect(screen.getByText('الرابط مش صالح')).toBeTruthy());
  });
});
