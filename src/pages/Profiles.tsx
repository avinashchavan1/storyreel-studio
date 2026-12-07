import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Download, ExternalLink, Facebook, Instagram, Sparkles, XCircle, Youtube } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Button, Card, CopyButton, ErrorNote, SectionTitle, Spinner, fmtDate } from "../components/ui";
import { mediaUrl, studio, useChannels, useConnections } from "../lib/api";
import { MEDIA_BUCKET, supabase } from "../lib/supabase";
import clsx from "clsx";
import { IG } from "../lib/channel";

type Step = { step: string; ok: boolean; detail?: string };
const ASSETS = [
  { file: "avatar_1080.png", label: "Profile picture (Instagram + Facebook)", size: "1080 × 1080", round: true },
  { file: "youtube_profile_800.png", label: "YouTube profile picture", size: "800 × 800", round: true },
  { file: "youtube_banner_2560x1440.jpg", label: "YouTube banner", size: "2560 × 1440 · text inside the phone-safe area", wide: true },
  { file: "youtube_watermark_300.png", label: "YouTube video watermark", size: "300 × 300, transparent" },
  { file: "facebook_cover_1640x924.jpg", label: "Facebook cover photo", size: "1640 × 924 · computers show the middle strip, phones all of it", wide: true },
  { file: "intro_post_1080x1350.png", label: "Intro post (pin on Instagram + Facebook)", size: "1080 × 1350" },
  { file: "facebook_cover_SAFE_AREA_guide.jpg", label: "Facebook cover: safe-area guide", size: "red = desktop crop · blue = profile picture" },
];
const HIGHLIGHTS: [string, string][] = [["START", "start_here"], ["SCIENCE", "science_wala_sach"], ["ITIHAAS", "itihaas_ke_raaz"], ["JAANWAR", "jaanwaron_ki_duniya"], ["ANTRIKSH", "antriksh"],
  ["AJOOBE", "desh_ke_ajoobe"], ["MYTH?", "myth_or_fact"], ["KHAANA", "khaane_ka_itihaas"], ["PAISA", "paise_ki_kahani"], ["SHABD", "shabdon_ki_kahani"], ["SOURCES", "sources"]];

