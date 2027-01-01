-- Deleting an account failed for everyone: the workspace blocked the removal of its owner.
-- A workspace now goes together with its owner, like the posts and channels already do.
alter table public.socialmedia_workspaces
  drop constraint if exists socialmedia_workspaces_owner_profile_id_fkey;
alter table public.socialmedia_workspaces
  add constraint socialmedia_workspaces_owner_profile_id_fkey
  foreign key (owner_profile_id) references public.socialmedia_profiles(id) on delete cascade;
