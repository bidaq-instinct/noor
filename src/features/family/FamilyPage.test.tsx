// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { FamilyPage } from './FamilyPage';
import { SignUpPage } from './EmailAuth';
import { useFamily } from '../../lib/family/store';

const renderAt = (path: string, element: React.ReactElement) =>
  render(<MemoryRouter initialEntries={[path]}>{element}</MemoryRouter>);

const deadAccount = {
  id: 'acct_dead',
  code: 'AAAA-BBBB',
  name: 'محمد',
  secret: '',
  session: '',
  recoveryShown: false,
  createdAt: '2026-12-20T00:00:00.000Z',
};

beforeEach(() => {
  localStorage.clear();
  useFamily.getState().clearAccount();
});

afterEach(() => {
  cleanup();
});

describe('بيتنا: an auth answer is not a network state', () => {
  it('with no account, invites one and never says it is waiting for the network', () => {
    renderAt('/family', <FamilyPage />);
    expect(screen.getByText('حساب واحد، لحاجة واحدة')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'اعمل حساب' })).toBeTruthy();
    expect(screen.queryByText(/مستني النت/)).toBeNull();
    expect(screen.queryByText(/الحساب مش متأكد/)).toBeNull();
  });

  it('with an account the server refuses, says so instead of «مستني النت»', () => {
    useFamily.getState().setAccount(deadAccount);
    useFamily.getState().setAuthLost(true);
    renderAt('/family', <FamilyPage />);
    expect(screen.getByText('الحساب مش متأكد')).toBeTruthy();
    expect(screen.queryByText(/مستني النت/)).toBeNull();
  });

  it('treats an account with no credential at all as a sign-in problem', () => {
    useFamily.getState().setAccount(deadAccount);
    renderAt('/family', <FamilyPage />);
    expect(screen.getByText('الحساب مش متأكد')).toBeTruthy();
    expect(screen.queryByText(/مستني النت/)).toBeNull();
  });

  it('still says «مستني النت» for a real account that has no connection', () => {
    useFamily.getState().setAccount({ ...deadAccount, secret: 's3cret' });
    useFamily.getState().setStatus('offline');
    renderAt('/family', <FamilyPage />);
    expect(screen.getByText(/مستني النت/)).toBeTruthy();
    expect(screen.queryByText('الحساب مش متأكد')).toBeNull();
  });
});

describe('sign-up is reachable', () => {
  it('renders the form when the account on the phone cannot authenticate', () => {
    useFamily.getState().setAccount(deadAccount);
    renderAt('/family/signup', <SignUpPage />);
    expect(screen.getByRole('button', { name: 'أنشئ حسابي' })).toBeTruthy();
  });

  it('still steps aside for an account that works', () => {
    useFamily.getState().setAccount({ ...deadAccount, secret: 's3cret' });
    render(
      <MemoryRouter initialEntries={['/family/signup']}>
        <Routes>
          <Route path="/family" element={<p>بيتنا هنا</p>} />
          <Route path="/family/signup" element={<SignUpPage />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('بيتنا هنا')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'أنشئ حسابي' })).toBeNull();
  });
});
