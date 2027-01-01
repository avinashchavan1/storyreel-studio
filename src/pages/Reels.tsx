import clsx from "clsx";
import { CalendarClock, CheckCircle2, Clock, Columns3, List, Search, Stamp, Wand2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ErrorNote, Spinner, StageBadge, fmtLen } from "../components/ui";
import { useAllFiles, useMediaUrl, usePublications, useReels, useSeries } from "../lib/api";
import type { FileRow, Publication, Reel } from "../lib/types";

// Pipeline board (owner, Dec 4 2026): every reel past the idea stage, in the columns that matter to the owner.
// Ideas live under "Ideas"; a reel opens its own page (watch, approve, post).
type Col = { key: string; label: string; hint: string; icon: typeof Wand2; tone: string };
const COLS: Col[] = [
  { key: "make", label: "In production", hint: "Claude is researching, voicing or rendering", icon: Wand2, tone: "text-sky-300" },
  { key: "review", label: "Watch & approve", hint: "Only you can approve", icon: Stamp, tone: "text-amber-300" },
  { key: "ready", label: "Ready", hint: "Approved, needs a slot", icon: CheckCircle2, tone: "text-teal-300" },
  { key: "scheduled", label: "Scheduled", hint: "Goes out on its own", icon: CalendarClock, tone: "text-gold" },
  { key: "out", label: "Published", hint: "Live", icon: CheckCircle2, tone: "text-emerald-300" },
];
const IST = (iso: string) => new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

function colOf(r: Reel, pubs: Publication[]) {
  if (["researching", "scripted", "voiced", "rendered"].includes(r.stage)) return "make";
  if (r.stage === "published") return "out";
  const sch = pubs.some((p) => p.reel_id === r.id && (p.state === "scheduled" || p.state === "posting"));
  if (r.stage === "review") return "review";
  if (r.stage === "approved") return sch ? "scheduled" : pubs.some((p) => p.reel_id === r.id && p.state === "posted") ? "out" : "ready";
  return null;
}

export default function Reels() {
  const { data, isLoading, error } = useReels({ longform: true });
  const pubs = usePublications(), files = useAllFiles(), series = useSeries();
  const covers = useMemo(() => Object.fromEntries((files.data ?? []).filter((f) => f.kind === "thumbnail" && f.reel_id).map((f) => [f.reel_id!, f])), [files.data]);
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState("");
  const view = params.get("view") ?? "board", ser = params.get("series");
  const set = (k: string, v: string | null) => { const p = new URLSearchParams(params); v ? p.set(k, v) : p.delete(k); setParams(p, { replace: true }); };
  const P = pubs.data ?? [];
  const rows = useMemo(() => (data ?? []).filter((r) => r.stage !== "idea" && (!ser || r.series_id === ser) && (!q || `${r.code} ${r.title} ${r.source_ref ?? ""}`.toLowerCase().includes(q.toLowerCase()))), [data, ser, q]);
  if (isLoading) return <Spinner label="Loading the board…" />;
  if (error) return <ErrorNote error={error} />;
  const nextSlot = (r: Reel) => P.filter((p) => p.reel_id === r.id && p.state === "scheduled" && p.scheduled_for).map((p) => p.scheduled_for!).sort()[0];
  const byCol = (k: string) => rows.filter((r) => colOf(r, P) === k).sort((a, b) => k === "scheduled" ? (nextSlot(a) ?? "").localeCompare(nextSlot(b) ?? "") : k === "out" ? b.updated_at.localeCompare(a.updated_at) : (a.plan_no ?? 999) - (b.plan_no ?? 999));

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-wide">Board</h1>
          <p className="mt-1 text-sm text-parchment/55">Every reel from production to published. Tap a card to watch, approve or post.</p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <label className="relative min-w-0 flex-1 sm:w-60 sm:flex-none">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-parchment/40" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search reels" aria-label="Search reels"
              className="w-full rounded-xl bg-white/5 py-2 pl-9 pr-3 text-sm outline-none ring-1 ring-white/10 placeholder:text-parchment/35 focus:ring-gold/60" />
          </label>
          <div className="flex rounded-xl bg-white/5 p-0.5 ring-1 ring-white/10" role="group" aria-label="View">
            {([["board", Columns3, "Board"], ["list", List, "List"]] as const).map(([k, I, l]) => (
              <button key={k} onClick={() => set("view", k === "board" ? null : k)} aria-pressed={view === k} className={clsx("flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold", view === k ? "bg-gold text-night-950" : "text-parchment/60")}><I size={15} />{l}</button>))}
          </div>
        </div>
      </div>

      {(series.data?.length ?? 0) > 1 && (
        <div className="flex flex-wrap gap-1.5">
          {[{ id: null, name: "All series" }, ...(series.data ?? [])].map((s) => (
            <button key={s.id ?? "all"} onClick={() => set("series", s.id)} className={clsx("rounded-full px-3 py-1 text-xs font-semibold ring-1", ser === s.id ? "bg-gold/15 text-gold ring-gold/40" : "text-parchment/60 ring-white/10 hover:text-parchment")}>{s.name}</button>))}
        </div>
      )}

      {view === "board" ? (
        <div className="-mx-4 snap-x snap-mandatory overflow-x-auto px-4 pb-3 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
          <div className="flex gap-3" style={{ minWidth: "min-content" }}>
            {COLS.map((c) => {
              const list = byCol(c.key);
              return (
                <section key={c.key} className="w-[82vw] shrink-0 snap-start rounded-2xl bg-white/[.02] p-2.5 ring-1 ring-white/5 sm:w-72">
                  <header className="mb-2 flex items-center gap-2 px-1.5 pt-1">
                    <c.icon size={15} className={c.tone} /><h2 className="text-sm font-bold">{c.label}</h2>
                    <span className="tabular ml-auto rounded-full bg-white/5 px-2 text-xs font-semibold text-parchment/60">{list.length}</span>
                  </header>
                  <p className="mb-2 px-1.5 text-[11px] text-parchment/40">{c.hint}</p>
                  <div className="grid max-h-[68vh] gap-2 overflow-y-auto pr-0.5">
                    {list.map((r) => <Card key={r.id} r={r} cover={covers[r.id]} slot={c.key === "scheduled" ? nextSlot(r) : undefined} col={c.key} />)}
                    {list.length === 0 && <div className="rounded-xl border border-dashed border-white/10 p-5 text-center text-xs text-parchment/35">Nothing here</div>}
                  </div>
                </section>);
            })}
          </div>
        </div>
      ) : (
        <ul className="grid gap-1.5">
          {rows.map((r) => (
            <li key={r.id}><Link to={`/reels/${r.code}`} className="flex items-center gap-3 rounded-xl bg-white/[.03] p-2.5 ring-1 ring-white/5 transition hover:ring-gold/40">
              <Thumb f={covers[r.id]} w="w-9" />
              <span className="w-12 shrink-0 font-mono text-xs text-gold">{r.code}</span>
              <span className="min-w-0 flex-1 truncate text-sm font-semibold">{r.title}</span>
              <span className="tabular hidden text-xs text-parchment/50 sm:block">{fmtLen(r.length_s)}</span>
              <StageBadge stage={r.stage} />
            </Link></li>))}
        </ul>
      )}
    </div>
  );
}

