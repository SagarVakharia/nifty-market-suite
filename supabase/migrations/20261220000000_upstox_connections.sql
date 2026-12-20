create table if not exists public.upstox_connections (
  user_id uuid primary key references auth.users (id) on delete cascade,
  encrypted_access_token text not null,
  token_iv text not null,
  token_auth_tag text not null,
  token_expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.upstox_connections enable row level security;

revoke all on table public.upstox_connections from anon, authenticated;
grant select, insert, update, delete on table public.upstox_connections to service_role;
