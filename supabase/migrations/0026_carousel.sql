-- Carousel posts (owner, Dec 21 2026): image carousels for Instagram + Facebook, made from a reel's story with the carousel themes
-- (studio/engine/js/carousel_themes.js). Each carousel is a reels row of kind 'carousel' (codes C01, C02...) so it uses the same
-- review, approval, publish jobs and publications as reels. Slides are files of kind 'carousel_slide' (ordered by path: <ID>_slide_NN.jpg).
-- Carousels run in their OWN lane: a day can have one reel AND one carousel; the reel plan, autopilot and Re-shuffle leave them out.
-- No YouTube: a carousel is "published" as soon as Instagram is posted (Facebook optional).
alter type public.reel_kind add value if not exists 'carousel';
alter type public.file_kind add value if not exists 'carousel_slide';
create or replace function public.mark_published_when_live() returns trigger
language plpgsql security definer set search_path = public as $$
declare k text := (select kind::text from public.reels where id = new.reel_id);
begin
  if k = 'longform' then
    if new.platform = 'youtube' then update public.reels set stage = 'published' where id = new.reel_id and stage <> 'published'; end if;
  elsif k = 'carousel' then
    if new.platform = 'instagram' then update public.reels set stage = 'published' where id = new.reel_id and stage <> 'published'; end if;
  elsif (select count(distinct platform) from public.publications
      where reel_id = new.reel_id and state = 'posted' and platform in ('instagram', 'youtube')) = 2 then
    update public.reels set stage = 'published' where id = new.reel_id and stage <> 'published';
  end if;
  update public.longform_videos l set stage = 'published' from public.reels r
    where r.id = new.reel_id and r.kind::text = 'longform' and new.platform = 'youtube' and l.series_id = r.series_id and l.code = r.code;
  return new;
end $$;
revoke execute on function public.mark_published_when_live() from public, anon, authenticated;
