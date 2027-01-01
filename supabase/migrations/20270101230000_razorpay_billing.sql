-- Razorpay subscriptions. Browser roles get no update right on these columns, like the other
-- billing columns, so a plan can only change through the server.
alter table public.socialmedia_workspaces
  add column if not exists razorpay_subscription_id text,
  add column if not exists billing_period_end timestamptz,
  add column if not exists billing_cancels_at_period_end boolean not null default false;
create unique index if not exists socialmedia_workspaces_razorpay_subscription_idx
  on public.socialmedia_workspaces (razorpay_subscription_id) where razorpay_subscription_id is not null;
