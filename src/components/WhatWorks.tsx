import { Lightbulb, TrendingDown, TrendingUp } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Card, SectionTitle } from "./ui";
import { usePerfInsight, type PerfBucket } from "../lib/perf";
import Analysis from "../pages/Analysis";

// "What works" (Stats page): the latest scripts/perf_ideas.py run. Index = views at 48 h vs the typical (median) post on the same
// platform, so 1.0× = typical. Buckets with fewer than min_n reels are shown as early hints, never as winners.
const STYLE_LABEL: Record<string, string> = { vox: "Vox cut-paper", kbauto: "Photo + clip" };
const PLAT_LABEL: Record<string, string> = { instagram: "Instagram", youtube: "YouTube", facebook: "Facebook" };
const x = (v: number) => `${v.toFixed(v >= 10 ? 0 : 2)}×`;
const tone = (v: number) => (v >= 1.15 ? "text-emerald-700 dark:text-emerald-400" : v <= 0.85 ? "text-vermilion" : "");

function Row({ b, label }: { b: PerfBucket; label?: string }) {
  return (
    <li className="flex items-baseline justify-between gap-2 text-sm">
      <span className="min-w-0 truncate" title={b.reels.join(", ")}>{label ?? b.key}</span>
      <span className="shrink-0 tabular-nums"><b className={tone(b.idx)}>{x(b.idx)}</b> <span className="text-xs text-parchment/55">n={b.n}</span></span>
    </li>
  );
}
function Box({ title, icon, children }: { title: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <div className="rounded-xl bg-black/[.03] p-3 dark:bg-white/[.03]">
      <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-parchment/55">{icon}{title}</div>
      {children}
    </div>
  );
}

export function WhatWorks() {
  const q = usePerfInsight();
  const [full, setFull] = useState(false);   // the full analysis opens right here (no page of its own)
  const ins = q.data;
  if (q.isLoading || q.error || !ins) return null;   // nothing until scripts/perf_ideas.py has run once
  const s = ins.summary, minN = s.min_n ?? 2;
  const solid = s.by.category.filter((b) => b.n >= minN);
  const top = solid.filter((b) => b.idx > 1).slice(0, 3);
  const bottom = [...solid].reverse().filter((b) => b.idx < 1).slice(0, 3);
  const hints = s.by.category.filter((b) => b.n < minN).sort((a, b) => b.idx - a.idx);
  const slots = Object.entries(s.by.slot ?? {}).map(([pl, bs]) => [pl, bs.find((b) => b.n >= minN)] as const);
  const empty = <p className="text-sm text-parchment/55">Not enough reels yet (needs {minN}+ per group).</p>;
  return (<>
    <Card>
      <SectionTitle right={<span className="text-xs text-parchment/55">{s.reels} reels · {s.posts} posts · {new Date(ins.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>}>What works</SectionTitle>
      {s.reels < 6 && <p className="mb-2 rounded-lg bg-amber-100 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-300">Only {s.reels} posted reels: read these as hints, not findings.</p>}
      <ul className="mb-3 grid gap-1 text-sm leading-relaxed">{s.headline.slice(0, 3).map((h) => <li key={h}>• {h}</li>)}</ul>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Box title="Strongest categories" icon={<TrendingUp size={13} />}>{top.length ? <ul className="grid gap-1">{top.map((b) => <Row key={b.key} b={b} />)}</ul> : empty}</Box>
        <Box title="Weakest categories" icon={<TrendingDown size={13} />}>{bottom.length ? <ul className="grid gap-1">{bottom.map((b) => <Row key={b.key} b={b} />)}</ul> : empty}</Box>
        <Box title="Style">
          <ul className="grid gap-1">{s.by.style.map((b) => <Row key={b.key} b={b} label={STYLE_LABEL[b.key] ?? b.key} />)}</ul>
          {s.by.style.length < 2 && <p className="mt-1 text-xs text-parchment/55">No {s.by.style[0]?.key === "vox" ? "photo + clip" : "Vox"} reel posted yet, so no comparison.</p>}
        </Box>
        <Box title="Best posting slot (IST)">
          {slots.length ? <ul className="grid gap-1">{slots.map(([pl, b]) => (
            <li key={pl} className="flex items-baseline justify-between gap-2 text-sm"><span>{PLAT_LABEL[pl] ?? pl}</span>
              {b ? <span className="tabular-nums">{b.key} <b className={tone(b.idx)}>{x(b.idx)}</b> <span className="text-xs text-parchment/55">n={b.n}</span></span> : <span className="text-xs text-parchment/55">too few repeats</span>}</li>))}</ul> : empty}
        </Box>
      </div>
      {hints.length > 0 && <p className="mt-3 text-xs text-parchment/55"><b>Early hints (1 reel each):</b> {hints.map((b) => `${b.key} ${x(b.idx)}`).join(" · ")}</p>}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-parchment/55">
        <span>1.00× = a typical post on that platform at 48 h · n = reels (slots: posts)</span>
        <button onClick={() => setFull((v) => !v)} aria-expanded={full} className="inline-flex items-center gap-1 font-semibold text-gold-deep underline dark:text-gold">{full ? "Hide full analysis" : "Full analysis"}</button>
        <Link to="/ideas" className="inline-flex items-center gap-1 font-semibold text-gold-deep underline dark:text-gold"><Lightbulb size={13} /> What to make next</Link>
      </div>
    </Card>
    {full && <Analysis />}
  </>);
}
