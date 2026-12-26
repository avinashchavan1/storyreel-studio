#!/usr/bin/env python3
"""Painted face -> moving face. Turns 4 aligned pictures of ONE head on flat green (1 normal, 2 eyes closed, 3 mouth open, 4 smile)
into a face pack the rich look can animate (engine/art/rich.js, ch.rich.face).

  python3 engine/py/face_pack.py <dir with NAME_1..4.png> NAME <series>/art/faces/<key>   needs: pip install opencv-python-headless

Writes base.webp (the cut-out head and neck) + eyes.webp / mouth.webp / smile.webp (vertical strips of in-between steps made with optical
flow, feathered patches) + pack.js ({w,h, unit, cx, cy, parts}). unit/cx/cy: head space (1 = the rig's head height), measured on the picture."""
import json, os, sys
import cv2, numpy as np
src, name, out = sys.argv[1:4]; SIZE = 1024; os.makedirs(out, exist_ok=True)
I = [cv2.imread(os.path.join(src, f"{name}_{i}.png")) for i in range(1, 5)]
assert all(i is not None for i in I), "need NAME_1.png .. NAME_4.png"
I = [cv2.resize(i, (SIZE, SIZE), interpolation=cv2.INTER_AREA).astype(np.float32) for i in I]; H = W = SIZE
def gray(a): return cv2.cvtColor(np.clip(a, 0, 255).astype(np.uint8), cv2.COLOR_BGR2GRAY)
for k in (1, 2, 3):                                   # a drifted picture cannot be used: say so
    (dx, dy), _ = cv2.phaseCorrelate(gray(I[0]).astype(np.float32), gray(I[k]).astype(np.float32))
    print(f"picture {k + 1}: shift {dx:.2f}, {dy:.2f} px"); assert abs(dx) + abs(dy) < 6, f"picture {k + 1} moved: ask for a redo"
    if abs(dx) + abs(dy) > 0.4: I[k] = cv2.warpAffine(I[k], np.float32([[1, 0, -dx], [0, 1, -dy]]), (W, H), borderMode=cv2.BORDER_REPLICATE)
