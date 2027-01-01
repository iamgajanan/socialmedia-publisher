-- Team members work on the posts of the workspace owner. All policies here are added next to
-- the "own rows" policies, so nothing changes for people without a team.

-- Owners whose content the signed-in person may read, or also change.
create or replace function private.socialmedia_team_owner_ids(p_write boolean)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select w.owner_profile_id
  from public.socialmedia_workspace_members m
  join public.socialmedia_workspaces w on w.id = m.workspace_id
  where m.profile_id = (select auth.uid())
    and m.status = 'active'
    and (not p_write or m.role in ('owner', 'admin', 'member'));
$$;
revoke all on function private.socialmedia_team_owner_ids(boolean) from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.socialmedia_team_owner_ids(boolean) to authenticated, service_role;

drop policy if exists socialmedia_posts_team_select on public.socialmedia_posts;
create policy socialmedia_posts_team_select on public.socialmedia_posts for select to authenticated
  using (profile_id in (select private.socialmedia_team_owner_ids(false)));
drop policy if exists socialmedia_posts_team_insert on public.socialmedia_posts;
create policy socialmedia_posts_team_insert on public.socialmedia_posts for insert to authenticated
  with check (profile_id in (select private.socialmedia_team_owner_ids(true)));
drop policy if exists socialmedia_posts_team_update on public.socialmedia_posts;
create policy socialmedia_posts_team_update on public.socialmedia_posts for update to authenticated
  using (profile_id in (select private.socialmedia_team_owner_ids(true)))
  with check (profile_id in (select private.socialmedia_team_owner_ids(true)));
drop policy if exists socialmedia_posts_team_delete on public.socialmedia_posts;
create policy socialmedia_posts_team_delete on public.socialmedia_posts for delete to authenticated
  using (profile_id in (select private.socialmedia_team_owner_ids(true)));

drop policy if exists socialmedia_social_accounts_team_select on public.socialmedia_social_accounts;
create policy socialmedia_social_accounts_team_select on public.socialmedia_social_accounts for select to authenticated
  using (profile_id in (select private.socialmedia_team_owner_ids(false)));

-- A delivery must connect a post and an account of the same owner.
drop policy if exists socialmedia_post_platforms_team_select on public.socialmedia_post_platforms;
create policy socialmedia_post_platforms_team_select on public.socialmedia_post_platforms for select to authenticated
  using (exists (select 1 from public.socialmedia_posts p where p.id = post_id and p.profile_id in (select private.socialmedia_team_owner_ids(false))));
drop policy if exists socialmedia_post_platforms_team_insert on public.socialmedia_post_platforms;
create policy socialmedia_post_platforms_team_insert on public.socialmedia_post_platforms for insert to authenticated
  with check (exists (
    select 1 from public.socialmedia_posts p
    join public.socialmedia_social_accounts a on a.profile_id = p.profile_id
    where p.id = post_id and a.id = social_account_id and p.profile_id in (select private.socialmedia_team_owner_ids(true))));
drop policy if exists socialmedia_post_platforms_team_update on public.socialmedia_post_platforms;
create policy socialmedia_post_platforms_team_update on public.socialmedia_post_platforms for update to authenticated
  using (exists (select 1 from public.socialmedia_posts p where p.id = post_id and p.profile_id in (select private.socialmedia_team_owner_ids(true))))
  with check (exists (
    select 1 from public.socialmedia_posts p
    join public.socialmedia_social_accounts a on a.profile_id = p.profile_id
    where p.id = post_id and a.id = social_account_id and p.profile_id in (select private.socialmedia_team_owner_ids(true))));
drop policy if exists socialmedia_post_platforms_team_delete on public.socialmedia_post_platforms;
create policy socialmedia_post_platforms_team_delete on public.socialmedia_post_platforms for delete to authenticated
  using (exists (select 1 from public.socialmedia_posts p where p.id = post_id and p.profile_id in (select private.socialmedia_team_owner_ids(true))));

drop policy if exists socialmedia_post_analytics_team_select on public.socialmedia_post_analytics;
create policy socialmedia_post_analytics_team_select on public.socialmedia_post_analytics for select to authenticated
  using (profile_id in (select private.socialmedia_team_owner_ids(false)));
