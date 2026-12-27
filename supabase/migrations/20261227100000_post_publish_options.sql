-- Optional per-post provider settings, e.g. {"youtube": {"title": "...", "privacy_status": "unlisted"}}.
alter table public.socialmedia_posts
  add column if not exists publish_options jsonb;

comment on column public.socialmedia_posts.publish_options is
  'Optional per-platform publishing settings supplied through the API. Null means provider defaults.';