// Profiles (owner, Dec 4 2026: "profile preview + checklist"): per platform a phone preview of how the profile reads, a checklist
// (auto-applied steps tick themselves; hand steps you tick here, saved in channels.applied.checked), and every field with Copy.
type P = Record<string, any>;
export default function Profiles() {
  const ch = useChannels();
  const conn = useConnections();
  const [pf, setPf] = useState<"instagram" | "youtube" | "facebook">("instagram");
  const kit = useQuery({ queryKey: ["brand-list"], staleTime: 10 * 60e3, queryFn: async () => { const { data } = await supabase.storage.from(MEDIA_BUCKET).list("brand", { limit: 200 }); return new Set((data ?? []).map((f) => f.name)); } });
  if (ch.isLoading) return <Spinner label="Loading profiles…" />;
  if (ch.error) return <ErrorNote error={ch.error} />;
  const by = Object.fromEntries((ch.data ?? []).map((c) => [c.platform, c]));
  const ig = (by.instagram?.profile ?? {}) as P, yt = (by.youtube?.profile ?? {}) as P, fb = (by.facebook?.profile ?? {}) as P;
  const has = (f: string) => kit.data?.has(f) ?? false;
  const assets = ASSETS.filter((a) => has(a.file));
  const highlights = HIGHLIGHTS.filter(([, f]) => has(`ig_highlight_${f}.png`));
  const TABS = [["instagram", Instagram, "Instagram"], ["youtube", Youtube, "YouTube"], ["facebook", Facebook, "Facebook"]] as const;
  const applied = (k: string) => (by[k]?.applied ?? {}) as { at?: string; by?: string; steps?: Step[]; checked?: string[] };
  const todo: Record<string, { label: string; auto?: boolean }[]> = {
    instagram: [{ label: "Profile picture (avatar_1080.png)" }, { label: "Name" }, { label: "Bio" }, { label: "Link to YouTube" }, { label: "Category label shown" }, ...(ig.settings ?? []).map((t: string) => ({ label: t }))],
    youtube: [...(applied("youtube").steps ?? []).map((x) => ({ label: x.step, auto: x.ok })), ...(yt.manual ?? []).map((t: string) => ({ label: t }))],
    facebook: [...(applied("facebook").steps ?? []).map((x) => ({ label: x.step, auto: x.ok })), ...(fb.manual ?? []).map((t: string) => ({ label: t }))],
  };
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <div>
        <h1 className="font-display text-3xl font-extrabold tracking-wide">Profiles</h1>
        <p className="mt-1 text-sm text-parchment/55">How each profile reads to a new visitor, what is still missing, and every field ready to copy. YouTube and Facebook apply from here; Instagram doesn't let apps edit profiles.</p>
      </div>
      <div className="flex rounded-xl bg-white/5 p-0.5 ring-1 ring-white/10 sm:w-fit">
        {TABS.map(([k, I, l]) => <button key={k} onClick={() => setPf(k)} className={clsx("flex flex-1 items-center justify-center gap-1.5 rounded-lg px-4 py-1.5 text-sm font-semibold", pf === k ? "bg-gold text-night-950" : "text-parchment/60")}><I size={15} />{l}</button>)}
      </div>

      <div className="grid gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
        <div className="mx-auto w-full max-w-[340px]"><PhoneMock pf={pf} p={pf === "instagram" ? ig : pf === "youtube" ? yt : fb} highlights={highlights.map(([l]) => l)} /></div>
        <div className="grid content-start gap-4">
          <Check pf={pf} items={todo[pf]} checked={applied(pf).checked ?? []} />
          {pf === "youtube" && <Card><ApplyBrand connected={!!conn.data?.providers.youtube?.connected} needs="YouTube" action="youtube_brand" label="Apply brand to YouTube" what="Uploads the banner and watermark, sets the description, keywords, country and language, creates the series playlist and one playlist per category (posted Shorts are filed into them)." /><Applied applied={applied("youtube")} /></Card>}
          {pf === "facebook" && <Card><ApplyBrand connected={!!conn.data?.providers.facebook?.connected} needs="the Facebook Page" action="facebook_brand" label="Apply brand to Facebook" what="Sets the Page's intro, description, website, cover photo and profile picture." /><Applied applied={applied("facebook")} /></Card>}
          <div className="grid gap-3 xl:grid-cols-2">
            {pf === "instagram" && <>
              <Field label="Name (searchable)" text={ig.name} limit={64} />
              <Field label="Category" text={ig.category} />
              <div className="xl:col-span-2"><Field label="Bio" text={ig.bio} limit={150} /></div>
              {(ig.links ?? [{ title: ig.link_title, url: ig.link }]).map((l: { title: string; url: string }) => <Field key={l.url} label={`Link · “${l.title}”`} text={l.url} />)}
            </>}
            {pf === "youtube" && <>
              <div className="xl:col-span-2"><Field label="Description" text={yt.description} limit={1000} /></div>
              <Field label="Keywords" text={(yt.keywords ?? []).join(", ")} />
              <Field label="Series playlist" text={yt.playlist?.title} />
              <Field label="Category playlists" text={(yt.category_playlists ?? []).map((c: { title: string }) => c.title).join(" · ")} />
            </>}
            {pf === "facebook" && <>
              <Field label="Page name" text={fb.page_name ?? fb.name} limit={75} />
              <Field label="Category" text={fb.category} />
              <Field label="Intro (bio)" text={fb.intro} limit={101} />
              <Field label="Website" text={fb.website} />
              <div className="xl:col-span-2"><Field label="About" text={fb.about} /></div>
            </>}
          </div>
          <div className="flex flex-wrap gap-2">
            {pf === "instagram" && <LinkOut href={IG.url}>Open Instagram</LinkOut>}
            {pf === "youtube" && <LinkOut href="https://studio.youtube.com/">YouTube Studio</LinkOut>}
            {pf === "facebook" && fb.url && <LinkOut href={fb.url}>Open the Page</LinkOut>}
          </div>
        </div>
      </div>

      {assets.length > 0 && (
        <Card>
          <SectionTitle>Brand kit</SectionTitle>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">{assets.map((a) => <Asset key={a.file} {...a} />)}</div>
          {highlights.length > 0 && <><p className="mb-3 mt-5 text-sm font-semibold">Story highlight covers</p><div className="grid grid-cols-4 gap-3 sm:grid-cols-6">{highlights.map(([label, f]) => <Highlight key={f} label={label} file={`ig_highlight_${f}.png`} />)}</div></>}
        </Card>)}
    </div>
  );
}

