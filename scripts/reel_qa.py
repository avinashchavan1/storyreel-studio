#!/usr/bin/env python3
"""Automatic QA for a rendered reel (LOOK smooth v6, owner Dec 6 2026 "do all 14"), before the owner ever reviews it.
  python3 scripts/reel_qa.py <reel dir> [<video.mp4> [<events.json>]]      (default: out/<ID>_LOOK_smooth.mp4 + its .events.json)
Checks
  faces vs text   a face (from the renderer's QA telemetry, every 3rd frame) under the caption line, the verse band or the hook card
  frozen          stretches ≥ 1.5 s where almost nothing moves (excluding the end card)
  jitter          frame-to-frame flicker score (lower is calmer; classic ≈ 1.0x of itself, compare looks)
  edge gaps       frames with a dark strip at an edge (a camera move showing past the art)
  dead areas      a near-black horizontal band or vertical stripe inside the picture (unpainted scenery, a stray occluder:
                  A104's black meadow, A08's dark stripe, owner Dec 13 "why you leak such issues")
  loudness        integrated LUFS of the file (target -14 ±1)
Writes out/<ID>_QA.md and prints a summary; exit 1 when a blocking problem is found (face under text, edge gaps, dead areas)."""
import json, os, subprocess, sys
import numpy as np

FW, FH = 1080, 1920
CAP = (1365, 1478)       # SHORT40 caption line (baseline 1450, 76 px Montserrat; Dec 17 2026)
BAND = (1220, 1350)      # verse band (templates.js bandUI, y0 1200; Dec 17 2026)
HOOK = (170, 560)        # hook card lines (shots' cards at y 250 + 120 per line)

def spans(ts, gap=0.3):
    out = []
    for t in ts:
        if out and t - out[-1][1] <= gap: out[-1][1] = t
        else: out.append([t, t])
    return out

def frames(video, w, h, fps):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", video, "-vf", f"fps={fps},scale={w}:{h}:flags=area,format=gray", "-f", "rawvideo", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.uint8).reshape(-1, h, w).astype(np.float32)

