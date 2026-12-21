#!/usr/bin/env python3
"""Carousel style library in app storage (owner, Dec 21 2026: "keep all the styles in our app storage").
   python3 scripts/carousel_styles.py [SAMPLE_CODE]   (default C01)
   Renders the sample carousel in EVERY theme and EVERY palette, and uploads to Storage reel-media/carousel_styles/:
   <theme>/<palette>/NN.jpg (540x675 previews) + index.json (themes, fonts, palettes, which one is in use per scripture).
   The app's Carousel styles page (Settings → Carousel styles) reads index.json. Run again after adding or changing a theme."""
import glob, io, json, os, shutil, subprocess, sys, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from channel import STUDIO, SUPA, series_of   # noqa: E402
from PIL import Image

H = {"apikey": os.environ.get("SUPABASE_SECRET", "proxy-injected")}
ROOT = os.path.dirname(STUDIO)
# name, fonts and a one-line look for every theme (keys = names in carousel_themes.js / carousel_styles.js / carousel_fill.js)
META = {
  "desi": ("Desi Poster", "Teko + Eczar", "Indian film-poster caps; colour rises over full-bleed photos"),
  "royal": ("Royal", "Rozha One + Eczar", "Photo panel, gold triple rule, deep royal colour"),
  "magazine": ("Magazine", "Instrument Serif + Bricolage Grotesque", "Fashion-magazine serif with italic accents"),
  "bold": ("Big Bold", "Unbounded + Space Grotesk", "Neon colour block, giant wide caps, rounded photo"),
  "fashion": ("Fashion", "Abril Fatface + Syne", "Black-and-white photos with one accent colour"),
  "stadium": ("Stadium", "Big Shoulders Display + Epilogue", "Slanted colour band across the photo"),
  "sticker": ("Sticker", "Dela Gothic One + Epilogue", "Chunky type, black photo frame with a hard shadow"),
  "storybook": ("Storybook", "Gloock + Young Serif", "Warm paper, photo fading into the page"),
  "cinema": ("Cinema", "Bebas Neue + Inter", "Movie poster: letterbox bar, condensed caps"),
  "poster": ("Poster", "Anton + Inter", "Colour block on top, duotone photo below"),
  "split": ("Split page", "DM Serif Display + Inter", "Rounded photo card, serif headline below"),
  "scrapbook": ("Scrapbook", "Archivo Black + Caveat", "Taped polaroid, handwriting, highlighter"),
  "newspaper": ("Newspaper", "Bodoni Moda + Inter", "Front page: masthead, rules, B&W photo"),
  "heritage": ("Heritage", "Cinzel + Fraunces", "Gold double frame, photo in an arched window"),
  "swiss": ("Swiss", "Inter", "White grid, heavy black type, big slide number"),
  "glow": ("Night glow", "Poppins + Fraunces", "Dark photo, glowing gradient headline, glass boxes"),
  "soft": ("Soft creator", "Poppins", "Pastel gradient, rounded card, pill labels"),
  "casefile": ("Case file", "Archivo Black + Space Mono", "Manila folder, clipped photo, rubber stamps"),
  "editorial": ("Editorial", "Playfair Display + Montserrat", "Magazine: photo per slide, colour mood per slide"),
  "manuscript": ("Manuscript", "Cinzel + Playfair", "Old paper and ink"),
  "museum": ("Museum", "Playfair + Montserrat", "Gallery labels on white"),
  "bigtype": ("Big type", "Montserrat", "Type only, very large"),
  "factcheck": ("Fact check", "Montserrat", "Fact-check card with a stamp"),
}

def put(key, data, ctype):
    rq = urllib.request.Request(f"{SUPA}/storage/v1/object/reel-media/{key}", data, {**H, "Content-Type": ctype, "x-upsert": "true"}, method="POST")
    urllib.request.urlopen(rq, timeout=120).read()

def main():
    code = sys.argv[1] if len(sys.argv) > 1 else "C01"
    reel = os.path.join(STUDIO, "series", series_of(code), "reels", code)
    pals = json.loads(subprocess.run(["node", "-e", "const t={...require('./studio/engine/js/carousel_themes'),...require('./studio/engine/js/carousel_styles'),...require('./studio/engine/js/carousel_fill')};"
        "console.log(JSON.stringify(Object.fromEntries(Object.entries(t).map(([k,v])=>[k,v.pals?Object.keys(v.pals):[]]))))"], cwd=ROOT, capture_output=True, text=True, check=True).stdout)
    in_use = {}   # scripture -> (theme, palette): the theme the carousels use + each series' carousel_palette
    for sj in glob.glob(os.path.join(STUDIO, "series", "*", "series.json")):
        s = json.load(open(sj, encoding="utf-8")); in_use[os.path.basename(os.path.dirname(sj))] = s.get("carousel_palette")
    theme_now = json.load(open(os.path.join(reel, "src", "carousel.json"), encoding="utf-8")).get("theme")
    tmp = os.path.join(reel, "out_styles"); shutil.rmtree(tmp, ignore_errors=True)
    themes = []
    for t, plist in pals.items():
        name, fonts, look = META.get(t, (t, "", ""))
        entry = {"id": t, "name": name, "fonts": fonts, "look": look, "in_use": t == theme_now, "palettes": []}
        for p in plist or [""]:
            env = dict(os.environ, REEL=reel, THEME=t); env.pop("PALETTE", None)
            if p: env["PALETTE"] = p
            out = os.path.join(reel, "out")
            r = subprocess.run(["node", os.path.join(STUDIO, "engine", "js", "carousel.js")], env=env, cwd=ROOT, capture_output=True, text=True)
            if r.returncode: print(f"  skip {t}/{p or '-'}: {r.stderr.strip().splitlines()[-1][:160]}"); continue
            pre = f"{code}_{t}_{p + '_' if p else ''}slide_"
            files = sorted(f for f in os.listdir(out) if f.startswith(pre) and f.endswith(".png"))
            for k, f in enumerate(files, 1):
                im = Image.open(os.path.join(out, f)).convert("RGB").resize((540, 675), Image.LANCZOS); b = io.BytesIO(); im.save(b, "JPEG", quality=84)
                put(f"carousel_styles/{t}/{p or 'default'}/{k:02d}.jpg", b.getvalue(), "image/jpeg")
                os.remove(os.path.join(out, f))
            entry["palettes"].append({"id": p or "default", "slides": len(files), "scriptures": [s for s, v in in_use.items() if t == theme_now and v == p]})
            print(f"  {t}/{p or 'default'}: {len(files)} slides")
        if entry["palettes"]: themes.append(entry)
    themes.sort(key=lambda e: (not e["in_use"], list(META).index(e["id"]) if e["id"] in META else 99))
    put("carousel_styles/index.json", json.dumps({"sample": code, "themes": themes}, ensure_ascii=False, indent=1).encode(), "application/json")
    print(f"index.json: {len(themes)} themes, {sum(len(e['palettes']) for e in themes)} colour sets")

main()
