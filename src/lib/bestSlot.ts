// The best slot for ONE reel (owner, Dec 5 2026: "use best slot should get the best slot for that reel, calculated in real time").
// Day: the next 14 days, skipping days that already have a reel on YouTube/Instagram; the day that fits the reel best wins
// (weekday deity, festival: lib/occasions.ts fit), a part 2 goes the day after its part 1; equal days → the earliest.
// Time: each platform its own best hour that day (lib/bestTime.ts: research + audience + the channel's own results).
// Long-form (owner, Dec 5 2026): every platform, the next Sunday 11:00 IST with no short and no other long-form that week; no short on a long-form day.
import { bestHour, dayName, istDate, istParts, POST_DAYS, type Main, type ObsSet } from "./bestTime";
import { dowOf, fit } from "./occasions";
import type { Publication, Reel } from "./types";

export interface Slot { day: number; times: Partial<Record<Main, Date>>; why: string; longform: boolean }
const live = (p: Publication) => ["scheduled", "posting", "posted"].includes(p.state);
const dayOfPub = (p: Publication) => { const t = p.state === "posted" ? p.posted_at : p.scheduled_for; return t ? istParts(new Date(t)).day : null; };
const fmtH = (d: Date) => d.toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" });
const LABEL: Record<Main, string> = { youtube: "YouTube", instagram: "Instagram", facebook: "Facebook" };