bg = np.median(np.concatenate([I[0][:30].reshape(-1, 3), I[0][:, -30:].reshape(-1, 3)]), 0)
def key(a):                                           # soft green key; stones inside the head stay solid; no green fringe
    ex = a[..., 1] - np.maximum(a[..., 0], a[..., 2]); full = bg[1] - max(bg[0], bg[2])
    al = 1 - np.clip((ex - 0.08 * full) / (0.72 * full), 0, 1)
    n, lab, st, _ = cv2.connectedComponentsWithStats((al > 0.5).astype(np.uint8)); m = (lab == 1 + np.argmax(st[1:, 4])).astype(np.uint8)
    cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); solid = np.zeros_like(m); cv2.drawContours(solid, cs, -1, 1, -1)
    core = cv2.erode(solid, np.ones((9, 9), np.uint8)); near = cv2.dilate(solid, np.ones((7, 7), np.uint8)); al = np.where(core > 0, 1, al * near)
    # edge colour: taken from just inside the head (nearest solid pixel), so no green or pink fringe survives
    inner = cv2.erode(solid, np.ones((13, 13), np.uint8)); _, lb = cv2.distanceTransformWithLabels((1 - inner).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    ys_, xs_ = np.where(inner > 0); lut = np.zeros((lb.max() + 1, 3), np.float32); lut[lb[ys_, xs_]] = a[ys_, xs_]; near_c = cv2.GaussianBlur(lut[lb], (0, 0), 1.2)
    k_ = np.clip(cv2.GaussianBlur(core.astype(np.float32), (0, 0), 1.6), 0, 1)[..., None] * (al[..., None] > 0.98); return np.clip(a * k_ + near_c * (1 - k_), 0, 255), al
base, al = key(I[0]); yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
rows = np.where(al.max(1) > 0.5)[0]; bot = rows.max()
# the bust melts into the drawn body: fade the last part of the chest and the tips of the shoulders
w_at = (al[int(bot * 0.88)] > 0.5).nonzero()[0]; mx = (w_at.min() + w_at.max()) / 2; hw = (w_at.max() - w_at.min()) / 2
neck_y = bot - 0.17 * (bot - rows.min()); r = np.sqrt((np.maximum(0, yy - neck_y) / (bot - neck_y)) ** 2 + np.where(yy > neck_y, ((xx - mx) / hw) ** 2, 0) * 0.85)
al = np.where(yy > neck_y, al * np.clip((1.0 - r) / 0.42, 0, 1) ** 1.0, al)
def save(p, c, a): cv2.imwrite(p, np.dstack([c, a * 255]).round().clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 94])
save(os.path.join(out, "base.webp"), base, al)
dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
def warp(a, fx, fy): return cv2.remap(a, xx + fx.astype(np.float32), yy + fy.astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
parts = {}
for part, k, n in (("eyes", 1, 5), ("mouth", 2, 8), ("smile", 3, 6)):
    a, b = base, key(I[k])[0]; d = cv2.GaussianBlur(np.abs(I[k] - I[0]).max(2), (0, 0), 3); m = (d > 12).astype(np.uint8)
    cnt, lab, st, _ = cv2.connectedComponentsWithStats(cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((25, 25), np.uint8)))
    keep = np.isin(lab, [i for i in range(1, cnt) if st[i, 4] > 250]).astype(np.uint8); soft = cv2.GaussianBlur(cv2.dilate(keep, np.ones((17, 17), np.uint8)).astype(np.float32), (0, 0), 5)
    ys, xs = np.where(soft > 0.01); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    F = cv2.GaussianBlur(dis.calc(gray(a), gray(b), None), (0, 0), 2.0); strip_c, strip_a = [], []; al2 = key(I[k])[1]
    for i in range(1, n + 1):
        t = i / n; c = (1 - t) * warp(a, -t * F[..., 0], -t * F[..., 1]) + t * warp(b, (1 - t) * F[..., 0], (1 - t) * F[..., 1])
        if part == "eyes":                             # a lid that slides down: the closed eye squeezed upward to the lid's height, the open eye below it
            top, lash = y0 + 0.27 * (y1 - y0), y0 + 0.69 * (y1 - y0); q = 0.12 + 0.88 * t; lid = top + (lash - top) * q
            my = np.where(yy < top, yy, top + (yy - top) / q); down = cv2.remap(b, xx, my.astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
            u = 1.0 if i == n else 1 - np.clip((yy - (lid + 5)) / 5, 0, 1)[..., None]; c = down * u + a * (1 - u)
        strip_c.append(c[y0:y1, x0:x1]); strip_a.append((soft * np.maximum(al, al2 * (al2 > 0.5)))[y0:y1, x0:x1])
    save(os.path.join(out, f"{part}.webp"), np.vstack(strip_c), np.vstack(strip_a)); parts[part] = dict(x=int(x0), y=int(y0), w=int(x1 - x0), h=int(y1 - y0), n=n); print(part, parts[part])
# head space from the features that moved: eye line and mouth line (rich head: eyes at y -0.04, mouth at 0.315; between the eyes / mouth x about 0.165)
e, mo = parts["eyes"], json.loads(json.dumps(parts["mouth"])); ov = json.load(open(os.path.join(out, "fit.json"))) if os.path.exists(os.path.join(out, "fit.json")) else {}
ey = e["y"] + e["h"] * 0.5; fit = dict(unit=SIZE * 0.5, cx=e["x"] + e["w"] * 0.5 - 0.15 * SIZE * 0.5, cy=ey + 0.04 * SIZE * 0.5); fit.update(ov)
chest = np.median(base[int(neck_y) - 12:int(neck_y) + 6, int(mx) - 40:int(mx) + 60].reshape(-1, 3), 0)[::-1]
json.dump(dict(w=W, h=H, parts=parts, skin="#%02x%02x%02x" % tuple(int(v) for v in chest), **{k: round(float(v), 2) for k, v in fit.items()}), open(os.path.join(out, "pack.json"), "w")); print(open(os.path.join(out, "pack.json")).read())
