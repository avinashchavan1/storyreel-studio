import clsx from "clsx";
import { ArrowLeft, ArrowRight, Stamp, CheckCircle2, Download, ExternalLink, FileText, Loader2, Pencil, Send, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Button, Card, Code, CopyButton, Empty, ErrorNote, LinkButton, PubBadge, SectionTitle, Spinner, StageBadge, fmtBytes, fmtDate, fmtLen } from "../components/ui";
import { mediaUrl, studio, type ProviderStatus, useConnections, useReels, useFiles, useJobs, useMediaUrl, usePublications, usePublishNow, useReel, useSaveCaptions, useSetStage, useUpdateReel, useUpsertPublication, type PublishJob } from "../lib/api";
import { Target } from "../components/Target";
import { fmtIST, PostEverywhere } from "../components/PostEverywhere";
import { PostedInstead } from "../components/PostedInstead";
import { FactCheck, HookOptions, StoryKit, useClaimProgress } from "../components/ReelExtras";
import { KIND_LABEL, PLATFORMS, STAGES, type FileRow, type Publication, type Reel, type Stage } from "../lib/types";
import { CHANNEL, IG, W } from "../lib/channel";
import { useAutoSlot, type AutoSlotResult } from "../lib/autoSlot";

const TABS = ["Publish", "Script", "Citations", "Files", "Notes"] as const;
type Tab = (typeof TABS)[number];

