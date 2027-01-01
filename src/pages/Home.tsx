import { useMutation, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { ArrowRight, CheckCircle2, ChevronDown, Circle } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ErrorNote, Spinner } from "../components/ui";
import { useAllFiles, useMediaUrl, usePublications, useReels } from "../lib/api";
import { supabase } from "../lib/supabase";
import type { FileRow, Reel } from "../lib/types";
import { useLive } from "../components/WorkBar";
import { useForYou, type Item, type OwnerAction } from "./ForYou";

// Today (owner, Jan 1 2027: "too much clutter with too many screens"): what needs you, then what goes out next. Nothing else:
// numbers live in Results, the full schedule in Calendar, the voice budget in Settings.
const TZ = "Asia/Kolkata";
const fmt = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleString("en-IN", { timeZone: TZ, ...o });
const dayKey = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: TZ });
const time = (iso: string) => fmt(iso, { hour: "numeric", minute: "2-digit" }).toUpperCase();
const PF: Record<string, string> = { youtube: "YouTube", instagram: "Instagram", facebook: "Facebook" };

export default function Home() {
  const reels = useReels({ longform: true }), pubs = usePublications(), files = useAllFiles(), fy = useForYou();
  const live = useLive();
  const [later, setLater] = useState(false), [undo, setUndo] = useState(false);
  const covers = useMemo(() => Object.fromEntries((files.data ?? []).filter((f) => f.kind === "thumbnail" && f.reel_id).map((f) => [f.reel_id!, f])), [files.data]);
  if (reels.isLoading || pubs.isLoading) return <Spinner label="Opening the studio…" />;
  if (reels.error) return <ErrorNote error={reels.error} />;
  const byId = new Map((reels.data ?? []).map((r) => [r.id, r]));
  const now = new Date().toISOString(), today = dayKey(now), tomorrow = dayKey(new Date(Date.now() + 864e5).toISOString());

  // next three posting days: one row per reel, every platform with its time
  const days = new Map<string, Map<string, { reel: Reel; posts: { platform: string; at: string; posted: boolean }[] }>>();
  for (const p of pubs.data ?? []) {
    const r = byId.get(p.reel_id), posted = p.state === "posted", at = posted ? p.posted_at : p.scheduled_for;
    if (!r || !at || !["scheduled", "posting", "posted"].includes(p.state) || dayKey(at) < today) continue;
    const d = days.get(dayKey(at)) ?? new Map(); days.set(dayKey(at), d);
    const row = d.get(r.id) ?? { reel: r, posts: [] }; d.set(r.id, row); row.posts.push({ platform: p.platform, at, posted });
  }
  const next = [...days.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(0, 3);
  const nowItems = fy.items.filter((i) => i.pri < 3), laterItems = fy.items.filter((i) => i.pri === 3);
  const doneNow = fy.done.filter((a) => Date.now() - Date.parse(a.done_at!) < 864e5);   // ticked in the last day: can be undone

  return (
    <div className="mx-auto grid w-full max-w-3xl grid-cols-[minmax(0,1fr)] gap-8">
      <header>
        <p className="text-sm text-parchment/60">{fmt(now, { weekday: "long", day: "numeric", month: "long" })}</p>
        <h1 className="mt-1 font-display text-3xl font-extrabold tracking-wide">Today</h1>
      </header>

      <section aria-labelledby="needs">
        <h2 id="needs" className="mb-3 text-lg font-bold">Needs you{nowItems.length > 0 && <span className="ml-2 text-gold">{nowItems.length}</span>}</h2>
        {fy.error ? <ErrorNote error={fy.error} /> : fy.loading ? <Spinner size="sm" /> : nowItems.length === 0
          ? <p className="flex items-center gap-2.5 rounded-2xl bg-white/[.03] p-4 text-[15px] text-parchment/75"><CheckCircle2 size={19} className="shrink-0 text-emerald-400" /> Nothing needs you right now.</p>
          : <ul className="grid gap-2">{nowItems.map((i) => <Ask key={i.id} i={i} />)}</ul>}
        {laterItems.length > 0 && <>
          <button onClick={() => setLater((v) => !v)} aria-expanded={later} className="mt-2 flex min-h-11 items-center gap-1.5 text-sm font-semibold text-parchment/65 hover:text-parchment">{laterItems.length} more for when you have time <ChevronDown size={15} className={clsx("transition", later && "rotate-180")} /></button>
          {later && <ul className="grid gap-2">{laterItems.map((i) => <Ask key={i.id} i={i} />)}</ul>}
        </>}
        {doneNow.length > 0 && <>
          <button onClick={() => setUndo((v) => !v)} aria-expanded={undo} className="mt-2 flex min-h-11 items-center gap-1.5 text-sm font-semibold text-parchment/65 hover:text-parchment">{doneNow.length} done today <ChevronDown size={15} className={clsx("transition", undo && "rotate-180")} /></button>
          {undo && <ul className="grid gap-2">{doneNow.map((a) => <Done key={a.id} a={a} />)}</ul>}
        </>}
      </section>

      <section aria-labelledby="next">
        <div className="mb-3 flex items-baseline justify-between"><h2 id="next" className="text-lg font-bold">Going out</h2><Link to="/timeline" className="flex min-h-11 items-center gap-1 text-sm font-semibold text-gold">Full calendar <ArrowRight size={14} /></Link></div>
        {next.length === 0 ? <p className="rounded-2xl bg-white/[.03] p-4 text-[15px] text-parchment/75">Nothing is scheduled. Approve a reel in Posts and it gets a slot.</p> : (
          <div className="grid gap-5">{next.map(([d, rows]) => (
            <div key={d}>
              <h3 className="mb-2 text-sm font-semibold text-parchment/60">{d === today ? "Today" : d === tomorrow ? "Tomorrow" : fmt(d + "T06:30:00Z", { weekday: "long", day: "numeric", month: "short" })}</h3>
              <ul className="divide-y divide-white/5 rounded-2xl bg-white/[.03]">{[...rows.values()].map((x) => ({ ...x, posts: x.posts.sort((a, b) => a.at.localeCompare(b.at)) })).sort((a, b) => a.posts[0].at.localeCompare(b.posts[0].at)).map(({ reel, posts }) => (
                <li key={reel.id}><Link to={`/reels/${reel.code}`} className="flex items-center gap-3.5 p-3 transition hover:bg-white/[.03]">
                  <Cover f={covers[reel.id]} wide={reel.kind === "carousel"} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[15px] font-semibold leading-snug">{reel.title}</div>
                    <div className="mt-1 flex flex-wrap gap-x-3.5 gap-y-0.5 text-[13px] text-parchment/65">{reel.stage === "review" && <span className="font-semibold text-amber-300">Waiting for your OK</span>}{reel.kind === "carousel" && <span className="font-semibold text-parchment/85">Carousel</span>}{reel.kind === "longform" && <span className="font-semibold text-parchment/85">Full-length</span>}{posts.map((p) => <span key={p.platform} className={clsx("tabular whitespace-nowrap", p.posted && "text-emerald-400")}>{PF[p.platform] ?? p.platform} {p.posted ? "posted" : time(p.at)}</span>)}</div>
                  </div>
                </Link></li>))}</ul>
            </div>))}</div>)}
      </section>
      {!live.on && <Link to="/live" className="flex min-h-11 items-center gap-1 text-sm text-parchment/55 hover:text-parchment">Claude isn't working right now. See recent work <ArrowRight size={13} /></Link>}
    </div>
  );
}

function useTick() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: async (a: OwnerAction) => {
    const { data: u } = await supabase.auth.getUser();
    const { error } = await supabase.from("owner_actions").update({ done_at: a.done_at ? null : new Date().toISOString(), done_by: a.done_at ? null : u.user?.email ?? "owner" }).eq("id", a.id);
    if (error) throw new Error(error.message);
  }, onSettled: () => qc.invalidateQueries({ queryKey: ["owner_actions"] }) });
}