const LinkOut = ({ href, children }: { href: string; children: ReactNode }) => <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-xl bg-white/5 px-3 py-2 text-sm font-semibold ring-1 ring-white/10 hover:ring-gold/40">{children} <ExternalLink size={13} /></a>;

function PhoneMock({ pf, p, highlights }: { pf: string; p: P; highlights: string[] }) {
  const av = useQuery({ queryKey: ["brand", pf === "youtube" ? "youtube_profile_800.png" : "avatar_1080.png"], staleTime: 45 * 60e3, queryFn: () => mediaUrl({ store: "supabase", path: `brand/${pf === "youtube" ? "youtube_profile_800.png" : "avatar_1080.png"}`, url: null }) });
  const cover = useQuery({ enabled: pf !== "instagram", queryKey: ["brand", pf === "youtube" ? "youtube_banner_2560x1440.jpg" : "facebook_cover_1640x924.jpg"], staleTime: 45 * 60e3, queryFn: () => mediaUrl({ store: "supabase", path: `brand/${pf === "youtube" ? "youtube_banner_2560x1440.jpg" : "facebook_cover_1640x924.jpg"}`, url: null }) });
  const name = pf === "facebook" ? (p.page_name ?? p.name) : p.name, bio = pf === "instagram" ? p.bio : pf === "youtube" ? p.description : p.intro;
  return (
    <div className="rounded-[2.2rem] bg-black p-2.5 shadow-2xl ring-1 ring-white/15">
      <div className="overflow-hidden rounded-[1.8rem] bg-[#0f0f0f] text-white">
        <div className="flex justify-center py-1.5"><span className="h-1.5 w-16 rounded-full bg-white/15" /></div>
        {pf !== "instagram" && (cover.data ? <img src={cover.data} alt="" className={clsx("w-full object-cover", pf === "youtube" ? "aspect-[6.2/1]" : "aspect-[16/9]")} /> : <div className="aspect-[6.2/1] bg-white/5" />)}
        <div className="p-4">
          <div className={clsx("flex items-center gap-4", pf === "facebook" && "-mt-12")}>
            {av.data ? <img src={av.data} alt="" className="h-20 w-20 shrink-0 rounded-full object-cover ring-2 ring-white/20" /> : <div className="h-20 w-20 shrink-0 rounded-full bg-white/10" />}
            {pf === "instagram" && <div className="grid flex-1 grid-cols-3 text-center text-xs"><span><b className="block text-sm">—</b>posts</span><span><b className="block text-sm">—</b>followers</span><span><b className="block text-sm">—</b>following</span></div>}
          </div>
          <div className="mt-3 text-sm font-bold">{name}</div>
          <div className="text-xs text-white/50">{pf === "instagram" ? p.category : pf === "youtube" ? p.handle : p.category}</div>
          {bio && <p className={clsx("mt-1.5 whitespace-pre-line text-[12.5px] leading-snug text-white/90", pf === "youtube" && "line-clamp-3")}>{bio}</p>}
          {pf === "instagram" && (p.link || p.links?.[0]) && <div className="mt-1 truncate text-[12.5px] font-semibold text-sky-300">🔗 {(p.links?.[0]?.url ?? p.link).replace(/^https?:\/\/(www\.)?/, "")}</div>}
          {pf === "facebook" && p.website && <div className="mt-1 truncate text-[12.5px] text-sky-300">{p.website.replace(/^https?:\/\/(www\.)?/, "")}</div>}
          <div className="mt-3 grid grid-cols-2 gap-1.5"><span className="rounded-lg bg-sky-500 py-1.5 text-center text-xs font-bold">{pf === "youtube" ? "Subscribe" : "Follow"}</span><span className="rounded-lg bg-white/10 py-1.5 text-center text-xs font-bold">Message</span></div>
          {pf === "instagram" && highlights.length > 0 && <div className="mt-3 flex gap-3 overflow-hidden">{highlights.slice(0, 5).map((h) => <span key={h} className="grid justify-items-center gap-1 text-[9px]"><span className="h-12 w-12 rounded-full bg-white/10 ring-1 ring-white/20" />{h}</span>)}</div>}
          <div className="mt-3 grid grid-cols-3 gap-0.5">{Array.from({ length: 6 }, (_, i) => <span key={i} className={clsx("bg-white/[.06]", pf === "youtube" ? "aspect-[9/16]" : "aspect-[3/4]")} />)}</div>
        </div>
      </div>
    </div>);
}

