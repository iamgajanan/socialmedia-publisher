-- Close two privilege-escalation paths available to signed-in browser clients:
--   1. Workspace owners could update billing columns (plan_id,
--      subscription_status, stripe_*) and grant themselves a paid plan.
--   2. Users could change socialmedia_profiles.workspace_id, which other RLS
--      policies trusted, and reach another tenant's workspace data.
-- Deploy the application change that writes these columns through the service
-- role before applying this migration.

-- A table-level REVOKE also removes any column-level grants of that privilege.
revoke update on table public.socialmedia_workspaces from authenticated;
grant update (
  name,
  timezone,
  logo_url,
  primary_color,
  accent_color,
  custom_domain,
  updated_at
) on table public.socialmedia_workspaces to authenticated;

-- Profiles are created by the signup trigger and removed with the auth user.
revoke insert, update, delete on table public.socialmedia_profiles from authenticated;
grant update (
  display_name,
  avatar_url,
  workspace_name,
  timezone,
  default_posting_preferences
) on table public.socialmedia_profiles to authenticated;

-- Membership is now the root of trust for tenant access, so it is server-only.
revoke update on table public.socialmedia_workspace_members from authenticated;
drop policy if exists socialmedia_workspace_members_update_owner on public.socialmedia_workspace_members;

-- Base tenant policies on active membership instead of profiles.workspace_id.
-- The helper is SECURITY DEFINER, so the members policy does not recurse.
alter policy socialmedia_workspaces_select_member on public.socialmedia_workspaces
  using (id in (select private.socialmedia_user_workspace_ids()));

alter policy socialmedia_workspace_members_select_member on public.socialmedia_workspace_members
  using (workspace_id in (select private.socialmedia_user_workspace_ids()));

alter policy socialmedia_users_select_owner on public.socialmedia_users
  using (workspace_id in (select private.socialmedia_user_workspace_ids()));

alter policy socialmedia_users_insert_owner on public.socialmedia_users
  with check (workspace_id in (select private.socialmedia_user_workspace_ids()));

alter policy socialmedia_users_update_owner on public.socialmedia_users
  using (workspace_id in (select private.socialmedia_user_workspace_ids()))
  with check (workspace_id in (select private.socialmedia_user_workspace_ids()));

alter policy socialmedia_users_delete_owner on public.socialmedia_users
  using (workspace_id in (select private.socialmedia_user_workspace_ids()));
