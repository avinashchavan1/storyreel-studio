import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { CheckCircle2, Circle } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Card, CopyButton, ErrorNote, SectionTitle, Spinner, StageBadge } from "../components/ui";
import { mediaUrl, studio, useFiles, usePublications, useReel, useReels } from "../lib/api";
import { PostedInstead } from "../components/PostedInstead";
import { supabase } from "../lib/supabase";
import type { Stage } from "../lib/types";
import { W } from "../lib/channel";

// Long-form: full-length 16:9 videos (~10-12 min) and the 9:16 reels derived from them.
// Data: studio/series/<id>/longform/<code>/longform.json, synced by scripts/sync.py into longform_videos.
type Beat = { id: string; title: string; cite: string; summary: string; link_out?: string };
type Act = { name: string; music?: string; beats: Beat[] };
type Pair = { topic: string; tulsidas: { ref: string; line: string }; valmiki: string; note: string };
type Plan = {
  title: string; subtitle?: string; frame?: string; target_min?: string; arc?: string; base_text?: string; sargas_read?: string;
  opening_sloka?: { ref: string; lines: string[]; translit?: string; en: string; why?: string };
  retention?: { owner_note?: string; plan: string[] };
  acts?: Act[];
  popular_compare?: { source?: string; status?: string; pairs?: Pair[]; not_claimed?: string };
  derived_reels?: { id: string; title: string; beats: string[]; note?: string }[];
  characters_needed?: { key: string; tier: string; status: string }[];
  progress?: { step: string; done: boolean }[];
  budget?: Record<string, unknown>;
  thumb_path?: string | null; youtube_description?: string | null; length?: string; master?: string;
  category?: string; month?: number; beats_plan?: string[]; derived_target?: number; related_reels?: string[];
};
type Row = { id: string; code: string; title: string; subtitle: string | null; stage: string; plan: Plan; preview_path: string | null; updated_at: string };

const useLongform = () => useQuery({ queryKey: ["longform"], queryFn: async () => {
  const { data, error } = await supabase.from("longform_videos").select("*").order("code");
  if (error) throw new Error(error.message);
  return data as Row[];
} });

export default function Longform() {
  const { code } = useParams();
  const q0 = useLongform(), rl = useReels({ longform: true });
  // the video's reels row (approve / schedule / post) is the truth for its stage; the long-form row only knows the production steps
  const q = { ...q0, data: q0.data?.map((r) => { const st = rl.data?.find((x) => x.kind === "longform" && x.code === r.code)?.stage; return st ? { ...r, stage: st } : r; }) };
  if (q.isLoading) return <Spinner label="Loading long videos…" />;
  if (q.error) return <ErrorNote error={q.error} />;
  const rows = q.data ?? [];
  const row = code ? rows.find((r) => r.code === code) : rows.length === 1 ? rows[0] : undefined;
  if (row) return <Detail row={row} many={rows.length > 1} />;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <Header />
      {rows.length === 0 && <Card>No full-length video yet. Start one in a session: "long-form pilot: &lt;arc&gt;".</Card>}
      <div className="grid gap-3 md:grid-cols-2">
        {rows.map((r) => (
          <Link key={r.id} to={`/longform/${r.code}`}><Card className="hover:border-gold">
            <div className="flex items-center justify-between gap-2"><span className="font-mono text-sm">{r.code}</span><StageBadge stage={r.stage as Stage} /></div>
            <div className="mt-1 font-display text-xl font-bold">{r.title}</div>
            {r.subtitle && <p className="mt-1 text-sm text-ink-soft dark:text-parchment/70">{r.subtitle}</p>}
            <Progress p={r.plan} />
            <p className="mt-2 text-xs text-ink-soft dark:text-parchment/60">{r.plan.beats_plan?.length ?? r.plan.acts?.flatMap((a) => a.beats).length ?? 0} beats · {r.plan.derived_reels?.length ?? 0}/{r.plan.derived_target ?? r.plan.derived_reels?.length ?? 0} derived reels{r.plan.related_reels?.length ? ` · builds on ${r.plan.related_reels.join(", ")}` : ""}</p>
          </Card></Link>
        ))}
      </div>
    </div>
  );
}