function Check({ pf, items, checked }: { pf: string; items: { label: string; auto?: boolean }[]; checked: string[] }) {
  const qc = useQueryClient();
  const [local, setLocal] = useState<string[]>(checked);
  const done = (l: string, auto?: boolean) => auto || local.includes(l);
  const n = items.filter((i) => done(i.label, i.auto)).length;
  const toggle = async (l: string) => {
    const next = local.includes(l) ? local.filter((x) => x !== l) : [...local, l]; setLocal(next);
    const { data } = await supabase.from("channels").select("applied").eq("platform", pf).single();
    await supabase.from("channels").update({ applied: { ...((data?.applied as object) ?? {}), checked: next } }).eq("platform", pf);
    qc.invalidateQueries({ queryKey: ["channels"] });
  };
  if (!items.length) return null;
  return (
    <section className="rounded-2xl bg-white/[.025] p-4 ring-1 ring-white/5">
      <div className="mb-2 flex items-center gap-2"><h2 className="text-sm font-bold uppercase tracking-[0.16em] text-parchment/80">Checklist</h2><span className="tabular ml-auto text-xs font-semibold text-parchment/60">{n} of {items.length} done</span></div>
      <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-emerald-400 transition-[width]" style={{ width: `${(n / items.length) * 100}%` }} /></div>
      <ul className="grid gap-1">{items.map((i) => { const d = done(i.label, i.auto); return (
        <li key={i.label}><button disabled={i.auto} onClick={() => toggle(i.label)} className="flex w-full items-start gap-2.5 rounded-lg p-1.5 text-left text-sm hover:bg-white/5 disabled:cursor-default">
          {d ? <CheckCircle2 size={17} className="mt-px shrink-0 text-emerald-400" /> : <span className="mt-0.5 h-4 w-4 shrink-0 rounded-full ring-2 ring-parchment/30" />}
          <span className={clsx("min-w-0", d && "text-parchment/50 line-through")}>{i.label}{i.auto && <span className="ml-1.5 rounded-full bg-emerald-500/15 px-1.5 text-[10px] font-semibold text-emerald-300 no-underline">applied</span>}</span>
        </button></li>); })}</ul>
    </section>);
}

