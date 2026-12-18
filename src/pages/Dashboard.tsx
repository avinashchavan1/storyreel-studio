import { useQueryClient } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Button, Card, Empty, ErrorNote, SectionTitle, Spinner, fmtDate } from "../components/ui";
import { Target } from "../components/Target";
import AnalyticsHub from "../components/AnalyticsHub";
import { studio, useActivity, useChannels, useConnections, usePublications, useReels, useSeries } from "../lib/api";
import type { Publication, Reel } from "../lib/types";
import { CHANNEL } from "../lib/channel";

export default function Dashboard() {
  const reels = useReels();
  const pubs = usePublications();
  const act = useActivity();
  const ch = useChannels();
  const conn = useConnections();
  if (reels.isLoading) return <Spinner label="Loading the studio…" />;
  if (reels.error) return <ErrorNote error={reels.error} />;
  const all = reels.data ?? [];

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gold-deep sm:text-xs sm:tracking-[0.25em] dark:text-gold">{CHANNEL.series.name} · {CHANNEL.series.book}, {CHANNEL.series.edition}</div>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-wide sm:text-4xl">Analytics</h1>
        </div>
        <div className="flex min-w-0 flex-wrap gap-2 font-mono text-xs text-ink-soft dark:text-parchment/60">
          {(ch.data ?? []).map((c) => <a key={c.platform} href={c.url ?? "#"} target="_blank" rel="noreferrer" className="rounded-full border border-parchment-deep px-3 py-1 hover:border-gold dark:border-night-700">{c.platform} {c.handle}</a>)}
        </div>
      </div>

      <AnalyticsHub reels={all} pubs={pubs.data ?? []} />
      <Results reels={all} pubs={pubs.data ?? []} />
      <SlokaTest reels={all} pubs={pubs.data ?? []} />
      <Engagement reels={all} pubs={pubs.data ?? []} />
      <SlokaTest reels={all} pubs={pubs.data ?? []} exKey="short40" title="SHORT40 test: ≤ 40 s vs full length" fmtLabel={(f) => (f === "short40" ? "≤ 40 s short" : "Full length (60–120 s)")} marks={[5, 15]} />

      {conn.data && (conn.data.providers.instagram?.connected || conn.data.providers.youtube?.connected) && (
        <div className="grid gap-2 sm:grid-cols-2">
          <Target platform="instagram" providers={conn.data.providers} className="border border-parchment-deep dark:border-night-700" />
          <Target platform="youtube" providers={conn.data.providers} className="border border-parchment-deep dark:border-night-700" />
        </div>
      )}
      <details className="group rounded-2xl bg-white/[.02] ring-1 ring-white/5"><summary className="cursor-pointer list-none p-4 text-sm font-bold uppercase tracking-[0.16em] text-parchment/70">Recent activity</summary><div className="px-4 pb-4">
      <Card>
        {act.isLoading ? <Spinner size="sm" /> : (act.data ?? []).length === 0 ? <Empty>No activity yet.</Empty> : (
          <ul className="divide-y divide-parchment-deep text-sm dark:divide-night-700">
            {(act.data ?? []).map((a) => (
              <li key={a.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span><b>{a.action}</b>{typeof a.detail?.code === "string" ? ` · ${a.detail.code}` : ""}</span>
                <span className="text-ink-soft dark:text-parchment/60">{a.actor ?? "studio"} · {fmtDate(a.at)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
      </div></details>
    </div>
  );
}


// How each posted reel is doing, per platform. A04–A06 are the trial: short cut (~55 s), question title,
// question caption + auto first comment. Compare them with A01–A03 (full length).
function Results({ reels, pubs }: { reels: Reel[]; pubs: Publication[] }) {
  const qc = useQueryClient();
  const [st, setSt] = useState<{ busy?: boolean; err?: string; msg?: string }>({});
  const posted = reels.filter((r) => pubs.some((p) => p.reel_id === r.id && p.state === "posted"));
  if (!posted.length) return null;
  const cell = (r: Reel, pl: string, k: string) => { const p = pubs.find((x) => x.reel_id === r.id && x.platform === pl && x.state === "posted"); const v = (p?.stats as Record<string, number> | undefined)?.[k]; return p ? (v == null ? "–" : v.toLocaleString()) : ""; };
  const trial = (r: Reel) => ["A04", "A06", "A07"].includes(r.code);
  const last = pubs.map((p) => p.stats_at).filter(Boolean).sort().pop();
  return (
    <Card>
      <SectionTitle right={<span className="flex flex-wrap gap-2"><Button size="sm" disabled={st.busy} onClick={async () => { setSt({ busy: true }); try { await studio("refresh_stats"); setSt({}); qc.invalidateQueries({ queryKey: ["pubs"] }); } catch (e) { setSt({ err: (e as Error).message }); } }}><RefreshCw size={14} className={st.busy ? "animate-spin" : ""} /> {st.busy ? "Updating…" : "Refresh stats"}</Button></span>}>How the reels are doing</SectionTitle>
      {/* phone: one card per reel */}
      <ul className="grid gap-2 sm:hidden">
        {posted.map((r) => {
          const line = (pl: string, keys: string[]) => keys.map((k) => { const v = cell(r, pl, k); return v && v !== "–" ? `${v} ${k}` : null; }).filter(Boolean).join(" · ");
          return (
            <li key={r.id} className="rounded-xl border border-parchment-deep p-3 dark:border-night-700">
              <Link to={`/reels/${r.code}`} className="font-semibold"><span className="mr-1.5 font-mono text-xs text-gold-deep dark:text-gold">{r.code}</span>{r.title}</Link>
              <div className="mt-1.5 grid gap-0.5 text-[13px] tabular">
                <div><span className="inline-block w-20 text-ink-soft dark:text-parchment/60">YouTube</span>{line("youtube", ["views", "likes", "comments"]) || "–"}</div>
                <div><span className="inline-block w-20 text-ink-soft dark:text-parchment/60">Instagram</span>{line("instagram", ["views", "likes", "comments", "shares"]) || "–"}</div>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="-mx-1 hidden overflow-x-auto sm:block">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="text-left text-xs uppercase tracking-wider text-ink-soft dark:text-parchment/60">
            <tr><th className="p-2">Reel</th><th className="p-2">Length</th><th className="p-2 text-right">IG views</th><th className="p-2 text-right">IG likes</th><th className="p-2 text-right">IG comments</th><th className="p-2 text-right">IG shares</th><th className="p-2 text-right">YT views</th><th className="p-2 text-right">YT likes</th><th className="p-2 text-right">YT comments</th></tr>
          </thead>
          <tbody className="tabular">
            {posted.map((r) => (
              <tr key={r.id} className="border-t border-parchment-deep dark:border-night-700">
                <td className="p-2"><Link to={`/reels/${r.code}`} className="font-semibold hover:underline"><span className="mr-1.5 font-mono text-xs text-gold-deep dark:text-gold">{r.code}</span>{r.title}</Link>{(() => { const y = pubs.find((x) => x.reel_id === r.id && x.platform === "youtube")?.stats as { status?: { privacy?: string; made_for_kids?: boolean; age_restricted?: boolean } } | undefined; const st2 = y?.status; const bad = st2 && (st2.privacy !== "public" || st2.made_for_kids || st2.age_restricted); return bad ? <span className="ml-2 rounded-full bg-vermilion/10 px-2 py-0.5 text-[10px] font-bold uppercase text-vermilion">YT {st2!.privacy !== "public" ? st2!.privacy : st2!.made_for_kids ? "made for kids" : "age-restricted"}</span> : null; })()}{trial(r) && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-900 dark:bg-amber-950 dark:text-amber-300">trial</span>}</td>
                <td className="p-2">{r.length_s ? `${Math.round(r.length_s)} s` : ""}</td>
                {["views", "likes", "comments", "shares"].map((k) => <td key={k} className="p-2 text-right">{cell(r, "instagram", k)}</td>)}
                {["views", "likes", "comments"].map((k) => <td key={k} className="p-2 text-right">{cell(r, "youtube", k)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-ink-soft dark:text-parchment/60">Trial (A04, A06, A07): ~55 s short cut on both platforms, question title, question in the caption and as the first comment. {last ? `Updated ${fmtDate(last)}.` : "Press Refresh stats after posting."}{st.err && <span className="text-vermilion"> {st.err}</span>}{st.msg && <span className="text-emerald-700 dark:text-emerald-300"> {st.msg}</span>}</p>
    </Card>
  );
}

// Owner's A/B test (series.json → experiments.sloka_position): opening śloka (shot 2) vs a half-verse "proof" over the story after the first reveal.
// Retention comes from YouTube Analytics (Refresh stats; needs "Reconnect YouTube" once for the analytics permission).
function SlokaTest({ reels, pubs, exKey = "sloka_position", title = "Śloka format test", fmtLabel = (f: string) => (f === "proof" ? "Half-verse after the reveal" : "Opening śloka"), marks = [5, 20] }: { reels: Reel[]; pubs: Publication[]; exKey?: string; title?: string; fmtLabel?: (f: string) => string; marks?: number[] }) {
  const series = useSeries();
  const cfg = (series.data ?? []).map((x) => (x.config as Record<string, unknown> | undefined)?.experiments as Record<string, { test_reels?: Record<string, string>; question?: string }> | undefined).find((e) => e?.[exKey]);
  const ex = cfg?.[exKey];
  if (!ex?.test_reels) return null;
  type St = { views?: number; avg_view_pct?: number; avg_view_s?: number; retention?: [number, number, number][]; analytics_error?: string };
  const at = (r: Reel, st: St | undefined, sec: number) => { const L = r.length_s ?? 0; if (!st?.retention?.length || !L) return null; const row = st.retention.find((x) => x[0] >= sec / L) ?? st.retention[st.retention.length - 1]; return Math.round(row[1] * 100); };
  const rows = Object.entries(ex.test_reels).map(([code, fmt]) => { const r = reels.find((x) => x.code === code); const p = r && pubs.find((x) => x.reel_id === r.id && x.platform === "youtube" && x.state === "posted"); return { code, fmt, r, st: p?.stats as St | undefined, posted: !!p }; });
  const err = rows.find((x) => x.st?.analytics_error)?.st?.analytics_error;
  return (
    <Card>
      <SectionTitle>{title}</SectionTitle>
      <p className="-mt-2 mb-3 text-sm text-ink-soft dark:text-parchment/60">{ex.question} Post them alternating, then compare at 48 h.</p>
      {err && <p className="mb-3 rounded-xl bg-amber-100 p-2 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-300">Retention needs one more YouTube permission: Settings → Connections → Reconnect YouTube. ({err})</p>}
      <div className="overflow-x-auto"><table className="w-full min-w-[520px] text-sm">
        <thead className="text-left text-xs uppercase tracking-wider text-ink-soft dark:text-parchment/60"><tr><th className="p-2">Reel</th><th className="p-2">Format</th><th className="p-2 text-right">YT views</th><th className="p-2 text-right">Avg % viewed</th>{marks.map((m, k) => <th key={m} className="p-2 text-right">{k ? "at" : "Watching at"} 0:{String(m).padStart(2, "0")}</th>)}</tr></thead>
        <tbody className="tabular">{rows.map(({ code, fmt, r, st, posted }) => (
          <tr key={code} className="border-t border-parchment-deep dark:border-night-700">
            <td className="p-2">{r ? <Link to={`/reels/${code}`} className="font-semibold hover:underline"><span className="mr-1.5 font-mono text-xs">{code}</span>{r.title}</Link> : code}</td>
            <td className="p-2">{fmtLabel(fmt)}</td>
            <td className="p-2 text-right">{posted ? (st?.views ?? "–") : "not posted"}</td>
            <td className="p-2 text-right">{st?.avg_view_pct != null ? `${Math.round(st.avg_view_pct)}%` : "–"}</td>
            {marks.map((m) => <td key={m} className="p-2 text-right">{r && at(r, st, m) != null ? `${at(r, st, m)}%` : "–"}</td>)}
          </tr>))}</tbody>
      </table></div>
    </Card>
  );
}


// Engagement (owner, Dec 19 2026): likes, comments, shares, saves per 1,000 views, per reel and per interaction prompt
// (script.json "engage": {"prompt": "question|comment_word|debate|save|share|reply", ...}). Compare prompt types at 48 h.
const PROMPT_NAME: Record<string, string> = { question: "Question at the end", comment_word: "Comment a word", debate: "Choose a side", save: "Save this", share: "Send to a friend", reply: "Reply to a comment", none: "No prompt (older reels)" };
function Engagement({ reels, pubs }: { reels: Reel[]; pubs: Publication[] }) {
  const KEYS = ["likes", "comments", "shares", "saves"] as const;
  const rows = reels.map((r) => {
    const ps = pubs.filter((p) => p.reel_id === r.id && p.state === "posted");
    if (!ps.length) return null;
    const sum = (k: string) => ps.reduce((a, p) => a + (Number((p.stats ?? {})[k]) || 0), 0);
    const views = sum("views");
    const prompt = ((r.script as unknown as { engage?: { prompt?: string } } | null)?.engage?.prompt) ?? "none";
    return { r, views, prompt, n: Object.fromEntries(KEYS.map((k) => [k, sum(k)])) as Record<string, number> };
  }).filter((x): x is NonNullable<typeof x> => !!x && x.views > 0);
  if (!rows.length) return null;
  const per1k = (n: number, v: number) => (v ? (n * 1000) / v : 0);
  const rate = (x: { views: number; n: Record<string, number> }) => per1k(x.n.comments + x.n.shares + x.n.saves + x.n.likes, x.views);
  const groups = Object.entries(rows.reduce<Record<string, { views: number; reels: number; n: Record<string, number> }>>((g, x) => {
    const t = (g[x.prompt] ??= { views: 0, reels: 0, n: { likes: 0, comments: 0, shares: 0, saves: 0 } });
    t.views += x.views; t.reels += 1; KEYS.forEach((k) => (t.n[k] += x.n[k])); return g; }, {})).sort((a, b) => rate(b[1]) - rate(a[1]));
  const top = [...rows].sort((a, b) => rate(b) - rate(a)).slice(0, 10);
  const f = (v: number) => (v >= 10 ? Math.round(v).toString() : v.toFixed(1));
  const head = <tr><th className="p-2"></th><th className="p-2 text-right">Views</th>{KEYS.map((k) => <th key={k} className="p-2 text-right">{k} /1k</th>)}<th className="p-2 text-right">All /1k</th></tr>;
  return (
    <Card>
      <SectionTitle>Engagement: what makes people interact</SectionTitle>
      <p className="-mt-2 mb-3 text-sm text-ink-soft dark:text-parchment/60">Likes, comments, shares and saves per 1,000 views (Instagram + YouTube together). Each new reel ends with ONE prompt; the prompt types take turns, so after 48 h the best type shows at the top.</p>
      <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-sm">
        <thead className="text-left text-xs uppercase tracking-wider text-ink-soft dark:text-parchment/60">{head}</thead>
        <tbody className="tabular">{groups.map(([p, g]) => (
          <tr key={p} className="border-t border-parchment-deep dark:border-night-700">
            <td className="p-2 font-semibold">{PROMPT_NAME[p] ?? p} <span className="text-xs font-normal text-ink-soft dark:text-parchment/60">· {g.reels} reel{g.reels > 1 ? "s" : ""}</span></td>
            <td className="p-2 text-right">{g.views.toLocaleString()}</td>
            {KEYS.map((k) => <td key={k} className="p-2 text-right">{f(per1k(g.n[k], g.views))}</td>)}
            <td className="p-2 text-right font-bold">{f(rate(g))}</td>
          </tr>))}</tbody>
      </table></div>
      <details className="mt-3"><summary className="cursor-pointer text-sm font-semibold">Top 10 reels by interaction</summary>
        <div className="overflow-x-auto"><table className="mt-2 w-full min-w-[560px] text-sm">
          <thead className="text-left text-xs uppercase tracking-wider text-ink-soft dark:text-parchment/60">{head}</thead>
          <tbody className="tabular">{top.map((x) => (
            <tr key={x.r.id} className="border-t border-parchment-deep dark:border-night-700">
              <td className="p-2"><Link to={`/reels/${x.r.code}`} className="font-semibold hover:underline"><span className="mr-1.5 font-mono text-xs">{x.r.code}</span>{x.r.title}</Link></td>
              <td className="p-2 text-right">{x.views.toLocaleString()}</td>
              {KEYS.map((k) => <td key={k} className="p-2 text-right">{f(per1k(x.n[k], x.views))}</td>)}
              <td className="p-2 text-right font-bold">{f(rate(x))}</td>
            </tr>))}</tbody>
        </table></div>
      </details>
    </Card>
  );
}
