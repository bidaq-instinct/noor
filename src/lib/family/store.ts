/**
 * The family state, in its own storage key.
 *
 * It is deliberately not part of `noor-settings`: that payload is what the
 * backup file exports (lib/backup.ts), and a device secret must never be in a
 * file the person can mail to themselves. Separate key, separate lifetime, and
 * a backup that carries the app's data and none of the account.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Account, Cheer, Cursor, FamilyState, Link, OutboxItem } from './types';

export const FAMILY_KEY = 'noor-account';
export const FAMILY_VERSION = 1;

export type FamilyStatus = 'idle' | 'syncing' | 'offline';

interface FamilyStore extends FamilyState {
  status: FamilyStatus;
  /**
   * The server answered 401: it does not know this account any more.
   *
   * Kept apart from `status` on purpose. A 401 is not a network problem, and the
   * screen used to say «مستني النت» for it; it is also not something a retry
   * fixes, so it stays until a call succeeds or the person signs in again.
   */
  authLost: boolean;
  /** cheers being sent right now, by key */
  sending: Record<string, true>;
  /** the last thing the server refused, so a row can say why */
  refusal: { key: string; code: string; at: number } | null;
  setAccount: (account: Account) => void;
  patchAccount: (patch: Partial<Account>) => void;
  clearAccount: () => void;
  upsertLink: (link: Link) => void;
  patchLink: (id: string, patch: Partial<Link>) => void;
  dropLink: (id: string) => void;
  setLinks: (links: Link[]) => void;
  addCheer: (cheer: Cheer) => void;
  setCheers: (cheers: Cheer[]) => void;
  setOutbox: (outbox: OutboxItem[]) => void;
  setCursor: (cursor: Cursor) => void;
  setStatus: (status: FamilyStatus) => void;
  setAuthLost: (lost: boolean) => void;
  setSending: (key: string, on: boolean) => void;
  refuse: (key: string, code: string) => void;
  clearRefusal: () => void;
  hydrate: (next: Partial<FamilyState>) => void;
}

const EMPTY: FamilyState = {
  account: null,
  links: [],
  cheers: [],
  outbox: [],
  cursor: { links: null, cheers: null },
  lastSyncAt: null,
};

export const useFamily = create<FamilyStore>()(
  persist(
    (set) => ({
      ...EMPTY,
      status: 'idle',
      authLost: false,
      sending: {},
      refusal: null,
      setAccount: (account) => set({ account, authLost: false }),
      patchAccount: (patch) =>
        set((state) => (state.account ? { account: { ...state.account, ...patch } } : {})),
      clearAccount: () => set({ ...EMPTY, status: 'idle', authLost: false, sending: {}, refusal: null }),
      upsertLink: (link) =>
        set((state) => {
          const at = state.links.findIndex((l) => l.id === link.id);
          if (at === -1) return { links: [...state.links, link] };
          const links = [...state.links];
          links[at] = { ...links[at], ...link };
          return { links };
        }),
      patchLink: (id, patch) =>
        set((state) => ({ links: state.links.map((l) => (l.id === id ? { ...l, ...patch } : l)) })),
      dropLink: (id) => set((state) => ({ links: state.links.filter((l) => l.id !== id) })),
      setLinks: (links) => set({ links }),
      addCheer: (cheer) =>
        set((state) =>
          state.cheers.some((c) => c.id === cheer.id) ? {} : { cheers: [...state.cheers, cheer] },
        ),
      setCheers: (cheers) => set({ cheers }),
      setOutbox: (outbox) => set({ outbox }),
      setCursor: (cursor) => set({ cursor }),
      setStatus: (status) => set({ status }),
      setAuthLost: (authLost) => set({ authLost }),
      setSending: (key, on) =>
        set((state) => {
          const sending = { ...state.sending };
          if (on) sending[key] = true;
          else delete sending[key];
          return { sending };
        }),
      refuse: (key, code) => set({ refusal: { key, code, at: Date.now() } }),
      clearRefusal: () => set({ refusal: null }),
      hydrate: (next) => set(next),
    }),
    {
      name: FAMILY_KEY,
      version: FAMILY_VERSION,
      // only the durable half is stored; a spinner is not a thing to restore
      partialize: (state) => ({
        account: state.account,
        links: state.links,
        cheers: state.cheers,
        outbox: state.outbox,
        cursor: state.cursor,
        lastSyncAt: state.lastSyncAt,
        // a refusal outlives a reload: reopening the app must not turn a dead
        // session back into a screen that looks signed in
        authLost: state.authLost,
      }),
    },
  ),
);
