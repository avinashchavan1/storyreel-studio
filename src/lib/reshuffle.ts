// Full re-shuffle of the posting schedule (owner, Dec 6 2026: "clear all the schedule and re-consider all the reels, assign the
// correct days and time slots; deterministic and heuristic based, not random"; answers: approved reels only, keep the Facebook
// catch-ups of posted reels, each platform its own best hour, keep the test hours).
// Pure: the same reels, posts and results always give the same plan. The app shows it and asks before anything changes.
//   1. Which reels: approved (and checked), not long-form, not posted anywhere yet.
//   2. Cleared: their scheduled posts, except one due within the hour (that reel keeps its day and times).
//      Kept as they are: anything of a reel already posted (e.g. Facebook catch-ups), long-form posts, posts due within the hour.
//   3. Days: lib/bestTime planDays, one reel a day: festival + weekday-deity fit (calendar.json), ★★★ reels on weekends, a part 2 the
//      day after its part 1, A/B-test reels back to back, plan order as the tie-break; days with a kept post are skipped.
//   4. Times: each platform its own best half-hour that day (research + audience + our own results); every 5th post per platform
//      (every 8th once confidence is high) goes to the deterministic test hour, as Auto-fill does.
import { bestHour, explain, istDate, istParts, isTestTurn, planDays, testHour, type Main, type ObsSet, type TestQueue } from "./bestTime";
import { inReelLane, type Publication, type Reel } from "./types";

export interface PlannedPost { platform: Main; at: Date; hour: number; best: number; test: boolean }
export interface PlannedReel { reel: Reel; day: number; why: string[]; posts: PlannedPost[]; locked: boolean }
export interface Reshuffle { plan: PlannedReel[]; clear: Publication[]; kept: { code: string; reason: string }[]; skipped: { code: string; reason: string }[] }

const LIVE = ["scheduled", "posting", "posted"];
const dayOf = (p: Publication) => { const t = p.state === "posted" ? p.posted_at : p.scheduled_for; return t ? istParts(new Date(t)).day : null; };

export function reshufflePlan(reels: Reel[], pubs: Publication[], obs: ObsSet, tests: TestQueue[], on: Record<Main, boolean>, now = new Date()): Reshuffle {
  const byId = new Map(reels.map((r) => [r.id, r]));
  const mine = (r: Reel) => pubs.filter((p) => p.reel_id === r.id);
  const soon = now.getTime() + 60 * 60e3;
  const kept: Reshuffle["kept"] = [], skipped: Reshuffle["skipped"] = [];

  // 1. the reels to place
  const cands = reels.filter((r) => inReelLane(r) && r.stage === "approved" && !mine(r).some((p) => p.state === "posted" || p.state === "posting"))
    .sort((a, b) => (a.plan_no ?? 9999) - (b.plan_no ?? 9999) || a.code.localeCompare(b.code));
  for (const r of reels) if (inReelLane(r) && r.stage === "review") skipped.push({ code: r.code, reason: "waiting for your review" });
  const place: Reel[] = [];
  for (const r of cands) { if (r.reviewed) place.push(r); else skipped.push({ code: r.code, reason: "approved but its citations aren't checked" }); }

  // 2. what is cleared and what stays
  const locked = new Map<string, Date>(), clear: Publication[] = [];
  for (const r of place) {
    const sch = mine(r).filter((p) => p.state === "scheduled" && p.scheduled_for);
    const due = sch.filter((p) => Date.parse(p.scheduled_for!) < soon).map((p) => new Date(p.scheduled_for!)).sort((a, b) => +a - +b)[0];
    if (due) { locked.set(r.id, due); kept.push({ code: r.code, reason: "posts within the hour: keeps its slot" }); }
    else clear.push(...sch);
  }
  const cleared = new Set(clear.map((p) => p.id));
  const after = pubs.filter((p) => !cleared.has(p.id));
  for (const p of after) {
    const r = byId.get(p.reel_id); if (!r || p.state !== "scheduled" || place.includes(r)) continue;
    const why = r.kind === "longform" ? "long-form: keeps its Sunday" : r.kind === "carousel" ? "carousel: its own lane, not re-shuffled" : pubs.some((q) => q.reel_id === r.id && q.state === "posted") ? "already posted elsewhere" : "not approved: left as it is";
    kept.push({ code: r.code, reason: `${p.platform}, ${why}` });
  }

  // days that already have a post and take no new reel: a short posted/scheduled on YouTube or Instagram, any long-form post,
  // and the planned Sunday of a long-form video in production (Facebook catch-ups don't take a day)
  const blocked = new Set<number>();
  for (const p of after) {
    const r = byId.get(p.reel_id); if (!r || !LIVE.includes(p.state) || locked.has(r.id) || r.kind === "carousel") continue;   // a carousel never takes the reel's day
    if (r.kind === "longform" || p.platform === "youtube" || p.platform === "instagram") { const d = dayOf(p); if (d !== null) blocked.add(d); }
  }
  for (const x of reels) if (x.kind === "longform" && x.post_on && !["idea", "researching", "published", "dropped"].includes(x.stage) && !pubs.some((p) => p.reel_id === x.id && LIVE.includes(p.state)))
    blocked.add(Math.floor(Date.parse(x.post_on + "T00:00:00Z") / 86400000));

  // 3. days: today only if its best evening slot is still ahead
  const today = istParts(now).day, firstDay = bestHour("instagram", today, obs, now) !== null ? today : today + 1;
  const slots = planDays(place, firstDay, (r) => locked.get(r.id) ?? null, tests, blocked);

  // 4. times, each platform its own; test turns counted on the posts that remain plus the ones planned so far
  const added: Partial<Record<Main, number>> = {}, plan: PlannedReel[] = [];
  for (const s of slots) {
    if (s.fixed) { plan.push({ reel: s.reel, day: s.day, why: ["Posts within the hour: kept as scheduled"], posts: [], locked: true }); continue; }
    const posts: PlannedPost[] = [];
    for (const k of ["instagram", "youtube", "facebook"] as Main[]) {
      if (!on[k]) continue;
      const best = bestHour(k, s.day, obs, now); if (best === null) continue;
      const th = isTestTurn(k, after, obs, added[k] ?? 0) ? testHour(k, s.day, obs, now) : null, h = th ?? best;
      added[k] = (added[k] ?? 0) + 1;
      posts.push({ platform: k, at: istDate(s.day, h), hour: h, best, test: th !== null });
    }
    plan.push({ reel: s.reel, day: s.day, why: s.why, posts, locked: false });
  }
  return { plan, clear, kept, skipped };
}

// the options a re-shuffled post carries (same shape as Auto-fill's, so the Stats page can read why it got that time)
export function slotOptions(k: Main, day: number, p: PlannedPost, obs: ObsSet) {
  const e = explain(k, day, p.hour, obs);
  return { privacy: "public", auto: "reshuffle", slot: { kind: p.test ? "test" : "best", hour_ist: p.hour, best_hour_ist: p.best, research: +e.research.toFixed(3), audience: e.audience === null ? null : +e.audience.toFixed(3), results: +e.results.toFixed(3), weights: { audience: +e.wA.toFixed(2), results: +e.wL.toFixed(2) }, posts: e.posts, at: new Date().toISOString() } };
}
