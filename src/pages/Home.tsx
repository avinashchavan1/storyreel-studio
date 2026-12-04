import clsx from "clsx";
import { ArrowRight, CalendarClock, CheckCircle2, Eye, Hand, Loader2, Moon, Stamp, Users, Wand2 } from "lucide-react";
import { useMemo } from "react";
import { Link } from "react-router-dom";
import { ErrorNote, Spinner } from "../components/ui";
import { useLive } from "../components/WorkBar";
import { VoiceBudget } from "../components/VoiceBudget";
import { useAllFiles, useFollowers, useMediaUrl, usePublications, useReels } from "../lib/api";
import { CHANNEL } from "../lib/channel";
import type { FileRow, Reel } from "../lib/types";
import { useForYou, type Item } from "./ForYou";

// Home (owner, Dec 4 2026): one look tells the day: what Claude is doing, what only you can do, the next posts, the numbers.
const IST = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", ...o });
const k = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${Math.round(n / 1e3)}k` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}k` : String(n));

export default function Home() {
  const reels = useReels(), pubs = usePublications(), fol = useFollowers(), files = useAllFiles();
  const fy = useForYou();
  const covers = useMemo(() => Object.fromEntries((files.data ?? []).filter((f) => f.kind === "thumbnail" && f.reel_id).map((f) => [f.reel_id!, f])), [files.data]);
  if (reels.isLoading || pubs.isLoading) return <Spinner label="Opening the studio…" />;
  if (reels.error) return <ErrorNote error={reels.error} />;
  const all = reels.data ?? [], P = pubs.data ?? [], byId = new Map(all.map((r) => [r.id, r]));
  const hour = Number(IST(new Date().toISOString(), { hour: "numeric", hour12: false }));
  const hello = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  // numbers
  const latest = (pf: string) => { const d = (fol.data ?? []).filter((x) => x.platform === pf && x.followers != null); return { now: d.at(-1)?.followers ?? null, wk: d.length > 7 ? (d.at(-1)!.followers ?? 0) - (d.at(-8)!.followers ?? 0) : null }; };
  const ig = latest("instagram"), yt = latest("youtube");
  const views = P.filter((p) => p.state === "posted").reduce((a, p) => a + (Number(p.stats?.views) || 0), 0);
  const count = (f: (r: Reel) => boolean) => all.filter(f).length;
  const prod = count((r) => ["researching", "scripted", "voiced", "rendered"].includes(r.stage)), review = count((r) => r.stage === "review"), ready = count((r) => r.stage === "approved"), out = count((r) => r.stage === "published");

  // next posts
  const next = P.filter((p) => p.state === "scheduled" && p.scheduled_for && new Date(p.scheduled_for).getTime() > Date.now() - 36e5)
    .sort((a, b) => a.scheduled_for!.localeCompare(b.scheduled_for!));
  const slots: { at: string; reel: Reel; platforms: string[] }[] = [];
  for (const p of next) { const r = byId.get(p.reel_id); if (!r) continue; const s = slots.find((x) => x.reel.id === r.id && Math.abs(new Date(x.at).getTime() - new Date(p.scheduled_for!).getTime()) < 6 * 36e5); if (s) s.platforms.push(p.platform); else slots.push({ at: p.scheduled_for!, reel: r, platforms: [p.platform] }); }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <div>
        <div className="text-[11px] font-bold uppercase tracking-[0.25em] text-gold/80">{IST(new Date().toISOString(), { weekday: "long", day: "numeric", month: "long" })}</div>
        <h1 className="mt-1 font-display text-3xl font-extrabold tracking-wide sm:text-4xl">{hello}</h1>
        <p className="mt-1 text-sm text-parchment/60">{CHANNEL.name} · {fy.items.length ? `${fy.items.length} thing${fy.items.length > 1 ? "s" : ""} for you` : "nothing waiting on you"}{slots[0] ? ` · next post ${IST(slots[0].at, { weekday: "short", hour: "numeric", minute: "2-digit" })}` : ""}</p>
      </div>

      <LiveCard />

      {/* key numbers */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi icon={Users} label="Instagram followers" value={ig.now} delta={ig.wk} to="/analytics" />
        <Kpi icon={Users} label="YouTube subscribers" value={yt.now} delta={yt.wk} to="/analytics" />
        <Kpi icon={Eye} label="Views, all posts" value={views ? k(views) : 0} to="/stats" />
        <Kpi icon={CheckCircle2} label="Reels published" value={out} to="/reels" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        {/* for you */}
        <Panel title="For you" right={<Link to="/for-you" className="flex items-center gap-1 text-xs font-semibold text-gold">All <ArrowRight size={13} /></Link>}>
          {fy.loading ? <Spinner size="sm" /> : fy.items.length === 0 ? <Calm text="Nothing waiting on you. New reels land here when they're ready to watch." /> : (
            <ul className="grid gap-2">{fy.items.slice(0, 6).map((i) => <Todo key={i.id} i={i} />)}</ul>)}
          {fy.items.length > 6 && <Link to="/for-you" className="mt-2 block text-center text-xs font-semibold text-gold">+{fy.items.length - 6} more</Link>}
        </Panel>

        {/* next posts */}
        <Panel title="Next posts" right={<Link to="/timeline" className="flex items-center gap-1 text-xs font-semibold text-gold">Calendar <ArrowRight size={13} /></Link>}>
          {slots.length === 0 ? <Calm text="Nothing scheduled. Approve a reel and give it a slot on the Calendar." /> : (
            <ul className="grid gap-2">{slots.slice(0, 5).map((s) => (
              <li key={s.reel.id + s.at}><Link to={`/reels/${s.reel.code}`} className="flex items-center gap-3 rounded-xl bg-white/[.03] p-2 ring-1 ring-white/5 transition hover:ring-gold/40">
                <Cover f={covers[s.reel.id]} />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-gold">{IST(s.at, { weekday: "short", day: "numeric", month: "short" })} · {IST(s.at, { hour: "numeric", minute: "2-digit" })}</div>
                  <div className="truncate text-sm font-semibold">{s.reel.title}</div>
                  <div className="text-[11px] capitalize text-parchment/50">{s.reel.code} · {s.platforms.join(", ")}</div>
                </div>
                {s.reel.stage !== "approved" && s.reel.stage !== "published" && <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-300">Approve</span>}
              </Link></li>))}</ul>)}
        </Panel>
      </div>

      {/* pipeline at a glance */}
      <Panel title="Pipeline" right={<Link to="/reels" className="flex items-center gap-1 text-xs font-semibold text-gold">Board <ArrowRight size={13} /></Link>}>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {([["In production", prod, Wand2, "/reels"], ["Waiting for you", review, Stamp, "/reels"], ["Ready to post", ready, CalendarClock, "/timeline"], ["Published", out, CheckCircle2, "/stats"]] as const).map(([l, v, I, to]) => (
            <Link key={l} to={to} className="rounded-xl bg-white/[.03] p-3 ring-1 ring-white/5 transition hover:ring-gold/40">
              <I size={16} className="text-gold/80" /><div className="tabular mt-2 text-2xl font-bold">{v}</div><div className="text-[11px] font-semibold uppercase tracking-wider text-parchment/50">{l}</div>
            </Link>))}
        </div>
      </Panel>
      <VoiceBudget />
    </div>
  );
}

function LiveCard() {
  const { s, on, waiting } = useLive();
  if (!s || !on) return (
    <Link to="/live" className="flex items-center gap-3 rounded-2xl bg-white/[.03] p-4 ring-1 ring-white/5 transition hover:ring-gold/30">
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-white/5"><Moon size={18} className="text-parchment/60" /></span>
      <div className="min-w-0"><div className="font-semibold">Studio is idle</div><div className="truncate text-xs text-parchment/50">When Claude starts on reels, live progress shows here.</div></div>
    </Link>);
  const pct = s.pct == null ? null : Math.round(Number(s.pct));
  const q = s.info?.queue ?? [], left = q.filter((x) => x.state !== "done").length;
  return (
    <Link to="/live" className={clsx("block rounded-2xl p-4 ring-1 transition", waiting ? "bg-amber-500/10 ring-amber-400/40" : "bg-gradient-to-br from-gold/15 to-transparent ring-gold/30 hover:ring-gold/60")}>
      <div className="flex items-center gap-3">
        <span className={clsx("grid h-10 w-10 shrink-0 place-items-center rounded-xl", waiting ? "bg-amber-400/20" : "bg-gold/20")}>{waiting ? <Hand size={18} className="text-amber-300" /> : <Loader2 size={18} className="animate-spin text-gold" />}</span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider"><span className={waiting ? "text-amber-300" : "text-emerald-400"}>● {waiting ? "Needs you" : "Live"}</span>{s.reel_code && <span className="font-mono text-gold">{s.reel_code}</span>}{left > 1 && <span className="text-parchment/50">· {left} in queue</span>}</div>
          <div className="truncate font-semibold">{s.task}</div>
        </div>
        {pct !== null && !waiting && <span className="tabular text-lg font-bold text-gold">{pct}%</span>}
      </div>
      {pct !== null && !waiting && <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="progress-stripes h-full rounded-full bg-gold transition-[width] duration-700" style={{ width: `${Math.max(3, pct)}%` }} /></div>}
    </Link>);
}

const Kpi = ({ icon: I, label, value, delta, to }: { icon: typeof Users; label: string; value: number | string | null; delta?: number | null; to: string }) => (
  <Link to={to} className="rounded-2xl bg-white/[.03] p-4 ring-1 ring-white/5 transition hover:ring-gold/40">
    <div className="flex items-center justify-between"><I size={16} className="text-gold/80" />{delta != null && delta !== 0 && <span className={clsx("rounded-full px-1.5 text-[10px] font-bold", delta > 0 ? "bg-emerald-500/15 text-emerald-300" : "bg-vermilion/20 text-red-300")}>{delta > 0 ? "+" : ""}{delta} wk</span>}</div>
    <div className="tabular mt-2 text-3xl font-bold">{value ?? "—"}</div>
    <div className="mt-0.5 text-[11px] font-semibold uppercase tracking-wider text-parchment/50">{label}</div>
  </Link>);

const Panel = ({ title, right, children }: { title: string; right?: React.ReactNode; children: React.ReactNode }) => (
  <section className="rounded-2xl bg-white/[.02] p-4 ring-1 ring-white/5 sm:p-5">
    <div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-bold uppercase tracking-[0.18em] text-parchment/70">{title}</h2>{right}</div>
    {children}
  </section>);

const Calm = ({ text }: { text: string }) => <div className="rounded-xl border border-dashed border-white/10 p-5 text-center text-sm text-parchment/50">{text}</div>;

function Todo({ i }: { i: Item }) {
  const I = i.icon, tone = i.pri === 1 ? "bg-vermilion/10 ring-vermilion/30" : i.pri === 2 ? "bg-amber-500/10 ring-amber-400/25" : "bg-white/[.03] ring-white/5";
  const inner = (<><I size={17} className={clsx("mt-0.5 shrink-0", i.pri === 1 ? "text-red-300" : "text-gold")} /><div className="min-w-0 flex-1"><div className="text-sm font-semibold">{i.title}</div>{i.detail && <div className="mt-0.5 line-clamp-2 text-xs text-parchment/55">{i.detail}</div>}</div><ArrowRight size={14} className="mt-1 shrink-0 opacity-40" /></>);
  const cls = clsx("flex items-start gap-3 rounded-xl p-3 ring-1 transition hover:ring-gold/40", tone);
  return <li>{i.link?.startsWith("/") ? <Link to={i.link} className={cls}>{inner}</Link> : i.link ? <a href={i.link} target="_blank" rel="noreferrer" className={cls}>{inner}</a> : <div className={cls}>{inner}</div>}</li>;
}

function Cover({ f }: { f?: FileRow }) {
  const u = useMediaUrl(f);
  return u.data ? <img src={u.data} alt="" className="aspect-[9/16] w-10 shrink-0 rounded-md object-cover" /> : <div className="aspect-[9/16] w-10 shrink-0 rounded-md bg-white/5" />;
}