export function bestSlotFor(r: Reel, platforms: Main[], reels: Reel[], pubs: Publication[], obs: ObsSet, now = new Date()): Slot | null {
  const kind = new Map(reels.map((x) => [x.id, x.kind]));
  const today = istParts(now).day;
  if (r.kind === "longform") {
    const lfDays = pubs.filter((p) => p.reel_id !== r.id && live(p) && kind.get(p.reel_id) === "longform").map(dayOfPub).filter((d): d is number => d !== null);
    const shortDays = new Set(pubs.filter((p) => p.reel_id !== r.id && live(p) && kind.get(p.reel_id) !== "longform" && (p.platform === "youtube" || p.platform === "instagram")).map(dayOfPub));
    const planned = r.post_on ? Math.floor(Date.parse(r.post_on + "T00:00:00Z") / 86400000) : null;   // its 1st/3rd-Sunday date (LONGFORM.md)
    if (planned !== null && planned >= today && !shortDays.has(planned) && !lfDays.some((x) => Math.abs(x - planned) < 7)) {
      const at = istDate(planned, 11), want = platforms.length ? platforms : (["youtube", "instagram", "facebook"] as Main[]);
      if (at.getTime() > now.getTime() + 30 * 60e3) return { day: planned, times: Object.fromEntries(want.map((p) => [p, at])), why: `${dayName(planned)}: its planned long-form Sunday (1st/3rd Sunday, 11:00, the day to itself)`, longform: true };
    }
    for (let d = today; d < today + 35; d++) {
      if (dowOf(d) !== 0) continue;
      const at = istDate(d, 11);
      if (at.getTime() < now.getTime() + 30 * 60e3 || lfDays.some((x) => Math.abs(x - d) < 7) || shortDays.has(d)) continue;
      const want = platforms.length ? platforms : (["youtube", "instagram", "facebook"] as Main[]);
      return { day: d, times: Object.fromEntries(want.map((p) => [p, at])), why: `${dayName(d)}: Sunday 11:00 is the long-form slot (one a week, the day to itself: no short that day)`, longform: true };
    }
    return null;
  }
  if (r.kind === "carousel") {   // own lane (owner, Dec 21 2026: one reel AND one carousel a day): Instagram + Facebook, never YouTube.
    // Owner, Dec 21 2026: "minimum 12 hr of gap": each platform's carousel at least 12 h from every reel on THAT platform, at the time
    // farthest from them (07:00-23:30 IST, 30-min steps); a day with no such time is skipped.
    const GAP = 12 * 3600e3;
    const carDays = new Set(pubs.filter((p) => p.reel_id !== r.id && live(p) && kind.get(p.reel_id) === "carousel" && p.platform === "instagram").map(dayOfPub));
    const lfDays = new Set(pubs.filter((p) => live(p) && kind.get(p.reel_id) === "longform").map(dayOfPub));
    const want = (platforms.length ? platforms : (["instagram", "facebook"] as Main[])).filter((p) => p !== "youtube");
    const reelTimes = (pl: Main) => pubs.filter((p) => p.platform === pl && live(p) && kind.get(p.reel_id) !== "carousel" && (p.state === "posted" ? p.posted_at : p.scheduled_for))
      .map((p) => new Date((p.state === "posted" ? p.posted_at : p.scheduled_for) as string).getTime());
    const timeOn = (pl: Main, d: number) => { let at: Date | null = null, best = -Infinity; const rt = reelTimes(pl);
      for (let m = 7 * 60; m <= 23 * 60 + 30; m += 30) { const t = istDate(d, m / 60);
        if (t.getTime() < now.getTime() + 30 * 60e3 || rt.some((x) => Math.abs(x - t.getTime()) < GAP)) continue;
        const score = Math.min(18 * 3600e3, ...rt.map((x) => Math.abs(x - t.getTime()))) - Math.abs(m - 600) * 1e3;
        if (score > best) { best = score; at = t; } }
      return at; };
    for (let d = today; d < today + 21; d++) {
      if (carDays.has(d) || lfDays.has(d)) continue;
      const times: Partial<Record<Main, Date>> = {}; let ok = true;
      for (const p of want) { const t = timeOn(p, d); if (!t) { ok = false; break; } times[p] = t; }
      if (!ok) continue;
      return { day: d, times, why: `${dayName(d)}: the next day with no carousel · ${want.map((p) => `${LABEL[p]} ${fmtH(times[p]!)}`).join(", ")}, each at least 12 h from that platform's reels`, longform: false };
    }
    return null;
  }
  // days that already have a reel on YouTube/Instagram, or a long-form video (its day has no short); Facebook catch-up posts don't count
  const taken = new Map<number, string>();
  for (const p of pubs) {
    if (kind.get(p.reel_id) === "carousel") continue;   // carousels never take a reel's day
    if (p.reel_id === r.id || !live(p) || (p.platform !== "youtube" && p.platform !== "instagram" && kind.get(p.reel_id) !== "longform")) continue;
    const d = dayOfPub(p); if (d !== null && !taken.has(d)) taken.set(d, reels.find((x) => x.id === p.reel_id)?.code ?? "another reel");
  }
  // a long-form video in production keeps its planned Sunday free
  for (const x of reels) if (x.kind === "longform" && x.post_on && !["idea", "researching", "published", "dropped"].includes(x.stage) && !pubs.some((p) => p.reel_id === x.id && live(p))) {
    const d = Math.floor(Date.parse(x.post_on + "T00:00:00Z") / 86400000); if (!taken.has(d)) taken.set(d, `${x.code} (long-form)`); }
  const want = platforms.length ? platforms : (["youtube", "instagram", "facebook"] as Main[]);
  const timesOn = (d: number) => { const t: Partial<Record<Main, Date>> = {}; for (const p of want) { const h = bestHour(p, d, obs, now, 7, 22.5); if (h === null) return null; t[p] = istDate(d, h); } return t; };
  // a part 2 goes the day after its part 1
  if (r.follows) {
    const parent = reels.find((x) => x.code === r.follows);
    const pd = parent ? pubs.filter((p) => p.reel_id === parent.id && live(p) && (p.platform === "youtube" || p.platform === "instagram")).map(dayOfPub).filter((d): d is number => d !== null).sort((a, b) => a - b)[0] : undefined;
    if (pd !== undefined && pd + 1 >= today && !taken.has(pd + 1)) { const t = timesOn(pd + 1); if (t) return { day: pd + 1, times: t, why: `${dayName(pd + 1)}: the day after part 1 (${r.follows})${times(t)}`, longform: false }; }
  }
  let best: { d: number; s: number; why: string[]; t: Partial<Record<Main, Date>> } | null = null;
  for (let d = today; d < today + 14; d++) {
    if (!POST_DAYS.includes(dowOf(d)) || taken.has(d)) continue;
    const t = timesOn(d); if (!t) continue;
    const f = fit(r, d), s = f.s - 0.05 * (d - today);
    if (!best || s > best.s) best = { d, s, why: f.why, t };
  }
  if (!best) return null;
  const skipped = [...taken.entries()].filter(([d]) => d >= today && d < best!.d).map(([, c]) => c);
  const reason = best.why.length ? best.why.join("; ") : `the first free day${skipped.length ? ` (earlier days have ${[...new Set(skipped)].join(", ")})` : ""}, no special fit`;
  return { day: best.d, times: best.t, why: `${dayName(best.d)}: ${reason}${times(best.t)}`, longform: false };
}
const times = (t: Partial<Record<Main, Date>>) => " · " + (Object.entries(t) as [Main, Date][]).map(([p, d]) => `${LABEL[p]} ${fmtH(d)}`).join(", ") + ": when your audience is most active";
