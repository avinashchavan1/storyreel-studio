// Approve → scheduled (owner, Dec 5 2026: "as soon as I approve the video, give it a best slot automatically").
// Uses the same per-reel best slot as "Use best slot" (lib/bestSlot.ts): free day, topic fit, each platform its own best hour;
// long-form = YouTube only, next free Sunday 11:00. A reel that is already scheduled or posted somewhere is left alone.
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import { studio, useFollowers, usePublications, useReels } from "./api";
import { bestSlotFor } from "./bestSlot";
import { observations, type Main } from "./bestTime";
import type { Reel } from "./types";

export interface AutoSlotResult { ok: boolean; text: string; why?: string; scheduled: Main[] }
const LABEL: Record<Main, string> = { youtube: "YouTube", instagram: "Instagram", facebook: "Facebook" };
const fmt = (d: Date) => d.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export function useAutoSlot() {
  const qc = useQueryClient(), pubs = usePublications(), reels = useReels({ longform: true }), fol = useFollowers();
  const obs = useMemo(() => observations(pubs.data ?? [], reels.data ?? [], fol.data ?? []), [pubs.data, reels.data, fol.data]);
  return useCallback(async (r: Reel): Promise<AutoSlotResult> => {
    const all = pubs.data ?? [], mine = all.filter((p) => p.reel_id === r.id && ["scheduled", "posting", "posted"].includes(p.state));
    if (mine.length) return { ok: true, text: "Already scheduled or posted: left as it is.", scheduled: [] };
    const platforms: Main[] = r.kind === "longform" ? ["youtube"] : ["youtube", "instagram", "facebook"];
    const slot = bestSlotFor(r, platforms, reels.data ?? [], all, obs);
    if (!slot) return { ok: false, text: "No free slot in the next 14 days: pick a time on Publish.", scheduled: [] };
    const groups = new Map<number, Main[]>();
    for (const [p, d] of Object.entries(slot.times) as [Main, Date][]) groups.set(d.getTime(), [...(groups.get(d.getTime()) ?? []), p]);
    const done: Main[] = [], errs: string[] = [];
    for (const [t, pls] of groups) {
      try {
        const x = await studio<{ results: Record<string, { ok: boolean; error?: string }> }>("schedule", { reel_id: r.id, platforms: pls, at: new Date(t).toISOString(), options: { privacy: "public", auto: "approve" } });
        for (const [p, v] of Object.entries(x.results)) v.ok ? done.push(p as Main) : errs.push(`${LABEL[p as Main] ?? p}: ${v.error}`);
      } catch (e) { errs.push((e as Error).message); }
    }
    qc.invalidateQueries({ queryKey: ["pubs"] });
    const text = done.length ? `Scheduled: ${done.map((p) => `${LABEL[p]} ${fmt(slot.times[p]!)}`).join(", ")}.` : "Couldn't schedule it.";
    return { ok: !errs.length && done.length > 0, text: text + (errs.length ? ` (${errs.join("; ")})` : ""), why: slot.why, scheduled: done };
  }, [pubs.data, reels.data, obs, qc]);
}
