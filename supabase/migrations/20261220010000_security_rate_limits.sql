create table if not exists public.api_rate_limit_buckets (
  key_hash text primary key check (key_hash ~ '^[0-9a-f]{64}$'),
  window_started_at timestamptz not null,
  request_count integer not null check (request_count > 0),
  updated_at timestamptz not null default now()
);

create index if not exists api_rate_limit_buckets_updated_at_idx
  on public.api_rate_limit_buckets (updated_at);

alter table public.api_rate_limit_buckets enable row level security;
revoke all on table public.api_rate_limit_buckets from public, anon, authenticated;
grant select, insert, update, delete on table public.api_rate_limit_buckets to service_role;

create or replace function public.consume_api_rate_limit(
  p_key_hash text,
  p_limit integer,
  p_window_seconds integer
)
returns table (allowed boolean, retry_after_seconds integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := clock_timestamp();
  v_window_started_at timestamptz;
  v_request_count integer;
begin
  if p_key_hash !~ '^[0-9a-f]{64}$'
    or p_limit < 1
    or p_limit > 100000
    or p_window_seconds < 1
    or p_window_seconds > 86400
  then
    raise exception 'Invalid rate-limit arguments';
  end if;

  insert into public.api_rate_limit_buckets as bucket (
    key_hash,
    window_started_at,
    request_count,
    updated_at
  )
  values (p_key_hash, v_now, 1, v_now)
  on conflict (key_hash) do update
  set
    window_started_at = case
      when bucket.window_started_at + make_interval(secs => p_window_seconds) <= v_now then v_now
      else bucket.window_started_at
    end,
    request_count = case
      when bucket.window_started_at + make_interval(secs => p_window_seconds) <= v_now then 1
      else bucket.request_count + 1
    end,
    updated_at = v_now
  returning bucket.window_started_at, bucket.request_count
  into v_window_started_at, v_request_count;

  if v_request_count > p_limit then
    return query
      select
        false,
        greatest(
          1,
          ceil(extract(epoch from (
            v_window_started_at + make_interval(secs => p_window_seconds) - v_now
          )))::integer
        );
  else
    return query select true, 0;
  end if;

  if mod(extract(epoch from v_now)::bigint, 100) = 0 then
    with stale_buckets as (
      select key_hash
      from public.api_rate_limit_buckets
      where updated_at < v_now - interval '24 hours'
      order by updated_at
      limit 100
      for update skip locked
    )
    delete from public.api_rate_limit_buckets as bucket
    using stale_buckets
    where bucket.key_hash = stale_buckets.key_hash;
  end if;
end;
$$;

create table if not exists public.auth_login_backoff (
  account_hash text primary key check (account_hash ~ '^[0-9a-f]{64}$'),
  consecutive_failures integer not null check (consecutive_failures between 1 and 6),
  blocked_until timestamptz not null,
  updated_at timestamptz not null default now()
);

create index if not exists auth_login_backoff_updated_at_idx
  on public.auth_login_backoff (updated_at);

alter table public.auth_login_backoff enable row level security;
revoke all on table public.auth_login_backoff from public, anon, authenticated;
grant select, insert, update, delete on table public.auth_login_backoff to service_role;

create or replace function public.get_auth_login_backoff(p_account_hash text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_retry_after integer;
begin
  if p_account_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid account hash';
  end if;

  select greatest(0, ceil(extract(epoch from (blocked_until - clock_timestamp())))::integer)
  into v_retry_after
  from public.auth_login_backoff
  where account_hash = p_account_hash;

  return coalesce(v_retry_after, 0);
end;
$$;

create or replace function public.record_auth_login_attempt(
  p_account_hash text,
  p_succeeded boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := clock_timestamp();
begin
  if p_account_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid account hash';
  end if;

  if p_succeeded then
    delete from public.auth_login_backoff where account_hash = p_account_hash;
  else
    insert into public.auth_login_backoff as attempt (
      account_hash,
      consecutive_failures,
      blocked_until,
      updated_at
    )
    values (p_account_hash, 1, v_now + interval '2 seconds', v_now)
    on conflict (account_hash) do update
    set
      consecutive_failures = least(attempt.consecutive_failures + 1, 6),
      blocked_until = v_now + make_interval(
        secs => least(30, (2 ^ least(attempt.consecutive_failures + 1, 5))::integer)
      ),
      updated_at = v_now;
  end if;

  if mod(extract(epoch from v_now)::bigint, 100) = 0 then
    with stale_attempts as (
      select account_hash
      from public.auth_login_backoff
      where updated_at < v_now - interval '24 hours'
      order by updated_at
      limit 100
      for update skip locked
    )
    delete from public.auth_login_backoff as attempt
    using stale_attempts
    where attempt.account_hash = stale_attempts.account_hash;
  end if;
end;
$$;

revoke all on function public.consume_api_rate_limit(text, integer, integer) from public, anon, authenticated;
revoke all on function public.get_auth_login_backoff(text) from public, anon, authenticated;
revoke all on function public.record_auth_login_attempt(text, boolean) from public, anon, authenticated;
grant execute on function public.consume_api_rate_limit(text, integer, integer) to service_role;
grant execute on function public.get_auth_login_backoff(text) to service_role;
grant execute on function public.record_auth_login_attempt(text, boolean) to service_role;
