-- Live studio stays true (owner, Dec 4 2026): a "working" status with no heartbeat for 20 minutes means the machine or the
-- session stopped. Every 5 minutes it is set to idle (with a note in the events), so the app never shows a stuck loader.
create or replace function public.work_status_autoidle() returns void language sql security definer set search_path = public as $$
  update work_status
     set state = 'idle', task = null, detail = null, step = null, pct = null, eta_min = null,
         info = jsonb_set(coalesce(info, '{}'::jsonb), '{events}',
                coalesce(info->'events', '[]'::jsonb) || jsonb_build_array(jsonb_build_object('at', now(), 'text', 'No heartbeat for 20 min: marked idle'))),
         updated_at = now()
   where state = 'working' and updated_at < now() - interval '20 minutes';
$$;
select cron.unschedule(jobid) from cron.job where jobname = 'work-status-autoidle';
select cron.schedule('work-status-autoidle', '*/5 * * * *', 'select public.work_status_autoidle()');
