-- Disconnecting a social account used to delete its publishing history as well.
-- Finished deliveries now stay, with a label saved on them. Tokens, analytics and
-- the account row itself are still deleted.

alter table public.socialmedia_post_platforms
  add column if not exists account_platform text,
  add column if not exists account_label text;

comment on column public.socialmedia_post_platforms.account_platform is
  'Set when the social account is deleted. "platform" is not reused because it is unique per post.';

alter table public.socialmedia_post_platforms
  drop constraint if exists socialmedia_post_platforms_destination_check;
alter table public.socialmedia_post_platforms
  add constraint socialmedia_post_platforms_destination_check check (
    (status = 'skipped' and platform is not null)
    or (status <> 'skipped' and (social_account_id is not null or account_platform is not null))
  );

alter table public.socialmedia_post_platforms
  drop constraint if exists socialmedia_post_platforms_social_account_id_fkey;
alter table public.socialmedia_post_platforms
  add constraint socialmedia_post_platforms_social_account_id_fkey
  foreign key (social_account_id) references public.socialmedia_social_accounts(id) on delete set null;

create or replace function private.socialmedia_keep_post_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Deliveries that never finished have no account to go to any more.
  delete from public.socialmedia_post_platforms
  where social_account_id = old.id
    and status not in ('published', 'failed', 'skipped');

  -- YouTube's policy requires its data to be removed, so only the platform name is kept there.
  update public.socialmedia_post_platforms
  set account_platform = old.platform,
      account_label = case when old.platform = 'youtube' then null else old.account_name end,
      platform_post_id = case when old.platform = 'youtube' then null else platform_post_id end,
      next_retry_at = null
  where social_account_id = old.id;

  return old;
end;
$$;

revoke all on function private.socialmedia_keep_post_history() from public, anon, authenticated;

drop trigger if exists socialmedia_social_accounts_keep_history on public.socialmedia_social_accounts;
create trigger socialmedia_social_accounts_keep_history
  before delete on public.socialmedia_social_accounts
  for each row execute function private.socialmedia_keep_post_history();
