import clsx from "clsx";
import { Check, ExternalLink, Undo2, X } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import type { Reel } from "../lib/types";
import { Button, Empty, ErrorNote, Spinner } from "./ui";

// Photo finder (FEATURES_PLAN §2): scripts/photo_suggest.py fills public.photo_candidates per shot; the owner approves or skips
// here; scripts/photo_apply.py installs the approved ones in the next Claude session (status → 'installed').
export type PhotoCandidate = {
  id: number; reel_id: string; series_id: string; shot: number; query: string | null; source: "commons" | "nasa";
  title: string | null; page_url: string; thumb_url: string | null; image_url: string | null; width: number | null; height: number | null;
  license: string | null; author: string | null; status: "new" | "approved" | "skipped" | "installed"; note: string | null;
  created_at: string; decided_at: string | null; decided_by: string | null;
};

const usePhotoCandidates = (reelId: string) =>
  useQuery({ queryKey: ["photo_candidates", reelId], queryFn: async () => {
    const { data, error } = await supabase.from("photo_candidates").select("*").eq("reel_id", reelId).order("shot").order("id");
    if (error) throw new Error(error.message);
    return (data ?? []) as PhotoCandidate[];
  } });

const STATUS_STYLE: Record<PhotoCandidate["status"], string> = {
  new: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300",
  approved: "bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300",
  skipped: "bg-stone-200 text-stone-600 dark:bg-night-700 dark:text-parchment/60",
  installed: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
};

const cleanTitle = (c: PhotoCandidate) => (c.title ?? "").replace(/^File:/, "").replace(/\.[a-z]{3,4}$/i, "").replace(/_/g, " ");

export function PhotosTab({ r }: { r: Reel }) {
  const qc = useQueryClient();
  const q = usePhotoCandidates(r.id);
  const decide = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: PhotoCandidate["status"] }) => {
      const { data: u } = await supabase.auth.getUser();
      const decided = status === "new" ? { decided_at: null, decided_by: null } : { decided_at: new Date().toISOString(), decided_by: u.user?.email ?? null };
      const { error } = await supabase.from("photo_candidates").update({ status, ...decided }).eq("id", id).select("id");
      if (error) throw new Error(error.message);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["photo_candidates", r.id] }),
  });
  if (q.isLoading) return <Spinner size="sm" label="Loading photo ideas…" />;
  if (q.error) return <ErrorNote error={q.error} />;
  const rows = q.data ?? [];
  const lines: Record<number, string> = Object.fromEntries((((r.script as { shots?: { id: number; en?: string }[] } | null)?.shots) ?? []).map((s) => [s.id, s.en ?? ""]));
  const shots = [...new Set(rows.map((c) => c.shot))].sort((a, b) => a - b);
  const count = (s: PhotoCandidate["status"]) => rows.filter((c) => c.status === s).length;
  return (
    <div className="grid gap-4">
      <p className="rounded-xl border border-white/10 bg-white/[.03] p-3 text-sm text-parchment/70">
        Openly licensed photos Claude found for each shot. Tap <b>Approve</b> on the ones that fit, <b>Skip</b> the rest. Claude installs approved photos in the next session (and checks them for logos, text and faces).
      </p>
      {!rows.length ? <Empty>No photo ideas yet. Claude runs <code>scripts/photo_suggest.py {r.code}</code> to find some.</Empty> : (
        <>
          <p className="text-xs text-parchment/55 tabular">{count("new")} waiting · {count("approved")} approved · {count("installed")} installed · {count("skipped")} skipped</p>
          {shots.map((s) => (
            <section key={s} className="grid gap-2">
              <h3 className="text-sm font-bold">Shot {s}{lines[s] && <span className="ml-2 font-normal text-parchment/55">{lines[s]}</span>}</h3>
              <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {rows.filter((c) => c.shot === s).map((c) => (
                  <li key={c.id} className={clsx("flex gap-3 rounded-xl border border-white/10 p-2.5", c.status === "skipped" && "opacity-55")}>
                    <a href={c.page_url} target="_blank" rel="noopener noreferrer" className="shrink-0">
                      {c.thumb_url ? <img src={c.thumb_url} alt={cleanTitle(c)} loading="lazy" className="h-24 w-24 rounded-lg bg-night-800 object-cover" /> : <div className="h-24 w-24 rounded-lg bg-night-800" />}
                    </a>
                    <div className="grid min-w-0 flex-1 content-start gap-1">
                      <p className="line-clamp-2 break-words text-sm font-semibold">{cleanTitle(c)}</p>
                      <p className="truncate text-xs text-parchment/55">{[c.license, c.author, c.width && c.height ? `${c.width}×${c.height}` : null, c.source === "nasa" ? "NASA" : "Wikimedia Commons"].filter(Boolean).join(" · ")}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className={clsx("rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider", STATUS_STYLE[c.status])}>{c.status === "new" ? "waiting" : c.status}</span>
                        {(c.status === "new" || c.status === "skipped") && <Button size="sm" variant="primary" disabled={decide.isPending} onClick={() => decide.mutate({ id: c.id, status: "approved" })}><Check size={14} /> Approve</Button>}
                        {c.status === "new" && <Button size="sm" variant="ghost" disabled={decide.isPending} onClick={() => decide.mutate({ id: c.id, status: "skipped" })}><X size={14} /> Skip</Button>}
                        {c.status === "approved" && <Button size="sm" variant="ghost" disabled={decide.isPending} onClick={() => decide.mutate({ id: c.id, status: "new" })}><Undo2 size={14} /> Undo</Button>}
                        <a href={c.page_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-gold-deep underline dark:text-gold">Page <ExternalLink size={12} /></a>
                      </div>
                      {c.note && <p className="text-xs text-parchment/55">{c.note}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
      {decide.error && <ErrorNote error={decide.error} />}
    </div>
  );
}
