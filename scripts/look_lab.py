#!/usr/bin/env python3
"""Animation lab (owner, Dec 5 2026): 1080p review cuts of an existing reel in each LOOK (engine/art/looks.js).
  python3 scripts/look_lab.py <reel dir> paper,miniature,comic,cinema,anime [--workers 3]
  python3 scripts/look_lab.py <reel dir> grid      # side-by-side grid of the finished cuts (classic preview + looks)
Same voice and music (the reel's existing mix: mix_short.wav for SHORT40 reels, else mix.wav): 0 ElevenLabs credits.
Output: <reel>/out/<ID>_LOOK_<name>.mp4. Chunks are resumable (.done markers).
v6 looks also write <ID>_LOOK_<name>.events.json, mix the picture's sounds in (scripts/foley.py) and run scripts/reel_qa.py (out/<ID>_QA.md)."""
import json, os, subprocess, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); JS = os.path.join(HERE, "..", "studio", "engine", "js", "render.js")
LOOKS = ["paper", "miniature", "comic", "cinema", "anime"]

def setup(reel):
    reel = os.path.abspath(reel); src = os.path.join(reel, "src")
    try: sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "studio", "engine", "py")); import lipshape; lipshape.run(reel)   # lip shapes from the voice
    except Exception as e: print("lip shapes skipped:", e)
    short = os.path.exists(os.path.join(src, "timeline_short.json"))
    tl = json.load(open(os.path.join(src, "timeline_short.json" if short else "timeline.json")))
    mix = os.path.join(reel, "audio", "mix_short.wav" if short else "mix.wav")
    rid = json.load(open(os.path.join(src, "script.json")))["reel"]
    return reel, short, tl, mix, rid

def cut(reel, look, workers=3):
    reel, short, tl, mix, rid = setup(reel); nf = round(tl["total"] * tl.get("fps", 24))
    out = os.path.join(reel, "out"); tmp = os.path.join(out, "lab_" + look); os.makedirs(tmp, exist_ok=True)
    final = os.path.join(out, f"{rid}_LOOK_{look}.mp4")
    if os.path.exists(final): print("done", final); return final
    env = dict(os.environ, REEL=reel, LOOK=look, PLATFORM="instagram", **({"TIMELINE": "timeline_short.json"} if short else {}))
    ch = [(a, min(nf, a + 240)) for a in range(0, nf, 240)]; names = [os.path.join(tmp, f"c{i:02d}.mp4") for i in range(len(ch))]
    todo = [(n, a, b) for n, (a, b) in zip(names, ch) if not os.path.exists(n + ".done")]; run = []
    while todo or run:
        while todo and len(run) < workers:
            n, a, b = todo.pop(0); run.append((subprocess.Popen(["node", JS, "range", str(a), str(b), n], env=env, stdout=open(n + ".log", "w"), stderr=subprocess.STDOUT), n))
        time.sleep(2)
        for p, n in list(run):
            if p.poll() is None: continue
            run.remove((p, n))
            if p.returncode: sys.exit(f"chunk failed: {n}.log")
            open(n + ".done", "w").write("ok")
    evs = []   # v6: sound + QA events from every chunk -> one file; foley mixes the picture's sounds into the reel's mix
    for n in names:
        if os.path.exists(n + ".events.json"): evs += json.load(open(n + ".events.json"))
    evf = os.path.join(out, f"{rid}_LOOK_{look}.events.json")
    if evs:
        json.dump(sorted(evs, key=lambda e: e["t"]), open(evf, "w"))
        fxmix = os.path.join(tmp, "mix_fx.wav"); subprocess.run([sys.executable, os.path.join(HERE, "foley.py"), reel, evf, mix, fxmix], check=True); mix = fxmix
    open(os.path.join(tmp, "list.txt"), "w").write("".join(f"file '{os.path.basename(n)}'\n" for n in names))
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", os.path.join(tmp, "list.txt"), "-i", mix, "-map", "0:v", "-map", "1:a",
                    "-c:v", "libx264", "-preset", "medium", "-crf", "21", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", "-shortest", final], check=True)
    if evs: subprocess.run([sys.executable, os.path.join(HERE, "reel_qa.py"), reel, final, evf])   # QA report (out/<ID>_QA.md); never blocks the cut
    for n in names:
        for f in (n, n + ".done", n + ".log", n + ".events.json"):
            if os.path.exists(f): os.remove(f)
    print("CUT", final); return final

def grid(reel):
    """2x3 grid at 1080 tall: classic preview (if present) + the five looks, labelled, with the reel's audio."""
    reel, short, tl, mix, rid = setup(reel); out = os.path.join(reel, "out")
    cuts = [(l, os.path.join(out, f"{rid}_LOOK_{l}.mp4")) for l in ["classic"] + LOOKS]
    cuts = [(l, f) for l, f in cuts if os.path.exists(f)]
    if not cuts: sys.exit("no cuts yet")
    names = {"classic": "0 NOW", "paper": "1 PAINTED PAPER", "miniature": "2 MINIATURE", "comic": "3 COMIC INK", "cinema": "4 CINEMATIC 2.5D", "anime": "5 ANIME-FILM PAINT", "smooth": "CLASSIC, SMOOTHER"}
    font = os.path.join(HERE, "..", "studio", "engine", "fonts", "Montserrat.ttf")
    inp, fl = [], []
    for i, (l, f) in enumerate(cuts):
        inp += ["-i", f]; fl.append(f"[{i}:v]scale=360:640,drawtext=fontfile={font}:text='{names[l]}':x=(w-tw)/2:y=10:fontsize=22:fontcolor=white:box=1:boxcolor=black@0.6:boxborderw=6[v{i}]")
    while len(fl) < 6: i = len(fl); fl.append(f"color=black:s=360x640:d={tl['total']}[v{i}]")
    fl.append("[v0][v1][v2]hstack=3[t];[v3][v4][v5]hstack=3[b];[t][b]vstack[g]")
    g = os.path.join(out, f"{rid}_LOOK_GRID.mp4")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *inp, "-i", mix, "-filter_complex", ";".join(fl), "-map", "[g]", "-map", f"{len(cuts)}:a",
                    "-c:v", "libx264", "-preset", "medium", "-crf", "23", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-shortest", "-movflags", "+faststart", g], check=True)
    print("GRID", g); return g

if __name__ == "__main__":
    reel, what = sys.argv[1], sys.argv[2]; w = int(sys.argv[sys.argv.index("--workers") + 1]) if "--workers" in sys.argv else 3
    if what == "grid": grid(reel)
    else: [cut(reel, l, w) for l in what.split(",")]
