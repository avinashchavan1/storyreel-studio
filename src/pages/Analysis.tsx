import { ArrowDown, ArrowUp, History } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Card, Empty, ErrorNote, Markdown, SectionTitle, Spinner } from "../components/ui";
import { usePerfRun, usePerfRuns, type PerfInsight, type PerfRow } from "../lib/perf";

// Analysis: every run of scripts/perf_ideas.py (stored in perf_insights), so the content analysis can be re-read and compared as
// the channel grows. A run holds the numbers per reel, the breakouts, engagement, the launch-week check and the content framework
// (CONTENT_FRAMEWORK.md) as it stood that day. Runs happen with every weekly batch; the framework is re-written from them monthly.
const PL: Record<string, string> = { instagram: "Instagram", youtube: "YouTube", facebook: "Facebook" };
const n0 = (v?: number | null) => (v == null ? "—" : v.toLocaleString("en-IN"));
const x = (v?: number | null) => (v == null ? "—" : `${v.toFixed(v >= 10 ? 0 : 2)}×`);
const tone = (v?: number | null) => (v == null ? "" : v >= 1.15 ? "text-emerald-700 dark:text-emerald-400" : v <= 0.85 ? "text-vermilion" : "");
const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

function Delta({ now, before, unit = "" }: { now?: number | null; before?: number | null; unit?: string }) {
  if (now == null || before == null || now === before) return null;
  const up = now > before;
  return <span className={`ml-1 inline-flex items-center text-xs ${up ? "text-emerald-700 dark:text-emerald-400" : "text-vermilion"}`}>{up ? <ArrowUp size={11} /> : <ArrowDown size={11} />}{Math.abs(now - before).toLocaleString("en-IN")}{unit}</span>;
}

function Figures({ run, prev }: { run: PerfInsight; prev?: PerfInsight | null }) {
  const s = run.summary, p = prev?.summary, e = s.deep?.engagement, pe = p?.deep?.engagement;
  const med = (pl: string, q?: PerfInsight["summary"]) => (q?.platforms?.[pl]?.median_v48 != null ? Math.round(q.platforms[pl].median_v48) : null);
  const items: [string, number | null | undefined, number | null | undefined][] = [
    ["Reels compared", s.reels, p?.reels],
    ["Typical Instagram views (48 h)", med("instagram", s), med("instagram", p)],
    ["Typical YouTube views (48 h)", med("youtube", s), med("youtube", p)],
    ["Real comments", e?.comments_real, pe?.comments_real],
    ["Shares", e?.shares, pe?.shares],
    ["Saves", e?.saves, pe?.saves],
  ];
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
      {items.map(([label, v, b]) => (
        <div key={label} className="rounded-xl bg-black/[.03] p-3 dark:bg-white/[.03]">
          <div className="text-2xl font-bold tabular-nums">{n0(v)}<Delta now={v} before={b} /></div>
          <div className="text-xs text-parchment/55">{label}</div>
        </div>))}
    </div>
  );
}

function Bars({ rows }: { rows: PerfRow[] }) {
  const sorted = [...rows].sort((a, b) => (b.views.instagram ?? 0) - (a.views.instagram ?? 0));
  const max = Math.max(1, ...rows.flatMap((r) => [r.views.instagram ?? 0, r.views.youtube ?? 0]));
  return (
    <div className="grid gap-1.5">
      {sorted.map((r) => {
        const ig = r.views.instagram ?? 0, yt = r.views.youtube ?? 0, hit = (r.pidx?.instagram ?? 0) >= 3;
        return (
          <div key={r.code} className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] items-center gap-2 text-xs">
            <span className="truncate" title={r.title}><b>{r.code}</b> {r.title}</span>
            <div className="grid gap-0.5 tabular-nums">
              <div className="flex items-center gap-1.5"><div className={`h-2 rounded-sm ${hit ? "bg-vermilion" : "bg-black/20 dark:bg-white/25"}`} style={{ width: `${(ig / max) * 80}%` }} /><span className={hit ? "font-semibold text-vermilion" : ""}>{n0(ig)}</span></div>
              <div className="flex items-center gap-1.5"><div className="h-2 rounded-sm bg-ink dark:bg-parchment" style={{ width: `${(yt / max) * 80}%` }} /><span>{n0(yt)}</span></div>
            </div>
          </div>);
      })}
      <p className="mt-1 text-xs text-parchment/55">Top bar Instagram (red = breakout, 3×+ typical), bottom bar YouTube. Sorted by Instagram views.</p>
    </div>
  );
}

