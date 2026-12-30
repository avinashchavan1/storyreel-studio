// Storage cleanup, every 3 days (owner, Dec 23 2026; it was weekly before. First asked Dec 11 2026: "a clean up job that runs every week and deletes posts data that have been published,
// so we have advance preparing for storage"). Runs from pg_cron (job?cron=cleanup).
// For every reel that is PUBLISHED, has nothing left to post (every publication posted or skipped) and whose last post is at
// least GRACE_DAYS old, it deletes the big files on the private Hugging Face masters dataset: master_instagram, master_youtube and the
// full-length backup masters (the files table rows go too). The same reels' preview videos leave Supabase storage as well (Dec 30 2026: the
// free plan's 1 GB had filled up with them); the app then links to the live posts. Kept: covers, captions, citations (Supabase storage,
// small) and the audio packs (small; the reel can still be rebuilt). Then it permanently deletes the old versions Hugging Face keeps billing
// (large-file objects no current file points to), which is what actually frees the space. `dry=1` only reports the plan.
// A finished reel's videos that have no files row (left behind by an old upload) go too; dropped reels' videos are kept (never posted).
// A Facebook catch-up of a cleaned reel is no longer possible (its master is gone); plan those before the grace period ends.
import { admin, getIntegration, HF_REPO } from "./util.ts";

const GRACE_DAYS = 1;
const KINDS = ["master_instagram", "master_youtube", "backup"];
const FINISHED = ["posted", "skipped"];   // any other state (todo, scheduled, posting, failed) = still to post: keep the masters
const API = "https://huggingface.co/api/datasets/";
const BUCKET = "reel-media";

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

type Finished = { id: string; code: string; series_id: string };

/** Preview videos (.mp4) of finished reels in Supabase storage: everything in the reel's own folder, old versions without a files row too. */
export async function cleanupPreviews(done: Finished[], dry = false) {
  const videos: { path: string; bytes: number }[] = [];
  for (let i = 0; i < done.length; i += 10) {
    const lists = await Promise.all(done.slice(i, i + 10).map(async (r) => {
      const dir = `${r.series_id}/${r.code}`;
      const { data, error } = await admin.storage.from(BUCKET).list(dir, { limit: 1000 });
      if (error) throw new Error(`storage list ${dir}: ${error.message}`);
      return (data ?? []).filter((o) => o.id && o.name.toLowerCase().endsWith(".mp4")).map((o) => ({ path: `${dir}/${o.name}`, bytes: Number(o.metadata?.size ?? 0) }));
    }));
    videos.push(...lists.flat());
  }
  // files rows of these reels' stored videos (rows whose video is already gone included: they point nowhere)
  const ids = done.map((r) => r.id);
  const { data: rows, error } = ids.length ? await admin.from("files").select("id,path").in("reel_id", ids).eq("store", "supabase").ilike("path", "%.mp4") : { data: [], error: null };
  if (error) throw new Error(`files lookup: ${error.message}`);
  // a video some other reel's row still uses stays
  const { data: users, error: usedErr } = videos.length ? await admin.from("files").select("path,reel_id").eq("store", "supabase").in("path", videos.map((v) => v.path)) : { data: [], error: null };
  if (usedErr) throw new Error(`files lookup: ${usedErr.message}`);
  const mine = new Set(ids), shared = new Set((users ?? []).filter((f) => !mine.has(f.reel_id)).map((f) => f.path));
  const del = videos.filter((v) => !shared.has(v.path));
  const plan = { files: del.length, mb: Math.round(del.reduce((a, v) => a + v.bytes, 0) / 1e6), rows: (rows ?? []).length };
  if (dry) return { ...plan, paths: del.map((v) => v.path) };

  for (let i = 0; i < del.length; i += 100) {
    const { error: e } = await admin.storage.from(BUCKET).remove(del.slice(i, i + 100).map((v) => v.path));
    if (e) throw new Error(`storage delete: ${e.message}`);   // the rows stay, so the next run tries again
  }
  if (rows?.length) {
    const { error: e } = await admin.from("files").delete().in("id", rows.map((f) => f.id));
    if (e) throw new Error(`files rows: ${e.message}`);
  }
  return plan;
}

