-- D1 schema for the family worker: the same five tables as the Supabase
-- migration, in SQLite. D1 has no row-level security, so every ownership rule
-- lives in the worker, which already checks it on every action.

create table if not exists accounts (
  id            text primary key,
  name          text not null check (length(trim(name)) between 1 and 24),
  code          text not null unique,
  secret_hash   text not null check (length(secret_hash) = 64),
  recovery_hash text not null check (length(recovery_hash) = 64),
  created_at    text not null,
  last_seen_at  text not null,
  -- the email way in; null on the accounts that only ever had a code
  email             text,
  password_hash     text,
  email_verified_at text
);

create unique index if not exists accounts_email on accounts (lower(email)) where email is not null;

create table if not exists links (
  id                      text primary key,
  requester_id            text not null references accounts(id) on delete cascade,
  target_id               text not null references accounts(id) on delete cascade,
  relation                text not null check (relation in
                            ('father','mother','brother','sister','son',
                             'daughter','wife','husband','other')),
  status                  text not null default 'pending'
                          check (status in ('pending','accepted','declined','revoked')),
  requester_shares_streak integer not null default 1,
  target_shares_streak    integer not null default 1,
  created_at              text not null,
  updated_at              text not null,
  decided_at              text,
  revoked_at              text,
  check (requester_id <> target_id)
);

create unique index if not exists links_one_live_pair on links
  (min(requester_id, target_id), max(requester_id, target_id))
  where status in ('pending','accepted');

create index if not exists links_requester on links (requester_id, status);
create index if not exists links_target    on links (target_id, status);
create index if not exists links_sync      on links (updated_at);
create index if not exists links_cooldown  on links (requester_id, target_id, decided_at);

create table if not exists streaks (
  account_id text primary key references accounts(id) on delete cascade,
  days       integer not null default 0 check (days between 0 and 36500),
  seq        integer not null default 0,
  updated_at text not null
);

create table if not exists cheers (
  id         text primary key,
  link_id    text not null references links(id) on delete cascade,
  from_id    text not null references accounts(id) on delete cascade,
  to_id      text not null references accounts(id) on delete cascade,
  day        text not null,
  created_at text not null,
  unique (link_id, from_id, day),
  check (from_id <> to_id)
);

create index if not exists cheers_to   on cheers (to_id, created_at);
create index if not exists cheers_sync on cheers (created_at);

-- A signed-in phone. The server keeps the hash of the token, never the token.
create table if not exists sessions (
  id           text primary key,
  account_id   text not null references accounts(id) on delete cascade,
  token_hash   text not null unique,
  created_at   text not null,
  last_seen_at text not null,
  expires_at   text not null
);

create index if not exists sessions_account on sessions (account_id);

-- One row per link we mailed: a verified address, or a password reset.
create table if not exists email_tokens (
  id         text primary key,
  account_id text not null references accounts(id) on delete cascade,
  kind       text not null check (kind in ('verify','reset')),
  token_hash text not null unique,
  created_at text not null,
  expires_at text not null,
  used_at    text
);

create index if not exists email_tokens_account on email_tokens (account_id, kind);

create table if not exists hits (
  key          text primary key,
  window_start text not null,
  count        integer not null default 0
);

create trigger if not exists links_touch after update on links
for each row when new.updated_at = old.updated_at
begin
  update links set updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') where id = new.id;
end;
