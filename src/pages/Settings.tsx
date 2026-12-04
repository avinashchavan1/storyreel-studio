import clsx from "clsx";
import { Bot, ChevronDown, Cloud, Database, Facebook, Github, Instagram, KeyRound, Mic, Send, Trash2, Youtube, type LucideIcon } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { VoiceBudget } from "../components/VoiceBudget";
import { useState } from "react";
import { useSession } from "../components/Auth";
import { Button, Card, SectionTitle, Spinner, fmtDate } from "../components/ui";
import { studio, useAdminMutations, useAdmins, useChannels, useConnections, useSeries, useWorkStatus, type ProviderStatus } from "../lib/api";
import { useLive } from "../components/WorkBar";
import Connections from "./Connections";
import { CHANNEL } from "../lib/channel";

export default function SettingsPage() {
  const series = useSeries();
  const ch = useChannels();
  const admins = useAdmins();
  const { add, remove } = useAdminMutations();
  const me = useSession()?.user.email?.toLowerCase();
  const [email, setEmail] = useState("");
  const s = series.data?.[0];
  const cfg = (s?.config ?? {}) as Record<string, unknown>;
  const palette = (cfg.palette ?? {}) as Record<string, string>;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <div>
        <h1 className="font-display text-3xl font-extrabold tracking-wide">Connections & team</h1>
        <p className="mt-1 text-sm text-parchment/55">Live status of every service the studio uses. Green is working; amber needs a look soon; red stops posting.</p>
      </div>
      <StatusGrid />
      <VoiceBudget />
      <details className="group rounded-2xl bg-white/[.02] ring-1 ring-white/5" open={typeof window !== "undefined" && window.location.hash === "#connections"}>
        <summary className="flex cursor-pointer list-none items-center gap-2 p-4 font-semibold sm:p-5"><KeyRound size={16} className="text-gold" /> Set up or reconnect a service <ChevronDown size={16} className="ml-auto transition group-open:rotate-180" /></summary>
        <div className="border-t border-white/5 p-4 sm:p-5"><Connections /></div>
      </details>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <SectionTitle>Brand</SectionTitle>
          {series.isLoading ? <Spinner size="sm" /> : s && (
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
              <dt className="text-ink-soft dark:text-parchment/60">Channel</dt><dd className="font-display font-semibold tracking-wider">{String(cfg.logo ?? "")}</dd>
              <dt className="text-ink-soft dark:text-parchment/60">Series</dt><dd>{s.name} · {s.book}</dd>
              <dt className="text-ink-soft dark:text-parchment/60">Edition</dt><dd>{s.edition}</dd>
              <dt className="text-ink-soft dark:text-parchment/60">Tagline</dt><dd className="italic">{String(cfg.tagline ?? "")}</dd>
              <dt className="text-ink-soft dark:text-parchment/60">CTA</dt><dd>{String(cfg.cta_hi ?? "")}</dd>
              <dt className="text-ink-soft dark:text-parchment/60">Palette</dt>
              <dd className="flex flex-wrap gap-2">{Object.entries(palette).map(([k, v]) => <span key={k} className="flex items-center gap-1.5 text-xs"><span className="h-5 w-5 rounded-full border border-black/10" style={{ background: v }} />{k}</span>)}</dd>
              <dt className="text-ink-soft dark:text-parchment/60">Loudness</dt><dd>{String(cfg.loudness_lufs ?? "")} LUFS</dd>
            </dl>
          )}
        </Card>
        <Card>
          <SectionTitle>Channels</SectionTitle>
          <ul className="grid gap-2 text-sm">{(ch.data ?? []).map((c) => <li key={c.platform} className="flex justify-between gap-2"><span className="capitalize">{c.platform}</span><a className="font-mono text-gold-deep underline dark:text-gold" href={c.url ?? "#"} target="_blank" rel="noreferrer">{c.handle}</a></li>)}</ul>
        </Card>
        <Card>
          <SectionTitle>People with access</SectionTitle>
          <p className="mb-3 text-sm text-ink-soft dark:text-parchment/60">Only these emails can sign in and see anything in the studio.</p>
          <ul className="grid gap-2">
            {(admins.data ?? []).map((a) => (
              <li key={a.email} className="flex items-center justify-between gap-2 rounded-xl border border-parchment-deep p-2.5 text-sm dark:border-night-700">
                <span className="break-all">{a.email} <span className="text-xs text-ink-soft">· since {fmtDate(a.added_at)}</span></span>
                {a.email.toLowerCase() !== me && <Button size="sm" variant="danger" aria-label={`Remove ${a.email}`} onClick={() => remove.mutate(a.email)}><Trash2 size={14} /></Button>}
              </li>
            ))}
          </ul>
          <form className="mt-3 flex gap-2" onSubmit={async (e) => { e.preventDefault(); await add.mutateAsync(email); setEmail(""); }}>
            <input id="new-admin" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="teammate@example.com" aria-label="Email to give access"
              className="min-w-0 flex-1 rounded-xl border border-parchment-deep bg-white/80 px-3 py-2 text-sm dark:border-night-700 dark:bg-night-950" />
            <Button type="submit" variant="primary" disabled={add.isPending}>Give access</Button>
          </form>
          {add.error && <p className="mt-2 text-sm text-vermilion">{(add.error as Error).message}</p>}
        </Card>
        <Card>
          <SectionTitle>How data gets here</SectionTitle>
          <ul className="list-disc space-y-1.5 pl-5 text-sm">
            <li>Claude produces each reel in the studio engine (in this repo), then syncs it here: script, citations, captions, preview and files.</li>
            <li>Full-quality masters live in your private Hugging Face repo ({CHANNEL.infra.hf_masters_repo}) and are linked from each reel's Publish tab.</li>
            <li>You review the citations, post on each platform, and mark it posted. Everything is logged in Recent activity.</li>
          </ul>
        </Card>
      </div>
    </div>
  );
}

