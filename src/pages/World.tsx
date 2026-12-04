import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { Hand, MapPin, Mic, Pause, Play, Users } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Empty, ErrorNote, Spinner } from "../components/ui";
import { mediaUrl, useCharacters, useLocations, useSeries } from "../lib/api";
import type { Character } from "../lib/types";

// Cast & world (owner, Dec 4 2026: "character gallery"): every character per series as a portrait card with its voice to play,
// where it appears and who chose the look; a "needs your pick" strip on top; locations on their own tab.
type Look = { rig?: string; portrait?: string; appears_in?: string[]; posted_in?: string[]; look_chosen?: "user" | "seen" | "claude"; note?: string | null };
type Voice = Record<string, unknown> & { name?: string; engine?: string; chosen?: string; character?: string; sample?: string; sample_line?: { reel: string; hi: string; en: string } };
const useStorage = (path?: string) => useQuery({ enabled: !!path, queryKey: ["media-path", path], staleTime: 45 * 60 * 1000, queryFn: () => mediaUrl({ store: "supabase", path: path!, url: null }) });
const L = (c: Character) => c.look as Look, V = (c: Character) => c.voice as Voice;
const needsPick = (c: Character) => c.status === "needed" || c.status === "audition" || (c.tier === "major" && L(c).look_chosen === "claude");

export default function World() {
  const chars = useCharacters(), locs = useLocations(), series = useSeries();
  const [ser, setSer] = useState<string | null>(null);
  const [tab, setTab] = useState<"cast" | "places">("cast");
  const [tier, setTier] = useState<"all" | "major" | "minor">("all");
  const all = useMemo(() => (chars.data ?? []).filter((c) => !ser || c.series_id === ser), [chars.data, ser]);
  if (chars.isLoading) return <Spinner label="Loading the cast…" />;
  if (chars.error) return <ErrorNote error={chars.error} />;
  const picks = all.filter(needsPick);
  const cast = all.filter((c) => !needsPick(c) && (tier === "all" || c.tier === tier) && (L(c).portrait || V(c).engine))
    .sort((a, b) => (a.tier === b.tier ? 0 : a.tier === "major" ? -1 : 1) || (L(b).appears_in?.length ?? 0) - (L(a).appears_in?.length ?? 0));
  const chip = (on: boolean) => clsx("rounded-full px-3 py-1 text-xs font-semibold ring-1 transition", on ? "bg-gold/15 text-gold ring-gold/40" : "text-parchment/60 ring-white/10 hover:text-parchment");

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <div>
        <h1 className="font-display text-3xl font-extrabold tracking-wide">Cast & world</h1>
        <p className="mt-1 max-w-2xl text-sm text-parchment/55">Every character exactly as drawn and voiced in the reels. Major characters are your choice: tell me in the chat (with the name) if a look or voice should change.</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-xl bg-white/5 p-0.5 ring-1 ring-white/10">
          {([["cast", Users, `Characters · ${all.length}`], ["places", MapPin, `Locations · ${locs.data?.length ?? 0}`]] as const).map(([k, I, l]) => (
            <button key={k} onClick={() => setTab(k)} className={clsx("flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold", tab === k ? "bg-gold text-night-950" : "text-parchment/60")}><I size={15} />{l}</button>))}
        </div>
        {tab === "cast" && (series.data?.length ?? 0) > 1 && [{ id: null as string | null, name: "All series" }, ...(series.data ?? [])].map((s) => <button key={s.id ?? "all"} onClick={() => setSer(s.id)} className={chip(ser === s.id)}>{s.name}</button>)}
      </div>

      {tab === "places" ? (
        (locs.data ?? []).length === 0 ? <Empty>No locations yet.</Empty> : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {(locs.data ?? []).map((l) => (
              <div key={l.id} className="rounded-2xl bg-white/[.03] p-4 ring-1 ring-white/5">
                <div className="flex items-center gap-2 font-semibold"><MapPin size={15} className="text-gold" />{l.name}</div>
                <p className="mt-1.5 text-sm text-parchment/60">{l.description}</p>
              </div>))}
          </div>)
      ) : (<>
        {picks.length > 0 && (
          <section className="rounded-2xl bg-amber-500/[.07] p-4 ring-1 ring-amber-400/25">
            <h2 className="mb-1 flex items-center gap-2 font-semibold text-amber-200"><Hand size={16} /> Needs your pick · {picks.length}</h2>
            <p className="mb-3 text-xs text-parchment/55">Major characters whose look I drew without your choice, and characters not cast yet. I ask you with options before they are first used.</p>
            <div className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-1">{picks.map((c) => <Portrait key={c.id} c={c} small />)}</div>
          </section>)}
        <div className="flex flex-wrap gap-1.5">{(["all", "major", "minor"] as const).map((t) => <button key={t} onClick={() => setTier(t)} className={chip(tier === t)}>{t === "all" ? "Everyone" : t === "major" ? "Major" : "Minor"}</button>)}</div>
        {cast.length === 0 ? <Empty>No characters here yet.</Empty> : <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">{cast.map((c) => <Portrait key={c.id} c={c} />)}</div>}
      </>)}
    </div>
  );
}

