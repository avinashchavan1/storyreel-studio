// Weekly storage cleanup (owner, Dec 11 2026: "a clean up job that runs every week and deletes posts data that have been published,
// so we have advance preparing for storage"). Runs from pg_cron (job?cron=cleanup), after the Saturday database backup.
// For every reel that is PUBLISHED, has nothing left to post (every publication posted or skipped) and whose last post is at
// least GRACE_DAYS old, it deletes the big files on the private Hugging Face masters dataset: master_instagram, master_youtube and the
// full-length backup masters (the files table rows go too). Kept: previews, covers, captions, citations (Supabase storage, small) and
// the audio packs (small; the reel can still be rebuilt). Then it permanently deletes the old versions Hugging Face keeps billing
// (large-file objects no current file points to), which is what actually frees the space. `dry=1` only reports the plan.
// A Facebook catch-up of a cleaned reel is no longer possible (its master is gone); plan those before the grace period ends.
import { admin, getIntegration, HF_REPO } from "./util.ts";

const GRACE_DAYS = 3;
const KINDS = ["master_instagram", "master_youtube", "backup"];
const FINISHED = ["posted", "skipped"];   // any other state (todo, scheduled, posting, failed) = still to post: keep the masters
const API = "https://huggingface.co/api/datasets/";

async function pages(url: string, token: string) {
  const out: Record<string, unknown>[] = [];
  let next: string | null = url;
  while (next) {
    const r: Response = await fetch(next, { headers: { Authorization: `Bearer ${token}` } });
    if (!r.ok) throw new Error(`${next.split("?")[0]}: HTTP ${r.status} ${(await r.text()).slice(0, 200)}`);
    out.push(...(await r.json()));
    next = /<([^>]+)>;\s*rel="next"/.exec(r.headers.get("link") ?? "")?.[1] ?? null;
  }
  return out;
}

export async function cleanupPublished(dry = false) {
  const hf = await getIntegration("huggingface");
  if (!hf?.token || !HF_REPO) return { skipped: "no Hugging Face token or HF_MASTERS_REPO" };
  const tok = hf.token as string;

  // 1. reels whose posting is finished
  const { data: reels } = await admin.from("reels").select("id,code").eq("stage", "published");
  const ids = (reels ?? []).map((r) => r.id);
  const { data: pubs } = ids.length ? await admin.from("publications").select("reel_id,state,posted_at").in("reel_id", ids) : { data: [] };
  const cutoff = Date.now() - GRACE_DAYS * 864e5, done = new Map<string, string>();
  for (const r of reels ?? []) {
    const ps = (pubs ?? []).filter((p) => p.reel_id === r.id);
    const last = Math.max(0, ...ps.filter((p) => p.posted_at).map((p) => Date.parse(p.posted_at)));
    if (ps.some((p) => !FINISHED.includes(p.state)) || !last || last > cutoff) continue;
    done.set(r.id, r.code);
  }

  // 2. their big files that are still on the masters dataset
  const { data: files } = done.size ? await admin.from("files").select("id,reel_id,kind,path,bytes,url").in("reel_id", [...done.keys()]).in("kind", KINDS) : { data: [] };
  const tree = await pages(`${API}${HF_REPO}/tree/main?recursive=true&limit=1000`, tok);
  const onHub = new Set(tree.filter((t) => t.type === "file").map((t) => t.path as string));
  const mine = (files ?? []).filter((f) => String(f.url ?? "").includes(`/datasets/${HF_REPO}/`));
  const del = mine.filter((f) => onHub.has(f.path));
  const plan = { reels: [...new Set(mine.map((f) => done.get(f.reel_id)))], files: del.length, gb: +(del.reduce((a, f) => a + (f.bytes ?? 0), 0) / 1e9).toFixed(2) };
  if (dry) return { dry: true, grace_days: GRACE_DAYS, ...plan, paths: del.map((f) => f.path) };

  let deleted = 0, commit: unknown = null;
  if (del.length) {
    const nd = [{ key: "header", value: { summary: `weekly cleanup: masters of ${plan.reels.length} published reels`, description: plan.reels.join(", ") } },
      ...del.map((f) => ({ key: "deletedFile", value: { path: f.path } }))].map((l) => JSON.stringify(l)).join("\n");
    const r = await fetch(`${API}${HF_REPO}/commit/main`, { method: "POST", headers: { Authorization: `Bearer ${tok}`, "Content-Type": "application/x-ndjson" }, body: nd });
    commit = r.ok ? "ok" : `HTTP ${r.status} ${(await r.text()).slice(0, 200)}`;
    if (r.ok) { await admin.from("files").delete().in("id", del.map((f) => f.id)); deleted = del.length; }
  }
  // rows whose file was already gone from the hub (removed by hand): drop them too, they point nowhere
  const stale = mine.filter((f) => !onHub.has(f.path));
  if (stale.length) await admin.from("files").delete().in("id", stale.map((f) => f.id));

  // 3. free the space: delete large-file objects no current file points to (only when main is the repo's only ref)
  let purged = 0, purgedGb = 0, purge: unknown = "skipped";
  const refs = await (await fetch(`${API}${HF_REPO}/refs?include_prs=1`, { headers: { Authorization: `Bearer ${tok}` } })).json();
  const onlyMain = (refs.branches ?? []).length === 1 && refs.branches[0].name === "main" && !(refs.tags ?? []).length && !(refs.pullRequests ?? []).length;
  if (onlyMain) {
    const now = await pages(`${API}${HF_REPO}/tree/main?recursive=true&limit=1000`, tok);
    const inUse = new Set(now.map((t) => (t.lfs as { oid?: string } | undefined)?.oid).filter(Boolean));
    const orphan = (await pages(`${API}${HF_REPO}/lfs-files?limit=1000`, tok)).filter((x) => !inUse.has(x.fileOid as string));
    for (let i = 0; i < orphan.length; i += 1000) {
      const part = orphan.slice(i, i + 1000);
      const r = await fetch(`${API}${HF_REPO}/lfs-files/batch`, { method: "POST", headers: { Authorization: `Bearer ${tok}`, "Content-Type": "application/json" },
        body: JSON.stringify({ deletions: { sha: part.map((x) => x.fileOid), rewriteHistory: false } }) });
      if (!r.ok) { purge = `HTTP ${r.status} ${(await r.text()).slice(0, 200)}`; break; }
      purged += part.length; purgedGb += part.reduce((a, x) => a + (x.size as number), 0) / 1e9; purge = "ok";
    }
    if (!orphan.length) purge = "nothing to purge";
  }
  const out = { ...plan, deleted, stale_rows: stale.length, commit, purge, purged, purged_gb: +purgedGb.toFixed(2) };
  await admin.from("activity").insert({ actor: "cleanup", action: commit && commit !== "ok" ? "weekly storage cleanup FAILED" : `weekly storage cleanup: ${deleted} files of ${plan.reels.length} published reels, ${out.purged_gb} GB freed`, detail: out });
  return out;
}
