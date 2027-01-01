import { useQuery } from "@tanstack/react-query";
import { SERIES_ID } from "./channel";
import { supabase } from "./supabase";

// Performance analysis: scripts/perf_ideas.py writes one perf_insights row per run; read by components/WhatWorks.tsx and pages/Analysis.tsx.
// Kept out of lib/api.ts on purpose: api.ts is shared with channel repos, and a sync replaced it and removed this code (Dec 20 2026).
async function must<T>(p: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await p;
  if (error) throw new Error(error.message);
  return data as T;
}

export interface PerfBucket { key: string; n: number; of: "reels" | "posts"; idx: number; er: number; retention: number | null; verdict: "working" | "not working" | "average" | "too few"; reels: string[] }
export interface PerfBoost { pts: number; n: number; idx: number | null; why: string }
export interface PerfNext { code: string; title: string; category: string | null; stage: string; pts: number; why: string }
export interface PerfSummary {
  at: string; reels: number; posts: number; min_n: number; headline: string[]; suggest: string[]; length_corr: number | null; time_trend?: number | null;
  by: { category: PerfBucket[]; style: PerfBucket[]; hook_type: PerfBucket[]; length: PerfBucket[]; slot: Record<string, PerfBucket[]>; weekday: PerfBucket[] };
  boost: { category: Record<string, PerfBoost>; style: Record<string, PerfBoost>; min_n: number; vox_categories: string[] };
  next: PerfNext[]; platforms: Record<string, { posts: number; median_v48: number; total_views: number; er: number | null }>; skipped: Record<string, string>;
}
export interface PerfRow { code: string; title: string; category: string; style: string; hook: string; hook_type: string; length_s: number | null; idx: number;
  views: Record<string, number>; pidx?: Record<string, number>; retention: number | null; avg_view_s?: number | null; likes?: number; comments_real?: number; shares?: number; saves?: number; contrast?: number | null; posted: string }
export interface PerfDeep { breakouts: Record<string, { code: string; title: string; x: number; views: number | null }[]>; engagement: { likes: number; comments_real: number; shares: number; saves: number };
  hook_excl_launch: { key: string; n: number; idx: number }[]; contrast: { n: number; corr: number | null } | null; notes: string[] }
export interface PerfInsight { id: string; series_id: string | null; created_at: string; summary: PerfSummary & { rows?: PerfRow[]; deep?: PerfDeep; framework_md?: string | null }; notes: string | null }
// every analysis run (Analysis page): a light list, then the full run on demand
export const usePerfRuns = () => useQuery({ queryKey: ["perf_runs"], staleTime: 300e3,
  queryFn: () => must<{ id: string; created_at: string; reels: number | null; posts: number | null }[]>(supabase.from("perf_insights").select("id,created_at,reels:summary->reels,posts:summary->posts").eq("series_id", SERIES_ID).order("created_at", { ascending: false }).limit(60)) });
export const usePerfRun = (id: string | null | undefined) => useQuery({ queryKey: ["perf_run", id], enabled: !!id, staleTime: 3600e3,
  queryFn: () => must<PerfInsight[]>(supabase.from("perf_insights").select("*").eq("id", id!)).then((r) => r[0] ?? null) });
export const usePerfInsight = () => useQuery({ queryKey: ["perf_insights"], staleTime: 300e3,
  queryFn: () => must<PerfInsight[]>(supabase.from("perf_insights").select("*").eq("series_id", SERIES_ID).order("created_at", { ascending: false }).limit(1)).then((r) => r[0] ?? null) });
