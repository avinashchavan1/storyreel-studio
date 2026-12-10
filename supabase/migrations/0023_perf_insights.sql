-- Performance → ideas (FEATURES_PLAN.md §3): scripts/perf_ideas.py reads every posted reel's numbers (publications.stats,
-- stats_log), joins them with the reel's category, style (Vox / photo+clip), hook type, length and posting slot, and stores
-- one summary per run here. The Stats page shows the latest as "What works"; scripts/idea_bank.py scores ideas with it
-- (ideas.score_parts.perf). Written by the studio scripts (service key); the owner reads it in the app.
create table if not exists public.perf_insights (
  id uuid primary key default gen_random_uuid(),
  series_id text references public.series(id) on delete cascade,
  created_at timestamptz not null default now(),
  summary jsonb not null default '{}'::jsonb,
  notes text
);
create index if not exists perf_insights_series_idx on public.perf_insights (series_id, created_at desc);
alter table public.perf_insights enable row level security;
drop policy if exists "perf_insights admins read" on public.perf_insights;
create policy "perf_insights admins read" on public.perf_insights for select to authenticated using ((select public.is_admin()));
