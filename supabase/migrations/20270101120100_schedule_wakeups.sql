-- Starts the every-minute check. Apply after the app version that has /api/jobs/run is live.
-- Pause it with: update private.socialmedia_job_state set enabled = false;
insert into private.socialmedia_job_state (base_url)
values ('https://omnisocial.omnidecoder.live')
on conflict (id) do nothing;

select cron.schedule('omnisocial-tick', '* * * * *', 'select private.socialmedia_tick()');