// Live status of each connection (owner, Dec 4 2026): one tile per service, a coloured dot, what it means, when it was checked.
type Tone = "ok" | "warn" | "bad" | "off";
const DOT: Record<Tone, string> = { ok: "bg-emerald-400", warn: "bg-amber-400", bad: "bg-red-500", off: "bg-parchment/25" };
const WORD: Record<Tone, string> = { ok: "Working", warn: "Check soon", bad: "Not working", off: "Not connected" };
function StatusGrid() {
  const c = useConnections(), ws = useWorkStatus(), live = useLive();
  const health = useQuery({ queryKey: ["health"], queryFn: () => studio<{ issues: { level: "warn" | "error"; where: string; text: string; fix?: string }[]; at?: string }>("health"), staleTime: 5 * 60e3, refetchInterval: 10 * 60e3, retry: false });
  const p = c.data?.providers ?? {};
  const issues = health.data?.issues ?? [];
  const issue = (re: RegExp) => issues.find((i) => re.test(`${i.where} ${i.text}`));
  const prov = (k: string, re: RegExp): { tone: Tone; note: string } => {
    const x: ProviderStatus | undefined = p[k]; const i = issue(re);
    if (!x?.connected) return { tone: "off", note: "Not set up yet" };
    if (i) return { tone: i.level === "error" ? "bad" : "warn", note: i.text };
    const exp = x.expires_at ? (x.expires_at * (x.expires_at < 1e12 ? 1000 : 1) - Date.now()) / 864e5 : null;
    if (exp !== null && exp < 7) return { tone: "warn", note: `Token expires in ${Math.max(0, Math.round(exp))} days` };
    return { tone: "ok", note: x.name ? `Signed in as ${x.name}` : "Connected" };
  };
  const vb = ws.data?.info?.voice_budget;
  const voice: { tone: Tone; note: string } = !vb?.limit ? { tone: "off", note: "No report yet" } : vb.limit - vb.used < 0.1 * vb.limit ? { tone: "bad", note: `${((vb.limit - vb.used) / 1000).toFixed(1)}k characters left` } : vb.limit - vb.used < 0.25 * vb.limit ? { tone: "warn", note: `${((vb.limit - vb.used) / 1000).toFixed(1)}k characters left` } : { tone: "ok", note: `${((vb.limit - vb.used) / 1000).toFixed(0)}k characters left this month` };
  const tiles: { name: string; icon: LucideIcon; role: string; s: { tone: Tone; note: string } }[] = [
    { name: "Instagram", icon: Instagram, role: "Posts reels", s: prov("instagram", /instagram/i) },
    { name: "YouTube", icon: Youtube, role: "Posts shorts", s: prov("youtube", /youtube|google/i) },
    { name: "Facebook Page", icon: Facebook, role: "Posts reels", s: prov("facebook", /facebook/i) },
    { name: "GitHub publisher", icon: Github, role: "Runs the uploads", s: prov("github", /github|publisher/i) },
    { name: "Hugging Face", icon: Cloud, role: "Stores the masters", s: prov("huggingface", /hugging|master/i) },
    { name: "ElevenLabs", icon: Mic, role: "Every voice", s: voice },
    { name: "Studio database", icon: Database, role: "This app's data", s: c.error ? { tone: "bad", note: "Can't reach the server" } : { tone: "ok", note: "Online" } },
    { name: "Scheduler", icon: Send, role: "Posts at the planned time", s: issue(/schedul|late|missed/i) ? { tone: "warn", note: issue(/schedul|late|missed/i)!.text } : { tone: "ok", note: "Checks every 5 minutes" } },
    { name: "Claude", icon: Bot, role: "Makes the reels", s: live.on ? { tone: live.waiting ? "warn" : "ok", note: live.waiting ? "Waiting for you" : `Working${live.s?.reel_code ? ` on ${live.s.reel_code}` : ""}` } : { tone: "off", note: "Idle" } },
  ];
  const bad = tiles.filter((t) => t.s.tone === "bad").length, warn = tiles.filter((t) => t.s.tone === "warn").length;
  return (
    <section className="rounded-2xl bg-white/[.02] p-4 ring-1 ring-white/5 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className={clsx("h-2.5 w-2.5 rounded-full", bad ? DOT.bad : warn ? DOT.warn : DOT.ok)} />
        <h2 className="font-semibold">{c.isLoading ? "Checking connections…" : bad ? `${bad} service${bad > 1 ? "s" : ""} not working` : warn ? `All working · ${warn} to check soon` : "All systems working"}</h2>
        <span className="ml-auto text-xs text-parchment/40">{health.data?.at ? `checked ${new Date(health.data.at).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}` : ""}</span>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 2xl:grid-cols-3">
        {tiles.map((t) => (
          <div key={t.name} className="flex items-center gap-3 rounded-xl bg-white/[.03] p-3 ring-1 ring-white/5">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/5"><t.icon size={19} className="text-parchment/80" /></span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold" title={t.role}>{t.name}</div>
              <div className="mt-0.5 truncate text-xs text-parchment/55" title={t.s.note}>{t.s.note}</div>
            </div>
            <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-white/5 px-2 py-0.5 text-[10.5px] font-semibold text-parchment/70"><span className={clsx("h-1.5 w-1.5 rounded-full", DOT[t.s.tone], t.s.tone === "ok" && "shadow-[0_0_6px] shadow-emerald-400/70")} />{t.name === "Claude" && t.s.tone === "off" ? "Idle" : WORD[t.s.tone]}</span>
          </div>))}
      </div>
    </section>);
}
