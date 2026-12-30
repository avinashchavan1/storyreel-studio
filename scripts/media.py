#!/usr/bin/env python3
"""Upload a reel file and record it in the studio database.
   python3 scripts/media.py <reel_code> <kind> <local_file> [spec]
   kind: preview | poster | final | citations | caption | audio | master_instagram | master_youtube | ...
   A preview over ~10 MB (channel.json infra.preview_max_mb) is re-encoded to about that size first; the 3-day cleanup deletes it once the reel is posted.
   Files <= 50 MB go to Supabase Storage (bucket reel-media); bigger masters go to GitHub Releases (scripts/release.py)."""
import hashlib, json, mimetypes, os, sys, urllib.request, urllib.parse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from channel import C, SID, SUPA, STUDIO, SER, REELS, HF_MASTERS, HANDLES
from channel import refuse_if_published
BASE = SUPA; H = {"apikey": os.environ.get("SUPABASE_SECRET", "proxy-injected")}
code, kind, path = sys.argv[1], sys.argv[2], sys.argv[3]; spec = sys.argv[4] if len(sys.argv) > 4 else None
refuse_if_published(code, f"{kind} re-upload")   # published reels are frozen (owner, 10 Dec 2026)
PREVIEW_MB = float(C.get("infra", {}).get("preview_max_mb", 10))   # Supabase's free plan holds 1 GB for everything (Dec 30 2026: old previews had filled it)
def small_preview(src, mb=PREVIEW_MB):
    """The review copy: 720p at the film's own frame rate, two passes so it lands at about `mb` MB. The masters keep full quality."""
    import subprocess, tempfile
    probe = lambda *a: subprocess.check_output(["ffprobe", "-v", "error", *a, "-of", "csv=p=0", src], text=True).strip()
    dur = float(probe("-show_entries", "format=duration")); w, h = map(int, probe("-select_streams", "v:0", "-show_entries", "stream=width,height").split(",")[:2])
    vk = max(700, int(mb * 8000 * .97 / dur) - 96)   # kbit/s; a long video keeps at least 700 so it stays watchable (then it is a little over)
    short = min(720, w, h) // 2 * 2; scale = f"scale={short}:-2:flags=lanczos" if w <= h else f"scale=-2:{short}:flags=lanczos"
    web = (src[:-4] if not src.endswith("_web.mp4") else src[:-8]) + "_web.mp4"; part = web + ".part.mp4"   # written under a temp name: a killed/parallel run never leaves a half file
    with tempfile.TemporaryDirectory() as tmp:
        for n in (1, 2):
            subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", src, "-vf", scale, "-c:v", "libx264", "-preset", "slow", "-b:v", f"{vk}k", "-pix_fmt", "yuv420p", "-pass", str(n), "-passlogfile", os.path.join(tmp, "x264"),
                            *(["-an", "-f", "null", os.devnull] if n == 1 else ["-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", part])], check=True)
    os.replace(part, web); return web
if kind == "preview" and os.path.getsize(path) > PREVIEW_MB * 1.1e6:
    was = os.path.getsize(path); path = small_preview(path); print(f"preview {was / 1e6:.1f} MB -> {os.path.getsize(path) / 1e6:.1f} MB: uploading", path)
if kind == "preview":   # owner (Dec 18 2026, P03 "no voice in the starting"): the review copy was corrupt; decode it fully before it goes to the app
    import subprocess; _e = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-f", "null", "-"], capture_output=True, text=True).stderr.strip()
    _a = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "a", "-show_entries", "stream=codec_name", "-of", "csv=p=0", path], capture_output=True, text=True).stdout.strip()
    if _e or not _a: sys.exit(f"{code}: preview {path} is damaged ({'no audio stream' if not _a else _e.splitlines()[0]}): NOT uploaded; re-encode it from the master")