function Asset({ file, label, size, round, wide }: { file: string; label: string; size: string; round?: boolean; wide?: boolean }) {
  const view = useQuery({ queryKey: ["brand", file], staleTime: 45 * 60 * 1000, queryFn: () => mediaUrl({ store: "supabase", path: `brand/${file}`, url: null }) });
  const dl = useQuery({ queryKey: ["brand", file, "dl"], staleTime: 45 * 60 * 1000, queryFn: () => mediaUrl({ store: "supabase", path: `brand/${file}`, url: null }, true) });
  return (
    <figure className={wide ? "col-span-2" : ""}>
      <div className="grid aspect-square place-items-center overflow-hidden rounded-xl bg-night-950 p-2" style={wide ? { aspectRatio: "16 / 9" } : undefined}>
        {view.data ? <img src={view.data} alt={label} className={round ? "h-full rounded-full object-cover" : "max-h-full max-w-full object-contain"} /> : <Spinner label="" />}
      </div>
      <figcaption className="mt-2 flex items-start justify-between gap-2 text-sm">
        <span className="min-w-0"><span className="block font-semibold">{label}</span><span className="block text-xs text-ink-soft dark:text-parchment/60">{size}</span></span>
        {dl.data && <a href={dl.data} className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-parchment-deep px-2.5 py-1.5 text-xs font-semibold dark:border-night-700" aria-label={`Download ${label}`}><Download size={13} /> Save</a>}
      </figcaption>
    </figure>
  );
}

function Field({ label, text, limit, note }: { label: string; text?: string; limit?: number; note?: ReactNode }) {
  return (
    <div className="rounded-xl border border-parchment-deep p-3 dark:border-night-700">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-ink-soft dark:text-parchment/60">{label}{limit && text ? ` · ${[...text].length}/${limit}` : ""}</span>
        {text && <CopyButton text={text} label="Copy" />}
      </div>
      {text ? <p className="mt-1.5 whitespace-pre-line break-words text-sm">{text}</p> : <p className="mt-1.5 text-sm text-ink-soft dark:text-parchment/60">{note}</p>}
    </div>
  );
}

const Steps = ({ steps }: { steps: Step[] }) => (
  <ul className="grid gap-1.5">{steps.map((s) => (
    <li key={s.step} className="flex gap-2">{s.ok ? <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-600" /> : <XCircle size={16} className="mt-0.5 shrink-0 text-vermilion" />}
      <span className="min-w-0"><b>{s.step}</b>{s.detail && <span className="block break-words text-xs text-ink-soft dark:text-parchment/60">{s.detail}</span>}</span></li>
  ))}</ul>
);

function ApplyBrand({ connected, action, label, what, needs }: { connected: boolean; action: string; label: string; what: string; needs: string }) {
  const qc = useQueryClient();
  const [st, setSt] = useState<{ busy?: boolean; err?: string }>({});
  if (!connected) return <p className="text-sm">Connect {needs} first in <Link className="font-semibold text-gold-deep underline dark:text-gold" to="/settings#connections">Settings → Connections</Link>.</p>;
  return (
    <div className="grid gap-2">
      <p className="text-sm">{what}</p>
      <div><Button variant="primary" disabled={st.busy} onClick={async () => {
        setSt({ busy: true });
        try { await studio<{ ok: boolean; steps: Step[] }>(action); setSt({}); }
        catch (e) { setSt({ err: (e as Error).message }); }
        qc.invalidateQueries({ queryKey: ["channels"] });
      }}><Sparkles size={15} /> {st.busy ? "Applying…" : label}</Button></div>
      {st.err && <p className="text-sm text-vermilion">{st.err}{/Reconnect|Connect Instagram/.test(st.err) && <> <Link className="font-semibold underline" to="/settings#connections">Go to Connections</Link></>}</p>}
    </div>
  );
}

function Applied({ applied }: { applied: { at?: string; by?: string; steps?: Step[] } }) {
  if (!applied.steps) return null;
  return (
    <div className="mt-3 rounded-xl border border-parchment-deep p-3 text-sm dark:border-night-700">
      <p className="mb-2 text-xs text-ink-soft dark:text-parchment/60">Last applied {fmtDate(applied.at)} by {applied.by} · {applied.steps.filter((x) => x.ok).length} of {applied.steps.length} done</p>
      <Steps steps={applied.steps} />
    </div>
  );
}

function Highlight({ label, file }: { label: string; file: string }) {
  const view = useQuery({ queryKey: ["brand", file], staleTime: 45 * 60 * 1000, queryFn: () => mediaUrl({ store: "supabase", path: `brand/${file}`, url: null }) });
  const dl = useQuery({ queryKey: ["brand", file, "dl"], staleTime: 45 * 60 * 1000, queryFn: () => mediaUrl({ store: "supabase", path: `brand/${file}`, url: null }, true) });
  return (
    <a href={dl.data ?? "#"} className="grid justify-items-center gap-1 text-center" aria-label={`Download the ${label} highlight cover`}>
      <span className="grid aspect-square w-full max-w-[84px] place-items-center overflow-hidden rounded-full ring-2 ring-parchment-deep dark:ring-night-700">
        {view.data ? <img src={view.data} alt="" className="h-full w-full scale-[1.9] object-cover" /> : <span className="h-full w-full animate-pulse bg-night-800" />}
      </span>
      <span className="text-[11px] font-semibold">{label}</span>
    </a>
  );
}
