-- Repair signup and make Free the only self-service plan.
--
-- Phase 32 made socialmedia_workspaces.slug NOT NULL, but the signup trigger
-- never set it, so every new auth.users insert failed. The trigger also let a
-- caller choose a paid plan through signup metadata without paying.
--
-- This migration is self-contained: 202610030014_free_plan_post_limits.sql was
-- never applied to production. Existing workspaces keep their current plan.

alter table public.socialmedia_plans
  drop constraint if exists socialmedia_plans_code_check;
alter table public.socialmedia_plans
  add constraint socialmedia_plans_code_check
  check (code in ('free', 'starter', 'pro', 'premium'));

insert into public.socialmedia_plans (
  code, name, monthly_price_inr, monthly_price_usd, max_team_members,
  max_users, max_social_accounts, monthly_post_limit, unlimited_publishing
)
values ('free', 'Free', 0, 0, 1, 1, 10, 10, false)
on conflict (code) do update set
  name = excluded.name,
  monthly_price_inr = excluded.monthly_price_inr,
  monthly_price_usd = excluded.monthly_price_usd,
  max_team_members = excluded.max_team_members,
  max_users = excluded.max_users,
  max_social_accounts = excluded.max_social_accounts,
  monthly_post_limit = excluded.monthly_post_limit,
  unlimited_publishing = excluded.unlimited_publishing,
  updated_at = now();

alter table public.socialmedia_workspaces
  add column if not exists post_usage_started_at timestamptz,
  add column if not exists post_usage_count integer not null default 0;
alter table public.socialmedia_workspaces
  drop constraint if exists socialmedia_workspaces_post_usage_count_check;
alter table public.socialmedia_workspaces
  add constraint socialmedia_workspaces_post_usage_count_check
  check (post_usage_count >= 0);

-- Every signup starts on Free. Any plan sent in signup metadata is ignored
-- because that metadata is controlled by the caller.
create or replace function public.socialmedia_create_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  profile_name text;
  workspace_name text;
  slug_base text;
  free_plan_id uuid;
  new_workspace_id uuid;
begin
  profile_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), '')
  );
  workspace_name := coalesce(profile_name || '''s workspace', 'My workspace');

  select id into free_plan_id from public.socialmedia_plans where code = 'free';

  insert into public.socialmedia_profiles (id, display_name)
  values (new.id, profile_name)
  on conflict (id) do nothing;

  select workspace_id into new_workspace_id
  from public.socialmedia_profiles
  where id = new.id;

  if new_workspace_id is null then
    new_workspace_id := gen_random_uuid();
    slug_base := trim(both '-' from left(lower(regexp_replace(workspace_name, '[^a-zA-Z0-9]+', '-', 'g')), 48));

    insert into public.socialmedia_workspaces (id, name, slug, owner_profile_id, plan_id)
    values (
      new_workspace_id,
      workspace_name,
      coalesce(nullif(slug_base, ''), 'workspace') || '-' || left(replace(new_workspace_id::text, '-', ''), 12),
      new.id,
      free_plan_id
    );

    update public.socialmedia_profiles
    set workspace_id = new_workspace_id
    where id = new.id;
  end if;

  insert into public.socialmedia_workspace_members (workspace_id, profile_id, role, status, joined_at)
  values (new_workspace_id, new.id, 'owner', 'active', now())
  on conflict (workspace_id, profile_id) do update
    set role = 'owner', status = 'active', updated_at = now();

  return new;
end;
$$;
revoke all on function public.socialmedia_create_profile() from public, anon, authenticated;

-- Enforce the quota in the database so the web app, API and MCP share it. The
-- workspace row lock serializes concurrent creates.
create or replace function public.socialmedia_enforce_post_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limit integer;
  v_unlimited boolean;
  v_started_at timestamptz;
  v_used integer;
  v_now timestamptz := now();
begin
  if new.workspace_id is null then
    select p.workspace_id into new.workspace_id
    from public.socialmedia_profiles p
    where p.id = new.profile_id;
  end if;

  -- workspace_id is supplied by the caller. Without this check a Free user
  -- could charge a post to another workspace and avoid their own limit.
  if not exists (
    select 1
    from public.socialmedia_workspace_members m
    where m.workspace_id = new.workspace_id
      and m.profile_id = new.profile_id
      and m.status = 'active'
  ) then
    raise exception 'WORKSPACE_NOT_FOUND';
  end if;

  select p.monthly_post_limit, p.unlimited_publishing, w.post_usage_started_at, w.post_usage_count
    into v_limit, v_unlimited, v_started_at, v_used
  from public.socialmedia_workspaces w
  join public.socialmedia_plans p on p.id = w.plan_id
  where w.id = new.workspace_id
  for update of w;

  if v_unlimited then
    return new;
  end if;

  if v_started_at is null or v_now >= v_started_at + interval '1 month' then
    v_started_at := v_now;
    v_used := 0;
  end if;

  if v_used >= v_limit then
    raise exception 'POST_LIMIT_REACHED';
  end if;

  update public.socialmedia_workspaces
  set post_usage_started_at = v_started_at,
      post_usage_count = v_used + 1,
      updated_at = v_now
  where id = new.workspace_id;

  return new;
end;
$$;
revoke all on function public.socialmedia_enforce_post_limit() from public, anon, authenticated;

drop trigger if exists socialmedia_posts_plan_limit_trigger on public.socialmedia_posts;
create trigger socialmedia_posts_plan_limit_trigger
before insert on public.socialmedia_posts
for each row execute function public.socialmedia_enforce_post_limit();

-- Called by the server when a new post is rolled back because its
-- destinations could not be saved.
create or replace function public.socialmedia_release_post_usage(p_workspace_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.socialmedia_workspaces
  set post_usage_count = post_usage_count - 1,
      updated_at = now()
  where id = p_workspace_id
    and post_usage_count > 0;
$$;
revoke all on function public.socialmedia_release_post_usage(uuid) from public, anon, authenticated;
grant execute on function public.socialmedia_release_post_usage(uuid) to service_role;
