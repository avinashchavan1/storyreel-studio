#!/usr/bin/env python3
"""Foley for a rendered reel (LOOK smooth v6, owner Dec 6 2026 "do all 14"): sound that follows the picture.
  python3 scripts/foley.py <reel dir> <events.json> <in mix.wav> <out mix.wav>
The renderer writes events while it paints (studio/engine/art/looks.js → ev()): footsteps, cuts (whip / glow / match / paint), thunder, the set on screen,
birds crossing, blessings, the hook's first frame, and anything a shot asks for (sfxAt(at, 'roar')). This adds, all synthesised (no samples):
  ambience per set   forest night: crickets + low wind · dawn / hermitage / shore: birdsong + breeze · battlefield: wind + far rumble ·
                     palace / court: lamp crackle + room tone · snow: wind
  one-shots          footsteps, whoosh (whip cut), swish (match cut), shimmer (glow cut, blessing), wings + chirps (birds), rise (hook), roar
Vox kit sounds: paper, marker, stamp, riffle, scribble, glide, kyaburst, hit, riser, sting, rip, whoosh2, boing, gasp; real recordings in
scripts/foley_samples/<type>_*.wav replace the synth for that type when present.
Everything sits under the voice (ducked while the narrator speaks), then the mix is brought back to -14 LUFS. 0 credits."""
import json, os, subprocess, sys, wave
import numpy as np

SR = 48000
rg = np.random.default_rng(11)

def tt(d): return np.arange(int(d * SR)) / SR
def env(d, a=0.01, r=0.1):
    t = tt(d); return np.clip(np.minimum(1, t / max(a, 1e-4)) * np.minimum(1, (d - t) / max(r, 1e-4)), 0, 1)
def bandnoise(d, lo, hi, seed=None):
    n = max(2, int(d * SR)); x = np.random.default_rng(seed).standard_normal(n)
    X = np.fft.rfft(x); f = np.fft.rfftfreq(n, 1 / SR); m = np.exp(-0.5 * ((np.log(np.maximum(f, 1)) - np.log(np.sqrt(lo * hi))) / (np.log(hi / lo) / 2.2)) ** 2)
    y = np.fft.irfft(X * m, n); return y / (np.abs(y).max() + 1e-9)
def lfo(d, rate, depth, seed=0):
    t = tt(d); r = np.random.default_rng(seed); return 1 - depth * (0.5 + 0.5 * np.sin(2 * np.pi * rate * t + r.uniform(0, 6)))

# ---------- ambience beds ----------
def crickets(d, seed=0):
    t = tt(d); r = np.random.default_rng(seed); y = np.zeros_like(t)
    for k in range(3):
        f = 4100 + k * 520 + r.uniform(-80, 80); rate = 0.55 + 0.13 * k; ph = r.uniform(0, 1)
        gate = ((t * rate + ph) % 1 < 0.42).astype(float) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * (34 + 3 * k) * t)))
        gate = np.convolve(gate, np.ones(80) / 80, "same"); y += np.sin(2 * np.pi * f * t) * gate * (0.6 - 0.15 * k)
    return y * 0.5
def wind(d, lo=120, hi=900, seed=1):
    return bandnoise(d, lo, hi, seed) * lfo(d, 0.11, 0.6, seed) * lfo(d, 0.37, 0.3, seed + 1)
def chirp(seed):
    r = np.random.default_rng(seed); n = r.integers(2, 5); out = []
    for _ in range(n):
        d = r.uniform(0.05, 0.12); t = tt(d); f0, f1 = r.uniform(2600, 4200), r.uniform(3200, 6000)
        f = f0 + (f1 - f0) * (t / d) ** r.uniform(0.5, 2); y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / d) ** 2
        out += [y, np.zeros(int(r.uniform(0.03, 0.09) * SR))]
    return np.concatenate(out)
def birdsong(d, seed=2):
    y = np.zeros(int(d * SR)); r = np.random.default_rng(seed); t0 = r.uniform(0.1, 0.8)
    while t0 < d - 0.6:
        c = chirp(int(r.integers(1e6))) * r.uniform(0.3, 1.0); i = int(t0 * SR); y[i:i + len(c)] += c[: len(y) - i]; t0 += r.uniform(0.5, 2.2)
    return y * 0.6
