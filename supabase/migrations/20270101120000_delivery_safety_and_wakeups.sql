-- 1. Delivery safety: never send a post twice because a reply got lost.
alter table public.socialmedia_post_platforms
  add column if not exists sent_at timestamptz,
  add column if not exists needs_check boolean not null default false;

comment on column public.socialmedia_post_platforms.sent_at is
  'Set just before the request that makes the post public. If it is set and the result is unknown, the post may already be online.';
comment on column public.socialmedia_post_platforms.needs_check is
  'The network may or may not have published this. A person has to look before it is sent again.';

-- A delivery that was marked failed can turn out to have arrived.
create or replace function public.socialmedia_validate_platform_transition()
returns trigger
language plpgsql
set search_path to 'public', 'pg_temp'
as $$
begin
  if new.status = old.status then
    return new;
  end if;

  if old.status = 'pending' and new.status in ('scheduled', 'skipped') then
    return new;
  elsif old.status = 'scheduled' and new.status in ('pending', 'publishing', 'failed', 'skipped') then
    return new;
  elsif old.status = 'publishing' and new.status in ('scheduled', 'published', 'failed') then
    return new;
  elsif old.status = 'failed' and new.status in ('pending', 'scheduled', 'published') then
    return new;
  end if;

  raise exception 'Invalid socialmedia_post_platforms status transition: % -> %', old.status, new.status
    using errcode = 'check_violation';
end;
$$;

create or replace function public.socialmedia_validate_post_transition()
returns trigger
language plpgsql
set search_path to 'public', 'pg_temp'
as $$
begin
  if new.status = old.status then
    return new;
  end if;

  if old.status = 'draft' and new.status = 'scheduled' then
    return new;
  elsif old.status = 'scheduled' and new.status in ('draft', 'publishing', 'failed') then
    return new;
  elsif old.status = 'publishing' and new.status in ('scheduled', 'published', 'failed') then
    return new;
  elsif old.status = 'failed' and new.status in ('draft', 'scheduled', 'published') then
    return new;
  end if;

  raise exception 'Invalid socialmedia_posts status transition: % -> %', old.status, new.status
    using errcode = 'check_violation';
end;
$$;

create index if not exists socialmedia_post_platforms_publishing_idx
  on public.socialmedia_post_platforms (last_attempt_at) where status = 'publishing';
create index if not exists socialmedia_post_platforms_retry_idx
  on public.socialmedia_post_platforms (next_retry_at) where status = 'failed' and next_retry_at is not null;

-- 2. The database wakes the app only when there is something to do, instead of the app
--    being called every minute of the day.
create table if not exists private.socialmedia_job_state (
  id boolean primary key default true check (id),
  base_url text not null,
  enabled boolean not null default true,
  last_tick_at timestamptz,
  last_wake_at timestamptz,
  last_wake_jobs text[]
);

-- Each wake-up carries its own key. It works once, for two minutes, and only its hash is stored.
create table if not exists private.socialmedia_job_keys (
  key_hash bytea primary key,
  expires_at timestamptz not null
);

revoke all on private.socialmedia_job_state, private.socialmedia_job_keys from public, anon, authenticated;

create or replace function public.socialmedia_jobs_due()
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select array_remove(array[
    case when
      exists (select 1 from public.socialmedia_posts p where p.status = 'scheduled' and p.scheduled_at <= now())
      or exists (select 1 from public.socialmedia_post_platforms l where l.status = 'failed' and l.next_retry_at <= now())
      or exists (select 1 from public.socialmedia_post_platforms l where l.status = 'publishing' and l.last_attempt_at <= now() - interval '15 minutes')
      or exists (select 1 from public.socialmedia_posts p where p.status = 'publishing' and p.updated_at <= now() - interval '15 minutes')
    then 'publish' end,
    case when
      exists (select 1 from public.socialmedia_notification_logs n where n.status = 'queued' and n.next_attempt_at <= now())
      or exists (select 1 from public.socialmedia_notification_logs n where n.status = 'sending' and n.last_attempt_at < now() - interval '10 minutes')
    then 'notifications' end,
    case when exists (
      select 1
      from public.socialmedia_webhook_deliveries d
      join public.socialmedia_webhooks w on w.id = d.webhook_id
      where d.status = 'pending'
        and w.status in ('active', 'failing')
        and (d.next_attempt_at is null or d.next_attempt_at <= now())
    ) then 'webhooks' end
  ], null);
