#!/usr/bin/env python3
"""Install a short openly licensed VIDEO clip into a prepared reel's proof slot (plays like a moving photo, kbAuto CLIPS):
  python3 scripts/clip_add.py <ID> <key> "File:<Commons video .webm/.ogv/.mp4>" <shot> "<what>" [start_s=0] [dur_s=4] [crop x0,y0,x1,y1]
  python3 scripts/clip_add.py <ID> <key> nasa:<nasa video id> <shot> "<what>" [start_s] [dur_s] [crop]
Cuts dur_s seconds from start_s at 12 fps, 720 px wide, into reels/<ID>/src/clip_<key>/f001.jpg…, adds
CLIPS.<key> = { dir, n, fps } to shots.js, fills the matching proof slot's credit (`credit: ''`), and records script.json → media.
Add the proof slot first: proof: { key: '<key>', at, len, label: 'ASLI · …', credit: '', focus, zoom, notes }.
LOOK at the frames before keeping it: no logos, readable text/brands or identifiable people. No sound is used."""
import glob, json, os, re, shutil, subprocess, sys, tempfile, urllib.parse, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from channel import SER
UA = {"User-Agent": "StoryreelStudio/1.0 (reel research; video credits)"}
code, key, src, shot, what = sys.argv[1:6]
start = float(sys.argv[6]) if len(sys.argv) > 6 else 0.0; dur = float(sys.argv[7]) if len(sys.argv) > 7 else 4.0
crop = sys.argv[8] if len(sys.argv) > 8 else None
d = f"{SER}/reels/{code}/src"; out = f"{d}/clip_{key}"; tmp = tempfile.mkdtemp()
def get(u, tries=5):
    import time
    for k in range(tries):
        try: return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=120).read()
        except urllib.error.HTTPError as e:
            if e.code not in (429, 503) or k == tries - 1: raise
            time.sleep(20 * (k + 1))
def commons_video(orig):   # Wikimedia asks tools to fetch its ready-made transcodes, not the original file (429 otherwise)
    m = re.match(r"https://upload\.wikimedia\.org/wikipedia/commons/(\w/\w\w)/(.+)$", orig)
    if m:
        for v in ("480p.vp9.webm", "360p.vp9.webm", "480p.webm", "360p.webm", "720p.vp9.webm"):
            u = f"https://upload.wikimedia.org/wikipedia/commons/transcoded/{m.group(1)}/{m.group(2)}/{m.group(2)}.{v}"
            try: return u, get(u, 2)
            except Exception: continue
    return orig, get(orig)
strip = lambda s: re.sub("<[^>]+>", "", s or "").strip()
if src.startswith("nasa:"):
    nid = src[5:]; files = json.loads(get(f"https://images-assets.nasa.gov/video/{urllib.parse.quote(nid)}/collection.json"))
    mp4 = next((u for pref in ("~mobile.mp4", "~small.mp4", "~orig.mp4", ".mp4") for u in files if u.endswith(pref)), None)
    if not mp4: sys.exit(f"no mp4 in NASA collection {nid}")
    url, author, lic, page = mp4.replace("http://", "https://"), "NASA", "public domain", f"https://images.nasa.gov/details/{nid}"
else:
    q = "https://commons.wikimedia.org/w/api.php?format=json&action=query&prop=imageinfo&iiprop=url|extmetadata&titles=" + urllib.parse.quote(src)
    pg = next(iter(json.loads(get(q))["query"]["pages"].values())); ii = pg["imageinfo"][0]; md = ii.get("extmetadata", {})
    url = ii["url"]; author = re.sub(r"\s+", " ", strip(md.get("Artist", {}).get("value", "Unknown"))).split(" from ")[0][:40]
    lic = strip(md.get("LicenseShortName", {}).get("value", "")); page = f"https://commons.wikimedia.org/w/index.php?curid={pg['pageid']}"
if src.startswith("nasa:"): data = get(url)
else: url, data = commons_video(url)
raw = os.path.join(tmp, "src" + os.path.splitext(urllib.parse.urlparse(url).path)[1])
open(raw, "wb").write(data)
vf = f"fps=12,scale=720:-2:flags=lanczos"
if crop:
    x0, y0, x1, y1 = [float(v) for v in crop.split(",")]; vf = f"crop=iw*{x1 - x0}:ih*{y1 - y0}:iw*{x0}:ih*{y0}," + vf
shutil.rmtree(out, ignore_errors=True); os.makedirs(out)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(start), "-t", str(dur), "-i", raw, "-an", "-vf", vf, "-q:v", "4", f"{out}/f%03d.jpg"], check=True)
n = len(glob.glob(f"{out}/f*.jpg")); shutil.rmtree(tmp, ignore_errors=True)
if not n: sys.exit("no frames cut (check start/dur)")
credit = (f"NASA · {lic}" if src.startswith("nasa:") else f"{author} · Wikimedia · {lic}").replace("\\", "\\\\").replace("'", "\\'")
js = open(f"{d}/shots.js", encoding="utf-8").read()
entry = f"{key}: {{ dir: 'clip_{key}', n: {n}, fps: 12 }}"
if re.search(r"const CLIPS = \{", js):
    js = re.sub(rf"\b{key}: \{{ dir: 'clip_{key}'[^}}]*\}}", entry, js) if f"dir: 'clip_{key}'" in js else js.replace("const CLIPS = {", "const CLIPS = { " + entry + ",", 1)
else:
    js = re.sub(r"(const PHOTOS = \{[^\n]*\n)", lambda m: m.group(1) + f"const CLIPS = {{ {entry} }};\n", js, count=1)
js, k = re.subn(rf"(key: '{key}'[^\n]*?credit: )''", rf"\1'{credit}'", js, count=1)
open(f"{d}/shots.js", "w", encoding="utf-8").write(js)
S = json.load(open(f"{d}/script.json", encoding="utf-8"))
S["media"] = [m for m in S.get("media", []) if m.get("file") != f"src/clip_{key}"] + [{"file": f"src/clip_{key}", "type": "video", "what": what, "source": page, "license": lic, "credit": f"{author} / {'NASA' if src.startswith('nasa:') else 'Wikimedia Commons'}", "shot": int(shot), "clip": {"start_s": start, "dur_s": dur, "frames": n}}]
json.dump(S, open(f"{d}/script.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(f"{code} clip {key} → {out} ({n} frames, {n / 12:.1f}s) | {credit} | credit in shots.js: {'yes' if k else 'no (add the proof slot with credit: \'\' first)'}")