const Header = () => (
  <div>
    <h1 className="font-display text-3xl font-extrabold tracking-wide">Long-form</h1>
    <p className="mt-1 max-w-2xl text-sm text-ink-soft dark:text-parchment/60">Full-length 16:9 videos (~10–14 min) for YouTube, plus Facebook and Instagram, one a month. Each is a new production; 4–6 reels are cut from its beats. To start one, add it to a session: "make long video L01".</p>
  </div>
);

function Detail({ row, many }: { row: Row; many: boolean }) {
  const p = row.plan;
  const preview = useQuery({ enabled: !!row.preview_path, queryKey: ["media-path", row.preview_path], queryFn: () => mediaUrl({ store: "supabase", path: row.preview_path!, url: null }) });
  const thumb = useQuery({ enabled: !!p.thumb_path, queryKey: ["media-path", p.thumb_path], queryFn: () => mediaUrl({ store: "supabase", path: p.thumb_path!, url: null }) });
  const beatTitle = Object.fromEntries((p.acts ?? []).flatMap((a) => a.beats).map((b) => [b.id, b.title]));
  const done = (p.progress ?? []).filter((s) => s.done).length;
  const [tab, setTab] = useState<"overview" | "chapters" | "research" | "publish">("overview");
  const reels = useReels();
  const stageOf = (id: string) => reels.data?.find((r) => r.code === id)?.stage as Stage | undefined;
  const TABS = [["overview", "Overview"], ["chapters", `Chapters · ${(p.acts ?? []).flatMap((a) => a.beats).length || p.beats_plan?.length || 0}`], ["research", "Research"], ["publish", "Publish"]] as const;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <div>
        {many && <Link to="/longform" className="text-sm text-gold">← All long-form videos</Link>}
        <div className="mt-1 flex flex-wrap items-center gap-3"><span className="font-mono text-sm">{row.code}</span><StageBadge stage={row.stage as Stage} /><span className="text-xs text-ink-soft dark:text-parchment/50">updated {new Date(row.updated_at).toLocaleString()}</span></div>
        <h1 className="mt-1 font-display text-3xl font-extrabold tracking-wide">{p.title}</h1>
        {p.subtitle && <p className="mt-1 max-w-3xl text-ink-soft dark:text-parchment/70">{p.subtitle}</p>}
        <p className="mt-2 text-sm text-ink-soft dark:text-parchment/60">{[p.length ? `${p.length} long` : null, p.frame, !p.length && p.target_min ? `${p.target_min} min` : null].filter(Boolean).join(" · ")}</p>
      </div>

      <div className="h-2 overflow-hidden rounded-full bg-white/10" title={`${done} of ${p.progress?.length ?? 0} steps done`}><div className="h-full rounded-full bg-gradient-to-r from-gold to-emerald-400" style={{ width: `${(done / Math.max(1, p.progress?.length ?? 1)) * 100}%` }} /></div>
      <div className="-mt-3 text-xs text-parchment/50">{done} of {p.progress?.length ?? 0} production steps done</div>
      <div className="flex gap-1 overflow-x-auto rounded-xl bg-white/5 p-0.5 ring-1 ring-white/10 sm:w-fit">
        {TABS.map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={clsx("shrink-0 rounded-lg px-3.5 py-1.5 text-sm font-semibold", tab === k ? "bg-gold text-night-950" : "text-parchment/60")}>{l}</button>)}
      </div>

      {tab === "overview" && <>
      {!preview.isLoading && (preview.data || p.master) && <Watch code={row.code} preview={preview.data ?? null} master={p.master} />}
      {p.derived_reels?.length ? (
        <section>
          <SectionTitle>Reels cut from this video · {p.derived_reels.length}{p.derived_target ? ` of ${p.derived_target}` : ""}</SectionTitle>
          <div className="grid gap-2 sm:grid-cols-2">{p.derived_reels.map((d) => { const st = stageOf(d.id); return (
            <Link key={d.id} to={st ? `/reels/${d.id}` : "#"} className="flex items-center gap-3 rounded-xl bg-white/[.03] p-3 ring-1 ring-white/5 hover:ring-gold/40">
              <span className="font-mono text-xs font-bold text-gold">{d.id}</span><span className="min-w-0 flex-1 truncate text-sm font-semibold">{d.title}</span>{st ? <StageBadge stage={st} /> : <span className="text-[11px] text-parchment/40">planned</span>}
            </Link>); })}</div>
        </section>) : null}
      </>}
      {tab === "publish" && <>
      <PostCard code={row.code} />
      {(thumb.data || p.youtube_description) && (
        <div className="grid gap-6 xl:grid-cols-2">
          {thumb.data && <Card><SectionTitle>YouTube thumbnail</SectionTitle><img src={thumb.data} alt="Wide YouTube thumbnail" className="aspect-video w-full rounded-xl" /></Card>}
          {p.youtube_description && <Card><SectionTitle right={<CopyButton text={p.youtube_description} label="Copy" />}>YouTube description + chapters</SectionTitle><pre className="max-h-96 overflow-auto whitespace-pre-wrap text-sm">{p.youtube_description}</pre></Card>}
        </div>
      )}

      </>}
      {tab === "overview" && <>
      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <SectionTitle right={<span className="text-sm text-ink-soft">{done}/{p.progress?.length ?? 0}</span>}>Progress</SectionTitle>
          <ul className="grid gap-2">{(p.progress ?? []).map((s, i) => (
            <li key={i} className="flex items-start gap-2 text-sm">{s.done ? <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-600" /> : <Circle size={18} className="mt-0.5 shrink-0 text-ink-soft/50" />}<span className={clsx(s.done && "text-ink-soft dark:text-parchment/60")}>{s.step}</span></li>
          ))}</ul>
        </Card>
        <Card>
          <SectionTitle>Characters</SectionTitle>
          <ul className="grid gap-1.5 text-sm">{(p.characters_needed ?? []).map((c) => (
            <li key={c.key} className="flex justify-between gap-3"><span className="font-semibold capitalize">{c.key}</span><span className={clsx("text-right", /owner/.test(c.status) ? "text-amber-700 dark:text-amber-300" : "text-ink-soft dark:text-parchment/60")}>{c.status}</span></li>
          ))}</ul>
        </Card>
      </div>

      </>}
      {tab === "research" && <>
      {p.opening_sloka && (
        <Card>
          <SectionTitle>{W.opening} {p.opening_sloka.ref}</SectionTitle>
          <div className="font-[Mukta] text-xl leading-relaxed">{p.opening_sloka.lines.map((l, i) => <div key={i}>{l}</div>)}</div>
          {p.opening_sloka.translit && <p className="mt-2 text-sm italic text-ink-soft dark:text-parchment/60">{p.opening_sloka.translit}</p>}
          <p className="mt-2">{p.opening_sloka.en}</p>
          {p.opening_sloka.why && <p className="mt-2 text-sm text-ink-soft dark:text-parchment/60">{p.opening_sloka.why}</p>}
        </Card>
      )}

      {(p.beats_plan?.length || p.related_reels?.length || p.derived_target) ? (
        <div className="grid gap-6 xl:grid-cols-2">
          {p.beats_plan?.length ? <Card><SectionTitle>Planned beats</SectionTitle><ol className="list-decimal space-y-1 pl-5 text-sm">{p.beats_plan.map((b) => <li key={b}>{b}</li>)}</ol></Card> : null}
          <Card>
            <SectionTitle>Shorts from this video</SectionTitle>
            <p className="text-sm">{p.derived_reels?.length ?? 0} of {p.derived_target ?? 0} derived reels made.</p>
            {(p.derived_reels ?? []).map((d) => <p key={d.id} className="mt-1 text-sm"><Link className="font-mono text-gold-deep dark:text-gold" to={`/reels/${d.id}`}>{d.id}</Link> {d.title}</p>)}
            {p.related_reels?.length ? <p className="mt-3 text-sm text-ink-soft dark:text-parchment/60">Already made reels on the same topics (reuse their research and art): {p.related_reels.map((c) => <Link key={c} className="mr-1.5 font-mono text-gold-deep dark:text-gold" to={`/reels/${c}`}>{c}</Link>)}</p> : null}
          </Card>
        </div>
      ) : null}

      </>}
      {tab === "chapters" && <>
      {!(p.acts ?? []).length && p.beats_plan?.length ? <Card><SectionTitle>Planned beats</SectionTitle><ol className="list-decimal space-y-1 pl-5 text-sm">{p.beats_plan.map((b) => <li key={b}>{b}</li>)}</ol></Card> : null}
      <section>
        <SectionTitle>Beats</SectionTitle>
        <div className="grid gap-5">{(p.acts ?? []).map((a) => (
          <div key={a.name}>
            <div className="mb-2 flex flex-wrap items-baseline gap-3"><h3 className="font-display text-lg font-bold">{a.name}</h3>{a.music && <span className="text-xs text-ink-soft dark:text-parchment/50">music: {a.music}</span>}</div>
            <div className="grid gap-2">{a.beats.map((b) => (
              <Card key={b.id} className="!p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2"><div><span className="mr-2 font-mono text-xs text-ink-soft">{b.id}</span><span className="font-semibold">{b.title}</span></div><span className="font-mono text-xs text-gold">CE {b.cite}</span></div>
                <p className="mt-1 text-sm text-ink-soft dark:text-parchment/70">{b.summary}</p>
                {b.link_out && <p className="mt-1 text-sm italic">→ “{b.link_out}”</p>}
              </Card>
            ))}</div>
          </div>
        ))}</div>
      </section>

      </>}
      {tab === "research" && <>
      {p.retention && (
        <Card>
          <SectionTitle>Keeping viewers to the end</SectionTitle>
          {p.retention.owner_note && <p className="mb-2 text-sm text-ink-soft dark:text-parchment/60">{p.retention.owner_note}</p>}
          <ul className="list-disc space-y-1 pl-5 text-sm">{p.retention.plan.map((x, i) => <li key={i}>{x}</li>)}</ul>
        </Card>
      )}

      {p.popular_compare?.pairs && (
        <section>
          <SectionTitle>Popular version vs Valmiki</SectionTitle>
          {p.popular_compare.source && <p className="-mt-2 mb-3 text-sm text-ink-soft dark:text-parchment/60">{p.popular_compare.source}</p>}
          <div className="grid gap-2 md:grid-cols-2">{p.popular_compare.pairs.map((x) => (
            <Card key={x.topic} className="!p-4">
              <div className="font-semibold">{x.topic}</div>
              <div className="mt-1 font-[Mukta] text-base">{x.tulsidas.line}</div>
              <div className="text-xs text-ink-soft">Ramcharitmanas, {x.tulsidas.ref}</div>
              <div className="mt-2 text-sm"><span className="font-semibold">Valmiki: </span>{x.valmiki}</div>
              <div className="mt-1 text-xs text-ink-soft dark:text-parchment/60">{x.note}</div>
            </Card>
          ))}</div>
          {p.popular_compare.not_claimed && <p className="mt-3 text-sm text-amber-800 dark:text-amber-300">Not claimed: {p.popular_compare.not_claimed}</p>}
        </section>
      )}

      {p.derived_reels && (
        <Card>
          <SectionTitle>Reels cut from this video</SectionTitle>
          <ul className="grid gap-2 text-sm">{p.derived_reels.map((r) => (
            <li key={r.id}><span className="mr-2 font-mono">{/^A\d/.test(r.id) ? <Link className="text-gold" to={`/reels/${r.id}`}>{r.id}</Link> : r.id}</span><span className="font-semibold">{r.title}</span>
              <div className="text-xs text-ink-soft dark:text-parchment/60">beats: {r.beats.map((b) => `${b} ${beatTitle[b] ?? ""}`).join(" · ")}{r.note ? ` · ${r.note}` : ""}</div></li>
          ))}</ul>
        </Card>
      )}

      {(p.arc || p.sargas_read) && (
        <Card>
          <SectionTitle>Research</SectionTitle>
          {p.base_text && <p className="text-sm"><span className="font-semibold">Text: </span>{p.base_text}</p>}
          {p.arc && <p className="mt-1 text-sm"><span className="font-semibold">Arc: </span>{p.arc}</p>}
          {p.sargas_read && <p className="mt-1 text-sm"><span className="font-semibold">Read: </span>{p.sargas_read}</p>}
        </Card>
      )}
      </>}
    </div>
  );
}

