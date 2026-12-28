# The family worker

One Worker, one D1 database, ten actions. The app talks to it with
`Authorization: Bearer <account_id>.<device_secret>`; nothing else is exposed.
D1 has no row level security, so every ownership rule lives in the queries in
`src/index.ts`.

## Deploy

```
wrangler d1 create noor-family
wrangler d1 execute noor-family --file=schema.sql --remote
wrangler deploy
```

Paste the database id into `wrangler.toml` after the first command, then point
the app at the worker: build with `VITE_FAMILY_API=https://<worker-url>`. With no
value the app stays in its offline state and queues everything, which is what
the web build does today.

## Check it before deploying

```
node --experimental-sqlite roundtrip.mjs
```

That runs the worker's own handler against `schema.sql` on a throwaway SQLite
file and walks a whole relationship: two accounts, a request, an approval, a
streak, a stale push that must not win, a cheer, a duplicate cheer, a hidden
streak, a revoke, and a restore with the wrong recovery code and then the right
one.
