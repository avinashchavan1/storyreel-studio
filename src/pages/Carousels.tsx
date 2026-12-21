import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Card, Empty, ErrorNote, Spinner } from "../components/ui";
import { must, useMediaUrl, useSeries } from "../lib/api";
import { supabase } from "../lib/supabase";
import type { FileRow, Reel } from "../lib/types";
import { Slides } from "./ReelDetail";

// Carousels (owner, Dec 21 2026: "a separate page for me to view carousels, just to view them"): every carousel, its cover,
// and a tap opens all its slides, swipeable like on Instagram, with the caption. View only; review and posting stay on the reel page.
const STAGE: Record<string, string> = { idea: "Idea", researching: "Writing", scripted: "Written", voiced: "Written", rendered: "Waiting for pictures", review: "In review", approved: "Approved", published: "Posted" };

export default function Carousels() {
  const series = useSeries();
  const q = useQuery({ queryKey: ["carousels"], refetchInterval: 60e3, queryFn: async () => {
    const reels = await must<Reel[]>(supabase.from("reels").select("*").eq("kind", "carousel").neq("stage", "dropped").order("code"));
    const files = reels.length ? await must<FileRow[]>(supabase.from("files").select("*").in("reel_id", reels.map((r) => r.id)).eq("kind", "carousel_slide").order("created_at")) : [];
    return reels.map((r) => {   // newest upload of each slide path wins
      const byPath = new Map<string, FileRow>();
      for (const f of files) if (f.reel_id === r.id) byPath.set(f.path ?? f.id, f);
      return { r, slides: [...byPath.values()].sort((a, b) => (a.path ?? "").localeCompare(b.path ?? "")) };
    });
  } });
  const [open, setOpen] = useState<string | null>(null);
  if (q.isLoading) return <Spinner label="Loading carousels…" />;
  if (q.error) return <ErrorNote error={q.error} />;
  const list = q.data ?? [];
  const sname = (id: string) => (series.data ?? []).find((s) => s.id === id)?.book ?? "";
  const cur = list.find((x) => x.r.code === open);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <div>
        <h1 className="font-display text-3xl font-extrabold tracking-wide">Carousels</h1>
        <p className="mt-1 text-sm text-parchment/55">Every carousel post. Tap one to swipe through its slides. To review or schedule it, open its page.</p>
      </div>
      {cur && (
        <Card className="ring-2 ring-gold">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-xl font-bold"><span className="font-mono text-gold">{cur.r.code}</span> · {cur.r.title}</h2>
            <div className="flex gap-3 text-sm"><Link to={`/reels/${cur.r.code}`} className="font-semibold text-gold hover:underline">Open its page →</Link><button onClick={() => setOpen(null)} className="text-parchment/60 hover:text-parchment">Close</button></div>
          </div>
          <div className="mt-4 grid gap-6 md:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
            <Slides slides={cur.slides} />
            <div className="whitespace-pre-wrap text-sm text-parchment/80">{cur.r.captions?.instagram ?? Object.values(cur.r.captions ?? {})[0] ?? "No caption yet."}</div>
          </div>
        </Card>
      )}
      {list.length ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {list.map(({ r, slides }) => (
            <button key={r.id} onClick={() => { setOpen(r.code); window.scrollTo({ top: 0, behavior: "smooth" }); }} className={clsx("group grid gap-2 text-left", open === r.code && "opacity-60")}>
              <Cover f={slides[0]} />
              <div>
                <div className="flex items-center gap-2"><span className="font-mono text-[11px] font-bold text-gold">{r.code}</span><span className="text-[11px] text-parchment/50">{sname(r.series_id)}</span></div>
                <div className="text-sm font-semibold leading-snug group-hover:text-gold">{r.title}</div>
                <div className="text-[11px] text-parchment/50">{STAGE[r.stage] ?? r.stage} · {slides.length ? `${slides.length} slides` : "not built yet"}</div>
              </div>
            </button>
          ))}
        </div>
      ) : <Empty>No carousels yet.</Empty>}
    </div>
  );
}

function Cover({ f }: { f?: FileRow }) {
  const u = useMediaUrl(f);
  return (
    <div className="aspect-[4/5] w-full overflow-hidden rounded-xl ring-1 ring-white/10">
      {f ? (u.data ? <img src={u.data} alt="" className="h-full w-full object-cover" /> : <div className="h-full w-full animate-pulse bg-white/5" />)
        : <div className="grid h-full w-full place-items-center bg-white/5 text-xs text-parchment/40">No slides yet</div>}
    </div>
  );
}
