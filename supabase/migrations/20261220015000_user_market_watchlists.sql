create table if not exists public.user_market_watchlists (
  user_id uuid primary key references auth.users (id) on delete cascade,
  tickers text[] not null default '{}'::text[],
  updated_at timestamptz not null default now(),
  constraint user_market_watchlists_max_tickers check (cardinality(tickers) <= 100)
);

alter table public.user_market_watchlists enable row level security;
revoke all on table public.user_market_watchlists from public, anon, authenticated;
grant select, insert, update on table public.user_market_watchlists to service_role;