function Done({ a }: { a: OwnerAction }) {
  const tick = useTick();
  return (
    <li className="flex items-center gap-3 rounded-2xl bg-white/[.03] p-3.5 text-[15px]">
      <CheckCircle2 size={20} className="shrink-0 text-emerald-400" /><span className="min-w-0 flex-1 text-parchment/65">{a.title}</span>
      <button onClick={() => tick.mutate(a)} disabled={tick.isPending} className="-my-2 min-h-11 shrink-0 px-2 text-sm font-semibold text-gold">Undo</button>
    </li>);
}

function Ask({ i }: { i: Item }) {
  const tick = useTick();
  const I = i.icon;
  const body = <><div className="min-w-0 flex-1"><div className="text-[15px] font-semibold leading-snug">{i.title}</div>{i.detail && <div className="mt-0.5 line-clamp-2 text-[13px] text-parchment/65">{i.detail}</div>}{tick.error && <div className="mt-0.5 text-[13px] text-red-300">Couldn't save: {(tick.error as Error).message}</div>}</div>{i.link && <ArrowRight size={16} className="shrink-0 text-parchment/40" />}</>;
  const cls = "flex min-w-0 flex-1 items-center gap-3";
  return (
    <li className={clsx("flex items-center gap-3 rounded-2xl p-3.5", i.pri === 1 ? "bg-vermilion/15" : i.pri === 2 ? "bg-amber-500/10" : "bg-white/[.03]")}>
      {i.action ? <button aria-label="Mark done" onClick={() => tick.mutate(i.action!)} className="-m-2 shrink-0 p-2 text-gold"><Circle size={20} /></button> : <I size={20} className={clsx("shrink-0", i.pri === 1 ? "text-red-300" : "text-gold")} />}
      {i.link?.startsWith("/") ? <Link to={i.link} className={cls}>{body}</Link> : i.link ? <a href={i.link} target="_blank" rel="noreferrer" className={cls}>{body}</a> : <div className={cls}>{body}</div>}
    </li>);
}

function Cover({ f, wide }: { f?: FileRow; wide?: boolean }) {
  const u = useMediaUrl(f);
  return u.data ? <img src={u.data} alt="" className={clsx("w-11 shrink-0 rounded-lg object-cover", wide ? "aspect-[4/5]" : "aspect-[9/16]")} /> : <div className="aspect-[9/16] w-11 shrink-0 rounded-lg bg-white/5" />;
}