size = os.path.getsize(path); sha = hashlib.sha256(open(path, "rb").read()).hexdigest()
if size > 50 * 1024 * 1024: sys.exit("over 50 MB: use scripts/release.py for masters")
ctype = mimetypes.guess_type(path)[0] or "application/octet-stream"; key = f"{SID}/{code}/{os.path.basename(path)}"
rq = urllib.request.Request(f"{BASE}/storage/v1/object/reel-media/{key}", open(path, "rb").read(), {**H, "Content-Type": ctype, "x-upsert": "true"}, method="POST")
print(urllib.request.urlopen(rq, timeout=600).read().decode()[:120])
def rest(method, q, body=None, prefer="return=representation"):
    r = urllib.request.Request(f"{BASE}/rest/v1/{q}", json.dumps(body).encode() if body is not None else None, {**H, "Content-Type": "application/json", "Prefer": prefer}, method=method)
    b = urllib.request.urlopen(r, timeout=60).read(); return json.loads(b) if b else None
reel = rest("GET", f"reels?select=id,stage&series_id=eq.{SID}&code=eq.{code}")[0]
prev = rest("GET", f"files?select=sha256&reel_id=eq.{reel['id']}&kind=eq.{kind}&store=eq.supabase&path=eq.{urllib.parse.quote(key)}") or []
same = rest("GET", f"files?select=sha256&reel_id=eq.{reel['id']}&kind=eq.{kind}&sha256=eq.{sha}") or []   # this exact file was already there (any name)
# owner's rule: an APPROVED reel whose video/cover changes goes back to REVIEW (it must be re-approved before posting).
# Compare against ANY earlier file of this kind for the reel, not only one with the same name (11 Dec 2026: a renamed preview slipped through).
if kind in ("preview", "final", "poster", "thumbnail") and reel.get("stage") == "approved" and not same:
    rest("PATCH", f"reels?id=eq.{reel['id']}", {"stage": "review", "reviewed": False, "reviewed_at": None}, "return=minimal")
    rest("POST", "activity", [{"actor": "claude", "action": "back_to_review", "detail": {"reel": code, "why": f"new {kind} uploaded after approval"}}], "return=minimal")
    print(f"{code}: was approved; the {kind} changed, so it is back in REVIEW")
# owner (Dec 18 2026: "why did you tell me to review" when the reel was not in For you, again): uploading a PREVIEW is the hand-off,
# so the reel goes to REVIEW here, in code, never as a separate step that can be forgotten; then it is read back and checked.
_ORDER = ["idea", "researching", "scripted", "voiced", "rendered", "review", "approved", "published"]
if kind == "preview" and reel.get("stage") in _ORDER and _ORDER.index(reel["stage"]) < _ORDER.index("review"):
    rest("PATCH", f"reels?id=eq.{reel['id']}", {"stage": "review", "reviewed": False, "reviewed_at": None}, "return=minimal")
    _now = rest("GET", f"reels?select=stage&id=eq.{reel['id']}")[0]["stage"]
    if _now != "review": sys.exit(f"{code}: preview uploaded but the stage is still {_now}: it will NOT show in For you")
    print(f"{code}: in REVIEW (shows in For you)")
rest("DELETE", f"files?reel_id=eq.{reel['id']}&kind=eq.{kind}&store=eq.supabase&path=eq.{urllib.parse.quote(key)}", prefer="return=minimal")
rest("POST", "files", [{"reel_id": reel["id"], "series_id": SID, "kind": kind, "store": "supabase", "path": key, "bytes": size, "spec": spec, "sha256": sha}], "return=minimal")
# one preview / cover / poster per reel (owner, Dec 6 2026: old AI-video previews stayed beside the new ones): drop the older rows and their files
if kind in ("preview", "thumbnail", "poster"):
    for o in rest("GET", f"files?select=id,path,store&reel_id=eq.{reel['id']}&kind=eq.{kind}") or []:
        if o["path"] == key: continue
        if o.get("store") == "supabase":
            try: urllib.request.urlopen(urllib.request.Request(f"{BASE}/storage/v1/object/reel-media", json.dumps({"prefixes": [o["path"]]}).encode(), {**H, "Content-Type": "application/json"}, method="DELETE"), timeout=60)
            except Exception as e: print("old file not removed from Storage:", o["path"], e)
        rest("DELETE", f"files?id=eq.{o['id']}", prefer="return=minimal"); print("removed older", kind, o["path"])
print("recorded", code, kind, key, f"{size / 1e6:.1f} MB")