export default function ReelDetail() {
  const { code = "" } = useParams();
  const reel = useReel(code);
  const [tab, setTab] = useState<Tab>("Publish");
  const files = useFiles(reel.data?.id);
  const setStage = useSetStage();
  if (reel.isLoading) return <Spinner label="Loading the reel…" />;
  if (reel.error || !reel.data) return <ErrorNote error={reel.error ?? "Reel not found"} />;
  const r = reel.data;
  const latest = (kind: string) => [...(files.data ?? [])].reverse().find((f) => f.kind === kind);   // files come oldest first: show the newest upload
  const preview = latest("preview");
  const cover = latest("thumbnail");
  const poster = cover ?? latest("poster");
  const slides = (files.data ?? []).filter((f) => f.kind === "carousel_slide").sort((a, b) => (a.path ?? "").localeCompare(b.path ?? ""));   // carousel posts (kind 'carousel')
  const car = r.kind === "carousel";
  const produced = !["idea", "researching"].includes(r.stage) && (!!r.script || (car && slides.length > 0));

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <nav className="flex items-center gap-1.5 text-sm font-semibold text-parchment/50" aria-label="Breadcrumb"><Link to="/reels" className="flex items-center gap-1 hover:text-parchment"><ArrowLeft size={15} /> Board</Link><span>/</span><span className="font-mono text-gold">{r.code}</span></nav>
      <ApproveBar r={r} hasVideo={!!preview || (car && slides.length > 1)} />
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2"><Code>{r.code}</Code>{r.kind && <span className="text-sm text-parchment/55">{KIND_LABEL[r.kind]}</span>}<span className="text-sm text-parchment/55">· {r.source_ref}</span></div>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-wide sm:text-3xl" style={{ textWrap: "balance" } as React.CSSProperties}>{r.title}</h1>
          {r.hook_en && <p className="mt-2 text-lg">{r.hook_en}</p>}
          {r.hook_hi && <p className="text-sm text-parchment/55">Narration: {r.hook_hi}</p>}
        </div>
        <label className="grid w-full gap-1 text-xs font-semibold uppercase tracking-wider text-ink-soft sm:w-auto dark:text-parchment/60">
          Stage
          <select id="stage" value={r.stage} onChange={(e) => setStage(r, e.target.value as Stage)} className="w-full rounded-xl border border-white/10 bg-white/[.03] px-3 py-2 text-sm font-semibold normal-case tracking-normal text-ink  dark:text-parchment">
            {STAGES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </select>
        </label>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(240px,320px)_minmax(0,1fr)]">
        <div className="mx-auto grid w-full max-w-[300px] content-start gap-3 lg:mx-0 lg:max-w-none">
          {car ? <Slides slides={slides} /> : <>
          <Preview r={r} loading={files.isLoading} preview={preview} poster={poster} wide={r.kind === "longform"} />
          <Cover cover={cover} wide={r.kind === "longform"} /></>}
          <div className="flex flex-wrap items-center gap-2 text-sm text-parchment/55"><StageBadge stage={r.stage} /> <span className="tabular">{fmtLen(r.length_s)}</span> {r.updated_at && <span>· updated {fmtDate(r.updated_at)}</span>}</div>
        </div>
        <div className="min-w-0">
          <div className="mb-4 flex gap-1 overflow-x-auto whitespace-nowrap rounded-xl bg-white/5 p-0.5 ring-1 ring-white/10 sm:w-fit" role="tablist">
            {TABS.map((t) => (
              <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
                className={clsx("shrink-0 rounded-lg px-3.5 py-1.5 text-sm font-semibold", tab === t ? "bg-gold text-night-950" : "text-parchment/60 hover:text-parchment")}>{t}</button>
            ))}
          </div>
          {tab === "Publish" && (produced ? <PublishTab r={r} files={files.data ?? []} /> : <Empty>This reel is still in the plan. Publishing opens once it's rendered.</Empty>)}
          {tab === "Script" && (r.script ? <ScriptTab r={r} /> : <Empty>No script yet. Plan note: {r.plan_note || "—"}</Empty>)}
          {tab === "Citations" && <FactCheck r={r} />}
          {tab === "Files" && <FilesTab files={files.data ?? []} loading={files.isLoading} />}
          {tab === "Notes" && <NotesTab r={r} />}
        </div>
      </div>
    </div>
  );
}

// a carousel's slides, swipeable like on Instagram (4:5), with a counter
export function Slides({ slides }: { slides: FileRow[] }) {
  const [i, setI] = useState(0);
  if (!slides.length) return <div className="grid aspect-[4/5] w-full place-items-center rounded-2xl border border-dashed border-white/10 text-sm text-ink-soft">No slides yet</div>;
  return (
    <div className="grid gap-2">
      <div className="relative">
        <div className="flex aspect-[4/5] w-full snap-x snap-mandatory overflow-x-auto rounded-2xl ring-1 ring-white/10" onScroll={(e) => { const el = e.currentTarget; setI(Math.round(el.scrollLeft / el.clientWidth)); }}>
          {slides.map((f) => <SlideImg key={f.id} f={f} />)}
        </div>
        <span className="absolute right-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-xs font-bold text-white">{i + 1}/{slides.length}</span>
      </div>
      <div className="flex justify-center gap-1.5">{slides.map((f, k) => <span key={f.id} className={clsx("h-1.5 rounded-full", k === i ? "w-5 bg-gold" : "w-1.5 bg-white/25")} />)}</div>
    </div>);
}
function SlideImg({ f }: { f: FileRow }) {
  const u = useMediaUrl(f);
  return <div className="w-full shrink-0 snap-center">{u.data ? <img src={u.data} alt="" className="h-full w-full object-cover" /> : <div className="h-full w-full animate-pulse bg-white/5" />}</div>;
}

function Preview({ r, loading, preview, poster, wide }: { r: Reel; loading?: boolean; preview?: FileRow; poster?: FileRow; wide?: boolean }) {
  const asp = wide ? "aspect-video" : "aspect-[9/16]";
  const v = useMediaUrl(preview?.store === "supabase" ? preview : null);   // a copy kept in the private archive cannot play here
  const p = useMediaUrl(poster);
  if (loading || v.isLoading) return <div className={`${asp} w-full animate-pulse rounded-2xl bg-night-800`} />;
  if (!v.data && (preview || r.stage === "published")) return <PostedInstead reelId={r.id} poster={poster} wide={wide} />;
  if (!preview) return <div className={`grid ${asp} w-full place-items-center rounded-2xl border border-dashed border-white/10 text-sm text-ink-soft`}>No video yet</div>;
  return <video controls loop playsInline preload="metadata" poster={p.data ?? undefined} src={v.data ?? undefined} className={`${asp} w-full rounded-2xl bg-black`} />;
}

function YouTubeCover({ r }: { r: Reel }) {
  const [st, setSt] = useState<{ busy?: boolean; ok?: string; err?: string }>({});
  return (
    <div className="grid gap-1">
      <p className="rounded-lg bg-black/[.04] p-2 text-xs text-ink-soft dark:bg-white/5">Cover: applied automatically at upload and again 1 minute later. Nothing to do; re-apply only if YouTube shows the wrong cover.</p>
      <Button size="sm" variant="ghost" disabled={st.busy} onClick={async () => {
        setSt({ busy: true });
        try { const res = await studio<{ ok: boolean; results: { ok: boolean; detail: string }[] }>("youtube_set_covers", { reel_id: r.id }); res.ok ? setSt({ ok: "Cover set on YouTube." }) : setSt({ err: res.results.map((x) => x.detail).join("; ") }); }
        catch (e) { setSt({ err: (e as Error).message }); }
      }}>{st.busy ? <Loader2 size={14} className="animate-spin" /> : null} Re-apply cover</Button>
      {st.ok && <p className="text-xs text-emerald-700 dark:text-emerald-300">{st.ok}</p>}
      {st.err && <p className="text-xs text-vermilion">{st.err}</p>}
    </div>
  );
}

function YouTubeEdit({ r }: { r: Reel }) {
  const save = useSaveCaptions();
  const [open, setOpen] = useState(false);
  const [d, setD] = useState({ title: r.captions?.youtube_title ?? "", description: r.captions?.youtube_description ?? "" });
  const [st, setSt] = useState<{ busy?: boolean; ok?: boolean; err?: string }>({});
  if (!open) return <Button size="sm" onClick={() => setOpen(true)}>Edit title & description on YouTube</Button>;
  return (
    <div className="grid gap-2">
      <label className="grid gap-1 text-xs font-semibold">Title ({d.title.length}/100)
        <input id="yt-live-title" value={d.title} maxLength={100} onChange={(e) => setD({ ...d, title: e.target.value })} className="rounded-lg border border-white/10 bg-white/[.03] px-2.5 py-1.5 text-sm font-normal " /></label>
      <label className="grid gap-1 text-xs font-semibold">Description ({d.description.length}/5000)
        <textarea id="yt-live-desc" value={d.description} maxLength={5000} rows={8} onChange={(e) => setD({ ...d, description: e.target.value })} className="rounded-lg border border-white/10 bg-white/[.03] px-2.5 py-1.5 text-sm font-normal " /></label>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="primary" disabled={st.busy} onClick={async () => {
          setSt({ busy: true });
          try { await save(r, { ...(r.captions ?? {}), youtube_title: d.title, youtube_description: d.description }); await studio("youtube_update", { reel_id: r.id }); setSt({ ok: true }); }
          catch (e) { setSt({ err: (e as Error).message }); }
        }}>{st.busy ? "Updating…" : "Save & update on YouTube"}</Button>
        <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>Close</Button>
      </div>
      {st.ok && <p className="text-sm text-emerald-700 dark:text-emerald-300">Updated on YouTube.</p>}
      {st.err && <p className="text-sm text-vermilion">{st.err}</p>}
    </div>
  );
}

function Cover({ cover, wide }: { cover?: FileRow; wide?: boolean }) {
  const img = useMediaUrl(cover);
  const dl = useMediaUrl(cover, true);
  if (!cover) return <p className="rounded-xl border border-dashed border-white/10 p-3 text-xs text-ink-soft">No cover yet. Every reel gets one (<code>make_reel.py thumb</code>).</p>;
  return (
    <div className="flex items-center gap-3 rounded-xl border border-white/10 p-2.5">
      {img.data ? <img src={img.data} alt="Reel cover" className={wide ? "aspect-video w-28 shrink-0 rounded-lg object-cover" : "aspect-[9/16] w-16 shrink-0 rounded-lg object-cover"} /> : <div className="aspect-[9/16] w-16 shrink-0 animate-pulse rounded-lg bg-night-800" />}
      <div className="min-w-0 text-sm">
        <p className="font-semibold">Cover · thumbnail</p>
        <p className="text-xs text-parchment/55">Sent automatically as the Instagram cover and the YouTube thumbnail.</p>
        <div className="mt-1.5 flex gap-3 text-xs font-semibold">
          {img.data && <a href={img.data} target="_blank" rel="noreferrer" className="text-gold-deep underline dark:text-gold">View</a>}
          {dl.data && <a href={dl.data} className="text-gold-deep underline dark:text-gold">Download</a>}
        </div>
      </div>
    </div>
  );
}

function PublishTab({ r, files }: { r: Reel; files: FileRow[] }) {
  const pubs = usePublications(r.id);
  const cp = useClaimProgress(r);
  const update = useUpdateReel(), place = useAutoSlot();
  const [placed, setPlaced] = useState<AutoSlotResult | null>(null);
  const jobs = useJobs(r.id);
  const conn = useConnections();
  const car = r.kind === "carousel", slide1 = files.filter((f) => f.kind === "carousel_slide").sort((a, b) => (a.path ?? "").localeCompare(b.path ?? ""))[0];
  const masters = car ? { instagram: slide1, youtube: undefined } : { instagram: files.find((f) => f.kind === "master_instagram"), youtube: files.find((f) => f.kind === "master_youtube") };
  const p = conn.data?.providers ?? {};
  const canAuto: Record<string, boolean> = {
    youtube: ["github", "huggingface", "google_app", "youtube"].every((k) => p[k]?.connected),
    instagram: ["github", "huggingface", "instagram"].every((k) => p[k]?.connected),
    facebook: ["github", "huggingface", "instagram", "facebook"].every((k) => p[k]?.connected),
  };
  return (
    <div className="grid gap-4">
      <label className={clsx("flex items-start gap-3 rounded-2xl border p-4", r.reviewed ? "border-emerald-300 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/40" : "border-amber-300 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/40")}>
        <input id="reviewed" type="checkbox" className="mt-1 h-5 w-5 accent-gold-deep" checked={r.reviewed}
          onChange={(e) => { const on = e.target.checked, now = new Date().toISOString();
            // one tick = every claim checked (the per-claim ticks on the Citations tab are optional)
            const checks = on ? Object.fromEntries(cp.list.map((c) => [c.claim, cp.checks[c.claim] ?? now])) : cp.checks;
            const approving = on && r.stage === "review";
            update.mutate({ reel: r, patch: { reviewed: on, reviewed_at: on ? now : null, claim_checks: checks, stage: approving ? "approved" : r.stage }, action: on ? "citations reviewed" : "review cleared" },
              { onSuccess: () => { if (approving) void place({ ...r, reviewed: true, stage: "approved" }).then(setPlaced); } }); }} />
        <span className="text-sm">
          <b className="flex items-center gap-1.5"><ShieldCheck size={16} /> I checked the citations against {W.text}</b>
          {r.reviewed ? <span className="text-emerald-800 dark:text-emerald-300">Reviewed {fmtDate(r.reviewed_at)}. Posting is unlocked.</span> : <span>Read the claims and their sources on the Citations tab ({cp.total} claim{cp.total === 1 ? "" : "s"}), then tick this once. It marks them all checked and unlocks posting.</span>}
        </span>
      </label>
      {!canAuto.youtube && !canAuto.instagram && !conn.isLoading && (
        <div className="rounded-2xl border border-white/10 p-3 text-sm">Want one-tap posting? Finish <Link to="/settings#connections" className="font-semibold text-gold-deep underline dark:text-gold">Settings → Connections</Link> once; then <b>Post now</b> appears here.</div>
      )}
      {placed && <SlotNote res={placed} r={r} onUndo={() => setPlaced(null)} />}
      <PostEverywhere r={r} pubs={pubs.data ?? []} files={files} auto={canAuto} />
      {(pubs.data ?? []).some((p) => p.state === "posted") && <StoryKit r={r} cover={[...files].reverse().find((f) => f.kind === "thumbnail")} />}
      <div className="grid gap-4 xl:grid-cols-3">
        {PLATFORMS.filter((pl) => !car || pl.key !== "youtube").map((pl) => <Lane key={pl.key} r={r} platform={pl} pub={pubs.data?.find((x) => x.platform === pl.key)} master={masters[pl.master]}
          auto={!!canAuto[pl.key]} job={jobs.data?.find((j) => j.platform === pl.key)} providers={p} />)}
      </div>
    </div>
  );
}

function Lane({ r, platform, pub, master, auto, job, providers }: { r: Reel; platform: (typeof PLATFORMS)[number]; pub?: Publication; master?: FileRow; auto: boolean; job?: PublishJob; providers: Record<string, ProviderStatus | undefined> }) {
  const upsert = useUpsertPublication();
  const publish = usePublishNow();
  const saveCaptions = useSaveCaptions();
  const [url, setUrl] = useState(pub?.post_url ?? "");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ title: "", caption: "" });
  const [privacy, setPrivacy] = useState("public");
  useEffect(() => setUrl(pub?.post_url ?? ""), [pub?.post_url]);
  const state = pub?.state ?? "todo";
  const caption = r.captions?.[platform.capField] ?? "";
  const title = platform.titleField ? r.captions?.[platform.titleField] ?? "" : "";
  const active = job && (job.status === "queued" || job.status === "running");
  const startEdit = () => { setDraft({ title, caption }); setEditing(true); };
  const save = async () => {
    const next = { ...(r.captions ?? {}), [platform.capField]: draft.caption };
    if (platform.titleField) next[platform.titleField] = draft.title;
    if (platform.key === "instagram" && (r.captions?.facebook ?? "") === caption) next.facebook = draft.caption.replace(IG.handle, CHANNEL.name);
    await saveCaptions(r, next); setEditing(false);
  };
  return (
    <Card className="grid content-start gap-3 !p-4">
      <div className="flex items-center justify-between gap-2"><h3 className="font-bold">{r.kind === "longform" ? `${platform.label} · full-length video` : r.kind === "carousel" ? `${platform.label.replace(" Reels", "")} · carousel` : platform.label}</h3><PubBadge state={active ? "posting" : state} /></div>
      {master ? <MasterLink f={master} /> : <div className="rounded-lg bg-black/[.04] p-2 text-xs text-ink-soft dark:bg-white/5">Master file: not attached yet</div>}

      {state === "scheduled" && pub?.scheduled_for && <div className="rounded-lg bg-sky-50 p-2 text-xs font-semibold text-sky-900 dark:bg-sky-950/50 dark:text-sky-200">Scheduled for {fmtIST(pub.scheduled_for)}</div>}
      {state === "failed" && pub?.last_error && <div className="rounded-lg bg-vermilion/10 p-2 text-xs text-vermilion">{pub.last_error}</div>}
      {job && (job.status !== "done" || state !== "posted") && <JobCard job={job} />}

      {state === "posted" && !active ? (
        <div className="grid gap-2 text-sm">
          <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300"><CheckCircle2 size={16} /> Posted {fmtDate(pub?.posted_at)}</div>
          {pub?.post_url && <a href={pub.post_url} target="_blank" rel="noreferrer" className="break-all text-gold-deep underline dark:text-gold">{pub.post_url}</a>}
          {platform.key === "youtube" && pub?.external_id && <YouTubeEdit r={r} />}
          {platform.key === "youtube" && pub?.external_id && <YouTubeCover r={r} />}
          {platform.key === "instagram" && <p className="rounded-lg bg-black/[.04] p-2 text-xs text-ink-soft dark:bg-white/5">Cover: sent with this post. Instagram does not let apps change a cover after posting; to change it, open the reel in the Instagram app → Edit → Edit cover.</p>}
          <Button size="sm" variant="ghost" onClick={() => upsert.mutate({ reel: r, platform: platform.key, patch: { state: "todo", posted_at: null } })}>Mark as not posted</Button>
        </div>
      ) : editing ? (
        <div className="grid gap-2">
          {platform.titleField && <label className="grid gap-1 text-xs font-semibold">Title ({draft.title.length}/100)
            <input id={`title-${platform.key}`} value={draft.title} maxLength={100} onChange={(e) => setDraft({ ...draft, title: e.target.value })} className="rounded-lg border border-white/10 bg-white/[.03] px-2.5 py-1.5 text-sm font-normal " /></label>}
          <label className="grid gap-1 text-xs font-semibold">{platform.titleField ? "Description" : "Caption"} ({draft.caption.length}/{platform.key === "youtube" ? 5000 : 2200})
            <textarea id={`cap-${platform.key}`} rows={10} value={draft.caption} onChange={(e) => setDraft({ ...draft, caption: e.target.value })} className="rounded-lg border border-white/10 bg-white/[.03] p-2.5 text-[13px] font-normal " /></label>
          <div className="flex gap-2"><Button size="sm" variant="primary" onClick={save}>Save</Button><Button size="sm" variant="ghost" onClick={() => setEditing(false)}>Cancel</Button></div>
        </div>
      ) : (
        <>
          <details className="text-sm"><summary className="cursor-pointer font-semibold">{platform.titleField ? "Title & description" : "Caption"}</summary>
            <pre className="mt-2 max-h-60 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-black/[.04] p-3 font-sans text-[13px] dark:bg-white/5">{title ? `${title}\n\n` : ""}{caption}</pre>
          </details>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={startEdit} disabled={!!active}><Pencil size={14} /> Edit</Button>
            {title && <CopyButton text={title} label="Copy title" />}
            <CopyButton text={caption} label={platform.titleField ? "Copy description" : "Copy caption"} />
          </div>

          {auto ? (
            <div className="grid gap-2 rounded-xl border border-gold-deep/40 bg-gold-soft/40 p-3 dark:border-gold/30 dark:bg-gold/5">
              {(platform.key === "instagram" || platform.key === "youtube") && <Target platform={platform.key} providers={providers} />}
              {platform.key === "facebook" && providers.facebook?.name && <p className="text-xs font-semibold">Posts to the Page: {providers.facebook.name}</p>}
              {platform.key === "youtube" && (
                <label className="flex items-center gap-2 text-xs font-semibold">Visibility
                  <select id="yt-privacy" value={privacy} onChange={(e) => setPrivacy(e.target.value)} className="rounded-md border border-white/10 bg-white/[.03] px-2 py-1 text-xs ">
                    <option value="public">Public</option><option value="unlisted">Unlisted</option><option value="private">Private</option>
                  </select></label>
              )}
              <Button variant="primary" disabled={!r.reviewed || !master || !!active || publish.isPending} title={!r.reviewed ? "Tick the citation check first" : ""}
                onClick={() => publish.mutate({ reel: r, platform: platform.key, privacy })}><Send size={15} /> {active ? "Posting…" : publish.isPending ? "Starting…" : state === "failed" ? "Try again" : "Post now"}</Button>
              {!r.reviewed && <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">Tick "I checked the citations" at the top to unlock posting.</p>}
              {publish.error && <p className="text-xs text-vermilion">{(publish.error as Error).message}</p>}
              <p className="text-[11px] text-parchment/55">Uploads the full-quality master with this {platform.titleField ? "title and description" : "caption"}. Takes 3–10 minutes; you can leave this page.</p>
            </div>
          ) : (
            <details className="text-sm" open={platform.key === "facebook"}><summary className="cursor-pointer font-semibold">Post manually</summary>
              <div className="mt-2 grid gap-2">
                <LinkButton href={platform.uploadUrl}><ExternalLink size={14} /> Open {platform.label.split(" ")[0]}</LinkButton>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input id={`url-${platform.key}`} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Paste post link (optional)" aria-label={`${platform.label} post link`}
                    className="min-w-0 flex-1 rounded-lg border border-white/10 bg-white/[.03] px-2.5 py-1.5 text-sm " />
                  <Button size="sm" variant="primary" disabled={!r.reviewed || upsert.isPending} title={r.reviewed ? "" : "Tick the citation check first"}
                    onClick={() => upsert.mutate({ reel: r, platform: platform.key, patch: { state: "posted", post_url: url.trim() || null, posted_at: new Date().toISOString() } })}>Mark posted</Button>
                </div>
              </div>
            </details>
          )}
        </>
      )}
    </Card>
  );
}

