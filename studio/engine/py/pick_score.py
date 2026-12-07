#!/usr/bin/env python3
"""Pick the better ElevenLabs score take by its energy curve (after `make_reel.py pick`, which writes the real timeline).
  python3 engine/py/pick_score.py <reel dir>
Wants: tension under the setup, a LIFT at the first reveal, energy kept for the loop. Scores each audio/score_takes/take*.mp3 by
  lift = loudness around the reveal (reveal-1 s .. reveal+6 s) / loudness under the setup (3 s .. reveal-1 s)
  tail = loudness of the last 25% / setup loudness (energy for the loop),   and drops a take shorter than ~85% of the reel.
Copies the winner to audio/score.mp3 and records score.take + score.file + the numbers in script.json."""
import json, os, shutil, subprocess, sys
import numpy as np
reel = sys.argv[1]; sp = os.path.join(reel, "src", "script.json")
S = json.load(open(sp, encoding="utf-8")); TL = json.load(open(os.path.join(reel, "src", "timeline.json"), encoding="utf-8"))
shots = TL["shots"]; total = TL.get("total") or (shots[-1]["start"] + shots[-1]["dur"])
rev = next((sh["start"] + (sh.get("sent") or [0])[-1] for sh in shots if sh.get("reveal")), total * 0.45)
def env(f, sr=8000, hop=0.25):
    x = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", f, "-ac", "1", "-ar", str(sr), "-f", "s16le", "-"], capture_output=True, check=True).stdout, np.int16).astype(np.float32) / 32768
    h = int(sr * hop); return np.array([np.sqrt(np.mean(x[i:i + h] ** 2) + 1e-12) for i in range(0, len(x) - h, h)]), hop
def mean(e, hop, a, b):
    a, b = max(0, int(a / hop)), max(int(a / hop) + 1, int(b / hop)); seg = e[a:b]; return float(seg.mean()) if len(seg) else 0.0
res = []
for f in sorted(os.listdir(os.path.join(reel, "audio", "score_takes"))):
    if not f.endswith(".mp3"): continue
    e, hop = env(os.path.join(reel, "audio", "score_takes", f)); dur = len(e) * hop
    setup = mean(e, hop, 3, max(4, rev - 1)) or 1e-6
    lift = mean(e, hop, rev - 1, rev + 6) / setup; tail = mean(e, hop, dur * 0.75, dur) / setup
    score = lift + 0.5 * min(tail, 1.5) - (2 if dur < 0.85 * total else 0)
    res.append((score, f, round(lift, 2), round(tail, 2), round(dur, 1)))
    print(f"{f}: lift x{lift:.2f}, tail x{tail:.2f}, {dur:.0f}s (reel {total:.0f}s, reveal at {rev:.1f}s) -> score {score:.2f}")
if not res: sys.exit("no score takes in audio/score_takes")
best = max(res); src = os.path.join(reel, "audio", "score_takes", best[1])
shutil.copy2(src, os.path.join(reel, "audio", "score.mp3"))
S.setdefault("score", {}).update({"file": "score.mp3", "take": best[1], "pick": {"lift": best[2], "tail": best[3], "dur_s": best[4], "reveal_s": round(rev, 1)}})
json.dump(S, open(sp, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("PICKED", best[1])
