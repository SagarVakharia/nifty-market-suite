create table if not exists public.broker_connections (
  user_id uuid not null references auth.users (id) on delete cascade,
  broker text not null check (broker in ('upstox', 'zerodha', 'dhan')),
  encrypted_access_token text not null,
  token_iv text not null,
  token_auth_tag text not null,
  token_expires_at timestamptz,
  broker_account_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, broker)
);

alter table public.broker_connections enable row level security;

revoke all on table public.broker_connections from anon, authenticated;
grant select, insert, update, delete on table public.broker_connections to service_role;

insert into public.broker_connections (
  user_id,
  broker,
  encrypted_access_token,
  token_iv,
  token_auth_tag,
  token_expires_at,
  updated_at
)
select
  user_id,
  'upstox',
  encrypted_access_token,
  token_iv,
  token_auth_tag,
  token_expires_at,
  updated_at
from public.upstox_connections
on conflict (user_id, broker) do nothing;

drop table public.upstox_connections;
