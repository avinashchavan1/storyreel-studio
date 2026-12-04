import clsx from "clsx";
import { Crown, Facebook, Instagram, TrendingDown, TrendingUp, Youtube } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAllFiles, useFollowers, useMediaUrl, type FollowerDay } from "../lib/api";
import type { FileRow, Publication, Reel } from "../lib/types";

// Analytics overview (owner, Dec 4 2026): retention per reel, growth (and which reel brought it), a leaderboard, and the
// platforms side by side. All from publications.stats (refreshed hourly by the stats job) and follower_daily.
type St = { views?: number; likes?: number; shares?: number; saved?: number; comments?: number; avg_view_pct?: number; retention?: [number, number, number][] };
const PF = [["instagram", "Instagram", Instagram, "#e1306c"], ["youtube", "YouTube", Youtube, "#ff4d4d"], ["facebook", "Facebook", Facebook, "#4c8dff"]] as const;
const n = (v?: number | null) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const k = (v: number) => (v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : v >= 1e4 ? `${Math.round(v / 1e3)}k` : v >= 1e3 ? `${(v / 1e3).toFixed(1)}k` : String(Math.round(v)));
const Box = ({ title, right, children }: { title: string; right?: React.ReactNode; children: React.ReactNode }) => (
  <section className="rounded-2xl bg-white/[.025] p-4 ring-1 ring-white/5 sm:p-5">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="text-sm font-bold uppercase tracking-[0.16em] text-parchment/80">{title}</h2>{right}</div>{children}
  </section>);

export default function AnalyticsHub({ reels, pubs }: { reels: Reel[]; pubs: Publication[] }) {
  const fol = useFollowers(), files = useAllFiles();
  const covers = useMemo(() => Object.fromEntries((files.data ?? []).filter((f) => f.kind === "thumbnail" && f.reel_id).map((f) => [f.reel_id!, f])), [files.data]);
  const posted = pubs.filter((p) => p.state === "posted");
  if (!posted.length) return null;
  return (
    <div className="grid gap-5">
      <Platforms posted={posted} fol={fol.data ?? []} />
      <div className="grid gap-5 xl:grid-cols-2">
        <Growth fol={fol.data ?? []} posted={posted} reels={reels} />
        <Leaderboard posted={posted} reels={reels} covers={covers} />
      </div>
      <Retention posted={posted} reels={reels} />
    </div>);
}