export async function cleanupPublished(dry = false) {
  // 1. reels whose posting is finished
  const { data: reels, error: reelsErr } = await admin.from("reels").select("id,code,series_id").eq("stage", "published");
  if (reelsErr) throw new Error(`reels: ${reelsErr.message}`);
  const ids = (reels ?? []).map((r) => r.id);
  const { data: pubs, error: pubsErr } = ids.length ? await admin.from("publications").select("reel_id,state,posted_at").in("reel_id", ids) : { data: [], error: null };
  if (pubsErr) throw new Error(`publications: ${pubsErr.message}`);   // never guess that a reel is finished
  const cutoff = Date.now() - GRACE_DAYS * 864e5, done = new Map<string, string>();
  for (const r of reels ?? []) {
    const ps = (pubs ?? []).filter((p) => p.reel_id === r.id);
    const last = Math.max(0, ...ps.filter((p) => p.posted_at).map((p) => Date.parse(p.posted_at)));
    if (ps.some((p) => !FINISHED.includes(p.state)) || !last || last > cutoff) continue;
    done.set(r.id, r.code);
  }

  // 1b. their preview videos in Supabase storage. On its own: a problem here never stops the Hugging Face part, and the other way round
  let previews: Record<string, unknown>;
  try { previews = await cleanupPreviews((reels ?? []).filter((r) => done.has(r.id)) as Finished[], dry); }
  catch (e) { previews = { error: String((e as Error).message ?? e).slice(0, 300) }; }
  if (!dry && (previews.error || previews.files)) await admin.from("activity").insert({ actor: "cleanup",
    action: previews.error ? "preview cleanup FAILED" : `preview cleanup: ${previews.files} videos of posted reels, ${previews.mb} MB freed`, detail: previews });

  const hf = await getIntegration("huggingface");
  if (!hf?.token || !HF_REPO) return { previews, skipped: "no Hugging Face token or HF_MASTERS_REPO" };
  const tok = hf.token as string;

  // 2. their big files that are still on the masters dataset
  const { data: files } = done.size ? await admin.from("files").select("id,reel_id,kind,path,bytes,url").in("reel_id", [...done.keys()]).in("kind", KINDS) : { data: [] };
  const tree = await pages(`${API}${HF_REPO}/tree/main?recursive=true&limit=1000`, tok);
  const onHub = new Set(tree.filter((t) => t.type === "file").map((t) => t.path as string));
  const mine = (files ?? []).filter((f) => String(f.url ?? "").includes(`/datasets/${HF_REPO}/`));
  const del = mine.filter((f) => onHub.has(f.path));
  // videos of those reels that no files row knows about: .../<CODE>/<CODE>_*.mp4 (a path any row still uses is never a leftover)
  const codes = new Set(done.values());
  const codeOf = (p: string) => { const [dir, name] = p.split("/").slice(-2); return name?.startsWith(`${dir}_`) && name.endsWith(".mp4") && codes.has(dir) ? dir : null; };
  const maybe = tree.filter((t) => t.type === "file" && codeOf(t.path as string));
  const { data: known, error: knownErr } = maybe.length ? await admin.from("files").select("path").in("path", maybe.map((t) => t.path as string)) : { data: [], error: null };
  if (knownErr) throw new Error(`files lookup: ${knownErr.message}`);   // never guess what is a leftover
  const used = new Set((known ?? []).map((f) => f.path));
  const left = maybe.filter((t) => !used.has(t.path as string)).map((t) => ({ path: t.path as string, bytes: t.size as number }));
  const gone = [...del.map((f) => ({ path: f.path as string, bytes: (f.bytes ?? 0) as number })), ...left];
  const plan = { reels: [...new Set([...mine.map((f) => done.get(f.reel_id)), ...left.map((f) => codeOf(f.path))])], files: gone.length, leftovers: left.length,
    gb: +(gone.reduce((a, f) => a + f.bytes, 0) / 1e9).toFixed(2) };
  if (dry) return { dry: true, grace_days: GRACE_DAYS, previews, ...plan, paths: gone.map((f) => f.path) };

  let deleted = 0, commit: unknown = null;
  if (gone.length) {
    const nd = [{ key: "header", value: { summary: `storage cleanup: masters of ${plan.reels.length} published reels`, description: plan.reels.join(", ") } },
      ...gone.map((f) => ({ key: "deletedFile", value: { path: f.path } }))].map((l) => JSON.stringify(l)).join("\n");
    const r = await fetch(`${API}${HF_REPO}/commit/main`, { method: "POST", headers: { Authorization: `Bearer ${tok}`, "Content-Type": "application/x-ndjson" }, body: nd });
    commit = r.ok ? "ok" : `HTTP ${r.status} ${(await r.text()).slice(0, 200)}`;
    if (r.ok) { if (del.length) await admin.from("files").delete().in("id", del.map((f) => f.id)); deleted = gone.length; }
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
  const out = { ...plan, previews, deleted, stale_rows: stale.length, commit, purge, purged, purged_gb: +purgedGb.toFixed(2) };
  await admin.from("activity").insert({ actor: "cleanup", action: commit && commit !== "ok" ? "storage cleanup FAILED" : `storage cleanup: ${deleted} files of ${plan.reels.length} published reels, ${out.purged_gb} GB freed`, detail: out });
  return out;
}
