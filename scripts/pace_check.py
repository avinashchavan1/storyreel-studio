#!/usr/bin/env python3
"""Pacing check (owner, 7 Dec 2026: "tighter pacing"): something should visibly change every 1.5–2 s.
  python3 scripts/pace_check.py <video.mp4> [max_gap_s=2.0]
Samples the video at 12 fps (small greyscale frames), marks a "beat" wherever part of the picture changes clearly
(a 3x3 grid; a cell's mean change above the threshold counts, so a slow camera drift alone does not), and lists every stretch
longer than max_gap_s without a beat, with the timestamps to fix. Exit code 1 when any stretch is found."""
import subprocess, sys
import numpy as np

def frames(path, w=90, h=160, fps=12):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-vf", f"fps={fps},scale={w}:{h},format=gray", "-f", "rawvideo", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, h, w).astype(np.float32), fps

def main(path, max_gap=2.0, thr=6.0):
    F, fps = frames(path); n = len(F); beats = []
    for i in range(1, n):
        d = np.abs(F[i] - F[i - 1]); cells = [d[r * 53:(r + 1) * 53, c * 30:(c + 1) * 30].mean() for r in range(3) for c in range(3)]
        if max(cells) > thr: beats.append(i / fps)
    gaps, last = [], 0.0
    for t in beats + [n / fps]:
        if t - last > max_gap: gaps.append((last, t))
        last = t
    print(f"{path}: {len(beats)} change frames over {n / fps:.1f}s; still stretches > {max_gap}s: {len(gaps)}")
    for a, b in gaps: print(f"  {a:6.2f}s → {b:6.2f}s  ({b - a:.1f}s without a visible change)")
    return 1 if gaps else 0

if __name__ == "__main__":
    sys.exit(main(sys.argv[1], float(sys.argv[2]) if len(sys.argv) > 2 else 2.0))