def crackle(d, seed=3):
    n = int(d * SR); r = np.random.default_rng(seed); y = np.zeros(n); k = int(d * 7)
    for i in r.integers(0, n - 400, k):
        b = bandnoise(r.uniform(40, 300) / SR, 1500, 7000, int(r.integers(1e6))); L = len(b); y[i:i + L] += b * np.exp(-np.arange(L) / (L / 4)) * r.uniform(0.2, 1)
    return y * 0.7 + 0.25 * bandnoise(d, 300, 1500, seed + 1) * lfo(d, 0.6, 0.5, seed)
def rumble(d, seed=4):
    return bandnoise(d, 35, 140, seed) * lfo(d, 0.08, 0.5, seed)
AMB = {   # set kind -> [(synth, gain)]
    "Forest": [(lambda d: crickets(d, 5), 0.55), (lambda d: wind(d, 100, 600, 6), 0.35)],
    "Dawn": [(lambda d: birdsong(d, 7), 0.5), (lambda d: wind(d, 150, 1200, 8), 0.3)],
    "Hermitage": [(lambda d: birdsong(d, 9), 0.55), (lambda d: wind(d, 150, 1200, 10), 0.25)],
    "LakeHermitage": [(lambda d: birdsong(d, 11), 0.5), (lambda d: bandnoise(d, 300, 2500, 12) * lfo(d, 0.3, 0.5, 12), 0.25)],
    "Shore": [(lambda d: bandnoise(d, 200, 2500, 13) * lfo(d, 0.12, 0.8, 13), 0.5)],
    "WideRiver": [(lambda d: bandnoise(d, 300, 3000, 14) * lfo(d, 0.25, 0.4, 14), 0.4), (lambda d: crickets(d, 15), 0.3)],
    "Battlefield": [(lambda d: wind(d, 100, 800, 16), 0.45), (lambda d: rumble(d, 17), 0.5)],
    "SnowRange": [(lambda d: wind(d, 250, 1100, 18), 0.6)],
    "Palace": [(lambda d: crackle(d, 19), 0.35), (lambda d: bandnoise(d, 90, 300, 20), 0.12)],
    "Court": [(lambda d: crackle(d, 21), 0.35), (lambda d: bandnoise(d, 90, 300, 22), 0.12)],
    "Doorway": [(lambda d: crackle(d, 23), 0.3)],
}

# ---------- one-shots ----------
def step(g=1.0, seed=0):
    d = 0.22; t = tt(d); return (bandnoise(d, 60, 400, seed) * np.exp(-t * 28) + 0.35 * bandnoise(d, 1200, 5000, seed + 1) * np.exp(-t * 60)) * g
def whoosh(d=0.5, lo0=250, hi0=900, lo1=900, hi1=4500, seed=1):
    n = int(d * SR); x = np.random.default_rng(seed).standard_normal(n); out = np.zeros(n); hop = 1024
    for i in range(0, n - hop, hop // 2):
        p = i / n; lo = lo0 * (lo1 / lo0) ** p; hi = hi0 * (hi1 / hi0) ** p
        seg = x[i:i + hop] * np.hanning(hop); X = np.fft.rfft(seg); f = np.fft.rfftfreq(hop, 1 / SR); X[(f < lo) | (f > hi)] = 0; out[i:i + hop] += np.fft.irfft(X, hop)
    return out / (np.abs(out).max() + 1e-9) * np.sin(np.pi * np.arange(n) / n) ** 1.5
def shimmer(d=1.4, base=1320, seed=2):
    t = tt(d); r = np.random.default_rng(seed); y = np.zeros_like(t)
    for k, ratio in enumerate([1, 1.5, 2, 2.5, 3, 4]):
        st = r.uniform(0, 0.35); m = t >= st; tt_ = t[m] - st; y[m] += np.sin(2 * np.pi * base * ratio * tt_) * np.exp(-tt_ * (3 + k)) / (1 + 0.4 * k)
    return y * env(d, 0.02, 0.5) * 0.6
def wings(seed=3):
    d = 0.6; t = tt(d); flap = (0.5 + 0.5 * np.sin(2 * np.pi * 9 * t)) ** 3; return bandnoise(d, 300, 2500, seed) * flap * env(d, 0.05, 0.25)
def rise(d=0.9, seed=4):
    return whoosh(d, 120, 400, 600, 3000, seed) * np.linspace(0.2, 1, int(d * SR)) + 0.5 * np.sin(2 * np.pi * np.cumsum(np.linspace(45, 70, int(d * SR))) / SR) * env(d, 0.3, 0.3)
def roar(d=1.6, seed=5):
    t = tt(d); r = np.random.default_rng(seed)
    f0 = 95 + 25 * np.exp(-t * 2) + 6 * np.sin(2 * np.pi * 5 * t)
    growl = np.sin(2 * np.pi * np.cumsum(f0) / SR) * (0.6 + 0.4 * np.sin(2 * np.pi * 28 * t))
    body = bandnoise(d, 250, 1400, seed) * (0.7 + 0.3 * np.sin(2 * np.pi * 17 * t)) + 0.6 * bandnoise(d, 600, 2600, seed + 1)
    e = np.minimum(1, t / 0.08) * np.exp(-np.maximum(0, t - 0.5) * 2.2)
    return (0.7 * growl + 0.8 * body) * e
def boom(d=1.2):
    t = tt(d); f = 34 + 40 * np.exp(-t * 8); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 3) * np.minimum(1, t / 0.005)

