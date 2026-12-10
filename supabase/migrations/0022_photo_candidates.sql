-- Photo finder (FEATURES_PLAN §2): scripts/photo_suggest.py searches Wikimedia Commons / NASA per shot and stores openly licensed
-- candidates here; the owner taps Approve / Skip on the reel page (Photos tab); scripts/photo_apply.py installs the approved ones
-- in the next Claude session and marks them 'installed'.
create table if not exists public.photo_candidates (
  id bigserial primary key,
  reel_id uuid not null references public.reels(id) on delete cascade,
  series_id text not null,
  shot int not null,                     -- script.json shot id
  query text,                            -- the search that found it
  source text not null check (source in ('commons', 'nasa')),
  title text,                            -- "File:…" on Commons, the nasa_id title on NASA
  page_url text not null,                -- file page (credit link)
  thumb_url text,                        -- small preview for the app
  image_url text,                        -- 1280px copy (or the NASA asset)
  width int,
  height int,
  license text,
  author text,
  status text not null default 'new' check (status in ('new', 'approved', 'skipped', 'installed')),
  note text,                             -- what photo_apply did / why
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by text,
  unique (reel_id, page_url)
);
create index if not exists photo_candidates_reel_idx on public.photo_candidates (reel_id, shot);
alter table public.photo_candidates enable row level security;
drop policy if exists "photo_candidates admins read" on public.photo_candidates;
create policy "photo_candidates admins read" on public.photo_candidates for select to authenticated using ((select public.is_admin()));
drop policy if exists "photo_candidates admins update" on public.photo_candidates;
create policy "photo_candidates admins update" on public.photo_candidates for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