function Progress({ p }: { p: Plan }) {
  const steps = p.progress ?? [], done = steps.filter((s) => s.done).length;
  if (!steps.length) return null;
  const next = steps.find((s) => !s.done);
  return (
    <div className="mt-3">
      <div className="flex gap-1" aria-label={`${done} of ${steps.length} steps done`}>{steps.map((s, i) => <span key={i} title={s.step} className={clsx("h-1.5 flex-1 rounded-full", s.done ? "bg-emerald-600" : "bg-black/10 dark:bg-white/15")} />)}</div>
      <p className="mt-1 text-xs text-ink-soft dark:text-parchment/60">{done}/{steps.length} · {next ? `next: ${next.step}` : "done"}</p>
    </div>
  );
}

// Approve + post: a full-length video has a reels row (kind "longform", same code) so it uses the same review, masters and publisher as reels.
function PostCard({ code }: { code: string }) {
  const reel = useReel(code); const pubs = usePublications(reel.data?.id);
  if (!reel.data) return null;
  const yt = pubs.data?.find((p) => p.platform === "youtube");
  const live = (pubs.data ?? []).filter((p) => p.state === "posted" && p.post_url);
  return (
    <Card className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <div className="font-display text-lg font-semibold">Review & post: YouTube, Facebook, Instagram</div>
        <p className="text-sm text-ink-soft dark:text-parchment/70">
          {reel.data.stage === "published" ? "Posted." : reel.data.reviewed ? "Approved: ready to post (4K master attached)." : "Watch it, tick the citation check, then post. YouTube gets the 4K master (ends with SUBSCRIBE); Facebook and Instagram get the 1080p copy (ends with FOLLOW)."}
          {live.map((p) => <span key={p.platform}> · <a href={p.post_url!} target="_blank" rel="noreferrer" className="text-gold underline">Open on {p.platform}</a></span>)}
        </p>
      </div>
      <Link to={`/reels/${code}`} className="rounded-xl bg-gold px-4 py-2 font-semibold text-night-950 hover:brightness-110">{yt?.state === "posted" ? "View post" : "Review & post →"}</Link>
    </Card>
  );
}

