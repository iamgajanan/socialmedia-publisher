-- Lets one post carry a different text for a channel. Null means the channel uses the post's text.
alter table public.socialmedia_post_platforms
  add column if not exists content_override text
  constraint socialmedia_post_platforms_content_override_length check (char_length(content_override) <= 5000);
