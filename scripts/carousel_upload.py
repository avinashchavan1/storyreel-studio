#!/usr/bin/env python3
"""Put a carousel post in the studio app (owner, Dec 21 2026): python3 scripts/carousel_upload.py C01 [C02 ...]
   Builds the slides if needed (studio/engine/py/carousel.py), then for each carousel:
   - the reels row (kind 'carousel', code C01..., globally unique), captions for Instagram + Facebook, first comment, hashtags;
   - the citation list: the claims of the reel it was made from (the same story, the same verses);
   - every slide as a file of kind 'carousel_slide' (Storage reel-media/<series>/<ID>/<ID>_slide_NN.jpg) + slide 1 as its cover ('thumbnail');
   - stage REVIEW, so it shows in For you. A published carousel is frozen (refused).
Posting: Instagram CAROUSEL + Facebook multi-photo (scripts/publish_job.py); the autopilot gives carousels their own lane (at least 12 h from that platform's reels)."""
import hashlib, json, os, subprocess, sys, urllib.parse, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from channel import STUDIO, SUPA, series_of   # noqa: E402

H = {"apikey": os.environ.get("SUPABASE_SECRET", "proxy-injected")}

def rest(method, q, body=None, prefer="return=representation"):
    r = urllib.request.Request(f"{SUPA}/rest/v1/{q}", json.dumps(body).encode() if body is not None else None, {**H, "Content-Type": "application/json", "Prefer": prefer}, method=method)
    b = urllib.request.urlopen(r, timeout=60).read(); return json.loads(b) if b else None

def put(key, path):
    rq = urllib.request.Request(f"{SUPA}/storage/v1/object/reel-media/{key}", open(path, "rb").read(), {**H, "Content-Type": "image/jpeg", "x-upsert": "true"}, method="POST")
    urllib.request.urlopen(rq, timeout=300).read()

def one(code):
    sid = series_of(code); d = os.path.join(STUDIO, "series", sid, "reels", code)
    C = json.load(open(os.path.join(d, "src", "carousel.json"), encoding="utf-8"))
    out = os.path.join(d, "out")
    if not os.path.isdir(out) or not any("_slide_" in f for f in os.listdir(out)):
        subprocess.run(["python3", os.path.join(STUDIO, "engine", "py", "carousel.py")], env=dict(os.environ, REEL=d), check=True)
    slides = sorted(f for f in os.listdir(out) if f.startswith(f"{code}_slide_") and f.endswith(".jpg"))
    if not 2 <= len(slides) <= 10: sys.exit(f"{code}: {len(slides)} slides; Instagram takes 2-10")
    tags = " ".join(C.get("hashtags") or [])
    caps = {"instagram": f"{C['caption']}\n\n{tags}".strip(), "facebook": C["caption"].strip(), "first_comment": C.get("first_comment", "")}
    hook = C["slides"][0].get("title", C.get("title", "")).replace("*", "")
    row = {"series_id": sid, "code": code, "title": C.get("title") or hook, "kind": "carousel", "hook_en": hook, "captions": caps,
           "hashtags": C.get("hashtags") or [], "source_ref": f"Carousel from {C['from']}", "plan_note": f"Carousel ({C.get('theme', 'manuscript')} theme), {len(slides)} slides, from {C['from']}"}
    have = rest("GET", f"reels?select=id,stage&code=eq.{code}")
    if have and have[0]["stage"] == "published": sys.exit(f"{code}: already published; carousels are frozen once posted")
    if have:
        reel = have[0]; rest("PATCH", f"reels?id=eq.{reel['id']}", {**row, "stage": "review", "reviewed": False, "reviewed_at": None}, "return=minimal")
    else:
        reel = rest("POST", "reels", [{**row, "stage": "review"}])[0]
    # the citation list: the same claims as the source reel
    src = rest("GET", f"reels?select=id&code=eq.{C['from']}")
    if src:
        cl = rest("GET", f"claims?select=position,claim,ref,quote_sa,verified,sources&reel_id=eq.{src[0]['id']}&order=position") or []
        rest("DELETE", f"claims?reel_id=eq.{reel['id']}", prefer="return=minimal")
        if cl: rest("POST", "claims", [{**c, "reel_id": reel["id"]} for c in cl], "return=minimal")
    # slides: replace the old set
    for o in rest("GET", f"files?select=id,path&reel_id=eq.{reel['id']}&kind=in.(carousel_slide,thumbnail)") or []:
        if o.get("path") and not any(o["path"].endswith(s) for s in slides + [f"{code}_cover.jpg"]):
            try: urllib.request.urlopen(urllib.request.Request(f"{SUPA}/storage/v1/object/reel-media", json.dumps({"prefixes": [o["path"]]}).encode(), {**H, "Content-Type": "application/json"}, method="DELETE"), timeout=60)
            except Exception as e: print("  old file kept in Storage:", o["path"], e)
        rest("DELETE", f"files?id=eq.{o['id']}", prefer="return=minimal")
    rows = []
    for f in slides + [f"{code}_cover.jpg"]:
        p = os.path.join(out, f); key = f"{sid}/{code}/{f}"; put(key, p)
        rows.append({"reel_id": reel["id"], "series_id": sid, "kind": "thumbnail" if f.endswith("_cover.jpg") else "carousel_slide", "store": "supabase", "path": key,
                     "bytes": os.path.getsize(p), "spec": "1080x1350 JPEG", "sha256": hashlib.sha256(open(p, "rb").read()).hexdigest()})
    rest("POST", "files", rows, "return=minimal")
    rest("POST", "activity", [{"actor": "claude", "reel_id": reel["id"], "action": "carousel uploaded for review", "detail": {"slides": len(slides), "from": C["from"]}}], "return=minimal")
    st = rest("GET", f"reels?select=stage&id=eq.{reel['id']}")[0]["stage"]
    print(f"{code}: {len(slides)} slides uploaded, stage {st}" + (" (shows in For you)" if st == "review" else " ⚠ NOT in review"))

for c in sys.argv[1:] or sys.exit(__doc__): one(c)
