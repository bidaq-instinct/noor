-- The family layer: accounts, links, the shared streak, and cheers.
--
-- Five tables and one function. The app never talks to PostgREST: every row is
-- reachable only through the `link` Edge Function, which holds the service key.
-- RLS is on with no policies at all, so the anon key that ships inside the APK
-- can read nothing.

create extension if not exists pgcrypto;

create table public.accounts (
  id            uuid primary key default gen_random_uuid(),
  name          text not null check (char_length(btrim(name)) between 1 and 24),
  code          text not null unique
                check (code ~ '^[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$'),
  secret_hash   text not null check (secret_hash ~ '^[0-9a-f]{64}$'),
  recovery_hash text not null check (recovery_hash ~ '^[0-9a-f]{64}$'),
  created_at    timestamptz not null default now(),
  last_seen_at  timestamptz not null default now()
);

create table public.links (
  id                      uuid primary key default gen_random_uuid(),
  requester_id            uuid not null references public.accounts(id) on delete cascade,
  target_id               uuid not null references public.accounts(id) on delete cascade,
  relation                text not null check (relation in
                            ('father','mother','brother','sister','son',
                             'daughter','wife','husband','other')),
  status                  text not null default 'pending'
                          check (status in ('pending','accepted','declined','revoked')),
  requester_shares_streak boolean not null default true,
  target_shares_streak    boolean not null default true,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  decided_at              timestamptz,
  revoked_at              timestamptz,
  check (requester_id <> target_id)
);

-- one live link per pair, in either direction; the history rows are kept
create unique index links_one_live_pair on public.links
  (least(requester_id, target_id), greatest(requester_id, target_id))
  where status in ('pending','accepted');

create index links_requester on public.links (requester_id, status);
create index links_target    on public.links (target_id, status);
create index links_sync      on public.links (updated_at);
create index links_cooldown  on public.links (requester_id, target_id, decided_at desc);

create table public.streaks (
  account_id uuid primary key references public.accounts(id) on delete cascade,
  days       integer not null default 0 check (days between 0 and 36500),
  seq        bigint  not null default 0,
  updated_at timestamptz not null default now()
);

create table public.cheers (
  id         uuid primary key default gen_random_uuid(),
  link_id    uuid not null references public.links(id) on delete cascade,
  from_id    uuid not null references public.accounts(id) on delete cascade,
  to_id      uuid not null references public.accounts(id) on delete cascade,
  day        date not null,
  created_at timestamptz not null default now(),
  unique (link_id, from_id, day),
  check (from_id <> to_id)
);

create index cheers_to   on public.cheers (to_id, created_at desc);
create index cheers_sync on public.cheers (created_at);

create table public.hits (
  key          text primary key,
  window_start timestamptz not null,
  count        integer not null default 0
);

-- keep updated_at honest for the sync cursor
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

create trigger links_touch before update on public.links
  for each row execute function public.touch_updated_at();

-- everything is closed to the app's own key: the Edge Function is the only door
alter table public.accounts enable row level security;
alter table public.links    enable row level security;
alter table public.streaks  enable row level security;
alter table public.cheers   enable row level security;
alter table public.hits     enable row level security;

revoke all on public.accounts, public.links, public.streaks, public.cheers, public.hits
  from anon, authenticated;
revoke execute on function public.touch_updated_at() from anon, authenticated;

-- The hour counter the function calls before it does anything else.
create or replace function public.hit(p_key text, p_limit int) returns int
language plpgsql security definer as $$
declare n int;
begin
  insert into public.hits (key, window_start, count) values (p_key, now(), 1)
  on conflict (key) do update set
    count = case when public.hits.window_start < now() - interval '1 hour' then 1
                 else public.hits.count + 1 end,
    window_start = case when public.hits.window_start < now() - interval '1 hour' then now()
                        else public.hits.window_start end
  returning count into n;
  return n;
end $$;

revoke execute on function public.hit(text, int) from anon, authenticated;