# ---- cut-paper set (vox look, owner Dec 7 2026 "keep upgrading"): paper landing, marker swipe, stamp, chip riffle, pen scribble, camera swish ----
def paperslap(seed=0):
    d = 0.11; t = tt(d); x = bandnoise(d, 900, 6500, seed) * np.exp(-t * 55); th = np.sin(2 * np.pi * 120 * t) * np.exp(-t * 60) * 0.35
    return (x + th) * env(d, 0.002, 0.03)
def markerswipe(seed=0):
    d = 0.42; t = tt(d); x = bandnoise(d, 2600, 7500, seed) * (0.4 + 0.6 * np.sin(np.pi * t / d)) * (0.75 + 0.25 * np.sin(2 * np.pi * 23 * t))
    return x * env(d, 0.03, 0.08)
def stampthud(seed=0):
    d = 0.35; t = tt(d); low = np.sin(2 * np.pi * 85 * t) * np.exp(-t * 18); click = bandnoise(d, 1500, 6000, seed) * np.exp(-t * 90) * 0.6
    return (low + click) * env(d, 0.002, 0.08)
def riffle(d=2.4, seed=0):
    out = np.zeros(int(d * SR)); r = np.random.default_rng(seed)
    for k in range(60):
        at = d * (k / 60) ** 0.8 + r.uniform(0, 0.02); c = paperslap(seed + k) * 0.35; i = int(at * SR); out[i:i + len(c)] += c[: max(0, len(out) - i)]
    return out
def scribble(d=1.2, seed=0):
    t = tt(d); x = bandnoise(d, 1500, 5200, seed) * (0.5 + 0.5 * np.abs(np.sin(2 * np.pi * 7.5 * t))); return x * env(d, 0.05, 0.15)
# ---- music hits + more paper (vox kit v3, owner Dec 7 2026 "do all"): hit on a reveal / stamp, riser into it, sting, tear, cute reactions ----
def hit(seed=0):
    d = 0.9; t = tt(d); sub = np.sin(2 * np.pi * np.cumsum(48 + 60 * np.exp(-t * 14)) / SR) * np.exp(-t * 4.5)
    snap = bandnoise(d, 1800, 9000, seed) * np.exp(-t * 35) * 0.5; body = bandnoise(d, 150, 900, seed + 1) * np.exp(-t * 12) * 0.4
    return (sub + snap + body) * np.minimum(1, t / 0.003)
def sting(seed=0):
    d = 1.6; t = tt(d); y = np.zeros_like(t)
    for k, f in enumerate([523.25, 659.25, 783.99, 1046.5]): y += np.sin(2 * np.pi * f * t + k) * np.exp(-t * (2.2 + k * 0.4)) / (1 + 0.3 * k)
    h = hit(seed); y = 0.55 * y * np.minimum(1, t / 0.01); y[: len(h)] += 0.6 * h; return y
def tear(d=0.55, seed=0):
    t = tt(d); r = np.random.default_rng(seed); am = np.clip(r.standard_normal(len(t) // 220 + 1).repeat(220)[: len(t)] * 0.6 + 0.7, 0, 1.4)
    return (bandnoise(d, 700, 7000, seed) * am + 0.4 * bandnoise(d, 150, 700, seed + 1)) * env(d, 0.01, 0.12) * np.linspace(1, 0.6, len(t))
def boing(seed=0):
    d = 0.45; t = tt(d); f = 330 + 220 * np.sin(2 * np.pi * 7 * t) * np.exp(-t * 6); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 7) * 0.7
def pop_(seed=0):
    d = 0.12; t = tt(d); f = 900 - 500 * t / d; return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 40)