function Card({ r, cover, slot, col }: { r: Reel; cover?: FileRow; slot?: string; col: string }) {
  const big = col !== "make";
  return (
    <Link to={`/reels/${r.code}`} className={clsx("group block overflow-hidden rounded-xl bg-night-900 ring-1 transition hover:-translate-y-0.5 hover:ring-gold/50", col === "review" ? "ring-amber-400/30" : "ring-white/5")}>
      <div className="flex gap-3 p-2.5">
        <Thumb f={cover} w={big ? "w-16" : "w-11"} wide={r.kind === "longform"} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2"><span className="font-mono text-[11px] font-bold text-gold">{r.code}</span>{r.kind === "longform" && <span className="rounded-full bg-sky-500/15 px-1.5 text-[10px] font-bold text-sky-300">Full-length</span>}{r.kind === "carousel" && <span className="rounded-full bg-amber-500/15 px-1.5 text-[10px] font-bold text-amber-300">Carousel</span>}{r.length_s ? <span className="tabular flex items-center gap-0.5 text-[11px] text-parchment/45"><Clock size={10} />{fmtLen(r.length_s)}</span> : null}</div>
          <div className="mt-0.5 line-clamp-3 text-[13.5px] font-semibold leading-snug">{r.title}</div>
          {r.source_ref && <div className="mt-1 truncate text-[11px] text-parchment/40">{r.source_ref}</div>}
          {slot && <div className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-gold/10 px-2 py-0.5 text-[10.5px] font-bold text-gold"><CalendarClock size={11} />{IST(slot)}</div>}
          {col === "review" && <div className="mt-1.5 inline-flex rounded-full bg-amber-500/15 px-2 py-0.5 text-[10.5px] font-bold text-amber-300">Watch & approve</div>}
          {col === "make" && <div className="mt-1.5"><StageBadge stage={r.stage} /></div>}
        </div>
      </div>
    </Link>);
}

function Thumb({ f, w, wide }: { f?: FileRow; w: string; wide?: boolean }) {
  const u = useMediaUrl(f), cls = clsx(wide ? "aspect-video w-24" : clsx("aspect-[9/16]", w), "shrink-0 self-start rounded-lg");
  return u.data ? <img src={u.data} alt="" loading="lazy" className={clsx(cls, "object-cover")} /> : <div className={clsx(cls, "bg-white/5")} />;
}