drop policy if exists socialmedia_account_analytics_team_select on public.socialmedia_account_analytics;
create policy socialmedia_account_analytics_team_select on public.socialmedia_account_analytics for select to authenticated
  using (profile_id in (select private.socialmedia_team_owner_ids(false)));

-- Publishing users could be changed by any member. That was harmless while every workspace had
-- one person. Now only the owner may. The names stay as they are.
create or replace function private.socialmedia_owned_workspace_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select w.id from public.socialmedia_workspaces w where w.owner_profile_id = (select auth.uid());
$$;
revoke all on function private.socialmedia_owned_workspace_ids() from public, anon;
grant execute on function private.socialmedia_owned_workspace_ids() to authenticated, service_role;

alter policy socialmedia_users_insert_owner on public.socialmedia_users
  with check (workspace_id in (select private.socialmedia_owned_workspace_ids()));
alter policy socialmedia_users_update_owner on public.socialmedia_users
  using (workspace_id in (select private.socialmedia_owned_workspace_ids()))
  with check (workspace_id in (select private.socialmedia_owned_workspace_ids()));
alter policy socialmedia_users_delete_owner on public.socialmedia_users
  using (workspace_id in (select private.socialmedia_owned_workspace_ids()));

-- Invite links. Only a hash of the link's key is stored, and only the server can read the table.
create table if not exists public.socialmedia_team_invites (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.socialmedia_workspaces(id) on delete cascade,
  role text not null check (role in ('member', 'viewer')),
  label text not null default '' check (char_length(label) <= 80),
  token_hash text not null unique,
  expires_at timestamptz not null,
  accepted_at timestamptz,
  accepted_by uuid references public.socialmedia_profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists socialmedia_team_invites_workspace_idx on public.socialmedia_team_invites (workspace_id) where accepted_at is null;
create index if not exists socialmedia_team_invites_accepted_by_idx on public.socialmedia_team_invites (accepted_by);
alter table public.socialmedia_team_invites enable row level security;
revoke all on public.socialmedia_team_invites from public, anon, authenticated;
grant select, insert, update, delete on public.socialmedia_team_invites to service_role;

-- Uses an invite once. The workspace row is locked so two people cannot take the last seat.
create or replace function public.socialmedia_accept_team_invite(p_token_hash text, p_profile_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invite public.socialmedia_team_invites;
  v_owner uuid;
  v_seats integer;
  v_status text;
begin
  select * into v_invite from public.socialmedia_team_invites
  where token_hash = p_token_hash and accepted_at is null and expires_at > now()
  for update;
  if not found then return 'invalid'; end if;

  select w.owner_profile_id, p.max_team_members into v_owner, v_seats
  from public.socialmedia_workspaces w join public.socialmedia_plans p on p.id = w.plan_id
  where w.id = v_invite.workspace_id
  for update of w;
  if v_owner = p_profile_id then return 'owner'; end if;

  select m.status into v_status from public.socialmedia_workspace_members m
  where m.workspace_id = v_invite.workspace_id and m.profile_id = p_profile_id;
  if v_status = 'active' then return 'member'; end if;

  if (select count(*) from public.socialmedia_workspace_members m where m.workspace_id = v_invite.workspace_id and m.status = 'active') >= v_seats then
    return 'full';
  end if;

  insert into public.socialmedia_workspace_members (workspace_id, profile_id, role, status, joined_at)
  values (v_invite.workspace_id, p_profile_id, v_invite.role, 'active', now())
  on conflict (workspace_id, profile_id) do update
    set role = excluded.role, status = 'active', joined_at = now(), updated_at = now();
  update public.socialmedia_team_invites set accepted_at = now(), accepted_by = p_profile_id where id = v_invite.id;
  update public.socialmedia_profiles set workspace_id = v_invite.workspace_id where id = p_profile_id;
  return 'joined';
end;
$$;
revoke all on function public.socialmedia_accept_team_invite(text, uuid) from public, anon, authenticated;
grant execute on function public.socialmedia_accept_team_invite(text, uuid) to service_role;
