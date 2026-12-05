#!/usr/bin/env python3
"""Cut outside video clips (e.g. AI video from Google Flow) to a reel's timeline and put our UI layer on top.

  python3 scripts/clip_cut.py <reel dir> [--platform instagram|youtube] [--out NAME.mp4] [--edl flow/edl.json]

Reads <reel>/flow/edl.json (cuts per shot, see M04's for the format), cuts each clip with a slow push-in / pull-out,
dissolves the last second into the opening frame (SHORT40 loop), renders the UI layer (hook card, captions, verse band,
logo, CTA) with `render.js overlay` when it is missing, composites it over the cut and muxes the reel's short mix.
Output: <reel>/out/<ID>_LOOK_flow3d.mp4 (instagram) or <ID>_LOOK_flow3d_youtube.mp4, 1080x1920, 24 fps.
"""
import argparse, json, os, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W, H, FPS = 1080, 1920, 24


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        sys.exit(f"failed: {' '.join(cmd)}\n{r.stderr[-2000:]}")


def segment(src, t_in, frames, out, crop, zoom, push):
    """frames of src from t_in, filled to 1080x1920, with a smooth zoom (2x supersampled so zoompan doesn't jitter)."""
    n = max(frames - 1, 1)
    z = f"1+{zoom}*on/{n}" if push else f"{1 + zoom}-{zoom}*on/{n}"
    vf = (f"{'crop=' + crop + ',' if crop else ''}"
          f"scale={W * 2}:{H * 2}:force_original_aspect_ratio=increase:flags=lanczos,crop={W * 2}:{H * 2},setsar=1,"
          f"zoompan=z='{z}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s={W}x{H}:fps={FPS}")
    run(["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{t_in:.3f}", "-i", src, "-an", "-vf", vf, "-frames:v", str(frames),
         "-r", str(FPS), "-c:v", "libx264", "-preset", "medium", "-crf", "12", "-pix_fmt", "yuv420p", out])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("reel"); ap.add_argument("--platform", default="instagram", choices=["instagram", "youtube"])
    ap.add_argument("--edl", default="flow/edl.json"); ap.add_argument("--out")
    a = ap.parse_args()
    reel = os.path.abspath(a.reel); rid = os.path.basename(reel)
    edl = json.load(open(os.path.join(reel, a.edl)))
    tl_name = os.path.basename(edl.get("timeline", "src/timeline_short.json"))
    tl = json.load(open(os.path.join(reel, "src", tl_name)))
    clips = os.path.join(reel, edl.get("clips", "flow/clips")); crops = edl.get("crop", {}); zoom = edl.get("zoom", 0.06)
    work = os.path.join(reel, "out", "flow3d"); os.makedirs(work, exist_ok=True)
    total = round((tl["shots"][-1]["start"] + tl["shots"][-1]["dur"]) * FPS)
    assert len(edl["shots"]) == len(tl["shots"]), "edl needs one cut list per timeline shot"

    # 1. cuts: frame-exact shot boundaries (round(t*fps), like the renderer), cut lengths inside a shot from 'dur'
    parts, k = [], 0
    for si, (sh, cuts) in enumerate(zip(tl["shots"], edl["shots"])):
        f0 = round(sh["start"] * FPS); f1 = total if si == len(tl["shots"]) - 1 else round((sh["start"] + sh["dur"]) * FPS)
        f = f0
        for ci, c in enumerate(cuts):
            fe = f1 if ci == len(cuts) - 1 else min(f1, f + round(c["dur"] * FPS))
            out = os.path.join(work, f"seg_{k:02d}.mp4")
            segment(os.path.join(clips, c["clip"] + ".mp4"), c["in"], fe - f, out, crops.get(c["clip"]), zoom, k % 2 == 0)
            parts.append((out, fe - f)); print(f"shot {sh['id']} cut {ci + 1}: {c['clip']} @{c['in']}s, {fe - f} frames"); f = fe; k += 1

    # 2. loop: the last `fade` s dissolve into the opening frame (first cut, zoom 1.0) so the reel loops seamlessly
    fade = edl.get("loop", {}).get("fade", 0)
    if fade:
        first = edl["shots"][0][0]; still = os.path.join(work, "loop_still.mp4"); nf = round(fade * FPS)
        segment(os.path.join(clips, first["clip"] + ".mp4"), first["in"], 1, os.path.join(work, "loop_one.mp4"), crops.get(first["clip"]), 0, True)
        run(["ffmpeg", "-y", "-loglevel", "error", "-stream_loop", "-1", "-i", os.path.join(work, "loop_one.mp4"), "-frames:v", str(nf), "-r", str(FPS),
             "-c:v", "libx264", "-crf", "12", "-pix_fmt", "yuv420p", still])
        last, ln = parts[-1]; looped = os.path.join(work, "seg_last_loop.mp4")
        run(["ffmpeg", "-y", "-loglevel", "error", "-i", last, "-i", still, "-filter_complex",
             f"[0][1]xfade=transition=fade:duration={fade}:offset={(ln - nf) / FPS:.4f},format=yuv420p", "-frames:v", str(ln),
             "-c:v", "libx264", "-crf", "12", "-r", str(FPS), looped])
        parts[-1] = (looped, ln)
    lst = os.path.join(work, "concat.txt")
    open(lst, "w").write("".join(f"file '{p}'\n" for p, _ in parts))
    base = os.path.join(work, "base.mp4")
    run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", lst, "-c", "copy", base])

    # 3. UI layer (transparent) from the engine, then composite + audio
    tag = "yt" if a.platform == "youtube" else "ig"; ov = os.path.join(work, f"overlay_{tag}.mov")
    if not os.path.exists(ov):
        env = dict(os.environ, REEL=reel, TIMELINE=tl_name, PLATFORM=a.platform)
        subprocess.run(["node", os.path.join(ROOT, "studio/engine/js/render.js"), "overlay", "0", str(total), ov], env=env, check=True)
    mix = os.path.join(reel, "audio", "mix_short_youtube.wav" if a.platform == "youtube" else "mix_short.wav")
    out = os.path.join(reel, "out", a.out or f"{rid}_LOOK_flow3d{'_youtube' if a.platform == 'youtube' else ''}.mp4")
    run(["ffmpeg", "-y", "-loglevel", "error", "-i", base, "-i", ov, "-i", mix, "-filter_complex", "[0][1]overlay=0:0:format=auto,format=yuv420p[v]",
         "-map", "[v]", "-map", "2:a", "-frames:v", str(total), "-r", str(FPS), "-c:v", "libx264", "-preset", "slow", "-crf", "17",
         "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", out])
    print("wrote", out)


if __name__ == "__main__":
    main()
