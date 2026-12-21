#!/usr/bin/env python3
"""Carousel post (Instagram + Facebook, 4:5): REEL=<carousel dir> python3 carousel.py [theme]
   <carousel>/src/carousel.json  ->  out/<ID>_slide_NN.jpg (1080x1350, JPEG: what Instagram's API takes) + out/<ID>_cover.jpg (slide 1)

carousel.json:
  {"code": "C01", "from": "M02",            the reel whose art the slides use (a sibling folder in reels/)
   "theme": "manuscript",                   manuscript | museum | bigtype | factcheck (engine/js/carousel_themes.js)
   "paper": "met_37903",                    background photo for the manuscript theme (studio/assets/photos)
   "handle": "@...", "tag": "Myth vs Text",
   "slides": [{"type": "hook", "title": "...", "sub": "...", "inset": "met_37929" | "art:6s"},
              {"type": "text", "kicker": "...", "big": "...", "text": ["..."], "inset": "art:20s"},
              {"type": "verse", "source": "...", "ref": "...", "lines": ["<Devanagari>"], "translit": "...", "en": "...", "meaning": "..."},
              {"type": "cta", "kicker": "...", "big": "...", "text": ["..."], "question": "..."}],
   "caption": "...", "first_comment": "...", "hashtags": [...], "photos": ["met_37903", ...]}
Copy rule (owner, Dec 21 2026): simple, catchy English for an Indian audience. Photos: public domain only, credit in the caption."""
import json, os, re, subprocess, sys
from PIL import Image

REEL = os.path.abspath(os.environ.get("REEL") or sys.argv[1]); ENGINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
C = json.load(open(os.path.join(REEL, "src", "carousel.json"), encoding="utf-8")); SRC = os.path.join(os.path.dirname(REEL), C["from"])
theme = (sys.argv[2] if len(sys.argv) > 2 else None) or os.environ.get("THEME")

def frame_no(t):
    t = str(t); return round(float(t[:-1]) * C.get("fps", 24)) if t.endswith("s") else int(t)

refs = {str(v)[4:] for s in C["slides"] for k, v in s.items() if k in ("inset", "bg") and str(v).startswith("art:")}
need = sorted({frame_no(t) for t in refs if not os.path.exists(os.path.join(SRC, "frames", f"clean_{frame_no(t):04d}.png"))})
if need:   # art-only frames of the source reel (no subtitles, cards or logo)
    subprocess.run(["node", os.path.join(ENGINE, "js", "render.js"), "clean", ",".join(map(str, need))], env=dict(os.environ, REEL=SRC), check=True, stdout=subprocess.DEVNULL)
env = dict(os.environ, REEL=REEL); env.pop("THEME", None)
if theme: env["THEME"] = theme
subprocess.run(["node", os.path.join(ENGINE, "js", "carousel.js")], env=env, check=True)
out = os.path.join(REEL, "out"); pre = f"{C['code']}_{theme + '_' if theme else ''}slide_"
pngs = sorted(f for f in os.listdir(out) if f.startswith(pre) and f.endswith(".png"))
for f in pngs:
    jp = os.path.join(out, f[:-4] + ".jpg"); Image.open(os.path.join(out, f)).convert("RGB").save(jp, quality=92, optimize=True, progressive=False)
    os.remove(os.path.join(out, f))
if not theme and pngs:
    Image.open(os.path.join(out, pngs[0][:-4] + ".jpg")).save(os.path.join(out, f"{C['code']}_cover.jpg"), quality=92)
print(f"{C['code']}: {len(pngs)} slides -> {out}")