function Portrait({ c, small }: { c: Character; small?: boolean }) {
  const l = L(c), v = V(c);
  const img = useStorage(l.portrait);
  const tag = l.look_chosen === "user" ? ["Your pick", "bg-emerald-500/20 text-emerald-200"] : l.look_chosen === "seen" ? ["Seen in a post", "bg-sky-500/20 text-sky-200"]
    : c.status === "needed" ? ["Not cast yet", "bg-white/10 text-parchment/70"] : l.portrait ? ["Claude's pick", "bg-amber-500/25 text-amber-200"] : null;
  return (
    <article className={clsx("group overflow-hidden rounded-2xl bg-night-900 ring-1 ring-white/5 transition hover:ring-gold/40", small && "w-40 shrink-0")}>
      <div className="relative aspect-[4/5] w-full bg-gradient-to-b from-night-800 to-night-950">
        {l.portrait ? (img.data ? <img src={img.data} alt={`${c.name} as drawn in the reels`} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" /> : <div className="h-full w-full animate-pulse bg-white/5" />)
          : <div className="grid h-full place-items-center p-3 text-center text-xs text-parchment/40">{c.key === "narrator" ? "Voice only: the storyteller" : "No look yet"}</div>}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent p-3 pt-10">
          <div className="font-display text-base font-bold leading-tight text-white sm:text-lg">{c.name}</div>
          {v.character && !small && <div className="mt-0.5 line-clamp-1 text-[11px] text-white/60">{String(v.character).split(":").slice(1).join(":").trim() || v.character}</div>}
        </div>
        <div className="absolute left-2 top-2 flex flex-wrap gap-1">
          {c.tier === "major" && <span className="rounded-full bg-gold px-2 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wider text-night-950">Major</span>}
          {tag && <span className={clsx("rounded-full px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider backdrop-blur", tag[1])}>{tag[0]}</span>}
        </div>
        {v.sample && <VoiceButton path={v.sample} name={c.name} />}
      </div>
      {!small && (
        <div className="grid gap-2 p-3">
          {v.engine ? <div className="flex items-center gap-1.5 text-[11.5px] text-parchment/60"><Mic size={12} className="text-gold/80" /><span className="truncate">{String(v.name ?? "").split(/ [-–(]/)[0]}</span>{/USER/i.test(String(v.chosen ?? "")) && <span className="rounded-full bg-emerald-500/15 px-1.5 text-[10px] font-semibold text-emerald-300">your pick</span>}</div>
            : c.key !== "narrator" && <div className="text-[11.5px] text-parchment/40">No speaking lines yet</div>}
          {v.sample_line && <p className="line-clamp-2 text-[11.5px] leading-snug text-parchment/50">“{v.sample_line.hi}”</p>}
          {(l.appears_in?.length ?? 0) > 0 && <div className="flex flex-wrap gap-1">{l.appears_in!.slice(0, 6).map((r) => <Link key={r} to={`/reels/${r}`} className="rounded-md bg-white/5 px-1.5 py-px font-mono text-[10.5px] text-gold hover:bg-gold/15">{r}</Link>)}{l.appears_in!.length > 6 && <span className="text-[10.5px] text-parchment/40">+{l.appears_in!.length - 6}</span>}</div>}
        </div>)}
    </article>);
}

function VoiceButton({ path, name }: { path: string; name: string }) {
  const u = useStorage(path); const a = useRef<HTMLAudioElement | null>(null); const [on, setOn] = useState(false);
  const toggle = () => { if (!u.data) return; if (!a.current) { a.current = new Audio(u.data); a.current.onended = () => setOn(false); }
    if (on) { a.current.pause(); setOn(false); } else { document.querySelectorAll("audio").forEach((x) => x.pause()); a.current.currentTime = 0; void a.current.play(); setOn(true); } };
  return (
    <button onClick={toggle} aria-label={`${on ? "Stop" : "Play"} ${name}'s voice`} className="absolute right-2 top-2 grid h-9 w-9 place-items-center rounded-full bg-black/55 text-white ring-1 ring-white/20 backdrop-blur transition hover:bg-gold hover:text-night-950">
      {on ? <Pause size={15} /> : <Play size={15} className="ml-0.5" />}
    </button>);
}
