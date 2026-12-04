#!/usr/bin/env python3
"""Install an openly licensed photo into a prepared reel's slot (kbAuto `proof: { key }`):
  python3 scripts/photo_add.py <ID> <key> "File:<Commons title>" <shot> "<what>" [crop x0,y0,x1,y1 as fractions]
  python3 scripts/photo_add.py <ID> <key> nasa:<nasa_id> <shot> "<what>" [crop]
Downloads a 1280px copy to reels/<ID>/src/proof_<key>.jpg (optionally cropped), fills the slot's on-screen credit in shots.js
(`credit: ''` → "<author> · <source> · <licence>"), and adds the script.json → media entry. LOOK at the photo before keeping it:
no logos, text or identifiable people."""
import json, os, re, subprocess, sys, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from channel import SER
from PIL import Image
code, key, src, shot, what = sys.argv[1:6]; crop = sys.argv[6] if len(sys.argv) > 6 else None
d = f"{SER}/reels/{code}/src"; out = f"{d}/proof_{key}.jpg"; tmp = tempfile.mktemp(suffix=".jpg")
finder = os.path.join(os.path.dirname(os.path.abspath(__file__)), "photo_find.py")
if src.startswith("nasa:"):
    info = json.loads(subprocess.run([sys.executable, finder, "nasaget", src[5:], tmp], capture_output=True, text=True, check=True).stdout.strip().splitlines()[-1])
    author, lic, url = "NASA", "public domain", info["source"]
else:
    info = json.loads(subprocess.run([sys.executable, finder, "get", src, tmp], capture_output=True, text=True, check=True).stdout.strip().splitlines()[-1])
    author = re.sub(r"\s+", " ", info["author"]).split(" from ")[0]; author = re.sub(r"^(.{6,}?)\1+$", r"\1", author)[:40]; lic = info["license"]; url = info["source"]
im = Image.open(tmp).convert("RGB")
if crop:
    x0, y0, x1, y1 = [float(v) for v in crop.split(",")]; W, H = im.size; im = im.crop((int(W * x0), int(H * y0), int(W * x1), int(H * y1)))
im.save(out, quality=93)
credit = f"{author} · {'NASA' if src.startswith('nasa:') else 'Wikimedia'} · {lic}"
js = open(f"{d}/shots.js", encoding="utf-8").read()
js2 = re.sub(r"(key: '%s'[^}]*?credit: )''" % re.escape(key), lambda m: m.group(1) + ("'" + credit.replace('\\', '\\\\').replace("'", "\\'") + "'"), js, count=1)
open(f"{d}/shots.js", "w", encoding="utf-8").write(js2)
s = json.load(open(f"{d}/script.json", encoding="utf-8"))
s["media"] = [m for m in s.get("media", []) if m["file"] != f"src/proof_{key}.jpg"] + [
    {"file": f"src/proof_{key}.jpg", "what": what + (" (cropped)" if crop else ""), "source": url, "license": lic, "credit": f"{author} / {'NASA' if src.startswith('nasa:') else 'Wikimedia Commons'}", "shot": int(shot)}]
json.dump(s, open(f"{d}/script.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(code, key, "→", out, im.size, "|", credit, "| credit in shots.js:", "yes" if js2 != js else "no slot found")