# ---- real recordings: drop openly licensed one-shots into scripts/foley_samples/<type>_*.wav (48 kHz mono/stereo; credits in CREDITS.tsv there).
# When a type has recordings, they are used (a different one per event); otherwise the synth above is the fallback.
SAMP_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "foley_samples"); _SAMP = {}
def sample(ty, seed, fallback):
    if ty not in _SAMP:
        fs = sorted(f for f in (os.listdir(SAMP_DIR) if os.path.isdir(SAMP_DIR) else []) if f.startswith(ty + "_") and f.endswith(".wav")); L = []
        for f in fs:
            w = wave.open(os.path.join(SAMP_DIR, f)); a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float64).reshape(-1, w.getnchannels()).mean(1) / 32768
            if w.getframerate() != SR: a = np.interp(np.arange(0, len(a), w.getframerate() / SR), np.arange(len(a)), a)
            w.close(); L.append(a / (np.abs(a).max() + 1e-9))
        _SAMP[ty] = L
    L = _SAMP[ty]; return L[seed % len(L)] if L else fallback()

def main(reel, evf, mix_in, mix_out):
    src = os.path.join(reel, "src"); tl = json.load(open(os.path.join(src, "timeline_short.json" if os.path.exists(os.path.join(src, "timeline_short.json")) else "timeline.json")))
    evs = sorted(json.load(open(evf)), key=lambda e: e["t"])
    w = wave.open(mix_in); x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float64).reshape(-1, w.getnchannels()) / 32768; sr = w.getframerate(); w.close()
    assert sr == SR, sr
    if x.shape[1] == 1: x = np.repeat(x, 2, 1)
    N = len(x); fx = np.zeros((N, 2)); amb = np.zeros((N, 2))
    def place(b, sig, t0, g=1.0, pan=0.0):
        i = int(t0 * SR)
        if i >= N or len(sig) == 0: return
        sig = sig[: N - i]; l = np.cos((pan + 1) * np.pi / 4) * 1.414; r_ = np.sin((pan + 1) * np.pi / 4) * 1.414
        b[i:i + len(sig), 0] += sig * g * l; b[i:i + len(sig), 1] += sig * g * r_
    # ambience: one segment per run of the same set kind (scene events), 0.6 s crossfades
    sc = [e for e in evs if e["type"] == "scene"]; segs = []
    for e in sc:
        if segs and segs[-1][2] == e["kind"]: continue
        if segs: segs[-1][1] = e["t"]
        segs.append([e["t"], N / SR, e["kind"]])
    for a, b, kind in segs:
        if kind not in AMB or b - a < 0.3: continue
        d = b - a + 0.6
        for k, (fn, g) in enumerate(AMB[kind]): place(amb, fn(d) * env(d, 0.6, 0.6), max(0, a - 0.3), g, (-0.4, 0.4)[k % 2])
    n_ev = {}
    for e in evs:
        t, ty = e["t"], e["type"]; n_ev[ty] = n_ev.get(ty, 0) + 1
        if ty == "step": place(fx, step(e.get("g", 1), int(t * 100)), t, 0.5 * e.get("g", 1), 0.6 * e.get("pan", 0))
        elif ty == "cut" and e.get("cut") == "whip": place(fx, whoosh(0.55, seed=int(t * 10)), t - 0.15, 0.55)
        elif ty == "cut" and e.get("cut") == "match": place(fx, whoosh(0.45, 400, 1500, 300, 1200, seed=int(t * 10)), t - 0.1, 0.28)
        elif ty == "cut" and e.get("cut") == "glow": place(fx, shimmer(1.6, 1320, int(t)), t, 0.32)
        elif ty == "cut" and e.get("cut") == "paint": place(fx, whoosh(0.8, 150, 600, 500, 2200, seed=int(t * 10)), t - 0.1, 0.22); place(fx, shimmer(1.2, 660, int(t) + 5), t + 0.15, 0.12)   # v7 paint bleed: soft wet swell
        elif ty == "thunder": place(fx, boom(2.2), t + 0.05, 0.6); place(fx, crackle(1.0, int(t * 3)) , t, 0.4); place(fx, rumble(3.0, int(t)) * env(3.0, 0.2, 1.5), t + 0.2, 0.7)   # v7 storm
        elif ty == "bless": place(fx, shimmer(1.8, 1760, int(t) + 3), t, 0.3, 0.2)
        elif ty == "birds": place(fx, wings(int(t)), t + 0.3, 0.25, -0.5); place(fx, chirp(int(t * 7)), t + 0.8, 0.2, 0.5)
        elif ty == "hook": place(fx, boom(), 0.0, 0.55); place(fx, shimmer(1.2, 990, 9), 0.05, 0.18)
        elif ty == "paper": place(fx, sample("paper", int(t * 100), lambda: paperslap(int(t * 100))), t, 0.42 * e.get("g", 1), 0.3 * np.sin(t * 3))
        elif ty == "marker": place(fx, sample("marker", int(t * 100), lambda: markerswipe(int(t * 100))), t, 0.18)
        elif ty == "stamp": place(fx, sample("stamp", int(t * 10), lambda: stampthud(int(t * 10))), t, 0.7)
        elif ty == "riffle": place(fx, riffle(e.get("d", 2.4), int(t)), t, 0.55)
        elif ty == "scribble": place(fx, scribble(e.get("d", 1.2), int(t * 10)), t, 0.22)
        elif ty == "hit": place(fx, hit(int(t * 10)), t, 0.55 * e.get("g", 1))
        elif ty == "riser": place(fx, rise(e.get("d", 0.9), int(t * 10)), t, 0.35 * e.get("g", 1))
        elif ty == "sting": place(fx, sting(int(t * 10)), t, 0.45 * e.get("g", 1))
        elif ty == "rip": place(fx, sample("rip", int(t * 10), lambda: tear(0.55, int(t * 10))), t, 0.55)
        elif ty == "whoosh2": place(fx, whoosh(0.7, 300, 1200, 900, 5000, seed=int(t * 10)), t, 0.4)
        elif ty == "boing": place(fx, boing(int(t * 10)), t, 0.3)
        elif ty == "gasp": place(fx, pop_(int(t * 10)), t, 0.35)
        elif ty == "glide": place(fx, whoosh(0.7, 200, 700, 700, 3000, seed=int(t * 10)), t, 0.3)
        elif ty == "kyaburst": place(fx, shimmer(1.4, 990, int(t)), t, 0.3); place(fx, paperslap(7), t, 0.4)
        elif ty == "roar": place(fx, roar(1.8, int(t)), t, 0.65 * e.get("g", 1)); place(fx, boom(1.4), t, 0.5)
    # duck under the voice: speech windows from the timeline
    speak = np.zeros(N)
    for s in tl["shots"]:
        if s.get("speech"): i0, i1 = int(max(0, s["vStart"] - 0.1) * SR), int((s["vStart"] + s["speech"] + 0.1) * SR); speak[i0:i1] = 1
    k = int(0.15 * SR); sm = np.convolve(speak, np.ones(k) / k, "same"); duck_amb = 1 - 0.55 * sm; duck_fx = 1 - 0.35 * sm
    ref = np.sqrt(np.mean(x ** 2)) + 1e-9
    amb = amb / (np.sqrt(np.mean(amb ** 2)) + 1e-9) * ref * 10 ** (-14 / 20) if np.any(amb) else amb   # beds ~20 dB under the voice after ducking
    y = x + amb * duck_amb[:, None] + fx * 0.5 * duck_fx[:, None]
    y = np.tanh(y * 1.2) / 1.2
    raw = mix_out + ".raw.wav"
    with wave.open(raw, "wb") as o:
        o.setnchannels(2); o.setsampwidth(2); o.setframerate(SR); o.writeframes((np.clip(y / (np.abs(y).max() + 1e-9) * 0.9, -1, 1) * 32767).astype(np.int16).tobytes())
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", raw, "-af", "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"], capture_output=True, text=True).stderr
    j = json.loads(r[r.rindex("{"): r.rindex("}") + 1])
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", raw, "-af", f"loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true", "-ar", str(SR), mix_out], check=True)
    os.remove(raw)
    print("foley:", ", ".join(f"{k} {v}" for k, v in sorted(n_ev.items()) if k != "qa"), "| sets:", " → ".join(f"{s[2]}@{s[0]:.1f}" for s in segs), "->", mix_out)

if __name__ == "__main__":
    main(*sys.argv[1:5])
