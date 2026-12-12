#!/usr/bin/env python3
"""Lip shapes from the voice (Dec 12 2026, hi-fi pass): per video frame, how ROUND ("o / oo / u") or WIDE ("ee / i / e") the vowel sounds.

The mouth already opens with the voice's loudness (timeline shot "env"). This adds two tracks next to it, same frame rate and length:
  "vr" (round 0..1) and "vw" (wide 0..1), from the balance of low (first formant) vs. high (second formant) energy, normalised per shot.
The renderer (looks.js lifePose → rigs.js mouth) narrows and deepens the mouth on round vowels and widens it on "ee".

  python3 engine/py/lipshape.py <reel dir>      adds vr/vw to src/timeline.json and src/timeline_short.json (needs audio/proc/*.wav)
make_reel.py runs it before a render when the tracks are missing. Short cuts slice env per sentence; their vr/vw are matched to the slices.
"""
import json, os, sys
import numpy as np


def _read(path):
    import soundfile as sf
    x, sr = sf.read(path, always_2d=False)
    if x.ndim > 1: x = x.mean(axis=1)
    return x.astype(np.float32), sr


def tracks(x, sr, fps, n, env=None):
    """vr, vw lists of length n (frames at `fps`) for mono signal x."""
    hop = sr // fps; win = hop * 2; f = np.fft.rfftfreq(win, 1 / sr); w = np.hanning(win)
    b1 = (f >= 250) & (f < 900); b2 = (f >= 900) & (f < 2600); b3 = (f >= 2600) & (f < 5000)
    lr = np.zeros(n); loud = np.zeros(n)
    for j in range(n):
        s = x[j * hop: j * hop + win]
        if len(s) < win: s = np.pad(s, (0, win - len(s)))
        p = np.abs(np.fft.rfft(s * w)) ** 2
        e1, e2, e3 = p[b1].sum() + 1e-9, p[b2].sum() + 1e-9, p[b3].sum() + 1e-9
        lr[j] = np.log(e2 + 0.6 * e3) - np.log(e1); loud[j] = p.sum()
    lv = np.asarray(env, dtype=float) if env is not None and len(env) == n else loud / (np.percentile(loud, 95) + 1e-9)
    voiced = lv > 0.12
    vr = np.zeros(n); vw = np.zeros(n)
    if voiced.sum() >= 4:
        m, lo, hi = np.median(lr[voiced]), np.percentile(lr[voiced], 12), np.percentile(lr[voiced], 88)
        vw = np.clip((lr - m) / max(hi - m, 1e-3), 0, 1); vr = np.clip((m - lr) / max(m - lo, 1e-3), 0, 1)
        vw[~voiced] = 0; vr[~voiced] = 0
        k = np.array([0.25, 0.5, 0.25]); vr = np.convolve(vr, k, "same"); vw = np.convolve(vw, k, "same")   # no flicker from frame to frame
    return [round(float(v), 2) for v in vr], [round(float(v), 2) for v in vw]


def _match(short_env, long_env):
    """Index map short frame -> long frame (short env is long env sliced and joined), or None."""
    L = [round(v, 3) for v in long_env]; S = [round(v, 3) for v in short_env]; out = []; i = 0
    while i < len(S):
        best = None
        for st in range(len(L)):
            if L[st] != S[i]: continue
            k = 0
            while i + k < len(S) and st + k < len(L) and L[st + k] == S[i + k]: k += 1
            if best is None or k > best[1]: best = (st, k)
        if not best: return None
        out += list(range(best[0], best[0] + best[1])); i += best[1]
    return out


def run(reel):
    src = os.path.join(reel, "src"); tp = os.path.join(src, "timeline.json")
    if not os.path.exists(tp): return 0
    tl = json.load(open(tp)); fps = tl.get("fps", 24); done = 0; by_id = {}
    for s in tl["shots"]:
        env = s.get("env") or []; a = s.get("audio")
        if not env or not a: continue
        if not s.get("vr") or len(s["vr"]) != len(env):
            p = os.path.join(reel, a)
            if not os.path.exists(p): continue
            x, sr = _read(p); s["vr"], s["vw"] = tracks(x, sr, fps, len(env), env); done += 1
        by_id[s["id"]] = s
    if done: json.dump(tl, open(tp, "w"), ensure_ascii=False, indent=1)
    sp = os.path.join(src, "timeline_short.json")
    if os.path.exists(sp):
        st = json.load(open(sp)); ch = 0
        for s in st["shots"]:
            env = s.get("env") or []; L = by_id.get(s["id"])
            if not env or not L or (s.get("vr") and len(s["vr"]) == len(env)): continue
            if len(L["env"]) == len(env) and [round(v, 3) for v in L["env"]] == [round(v, 3) for v in env]: s["vr"], s["vw"] = L["vr"], L["vw"]
            else:
                idx = _match(env, L["env"])
                if idx is None: continue
                s["vr"] = [L["vr"][k] for k in idx]; s["vw"] = [L["vw"][k] for k in idx]
            ch += 1
        if ch: json.dump(st, open(sp, "w"), ensure_ascii=False, indent=1); done += ch
    return done


if __name__ == "__main__":
    n = run(os.path.abspath(sys.argv[1])); print(f"lip shapes: {n} shot(s) updated")