function Platforms({ posted, fol }: { posted: Publication[]; fol: FollowerDay[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {PF.map(([key, label, I, col]) => {
        const ps = posted.filter((p) => p.platform === key), st = (p: Publication) => (p.stats ?? {}) as St;
        const views = ps.reduce((a, p) => a + n(st(p).views), 0), likes = ps.reduce((a, p) => a + n(st(p).likes), 0), shares = ps.reduce((a, p) => a + n(st(p).shares), 0);
        const f = fol.filter((x) => x.platform === key && x.followers != null), now = f.at(-1)?.followers ?? null, wk = f.length > 7 ? n(f.at(-1)!.followers) - n(f.at(-8)!.followers) : null;
        return (
          <div key={key} className="rounded-2xl bg-white/[.025] p-4 ring-1 ring-white/5">
            <div className="flex items-center gap-2"><I size={17} style={{ color: col }} /><span className="font-semibold">{label}</span><span className="ml-auto text-xs text-parchment/45">{ps.length} posts</span></div>
            <div className="mt-3 flex items-end gap-2"><span className="tabular text-3xl font-bold">{now ?? "—"}</span><span className="pb-1 text-xs text-parchment/50">{key === "youtube" ? "subscribers" : "followers"}</span>{wk != null && wk !== 0 && <span className={clsx("mb-1 ml-auto rounded-full px-1.5 text-[10.5px] font-bold", wk > 0 ? "bg-emerald-500/15 text-emerald-300" : "bg-red-500/15 text-red-300")}>{wk > 0 ? "+" : ""}{wk} this week</span>}</div>
            <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
              {[["Views", views], ["Per post", ps.length ? views / ps.length : 0], [key === "youtube" ? "Likes" : "Shares", key === "youtube" ? likes : shares]].map(([l, v]) => (
                <div key={l as string} className="rounded-lg bg-white/[.03] py-2"><dt className="text-[10px] font-semibold uppercase tracking-wider text-parchment/45">{l}</dt><dd className="tabular text-base font-bold">{k(v as number)}</dd></div>))}
            </dl>
          </div>);
      })}
    </div>);
}

function Growth({ fol, posted, reels }: { fol: FollowerDay[]; posted: Publication[]; reels: Reel[] }) {
  const days = [...new Set(fol.map((f) => f.day))].sort();
  const byId = new Map(reels.map((r) => [r.id, r]));
  if (days.length < 2) return <Box title="Growth"><p className="text-sm text-parchment/50">Followers are recorded once a day; the chart appears after two days.</p></Box>;
  const W = 600, H = 170, pad = 6;
  const series = PF.map(([key, label, , col]) => ({ key, label, col, pts: days.map((d) => fol.find((f) => f.platform === key && f.day === d)?.followers ?? null) })).filter((s) => s.pts.some((v) => v));
  const max = Math.max(1, ...series.flatMap((s) => s.pts.map(n)));
  const x = (i: number) => pad + (i / (days.length - 1)) * (W - pad * 2), y = (v: number) => H - pad - (v / max) * (H - pad * 2);
  // which reel brought them: biggest daily gains, credited to the reel(s) posted that day or the day before
  const total = (d: string) => series.reduce((a, s) => a + n(s.pts[days.indexOf(d)]), 0);
  const gains = days.slice(1).map((d, i) => ({ d, g: total(d) - total(days[i]) })).filter((x) => x.g > 0).sort((a, b) => b.g - a.g).slice(0, 3);
  const postedOn = (d: string) => { const t = new Date(d + "T23:59:59+05:30").getTime(); return [...new Set(posted.filter((p) => p.posted_at && t - new Date(p.posted_at).getTime() < 2 * 864e5 && t >= new Date(p.posted_at).getTime()).map((p) => byId.get(p.reel_id)?.code).filter(Boolean))] as string[]; };
  return (
    <Box title="Growth" right={<span className="flex gap-3 text-[11px] text-parchment/55">{series.map((s) => <span key={s.key} className="flex items-center gap-1"><span className="h-2 w-2 rounded-full" style={{ background: s.col }} />{s.label}</span>)}</span>}>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-44 w-full" preserveAspectRatio="none" role="img" aria-label="Followers per day">
        {[0.25, 0.5, 0.75].map((f) => <line key={f} x1={0} x2={W} y1={H * f} y2={H * f} stroke="currentColor" className="text-white/5" />)}
        {series.map((s) => <polyline key={s.key} fill="none" stroke={s.col} strokeWidth={2.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke"
          points={s.pts.map((v, i) => (v == null ? null : `${x(i)},${y(n(v))}`)).filter(Boolean).join(" ")} />)}
      </svg>
      <div className="mt-1 flex justify-between text-[10.5px] text-parchment/40"><span>{new Date(days[0]).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span><span>{new Date(days.at(-1)!).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span></div>
      {gains.length > 0 && <div className="mt-3 grid gap-1.5">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-parchment/45">Best days and the reels behind them</div>
        {gains.map((g) => { const codes = postedOn(g.d); return (
          <div key={g.d} className="flex items-center gap-2 text-sm"><TrendingUp size={14} className="text-emerald-400" /><span className="tabular font-bold text-emerald-300">+{g.g}</span><span className="text-parchment/60">{new Date(g.d).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}</span>
            <span className="ml-auto flex gap-1">{codes.length ? codes.map((c) => <Link key={c} to={`/reels/${c}`} className="rounded bg-white/5 px-1.5 font-mono text-[11px] text-gold">{c}</Link>) : <span className="text-xs text-parchment/35">no post</span>}</span></div>); })}
      </div>}
    </Box>);
}

function Leaderboard({ posted, reels, covers }: { posted: Publication[]; reels: Reel[]; covers: Record<string, FileRow> }) {
  const [by, setBy] = useState<"views" | "shares" | "saved">("views");
  const rows = reels.map((r) => { const ps = posted.filter((p) => p.reel_id === r.id), sum = (f: keyof St) => ps.reduce((a, p) => a + n(((p.stats ?? {}) as St)[f] as number), 0);
    return { r, views: sum("views"), shares: sum("shares"), saved: sum("saved"), likes: sum("likes"), n: ps.length }; }).filter((x) => x.n);
  const sorted = [...rows].sort((a, b) => b[by] - a[by]), top = sorted.slice(0, 5), low = sorted.length > 8 ? sorted.slice(-3).reverse() : [];
  const Row = ({ x, i, bad }: { x: (typeof rows)[number]; i: number; bad?: boolean }) => (
    <Link to={`/reels/${x.r.code}`} className="flex items-center gap-3 rounded-xl bg-white/[.03] p-2 ring-1 ring-white/5 hover:ring-gold/40">
      <span className={clsx("tabular w-5 text-center text-sm font-bold", !bad && i === 0 ? "text-gold" : "text-parchment/40")}>{bad ? "·" : i + 1}</span>
      <Thumb f={covers[x.r.id]} />
      <div className="min-w-0 flex-1"><div className="truncate text-sm font-semibold">{x.r.title}</div><div className="text-[11px] text-parchment/45"><span className="font-mono text-gold/80">{x.r.code}</span> · {k(x.views)} views · {x.shares} shares · {x.saved} saves</div></div>
      <span className="tabular text-base font-bold">{k(x[by])}</span>
    </Link>);
  return (
    <Box title="Leaderboard" right={<div className="flex rounded-lg bg-white/5 p-0.5 text-xs">{(["views", "shares", "saved"] as const).map((f) => <button key={f} onClick={() => setBy(f)} className={clsx("rounded-md px-2 py-1 font-semibold capitalize", by === f ? "bg-gold text-night-950" : "text-parchment/60")}>{f === "saved" ? "saves" : f}</button>)}</div>}>
      <div className="grid gap-1.5">{top.map((x, i) => <Row key={x.r.id} x={x} i={i} />)}</div>
      {low.length > 0 && <><div className="mb-1.5 mt-4 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-parchment/45"><TrendingDown size={13} /> Lowest: learn from these</div><div className="grid gap-1.5">{low.map((x, i) => <Row key={x.r.id} x={x} i={i} bad />)}</div></>}
      {!top.length && <p className="text-sm text-parchment/50">No numbers yet.</p>}
    </Box>);
}

function Retention({ posted, reels }: { posted: Publication[]; reels: Reel[] }) {
  const byId = new Map(reels.map((r) => [r.id, r]));
  const rows = posted.filter((p) => p.platform === "youtube").map((p) => ({ p, r: byId.get(p.reel_id), st: (p.stats ?? {}) as St })).filter((x) => x.r && x.st.retention?.length)
    .map((x) => { const L = n(x.r!.length_s), at = (sec: number) => { const ret = x.st.retention!; if (!L) return null; const row = ret.find((q) => q[0] >= sec / L) ?? ret.at(-1)!; return Math.min(100, Math.round(row[1] * 100)); };
      return { ...x, avg: Math.round(n(x.st.avg_view_pct)), a5: at(5), a15: at(15), short: L > 0 && L <= 50 }; }).sort((a, b) => b.avg - a.avg);
  if (!rows.length) return null;
  const best = rows[0];
  const sh = rows.filter((x) => x.short), lg = rows.filter((x) => !x.short), mean = (xs: typeof rows, f: (x: (typeof rows)[number]) => number | null) => xs.length ? Math.round(xs.reduce((a, x) => a + n(f(x)), 0) / xs.length) : null;
  return (
    <Box title="Retention per reel (YouTube)" right={<span className="text-[11px] text-parchment/45">% of viewers still watching</span>}>
      {sh.length > 0 && lg.length > 0 && (
        <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[["Short (≤ 50 s) avg viewed", mean(sh, (x) => x.avg)], ["Full length avg viewed", mean(lg, (x) => x.avg)], ["Short, at 0:05", mean(sh, (x) => x.a5)], ["Full length, at 0:05", mean(lg, (x) => x.a5)]].map(([l, v]) => (
            <div key={l as string} className="rounded-xl bg-white/[.03] p-3 ring-1 ring-white/5"><div className="tabular text-2xl font-bold">{v ?? "—"}%</div><div className="text-[10.5px] font-semibold uppercase tracking-wider text-parchment/45">{l}</div></div>))}
        </div>)}
      <div className="grid gap-1.5">
        <div className="hidden grid-cols-[3.5rem_minmax(0,1fr)_7rem_3.2rem_3.2rem_3.2rem] gap-3 px-2 text-[10.5px] font-semibold uppercase tracking-wider text-parchment/40 sm:grid"><span>Reel</span><span /><span>Curve</span><span className="text-right">0:05</span><span className="text-right">0:15</span><span className="text-right">Avg</span></div>
        {rows.map((x) => (
          <Link key={x.p.id} to={`/reels/${x.r!.code}`} className="grid grid-cols-[3.5rem_minmax(0,1fr)_3.2rem] items-center gap-3 rounded-xl bg-white/[.03] p-2 ring-1 ring-white/5 hover:ring-gold/40 sm:grid-cols-[3.5rem_minmax(0,1fr)_7rem_3.2rem_3.2rem_3.2rem]">
            <span className="flex items-center gap-1 font-mono text-xs font-bold text-gold">{x === best && <Crown size={11} />}{x.r!.code}</span>
            <span className="min-w-0 truncate text-sm">{x.r!.title}{x.short && <span className="ml-1.5 rounded bg-gold/15 px-1 text-[9.5px] font-bold text-gold">SHORT</span>}</span>
            <Curve ret={x.st.retention!} className="hidden sm:block" />
            <span className="tabular hidden text-right text-sm sm:block">{x.a5 ?? "—"}%</span>
            <span className="tabular hidden text-right text-sm sm:block">{x.a15 ?? "—"}%</span>
            <span className={clsx("tabular text-right text-sm font-bold", x.avg >= 55 ? "text-emerald-300" : x.avg < 35 ? "text-red-300" : "")}>{x.avg}%</span>
          </Link>))}
      </div>
    </Box>);
}

const Curve = ({ ret, className }: { ret: [number, number, number][]; className?: string }) => {
  const W = 112, H = 26, pts = ret.map((r) => `${r[0] * W},${H - Math.min(1.2, r[1]) / 1.2 * H}`).join(" ");
  return <svg viewBox={`0 0 ${W} ${H}`} className={clsx("h-6 w-28", className)} preserveAspectRatio="none" aria-hidden><polyline points={pts} fill="none" stroke="#e6b450" strokeWidth={1.6} vectorEffect="non-scaling-stroke" /></svg>;
};

function Thumb({ f }: { f?: FileRow }) {
  const u = useMediaUrl(f);
  return u.data ? <img src={u.data} alt="" loading="lazy" className="aspect-[9/16] w-8 shrink-0 rounded object-cover" /> : <div className="aspect-[9/16] w-8 shrink-0 rounded bg-white/5" />;
}
