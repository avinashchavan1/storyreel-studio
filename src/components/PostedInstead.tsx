import { ExternalLink } from "lucide-react";
import { useMediaUrl, usePublications } from "../lib/api";
import { PLATFORMS, type FileRow } from "../lib/types";

// A posted reel's preview video is deleted from storage by the 3-day cleanup (Dec 30 2026: old previews had filled Supabase's 1 GB),
// so its page shows the cover with links to the live posts instead of an empty player.
export function PostedInstead({ reelId, poster, wide }: { reelId?: string; poster?: FileRow | null; wide?: boolean }) {
  const pubs = usePublications(reelId);
  const cover = useMediaUrl(poster);
  const live = PLATFORMS.flatMap((p) => { const x = pubs.data?.find((q) => q.reel_id === reelId && q.platform === p.key && q.state === "posted" && q.post_url); return x ? [{ key: p.key, label: p.label, url: x.post_url! }] : []; });
  return (
    <div className={`relative ${wide ? "aspect-video" : "aspect-[9/16]"} w-full overflow-hidden rounded-2xl bg-night-800 ring-1 ring-white/10`}>
      {cover.data && <img src={cover.data} alt="" className="h-full w-full object-cover" />}
      <div className="absolute inset-x-0 bottom-0 grid gap-2 bg-night-950/95 p-3 ring-1 ring-white/10">
        <div className="text-sm font-semibold text-white">{live.length ? "Posted. Watch it live:" : "The preview video is not available."}</div>
        {live.map((l) => <a key={l.key} href={l.url} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between rounded-lg bg-white/15 px-3 py-2 text-sm font-semibold text-white hover:bg-white/25">{l.label}<ExternalLink size={14} /></a>)}
      </div>
    </div>
  );
}