$$;

create or replace function public.socialmedia_use_job_key(p_key text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from private.socialmedia_job_keys
  where key_hash = pg_catalog.sha256(pg_catalog.convert_to(p_key, 'UTF8')) and expires_at > now();
  return found;
end;
$$;

create or replace function public.socialmedia_job_health()
returns table (last_tick_at timestamptz, last_wake_at timestamptz, late_posts bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select s.last_tick_at, s.last_wake_at,
    (select count(*) from public.socialmedia_posts p where p.status = 'scheduled' and p.scheduled_at < now() - interval '10 minutes')
  from private.socialmedia_job_state s;
$$;

create or replace function private.socialmedia_tick()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_state private.socialmedia_job_state;
  v_jobs text[];
  v_key text;
begin
  update private.socialmedia_job_state set last_tick_at = now() returning * into v_state;
  delete from private.socialmedia_job_keys where expires_at <= now();
  if v_state.base_url is null then return; end if;
  if extract(minute from now()) = 0 then
    delete from public.socialmedia_rate_limits where updated_at < now() - interval '1 day';
  end if;
  if not coalesce(v_state.enabled, false) then return; end if;

  v_jobs := public.socialmedia_jobs_due();
  if cardinality(v_jobs) = 0 then return; end if;

  v_key := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into private.socialmedia_job_keys (key_hash, expires_at)
  values (pg_catalog.sha256(pg_catalog.convert_to(v_key, 'UTF8')), now() + interval '2 minutes');
  update private.socialmedia_job_state set last_wake_at = now(), last_wake_jobs = v_jobs;

  perform net.http_post(
    url := v_state.base_url || '/api/jobs/run',
    headers := jsonb_build_object('Authorization', 'Bearer ' || v_key, 'Content-Type', 'application/json'),
    body := jsonb_build_object('jobs', to_jsonb(v_jobs)),
    timeout_milliseconds := 20000
  );
end;
$$;

revoke all on function public.socialmedia_jobs_due() from public, anon, authenticated;
revoke all on function public.socialmedia_use_job_key(text) from public, anon, authenticated;
revoke all on function public.socialmedia_job_health() from public, anon, authenticated;
revoke all on function private.socialmedia_tick() from public, anon, authenticated;
grant execute on function public.socialmedia_jobs_due() to service_role;
grant execute on function public.socialmedia_use_job_key(text) to service_role;
grant execute on function public.socialmedia_job_health() to service_role;

-- 3. App errors, one row per kind of error, so a repeating error cannot fill the table.
create table if not exists public.socialmedia_app_errors (
  fingerprint text primary key,
  source text not null,
  message text not null,
  route text,
  seen_count integer not null default 1,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  alerted_at timestamptz
);
alter table public.socialmedia_app_errors enable row level security;
revoke all on public.socialmedia_app_errors from public, anon, authenticated;
grant select, insert, update, delete on public.socialmedia_app_errors to service_role;

-- Returns true when someone should be told: the first time, then at most once a day.
create or replace function public.socialmedia_record_app_error(p_fingerprint text, p_source text, p_message text, p_route text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_alerted timestamptz;
begin
  insert into public.socialmedia_app_errors as e (fingerprint, source, message, route)
  values (left(p_fingerprint, 100), left(p_source, 40), left(p_message, 500), left(p_route, 200))
  on conflict (fingerprint) do update
    set seen_count = e.seen_count + 1, last_seen_at = now(), message = excluded.message
  returning alerted_at into v_alerted;

  if v_alerted is not null and v_alerted > now() - interval '1 day' then return false; end if;
  update public.socialmedia_app_errors set alerted_at = now() where fingerprint = left(p_fingerprint, 100);
  return true;
end;
$$;
revoke all on function public.socialmedia_record_app_error(text, text, text, text) from public, anon, authenticated;
grant execute on function public.socialmedia_record_app_error(text, text, text, text) to service_role;