def main(reel, video=None, evf=None):
    src = os.path.join(reel, "src"); rid = json.load(open(os.path.join(src, "script.json")))["reel"]
    tl = json.load(open(os.path.join(src, "timeline_short.json" if os.path.exists(os.path.join(src, "timeline_short.json")) else "timeline.json")))
    video = video or os.path.join(reel, "out", f"{rid}_LOOK_smooth.mp4"); evf = evf or video.rsplit(".", 1)[0] + ".events.json"
    issues, warns, lines = [], [], [f"# QA {rid}: {os.path.basename(video)}", ""]
    # 1 faces vs text
    if os.path.exists(evf):
        qa = [e for e in json.load(open(evf)) if e["type"] == "qa"]; hit = {"caption": [], "band": [], "hook card": []}
        cuts = [sh["start"] for sh in tl["shots"][1:]]   # owner Dec 13: a cross-fade blends two shots for ~0.7 s; faces from either shot are not "under" a caption
        for e in qa:
            in_fade = any(0 <= e["t"] - c < 1.0 for c in cuts)
            for x, y, r, name in e["faces"]:
                if r < 22 or x < -r or x > FW + r or y < -r or y > FH + r: continue
                top, bot = y - r * 1.05, y + r * 1.0
                if e["cap"] and not in_fade and bot > CAP[0] and top < CAP[1]: hit["caption"].append((e["t"], name))
                if e["band"] and not in_fade and bot > BAND[0] and top < BAND[1]: hit["band"].append((e["t"], name))
                if e["hook"] and bot > HOOK[0] and top < HOOK[1]: hit["hook card"].append((e["t"], name))
        lines.append(f"## Faces vs text ({len(qa)} sampled frames)")
        for k, v in hit.items():
            if not v: lines.append(f"- {k}: clear"); continue
            sp = spans(sorted(t for t, _ in v)); who = sorted({n or "?" for _, n in v})
            msg = f"{k}: face of {', '.join(who)} under it at " + ", ".join(f"{a:.1f}–{b:.1f}s" for a, b in sp)
            lines.append(f"- **{msg}**"); (issues if k != "hook card" else warns).append(msg)
    else: lines.append("## Faces vs text\n- no telemetry (render with a v6 look to get it)")
    # 2 frozen + jitter + edge gaps (small grey frames)
    g = frames(video, 54, 96, 12); d = np.abs(np.diff(g, axis=0)).mean(axis=(1, 2)); t = np.arange(len(d)) / 12
    end = tl["total"] - 2.5; low = [tt for tt, v in zip(t, d) if v < 0.35 and tt < end]
    fr = [s for s in spans(low, 1 / 12 + 1e-3) if s[1] - s[0] >= 1.5]
    lines += ["", "## Motion", f"- mean frame change {d.mean():.2f} (0-255 scale, 12 fps)"]
    if fr: msg = "frozen: " + ", ".join(f"{a:.1f}–{b:.1f}s" for a, b in fr); lines.append(f"- **{msg}**"); warns.append(msg)
    else: lines.append("- no frozen stretch ≥ 1.5 s")
    G = frames(video, 108, 192, 24); D = np.abs(np.diff(G, axis=0)).mean(axis=(1, 2)); jit = float(np.mean(np.abs(np.diff(D))) / (np.mean(D) + 1e-6))
    lines.append(f"- jitter score {jit:.3f} (frame-to-frame flicker / motion; lower = calmer)")
    edge = []
    for i, f in enumerate(G):
        inner = f[12:-12, 8:-8].mean()
        # a real gap is the empty canvas (pure black, mean ≈ 0); a drawn dark foreground (bushes, shadow at the floor) is 3-5 (M09, Dec 13)
        if inner > 25 and min(f[:, :2].mean(), f[:, -2:].mean(), f[:2, :].mean(), f[-2:, :].mean()) < 2.0: edge.append(i / 24)
    es = spans(edge, 0.1)
    if es: msg = "edge gaps: " + ", ".join(f"{a:.1f}–{b:.1f}s" for a, b in es); lines.append(f"- **{msg}**"); issues.append(msg)
    else: lines.append("- no edge gaps")
    # dead areas: inside the art (14-72 % of the height, above the captions) a run of rows that are > 50 % near-black (a band)
    # or of columns > 60 % near-black (a stripe), held ≥ 0.25 s. Calibrated Dec 13 on 11 reels: catches A104 25.8 s and A08 13-51 s, nothing else.
    def run(m):
        best = cur = 0
        for v in m: cur = cur + 1 if v else 0; best = max(best, cur)
        return best
    hb, vs = [], []
    for i, f in enumerate(G):
        dk = f[int(.14 * 192):int(.72 * 192), 6:-6] < 14
        if run(dk.mean(axis=1) > 0.5) >= 5: hb.append(i / 24)
        if run(dk.mean(axis=0) > 0.6) >= 3: vs.append(i / 24)
    for name, ts in (("dark band", hb), ("dark stripe", vs)):
        sp = [s_ for s_ in spans(ts, 0.1) if s_[1] - s_[0] >= 0.25]
        if sp: msg = f"{name} in the picture: " + ", ".join(f"{a:.1f}–{b:.1f}s" for a, b in sp); lines.append(f"- **{msg}**"); issues.append(msg)
        else: lines.append(f"- no {name}")
    # 3 loudness
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", video, "-af", "loudnorm=I=-14:print_format=json", "-f", "null", "-"], capture_output=True, text=True).stderr
    try:
        j = json.loads(r[r.rindex("{"): r.rindex("}") + 1]); li = float(j["input_i"]); lines += ["", "## Sound", f"- loudness {li:.1f} LUFS (target -14)"]
        if abs(li + 14) > 1.0: warns.append(f"loudness {li:.1f} LUFS"); lines[-1] = "- **" + lines[-1][2:] + "**"
    except Exception: lines += ["", "## Sound", "- no audio stream"]
    # contact sheet: one frame every 1.5 s, for the human look that the numbers above cannot replace (owner Dec 13)
    cs = os.path.join(reel, "out", f"{rid}_contact.jpg")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", video, "-vf", "fps=2/3,scale=270:-1,drawtext=text='%{pts\\:hms}':x=8:y=h-28:fontsize=20:fontcolor=yellow:box=1:boxcolor=black@0.5,tile=8x6", "-frames:v", "1", "-q:v", "3", cs])
    lines += ["", "## Look", f"- contact sheet {os.path.basename(cs)}: LOOK at every frame before upload (stripes, bands, stray strokes, cut or broken figures, odd shapes)"]
    lines += ["", f"**{'FAIL' if issues else 'PASS'}**: {len(issues)} blocking, {len(warns)} warnings"]
    out = os.path.join(reel, "out", f"{rid}_QA.md"); open(out, "w").write("\n".join(lines) + "\n")
    print("\n".join(lines)); print("->", out)
    return 1 if issues else 0

if __name__ == "__main__":
    sys.exit(main(*sys.argv[1:4]))