function JobCard({ job }: { job: PublishJob }) {
  const running = job.status === "queued" || job.status === "running";
  return (
    <div className={clsx("grid gap-1 rounded-xl p-3 text-xs", job.status === "failed" ? "bg-vermilion/10 text-vermilion" : job.status === "done" ? "bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300" : "bg-sky-50 text-sky-900 dark:bg-sky-950/40 dark:text-sky-300")}>
      <div className="flex items-center gap-1.5 font-semibold">{running && <Loader2 size={13} className="animate-spin" />}{job.status === "failed" ? "Posting failed" : job.status === "done" ? "Posted" : job.step ?? "Starting"}</div>
      {job.result_url && <a href={job.result_url} target="_blank" rel="noreferrer" className="break-all underline">{job.result_url}</a>}
      <details><summary className="cursor-pointer">Details</summary><pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap font-mono text-[11px]">{job.log}</pre></details>
    </div>
  );
}

function MasterLink({ f }: { f: FileRow }) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="grid gap-1.5 rounded-lg bg-black/[.04] p-2.5 text-xs dark:bg-white/5">
      <div className="font-mono break-all">{f.path?.split("/").pop() ?? f.url?.split("/").pop()}</div>
      <div className="text-parchment/55">{[f.spec, fmtBytes(f.bytes)].filter(Boolean).join(" · ")}</div>
      {f.store === "external" && <div className="text-parchment/55">Stored privately on Hugging Face; be signed in there.</div>}
      <Button size="sm" disabled={busy} onClick={async () => { setBusy(true); const u = await mediaUrl(f, true); setBusy(false); if (u) window.open(u, "_blank", "noopener"); }}><Download size={14} /> Download master</Button>
    </div>
  );
}

