-- A full-length video has two rows: longform_videos (production plan, Long-form page) and a reels row of kind 'longform'
-- (approve, schedule, post). The reels row is the truth for the stage: mirror every change to the long-form row (never backwards).
create or replace function public.mirror_longform_stage() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.kind::text = 'longform' and new.stage is distinct from old.stage then
    update public.longform_videos set stage = new.stage::text, updated_at = now() where series_id = new.series_id and code = new.code and stage is distinct from new.stage::text;
  end if;
  return new;
end $$;
revoke execute on function public.mirror_longform_stage() from public, anon, authenticated;
drop trigger if exists mirror_longform_stage on public.reels;
create trigger mirror_longform_stage after update of stage on public.reels for each row execute function public.mirror_longform_stage();
update public.longform_videos l set stage = r.stage::text from public.reels r
  where r.kind::text = 'longform' and r.series_id = l.series_id and r.code = l.code and l.stage is distinct from r.stage::text;
