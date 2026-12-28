-- The email way in, applied to a database that already has the five tables.
-- schema.sql carries the same shape for a fresh database; this file is for the
-- one that is already live.

alter table accounts add column email             text;
alter table accounts add column password_hash     text;
alter table accounts add column email_verified_at text;

create unique index if not exists accounts_email on accounts (lower(email)) where email is not null;

create table if not exists sessions (
  id           text primary key,
  account_id   text not null references accounts(id) on delete cascade,
  token_hash   text not null unique,
  created_at   text not null,
  last_seen_at text not null,
  expires_at   text not null
);

create index if not exists sessions_account on sessions (account_id);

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