function ScriptTab({ r }: { r: Reel }) {
  const shots = r.script?.shots ?? [];
  return (
    <div className="grid gap-2">
      <HookOptions r={r} />
      {r.script?.source && <p className="text-sm text-parchment/55">Source: {r.script.source}</p>}
      <div className="overflow-x-auto rounded-2xl border border-white/10">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-black/[.03] text-left text-xs uppercase tracking-wider text-ink-soft dark:bg-white/5 dark:text-parchment/60"><tr><th className="p-3">#</th><th className="p-3">Voice</th><th className="p-3">Line (Hindi / English)</th><th className="p-3">{W.ref}</th></tr></thead>
          <tbody>
            {shots.map((s) => (
              <tr key={s.id} className="border-t border-parchment-deep align-top dark:border-night-800">
                <td className="tabular p-3 text-ink-soft">{s.id}</td>
                <td className="p-3 font-semibold capitalize">{s.voice ?? <span className="text-ink-soft">music</span>}</td>
                <td className="p-3"><div className="text-[15px]">{s.hi || <span className="text-ink-soft">—</span>}</div>{s.en && <div className="text-parchment/55">{s.en}</div>}</td>
                <td className="p-3 font-mono text-xs text-gold-deep dark:text-gold">{s.cite ?? ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function FilesTab({ files, loading }: { files: FileRow[]; loading: boolean }) {
  if (loading) return <Spinner size="sm" label="Loading files…" />;
  if (!files.length) return <Empty>No files yet.</Empty>;
  return (
    <ul className="grid gap-2">
      {files.map((f) => (
        <li key={f.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 p-3">
          <div className="min-w-0"><div className="flex items-center gap-2 text-sm font-semibold"><FileText size={15} /> <span className="break-all">{f.path?.split("/").pop() ?? f.url}</span></div>
            <div className="text-xs text-parchment/55">{f.kind.replace("_", " ")} · {[f.spec, fmtBytes(f.bytes), f.store === "external" ? "Hugging Face (sign in there to download)" : f.store === "github_release" ? "GitHub release" : "studio storage"].filter(Boolean).join(" · ")}</div></div>
          <Button size="sm" onClick={async () => { const u = await mediaUrl(f, true); if (u) window.open(u, "_blank", "noopener"); }}><Download size={14} /> Download</Button>
        </li>
      ))}
    </ul>
  );
}

function NotesTab({ r }: { r: Reel }) {
  const update = useUpdateReel();
  const [notes, setNotes] = useState(r.notes ?? "");
  return (
    <div className="grid gap-4">
      {r.plan_note && <Card className="!p-4"><SectionTitle>From the plan</SectionTitle><p className="text-sm">{r.plan_note}</p></Card>}
      {r.script?.avoid?.length ? <Card className="!p-4"><SectionTitle>Deliberately left out</SectionTitle><ul className="list-disc pl-5 text-sm">{r.script.avoid.map((a) => <li key={a}>{a}</li>)}</ul></Card> : null}
      <Card className="!p-4">
        <SectionTitle>Your notes</SectionTitle>
        <textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={6} placeholder="Feedback for the next version, ideas, reminders…"
          className="w-full rounded-xl border border-white/10 bg-white/[.03] p-3 text-sm " />
        <Button className="mt-2" variant="primary" disabled={update.isPending || notes === (r.notes ?? "")} onClick={() => update.mutate({ reel: r, patch: { notes }, action: "notes edited" })}>{update.isPending ? "Saving…" : "Save notes"}</Button>
      </Card>
    </div>
  );
}

// One-tap approve (owner, Dec 4 2026): a bar on top of every reel in review, the same as ticking "I checked the citations"
// on Publish (every claim is marked checked). After approving, it offers the next reel waiting for you.
function ApproveBar({ r, hasVideo }: { r: Reel; hasVideo: boolean }) {
  const qc = useQueryClient();
  const update = useUpdateReel(), cp = useClaimProgress(r), reels = useReels(), nav = useNavigate(), place = useAutoSlot();
  const [placed, setPlaced] = useState<AutoSlotResult | null>(null);
  const queue = (reels.data ?? []).filter((x) => x.stage === "review" && x.id !== r.id);
  const next = queue[0];
  if (r.stage === "approved" && r.reviewed) return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-emerald-500/10 p-3 ring-1 ring-emerald-400/30">
      <CheckCircle2 size={18} className="text-emerald-300" /><span className="text-sm font-semibold text-emerald-200">Approved{r.reviewed_at ? ` ${fmtDate(r.reviewed_at)}` : ""}.{placed ? "" : " Its slot is on the Publish tab."}</span>
      {placed && <div className="w-full"><SlotNote res={placed} r={r} onUndo={() => setPlaced(null)} /></div>}
      {next && <Link to={`/reels/${next.code}`} className="ml-auto flex items-center gap-1 rounded-xl bg-white/10 px-3 py-1.5 text-sm font-semibold hover:bg-white/15">Next to watch: {next.code} <ArrowRight size={14} /></Link>}
    </div>);
  if (r.stage !== "review") return null;
  const approve = () => { const now = new Date().toISOString();
    update.mutate({ reel: r, patch: { reviewed: true, reviewed_at: now, claim_checks: Object.fromEntries(cp.list.map((c) => [c.claim, cp.checks[c.claim] ?? now])), stage: "approved" }, action: "citations reviewed" },
      { onSuccess: () => { void place({ ...r, reviewed: true, stage: "approved" }).then(setPlaced).finally(() => qc.invalidateQueries({ queryKey: ["pubs"] })); } }); };   // its own best slot right away (lib/autoSlot.ts)
  return (
    <div className="sticky top-[104px] z-10 flex flex-wrap items-center gap-3 rounded-2xl bg-amber-500/10 p-3 ring-1 ring-amber-400/40 backdrop-blur lg:top-3">
      <Stamp size={18} className="shrink-0 text-amber-300" />
      <div className="min-w-0 flex-1 text-sm"><div className="font-semibold text-amber-100">Watch it, then approve</div><div className="text-xs text-parchment/55">{hasVideo ? "Approving marks every citation checked and lets it post at its slot." : "No preview yet."}{queue.length ? ` ${queue.length} more waiting after this.` : ""}</div></div>
      <Button variant="primary" disabled={update.isPending || !hasVideo} onClick={approve} className="!bg-gold !text-night-950"><CheckCircle2 size={16} /> {update.isPending ? "Approving…" : "Approve"}</Button>
      {next && <button onClick={() => nav(`/reels/${next.code}`)} className="text-xs font-semibold text-parchment/60 hover:text-parchment">Skip →</button>}
    </div>);
}

// what Approve scheduled, why, and an Undo (cancels those scheduled posts)
function SlotNote({ res, r, onUndo }: { res: AutoSlotResult; r: Reel; onUndo: () => void }) {
  const qc = useQueryClient(); const [busy, setBusy] = useState(false);
  const undo = async () => { setBusy(true); await studio("unschedule", { reel_id: r.id, platforms: res.scheduled }).catch(() => null); qc.invalidateQueries({ queryKey: ["pubs"] }); setBusy(false); onUndo(); };
  return (
    <div className={clsx("grid gap-1 rounded-xl p-3 text-sm", res.ok ? "bg-sky-500/10 text-sky-100 ring-1 ring-sky-400/30" : "bg-amber-500/10 text-amber-100 ring-1 ring-amber-400/30")}>
      <div className="flex flex-wrap items-center gap-2"><b>{res.text}</b>
        {res.scheduled.length > 0 && <button disabled={busy} onClick={undo} className="ml-auto text-xs font-semibold underline">{busy ? "Undoing…" : "Undo"}</button>}</div>
      {res.why && <div className="text-xs opacity-80">Why: {res.why}</div>}
    </div>);
}