function Table({ rows }: { rows: PerfRow[] }) {
  const [by, setBy] = useState<"idx" | "posted">("idx");
  const sorted = useMemo(() => [...rows].sort((a, b) => (by === "idx" ? b.idx - a.idx : a.posted.localeCompare(b.posted))), [rows, by]);
  return (
    <>
      <div className="mb-2 flex gap-2 text-xs">Sort:
        {(["idx", "posted"] as const).map((k) => <button key={k} onClick={() => setBy(k)} className={`underline-offset-2 ${by === k ? "font-semibold underline" : "text-parchment/55"}`}>{k === "idx" ? "best first" : "oldest first"}</button>)}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="text-xs text-parchment/55"><tr>
            <th className="py-1 pr-2">Reel</th><th className="pr-2">Category</th><th className="pr-2 text-right">×</th><th className="pr-2 text-right">IG</th><th className="pr-2 text-right">YT</th>
            <th className="pr-2 text-right">YT watch</th><th className="pr-2 text-right">Likes</th><th className="pr-2 text-right">Shares</th><th className="pr-2 text-right">Saves</th><th className="pr-2 text-right">Comments</th><th className="text-right">Contrast</th>
          </tr></thead>
          <tbody>{sorted.map((r) => (
            <tr key={r.code} className="border-t border-black/5 align-top dark:border-white/10">
              <td className="py-1.5 pr-2"><b>{r.code}</b> <span className="text-parchment/70">{r.title}</span><div className="text-xs text-parchment/55">{r.hook}</div></td>
              <td className="pr-2 text-xs">{r.category}<div className="text-parchment/55">{r.length_s ? `${Math.round(r.length_s)} s` : ""} · {r.hook_type}</div></td>
              <td className={`pr-2 text-right font-semibold tabular-nums ${tone(r.idx)}`}>{x(r.idx)}</td>
              <td className="pr-2 text-right tabular-nums">{n0(r.views.instagram)}</td><td className="pr-2 text-right tabular-nums">{n0(r.views.youtube)}</td>
              <td className="pr-2 text-right tabular-nums">{r.avg_view_s ? `${r.avg_view_s} s` : "—"}{r.retention ? <div className="text-xs text-parchment/55">{Math.round(r.retention)}%</div> : null}</td>
              <td className="pr-2 text-right tabular-nums">{n0(r.likes)}</td><td className="pr-2 text-right tabular-nums">{n0(r.shares)}</td><td className="pr-2 text-right tabular-nums">{n0(r.saves)}</td>
              <td className="pr-2 text-right tabular-nums">{n0(r.comments_real)}</td><td className="text-right tabular-nums">{r.contrast ?? "—"}</td>
            </tr>))}</tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-parchment/55">× = views at 48 h vs the typical post on each platform (1.00× = typical), averaged over Instagram and YouTube. Comments exclude our own first comment. Contrast = the CONTRAST score in the reel's script (new reels).</p>
    </>
  );
}

export default function Analysis() {
  const runs = usePerfRuns();
  const [id, setId] = useState<string | null>(null);
  useEffect(() => { if (!id && runs.data?.length) setId(runs.data[0].id); }, [runs.data, id]);
  const i = runs.data?.findIndex((r) => r.id === id) ?? -1;
  const run = usePerfRun(id), prev = usePerfRun(i >= 0 ? runs.data?.[i + 1]?.id : null);
  if (runs.isLoading) return <Spinner />;
  if (runs.error) return <ErrorNote error={runs.error} />;
  if (!runs.data?.length) return <Empty>No analysis yet. It's stored each time scripts/perf_ideas.py runs (with every weekly batch).</Empty>;
  const s = run.data?.summary, rows = s?.rows ?? [], d = s?.deep;
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h2 className="text-2xl font-bold">Content analysis</h2><p className="text-sm text-parchment/60">What the numbers say, run by run. Re-runs with every weekly batch; compare any run with the one before it.</p></div>
        <label className="flex items-center gap-2 text-sm"><History size={15} />
          <select id="perf-run" value={id ?? ""} onChange={(e) => setId(e.target.value)} className="rounded-lg border border-black/15 bg-transparent px-2 py-1.5 text-base dark:border-white/20">
            {runs.data.map((r, k) => <option key={r.id} value={r.id}>{day(r.created_at)} · {r.reels ?? "?"} reels{k === 0 ? " (latest)" : ""}</option>)}
          </select></label>
      </div>
      {run.isLoading || !run.data ? <Spinner /> : <>
        <Card><SectionTitle right={<span className="text-xs text-parchment/55">{prev.data ? `vs ${day(prev.data.created_at)}` : "first stored run"}</span>}>At a glance</SectionTitle><Figures run={run.data} prev={prev.data} /></Card>
        <div className="grid gap-4 lg:grid-cols-2">
          <Card><SectionTitle>Findings</SectionTitle>
            <ul className="grid gap-1.5 text-sm leading-relaxed">{[...(s?.headline ?? [])].map((h) => <li key={h}>• {h}</li>)}</ul>
            {(s?.suggest?.length ?? 0) > 0 && <><h3 className="mt-3 text-sm font-semibold">Suggested</h3><ul className="mt-1 grid gap-1 text-sm">{s!.suggest.map((h) => <li key={h}>→ {h}</li>)}</ul></>}
            {d && Object.keys(d.breakouts).length > 0 && <><h3 className="mt-3 text-sm font-semibold">Breakouts (3×+ typical)</h3>
              {Object.entries(d.breakouts).map(([pl, bs]) => <p key={pl} className="text-sm"><b>{PL[pl] ?? pl}:</b> {bs.length ? bs.map((b) => `${b.code} ${x(b.x)}`).join(" · ") : "none"}</p>)}</>}
          </Card>
          <Card><SectionTitle>Views per reel</SectionTitle>{rows.length ? <Bars rows={rows} /> : <Empty>This run has no per-reel numbers.</Empty>}</Card>
        </div>
        {rows.length > 0 && <Card><SectionTitle>Every reel</SectionTitle><Table rows={rows} /></Card>}
        {s?.framework_md && <Card><SectionTitle right={<span className="text-xs text-parchment/55">as it stood on {day(run.data.created_at)}</span>}>Content framework</SectionTitle><div className="prose-sm max-w-none"><Markdown md={s.framework_md} /></div></Card>}
      </>}
    </div>
  );
}
