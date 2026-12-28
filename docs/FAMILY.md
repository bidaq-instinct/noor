# بيتنا — accounts and linking

The one part of Noor that uses a server. Everything else in the app is local and
offline; this is the exception, and it is deliberately small.

## What exists

- `src/lib/family/` — the account (a device secret, its sha256, a recovery code),
  the user code, the outbox (dedupe, ordering, backoff, park, a 4xx is final),
  the sync merge, the streak wording, and a dependency-free version 2 QR.
- `src/features/family/` — six screens: بيتنا, the account, the code and QR, add
  a person, the person, and the approval. Reached from المزيد and from settings;
  the bottom bar keeps its five sections.
- `worker/` — the server: one Worker, one D1 database, ten actions, a bearer
  token of account id plus device secret. D1 has no row level security, so every
  ownership rule lives in the queries.
- `supabase/functions/link/` — the same server written for Supabase first. Not
  used; kept because it is the port's source.

Nothing leaves the phone except hashes at sign-up, the golden-day integer, and
cheers. The account lives in its own storage key (`noor-account`), so a backup
file never carries a secret.

## Deploy the worker

```
cd worker
wrangler d1 create noor-family                  # paste the id into wrangler.toml
wrangler d1 execute noor-family --file=schema.sql --remote
wrangler deploy
```

Then build the app with the worker's address:

```
VITE_FAMILY_API=https://<worker-url> npm run build
```

With no value the app runs in its offline state: the family screen shows what
the phone knows, queues what it must, and says one quiet line about what is
waiting.

## Before deploying, walk the whole relationship

```
cd worker && node --experimental-sqlite roundtrip.mjs
```

It runs the worker's own handler against `schema.sql` on a throwaway SQLite file:
two accounts, a request, an approval, a streak, a stale push that must not win, a
cheer, a duplicate cheer, a hidden streak, a revoke, and a restore with the wrong
recovery code and then the right one.

## Not in this version

No push notifications (the streak and the cheer are seen when the app opens), no
in-app QR scanner (the other phone's camera reads the code), and no du'a invites
(the mockup draws them; the contract has no route that carries a message body).

## The live deployment

The family API is deployed on a Cloudflare account that belongs to the project
(`bidaq-instinct`, signed in through the project's GitHub identity), free tier,
no card. Its credentials are in the vault so anyone picking this up can repeat
it.

| | |
| --- | --- |
| Worker | https://noor-family.bidaq-instinct.workers.dev |
| Account id | `72b353d87d4eb167559bbfa5c49b8349` |
| D1 database | `noor-family` (`6bf9cff2-a11e-4af5-aa19-1b27a7c93bb1`, WNAM) |
| workers.dev subdomain | `bidaq-instinct` |

The app reads the address from `VITE_FAMILY_API`; `.env.production` carries it,
so a production build talks to the live worker and a dev build stays offline.

To deploy again:

```
cd worker
npx wrangler d1 execute noor-family --remote --file=schema.sql   # only when the schema changes
npx wrangler deploy
```

To walk the whole relationship against the live worker instead of a throwaway
SQLite file:

```
cd worker && node roundtrip-live.mjs https://noor-family.bidaq-instinct.workers.dev
```

It does the same steps as the local harness, over HTTPS. `account.create` is
rate-limited per IP, so a second run straight after the first answers
`rate_limited`; wait out the window or clear `hits`.

What sits on that server: two names, a streak integer, a cheer day. No email,
no phone number, no device id, no location, no text.

### The publishing credentials

The push and the PR were made with a classic GitHub token on the `bidaq-instinct`
account, kept in the vault as **GitHub token (noor publish agent)** (repo scope).
It expires **2027-01-27**. Whoever publishes next has to renew it there first,
otherwise the push fails with a credentials error and nothing else will look
wrong.

### Checking that it really works (read this before trusting a green check)

The page carries a `Content-Security-Policy` whose `connect-src` names every host
the app may talk to, and the family worker has to be one of them. A build made
without `VITE_FAMILY_API` does not name it, and then **every family call is
refused by the browser before it leaves the page**. The app looks fine, the
screens open, and nothing works. That is exactly what happened on 2026-12-28 and
it shipped to him as "working".

Two traps that make this easy to miss:

- **The automation browser lies about it.** The browser used for agent checks has
  web security relaxed, so CSP is not enforced there. A request that a real
  browser blocks will come back `401` from the worker and look like success.
  Never conclude that a page can reach the worker from a check in that browser.
- **The build reads `.env.production`, not the shell.** A CSP plugin that looks
  at `process.env` only will silently do nothing in CI. `vite.config.ts` uses
  `loadEnv(mode)` so the shell and the file both work; keep it that way.

**After every deploy, before saying it works:**

1. `curl -s https://bidaq-instinct.github.io/noor/index.html | grep -o "connect-src[^;]*"`
   and confirm the worker host is in that list.
2. Load the live site in a **plain** browser (headless Chrome on this machine is
   plain enough: no automation flags) and make one real family call - a signup,
   or a sync with a real token - then confirm the effect **on the server**, not
   on the screen: a row in D1, or a `verified` flag that changed.
3. For mail, do not trust `mail: "sent"` from the worker. That only means Gmail
   accepted the SMTP message. Read the message in a real inbox. The managed
   inbox `xxjtho@mail.instinct.com` filters mail from this sender, so use a
   throwaway inbox with an HTTP API (Guerrilla Mail answers today; mail.tm
   returned no domains and 1secmail is gone).
