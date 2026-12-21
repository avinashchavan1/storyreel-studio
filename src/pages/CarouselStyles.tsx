import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { useState } from "react";
import { Card, Empty, ErrorNote, Spinner } from "../components/ui";
import { MEDIA_BUCKET, supabase } from "../lib/supabase";

// Carousel styles (owner, Dec 21 2026: "keep all the styles in our app storage"): every carousel look, in every colour,
// rendered on one sample post by scripts/carousel_styles.py into Storage reel-media/carousel_styles/ (index.json + <theme>/<palette>/NN.jpg).
type Pal = { id: string; slides: number; scriptures: string[] };
type Theme = { id: string; name: string; fonts: string; look: string; in_use: boolean; palettes: Pal[] };
type Index = { sample: string; themes: Theme[] };
const ROOT = "carousel_styles";
const scriptureName = (s: string) => s.replace(/^untold-/, "").replace(/^\w/, (c) => c.toUpperCase());

export default function CarouselStyles() {
  const idx = useQuery({ queryKey: ["carousel-styles"], staleTime: 10 * 60e3, queryFn: async (): Promise<Index> => {
    const { data, error } = await supabase.storage.from(MEDIA_BUCKET).download(`${ROOT}/index.json`);
    if (error) throw error;
    return JSON.parse(await data.text());
  } });
  if (idx.isLoading) return <Spinner label="Loading carousel styles…" />;
  if (idx.error) return <ErrorNote error={idx.error} />;
  const themes = idx.data?.themes ?? [];
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <div>
        <h1 className="font-display text-3xl font-extrabold tracking-wide">Carousel styles</h1>
        <p className="mt-1 text-sm text-parchment/55">Every carousel look we have built, shown on {idx.data?.sample ?? "a sample post"}, in each of its colours. The one in use is first; each scripture keeps one colour on every slide.</p>
      </div>
      {themes.length ? themes.map((t) => <ThemeCard key={t.id} t={t} />) : <Empty>No styles saved yet.</Empty>}
    </div>
  );
}

function ThemeCard({ t }: { t: Theme }) {
  const [pal, setPal] = useState(t.palettes.find((p) => p.scriptures.length)?.id ?? t.palettes[0]?.id);
  const p = t.palettes.find((x) => x.id === pal) ?? t.palettes[0];
  const urls = useQuery({ queryKey: ["carousel-style", t.id, p?.id], enabled: !!p, staleTime: 50 * 60e3, queryFn: async () => {
    const paths = Array.from({ length: p.slides }, (_, k) => `${ROOT}/${t.id}/${p.id}/${String(k + 1).padStart(2, "0")}.jpg`);
    const { data, error } = await supabase.storage.from(MEDIA_BUCKET).createSignedUrls(paths, 3600);
    if (error) throw error;
    return (data ?? []).map((d) => d.signedUrl);
  } });
  return (
    <Card className={clsx(t.in_use && "ring-2 ring-gold")}>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="font-display text-xl font-bold">{t.name}</h2>
        {t.in_use && <span className="rounded-full bg-gold px-2 py-0.5 text-xs font-bold text-night-950">In use</span>}
        <span className="text-sm text-parchment/55">{t.fonts}</span>
      </div>
      {t.look && <p className="mt-1 text-sm text-parchment/70">{t.look}</p>}
      {t.palettes.length > 1 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {t.palettes.map((x) => (
            <button key={x.id} onClick={() => setPal(x.id)} className={clsx("rounded-full px-3 py-1 text-xs font-semibold ring-1", x.id === p?.id ? "bg-gold text-night-950 ring-gold" : "ring-white/15 hover:bg-white/5")}>
              {x.id}{x.scriptures.length ? ` · ${x.scriptures.map(scriptureName).join(", ")}` : ""}
            </button>
          ))}
        </div>
      )}
      <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
        {urls.isLoading ? <Spinner size="sm" /> : urls.error ? <ErrorNote error={urls.error} /> : (urls.data ?? []).map((u, k) => (
          <a key={k} href={u} target="_blank" rel="noreferrer" className="shrink-0"><img src={u} alt={`${t.name} slide ${k + 1}`} loading="lazy" className="h-56 w-auto rounded-lg ring-1 ring-white/10" /></a>
        ))}
      </div>
    </Card>
  );
}
