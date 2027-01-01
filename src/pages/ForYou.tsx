import { useQuery } from "@tanstack/react-query";
import { CalendarPlus, Circle, Hand, Mic, Plug, Send, Stamp } from "lucide-react";
import { useMemo } from "react";
import { studio, usePublications, useReels, useWorkStatus } from "../lib/api";
import { supabase } from "../lib/supabase";

// "Needs you" on Today (pages/Home.tsx): everything only the owner can do, in one list, most urgent first.
// Two sources: (1) derived live from the data (reels waiting for approval before their slot, failed posts, connection
// problems, Claude waiting on a choice, a low voice budget); (2) rows Claude adds with `python3 scripts/status.py ask "..."`
// (table owner_actions), which the owner ticks off here.
export interface OwnerAction { id: number; key: string | null; title: string; detail: string | null; link: string | null; reel_code: string | null; priority: number; due: string | null; created_at: string; done_at: string | null; done_by: string | null }
export type Item = { id: string; pri: 1 | 2 | 3; icon: typeof Stamp; title: string; detail?: string | null; link?: string | null; when?: string | null; action?: OwnerAction };

export const useOwnerActions = () =>
  useQuery({ queryKey: ["owner_actions"], refetchInterval: 60e3, queryFn: async () => {
    const { data, error } = await supabase.from("owner_actions").select("*").order("created_at", { ascending: false }).limit(60);
    if (error) throw new Error(error.message);
    return (data ?? []) as OwnerAction[];
  } });
const useHealth = () => useQuery({ queryKey: ["health"], queryFn: () => studio<{ issues: { level: "warn" | "error"; where: string; text: string; fix?: string }[] }>("health"), staleTime: 5 * 60e3, refetchInterval: 10 * 60e3, retry: false });
const IST = (iso: string) => new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export function useForYou() {
  const reels = useReels({ longform: true }), pubs = usePublications(), acts = useOwnerActions(), health = useHealth(), ws = useWorkStatus();
  const items = useMemo<Item[]>(() => {
    const out: Item[] = [];
    const now = Date.now(), byId = new Map((reels.data ?? []).map((r) => [r.id, r]));
    // 1. reels waiting for approval, by their next slot
    for (const r of reels.data ?? []) {
      if (r.stage !== "review") continue;
      const next = (pubs.data ?? []).filter((p) => p.reel_id === r.id && p.state === "scheduled" && p.scheduled_for).map((p) => p.scheduled_for!).sort()[0];
      const h = next ? (new Date(next).getTime() - now) / 36e5 : null;
      const lf = r.kind === "longform", car = r.kind === "carousel";
      out.push({ id: `review-${r.code}`, pri: h !== null && h < 72 ? 1 : next || lf ? 2 : 3, icon: Stamp, title: `${car ? "Swipe through" : "Watch"} and approve ${r.code}${lf ? " (full-length video)" : car ? " (carousel)" : ""}: ${r.title}`,   // gone as soon as you press Approve on the reel
        detail: next ? `Scheduled ${IST(next)}. It won't post until you approve it.` : lf ? "Approve it and it goes to every platform on the next free Sunday at 11:00 AM IST (no short that day)." : car ? "Approve it and Autopilot posts it on Instagram + Facebook on a day with no other carousel, at least 12 hours away from the reels on each platform." : "Not scheduled yet: approve it and Autopilot gives it a slot.", link: `/reels/${r.code}`, when: next });
    }
    // 1b. approved but not on the calendar yet (nothing scheduled or posted anywhere)
    for (const r of reels.data ?? []) {
      if (r.stage !== "approved" || !r.reviewed) continue;   // approved but unchecked = on hold: not an ask
      const mine = (pubs.data ?? []).filter((p) => p.reel_id === r.id && ["scheduled", "posting", "posted"].includes(p.state));
      if (!mine.length) out.push({ id: `slot-${r.code}`, pri: 2, icon: CalendarPlus, title: `Give ${r.code} a posting slot: ${r.title}`, detail: r.kind === "longform" ? "Approved. Use best slot on its page: the next free Sunday, 11:00 AM IST, every platform." : "Approved and ready. Pick a day on the Calendar (or let Autopilot fill it).", link: r.kind === "longform" ? `/reels/${r.code}` : "/timeline" });
    }
    // 2. posts that failed after every retry
    for (const p of pubs.data ?? []) if (p.state === "failed") {
      const r = byId.get(p.reel_id);
      out.push({ id: `fail-${p.id}`, pri: 1, icon: Send, title: `${p.platform} post failed${r ? `: ${r.code}` : ""}`, detail: p.last_error, link: r ? `/reels/${r.code}` : "/timeline" });
    }
    // 3. connection problems (same check as the banner)
    for (const i of health.data?.issues ?? []) out.push({ id: `health-${i.text}`, pri: i.level === "error" ? 1 : 3, icon: Plug, title: i.text, link: i.fix ?? "/settings" });
    // 4. Claude is waiting on a choice
    if (ws.data?.state === "waiting" && ws.data.task) out.push({ id: "waiting", pri: 1, icon: Hand, title: `Claude is waiting on you: ${ws.data.task}`, detail: ws.data.detail, link: ws.data.reel_code ? `/reels/${ws.data.reel_code}` : "/live" });
    // 5. low voice budget
    const vb = ws.data?.info?.voice_budget;
    if (vb?.limit && vb.limit - vb.used < 0.15 * vb.limit && !(acts.data ?? []).some((a) => !a.done_at && /elevenlabs/i.test(a.title)))
      out.push({ id: "budget", pri: 1, icon: Mic, title: `ElevenLabs almost used up: ${((vb.limit - vb.used) / 1000).toFixed(1)}k left`, detail: "Upgrade the plan or add a new key when Claude asks.", link: "/settings" });
    // 6. Claude's asks
    // approvals are never asks: the reel's own review item above appears and disappears with its stage (owner, Nov 28 2026)
    const gone = new Set((reels.data ?? []).filter((r) => r.stage === "published").map((r) => r.code));   // an ask about a reel that is already out is stale
    const reviewed = new Set((reels.data ?? []).filter((r) => ["approved", "published"].includes(r.stage)).map((r) => r.code));   // a "Review X" ask ends when X is approved
    const isReview = (a: OwnerAction) => /^review-/.test(a.key ?? "") || /^review\b/i.test(a.title);
    for (const a of acts.data ?? []) if (!a.done_at && !(a.reel_code && gone.has(a.reel_code)) && !(a.reel_code && reviewed.has(a.reel_code) && isReview(a)) && !/-(re)?approve$/.test(a.key ?? "") && !/^(re-?)?approve\b/i.test(a.title)) out.push({ id: `ask-${a.id}`, pri: (Math.min(3, Math.max(1, a.priority)) as 1 | 2 | 3), icon: Circle, title: a.title, detail: a.detail, link: a.link ?? (a.reel_code ? `/reels/${a.reel_code}` : null), when: a.due, action: a });
    return out.sort((a, b) => a.pri - b.pri || (a.when ?? "9").localeCompare(b.when ?? "9"));
  }, [reels.data, pubs.data, acts.data, health.data, ws.data]);
  return { items, loading: reels.isLoading || pubs.isLoading || acts.isLoading, error: reels.error || pubs.error || acts.error, done: (acts.data ?? []).filter((a) => a.done_at).slice(0, 8) };
}