// Watch: the light review copy by default; "Full 4K" streams the real YouTube master (the same file that gets uploaded) from the masters store.
function Watch({ code, preview, master }: { code: string; preview: string | null; master?: string }) {
  const reel = useReel(code);
  const files = useFiles(reel.data?.id);
  const [hq, setHq] = useState(false);
  const full = useQuery({ enabled: hq && !!reel.data, queryKey: ["master-stream", reel.data?.id], staleTime: 30 * 60e3,
    queryFn: () => studio<{ url: string }>("master_stream", { reel_id: reel.data!.id, kind: "master_youtube" }).then((r) => r.url) });
  const src = hq ? full.data : preview;
  if (!preview && reel.data?.stage === "published") return (   // the cleanup removed its videos: show where it is live
    <Card><SectionTitle>Watch</SectionTitle><PostedInstead reelId={reel.data.id} poster={[...(files.data ?? [])].reverse().find((f) => f.kind === "thumbnail")} wide /></Card>);
  const tab = (on: boolean, label: string, click: () => void) => <button onClick={click} className={clsx("rounded-full px-3 py-1 text-sm font-semibold", on ? "bg-gold-deep text-white dark:bg-gold dark:text-night-900" : "border border-parchment-deep dark:border-night-700")}>{label}</button>;
  return (
    <Card>
      <SectionTitle right={<div className="flex gap-2">{preview && tab(!hq, "Quick (480p)", () => setHq(false))}{tab(hq, "Full 4K master", () => setHq(true))}</div>}>Watch</SectionTitle>
      {hq && full.isLoading && <Spinner label="Opening the 4K master…" />}
      {hq && full.error && <ErrorNote error={full.error} />}
      {src && <video key={src} controls playsInline preload="metadata" src={src} className="aspect-video w-full rounded-xl bg-black" />}
      <p className="mt-2 text-xs text-ink-soft dark:text-parchment/60">{hq ? "The exact file YouTube gets (3840×2160). It streams as you watch; on slow internet pick 4K in fullscreen on Wi-Fi, or use Quick." : "Light copy for a quick check. Switch to Full 4K to see the real picture."}{master ? ` Master: ${master}` : ""}</p>
    </Card>
  );
}
