// ===== RICH figures (trial, Dec 22 2026; owner: "character upgrades visually") — LOOK=rich, off by default =====
// A second drawing of the same rig: the poses, the return values and the shots do not change, only how a person is painted.
//  1 a three-quarter face (both eyes, the nose inside the face, a real jaw) on a short neck, the head a little larger
//  2 a body with shoulders, chest, muscles, elbows, wrists; the weight on real feet
//  3 a face of one's own: ch.rich = { jaw, eye, nose, brow, lip, round, beard: 'none'|'stubble'|'short'|'long', mous: 0|1|2, crown: 'kirita'|'sun'|'mor'|'band'|'none',
//    build (1 = lean, 1.15 = warrior), tilak: 'u'|'line'|'dot'|'tri', armor, ear: 'drop'|'sun'|'makara'|'none', hairCurl, garland: 'flowers'|'none' }
//  4 costume: silk with a woven gold border, pleats, a tied sash, layered jewellery, a flower garland
// PROPORTIONS (checked Dec 22 2026; classical face canons + Loomis figure): brow-nose = nose-chin; eye gap = one eye; nose = the eye gap, mouth = 1.5 noses, the mouth line a
// third below the nose, the ear from brow to nose base; the figure 7+ heads (7.5 real, 8 ideal), shoulders 2 1/3 heads, hips 1.5, crotch at half height, elbow at the waist, wrist at the crotch.
// Not yet redrawn (they keep the hi-fi rig): women, vanaras, demons, children drawn by their own functions.
const RICH = () => typeof LK !== 'undefined' && LK && LK.rich;
const RICH_DEF = { jaw: 1, eye: 1, nose: 1, brow: 1, lip: 1, round: 0, beard: 'none', mous: 0, crown: 'kirita', build: 1, tilak: 'line', ear: 'drop', hairCurl: 0.5, garland: 'none', muscle: 1 };   // muscle: 1 = warrior, 0.4 = soft and graceful
const richOf = ch => { const d = Object.assign({}, RICH_DEF, ch.god ? {} : { crown: ch.band ? 'band' : 'none' }, ch.sage ? { beard: 'long', mous: 2 } : {}, ch.rich || {}); if (ch.plain) { d.ear = 'none'; } return d; };
const richCan = ch => RICH() && !ch.vanara && !ch.bear && (ch.kind === 'man' || (ch.kind === 'monk' && ch.sage));

// ---------- drawing helpers ----------
// a tapered smooth shape along a centre line; returns a Path2D (fill it, clip to it)
function rTube(pts, ws, n = 22, cap = true) {
  const c = [], N = pts.length, at = i => pts[clamp(i, 0, N - 1)];
  for (let i = 0; i <= n; i++) { const u = i / n * (N - 1), s = Math.min(N - 2, Math.floor(u)), f = u - s, a = at(s - 1), b = at(s), d = at(s + 1), e = at(s + 2), q = k => 0.5 * (2 * b[k] + (d[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * f * f + (3 * b[k] - a[k] - 3 * d[k] + e[k]) * f * f * f);
    c.push([q(0), q(1), lerp(ws[s], ws[s + 1], sm(f))]); }
  const P2 = new Path2D(), L = [], R = [];
  c.forEach((q, i) => { const a = c[Math.max(0, i - 1)], b = c[Math.min(n, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; L.push([q[0] - dy / l * q[2] / 2, q[1] + dx / l * q[2] / 2]); R.push([q[0] + dy / l * q[2] / 2, q[1] - dx / l * q[2] / 2]); });
  L.forEach((q, i) => i ? P2.lineTo(q[0], q[1]) : P2.moveTo(q[0], q[1])); R.reverse().forEach(q => P2.lineTo(q[0], q[1])); P2.closePath();
  if (cap) for (const e of [c[n], c[0]]) { P2.moveTo(e[0] + e[2] / 2, e[1]); P2.arc(e[0], e[1], e[2] / 2, 0, TAU, true); }   // same winding as the sides, or the overlap turns into a hole
  P2.mid = c; return P2;
}
function rPath(pts, tension = 0.5) { const p = new Path2D(); curve(p, pts, true, tension); return p; }
function rFill(x, path, col) { x.globalAlpha = 1; x.fillStyle = col; x.fill(path); }
function rClip(x, path, fn) { x.save(); x.clip(path); fn(); x.restore(); }
// a soft stroke: the same line in a few widths, so its edge fades (no filters: fast and still)
function rSoft(x, pts, w, col, a) { const n = 10, q = 1 - Math.pow(1 - Math.min(a, 0.95), 1 / (n * 0.62)); for (let i = 1; i <= n; i++) line(x, pts, w * i / n, col, q); }
function rTubeShade(x, path, w, sh, li, k = 1) {   // round: dark on the back edge, a light ridge toward the front
  rClip(x, path, () => { const m = path.mid, off = s => m.filter((_, i) => i % 3 === 0 || i === m.length - 1).map(q => [q[0] + s, q[1] + Math.abs(s) * 0.15]); rSoft(x, off(-w * 0.5), w * 0.75, sh, 0.62 * k); rSoft(x, off(w * 0.16), w * 0.34, li, 0.3 * k); });
}
// skin in planes: a clean shadow down the back edge with a darker core, a narrow light on the front (matches the face)
function rTubePlane(x, path, w, sh, li, k = 1) { rClip(x, path, () => { const m = path.mid, off = f => m.filter((_, i) => i % 2 === 0 || i === m.length - 1).map(q => [q[0] - q[2] * f, q[1]]); line(x, off(0.52), w * 0.62, sh, 0.34 * k); line(x, off(0.62), w * 0.4, sh, 0.34 * k); line(x, off(-0.18), w * 0.2, li, 0.16 * k); }); }
let RPAINT = false;   // true while a figure with a painted face is drawn: antique gold, deeper modelling, brush texture
const RGP = [[0, '#3e210a'], [0.18, '#8a5a1e'], [0.38, '#d9ab52'], [0.47, '#f0d089'], [0.6, '#b98030'], [0.82, '#7a4a18'], [1, '#381c08']];
function rGold(x, x0, y0, x1, y1) { const g = x.createLinearGradient(x0, y0, x1, y1); (RPAINT ? RGP : [[0, '#8c5a16'], [0.2, '#d99a2e'], [0.42, '#ffe9a0'], [0.58, '#f2bd48'], [0.82, '#b9781f'], [1, '#7a4a12']]).forEach(s => g.addColorStop(s[0], s[1])); return g; }
const rG = (bright, painted) => RPAINT ? painted : bright;
function rGem(x, px, py, r, col = '#c4162a') { dab(x, px, py, r * 1.32, r * 1.45, 0, '#8c5a16'); dab(x, px, py, r * 1.18, r * 1.3, 0, '#ffe08a'); dab(x, px, py, r, r * 1.12, 0, mix(col, '#200008', 0.35)); dab(x, px, py + r * 0.15, r * 0.8, r * 0.85, 0, col); dab(x, px - r * 0.3, py - r * 0.4, r * 0.28, r * 0.22, -0.5, '#ffffff', 0.9); }
function rPearl(x, px, py, r) { dab(x, px, py, r, r, 0, '#c9b698'); dab(x, px - r * 0.12, py - r * 0.15, r * 0.8, r * 0.8, 0, '#fbf4e4'); dab(x, px - r * 0.3, py - r * 0.35, r * 0.28, r * 0.28, 0, '#ffffff'); }
function rBand(x, pts, w, col = null) {
  if (!RPAINT) { line(x, pts, w, '#7a4a12'); line(x, pts, w * 0.82, col || '#e0a636'); line(x, pts, w * 0.26, '#ffeeb0', 0.85); return; }
  line(x, pts, w * 1.06, '#2e1606'); line(x, pts, w * 0.9, '#7c4e1a'); line(x, pts.map(q => [q[0], q[1] - w * 0.08]), w * 0.6, '#b98434'); line(x, pts.map(q => [q[0], q[1] - w * 0.17]), w * 0.22, '#ecca80', 0.9);
  const t = rTube(pts, pts.map(() => w), 26, false).mid; for (let i = 1; i < t.length - 1; i++) { dab(x, t[i][0], t[i][1] + w * 0.12, w * 0.15, w * 0.15, 0, '#4a280c', 0.8); dab(x, t[i][0] - w * 0.03, t[i][1] + w * 0.07, w * 0.09, w * 0.09, 0, '#f0d490', 0.85); }
}
// a still brush texture laid on a painted figure's body (generated once, moves with the figure, never boils)
let RBRUSH = null;
function rBrush() { if (RBRUSH) return RBRUSH; const c = mk(512, 512), x = c.getContext('2d'), q = rng(77); for (let i = 0; i < 1500; i++) { const a = 1.1 + (q() - 0.5) * 1.3, L = 14 + q() * 46, px = q() * 512, py = q() * 512, l = q() < 0.5; for (const [ox, oy] of [[0, 0], [512, 0], [-512, 0], [0, 512], [0, -512]]) stroke(x, px + ox, py + oy, px + ox + Math.cos(a) * L, py + oy + Math.sin(a) * L, 1.5 + q() * 5, l ? '#ffe2b0' : '#2a1004', 0.03 + q() * 0.05, (q() - 0.5) * 0.3); } return RBRUSH = c; }

// a skin shadow that stays warm and clean (the old rig's shade colours are greyish-mauve and made limbs look like clay)
function rSkinSh(sk, sh) { const c = rgb(sk), m = c[2] > c[0] ? [0.5, 0.5, 0.68] : [0.7, 0.52, 0.42]; return mix(toHex(c.map((v, i) => v * m[i])), sh, 0.22); }
function rWarm(ch) { const F = ch.rich && FACES[ch.rich.face]; if (F) { if (!F.ch) F.ch = Object.assign({}, ch, { skin: F.skin, skinSh: mix(F.skin, '#4a1c0a', 0.62), cloth: mix(ch.cloth, '#8a5a14', 0.3), clothSh: mix(ch.clothSh, '#3a1c08', 0.4), sash: mix(ch.sash || ch.cloth, '#3a0a0a', 0.25) }); return Object.assign(F.ch, { rich: ch.rich }); } const c = (ch._rich && ch._rich.rich === ch.rich && ch._rich) || (ch._rich = Object.assign({}, ch, { skin: rgb(ch.skin)[2] > rgb(ch.skin)[0] ? mix(ch.skin, '#5a7ad8', 0.25) : mix(ch.skin, '#e8a068', 0.22) })); if (!c._ok) { c.skinSh = rSkinSh(c.skin, ch.skinSh); c._ok = 1; } return c; }

// ---------- the head (head space: 1 = the height of the face, facing +x, three-quarter) ----------
function rFacePts(R) { const j = R.jaw - 1, r = R.round; return [[-0.05, -0.5], [0.2, -0.47], [0.36, -0.33], [0.392, -0.2], [0.386, -0.12], [0.362, -0.045], [0.38, 0.02], [0.394, 0.085], [0.378 + r * 0.012, 0.16], [0.35 + j * 0.05 + r * 0.02, 0.26], [0.325 + j * 0.1 + r * 0.03, 0.36], [0.285 + j * 0.1, 0.445], [0.225 + j * 0.06, 0.498], [0.14, 0.506], [0.06 - j * 0.06, 0.488], [-0.08 - j * 0.08 - r * 0.02, 0.41], [-0.215 - j * 0.12, 0.305 + j * 0.05], [-0.275 - j * 0.07, 0.19], [-0.32, 0.03], [-0.385, -0.2], [-0.29, -0.42]]; }
// one crisp shadow or light plane (the channel's illustrated look: shapes, not blur)
function rPlane(x, pts, col, a, t = 0.4) { x.save(); x.globalAlpha = a; x.fillStyle = col; x.fill(rPath(pts, t)); x.restore(); }
function rEye(x, ex, ey, w, h, p, R, far, ch) {
  const open = clamp(p.eye, 0, 1.25), lash = '#17100f', dir = far ? 1 : -1, in_ = ex - dir * w, out = ex + dir * w;
  if (open < 0.18) { line(x, [[in_, ey + 0.004], [ex, ey + h * 0.75], [out, ey - 0.004]], 0.017, lash); line(x, [[in_ + dir * 0.02, ey - h * 0.6], [ex, ey - h * 0.35], [out - dir * 0.01, ey - h * 0.55]], 0.008, ch.skinSh, 0.6); return; }
  const T = ey - h * 1.75 * open, B = ey + h * 1.15 * open, shape = () => { x.beginPath(); x.moveTo(in_, ey + 0.012); x.bezierCurveTo(in_ + dir * w * 0.45, T, out - dir * w * 0.55, T, out, ey - 0.012); x.bezierCurveTo(out - dir * w * 0.5, B, in_ + dir * w * 0.6, B, in_, ey + 0.012); x.closePath(); };
  x.save(); shape(); x.fillStyle = '#f1e7da'; x.fill(); x.clip();
  const ix = ex + p.gaze[0] * w * 0.36, iy = ey - h * 0.08 + p.gaze[1] * h * 0.6, ir = h * 1.3, g = x.createRadialGradient(ix, iy + ir * 0.35, ir * 0.1, ix, iy, ir), ic = R.iris || '#4a2410';
  g.addColorStop(0, mix(ic, '#e09a50', 0.6)); g.addColorStop(0.6, ic); g.addColorStop(1, '#120705'); x.fillStyle = g; x.beginPath(); x.ellipse(ix, iy, ir * 0.94, ir, 0, 0, TAU); x.fill();
  dab(x, ix, iy, ir * 0.44, ir * 0.46, 0, '#050304'); dab(x, ix - ir * 0.32, iy - ir * 0.36, ir * 0.25, ir * 0.25, 0, '#ffffff'); dab(x, ix + ir * 0.34, iy + ir * 0.36, ir * 0.1, ir * 0.1, 0, '#ffffff', 0.7);
  const s = x.createLinearGradient(0, T, 0, T + h * 1.7); s.addColorStop(0, 'rgba(50,20,24,0.55)'); s.addColorStop(1, 'rgba(50,20,24,0)'); x.fillStyle = s; x.fillRect(ex - w * 1.3, T - 0.03, w * 2.6, h * 2);
  dab(x, in_ + dir * 0.012, ey + 0.01, 0.014, 0.011, 0, '#d88a80', 0.8); x.restore();
  x.lineCap = 'round'; x.strokeStyle = lash; x.lineWidth = 0.0185; x.beginPath(); x.moveTo(in_, ey + 0.012); x.bezierCurveTo(in_ + dir * w * 0.45, T, out - dir * w * 0.55, T, out + dir * 0.012, ey - 0.018); x.stroke();
  x.lineWidth = 0.009; x.globalAlpha = 0.6; x.beginPath(); x.moveTo(in_ + dir * 0.02, ey + 0.02); x.bezierCurveTo(in_ + dir * w * 0.6, B, out - dir * w * 0.5, B, out, ey - 0.006); x.stroke();
  x.strokeStyle = ch.skinSh; x.lineWidth = 0.011; x.globalAlpha = 0.7; x.beginPath(); x.moveTo(in_ + dir * 0.015, ey - h * 0.7 * open - 0.01); x.bezierCurveTo(in_ + dir * w * 0.5, T - 0.02, out - dir * w * 0.5, T - 0.022, out + dir * 0.016, ey - 0.032); x.stroke(); x.globalAlpha = 1;
}
function rBrow(x, pts, w, col) { const t = rTube(pts, [w * 0.62, w * 0.95, w * 0.72, w * 0.14], 14); rFill(x, t, col); }
function rHairBack(x, ch, p, R) {
  const t = typeof NOW_T === 'number' ? NOW_T : 0, sw = 0.02 * Math.sin(t * 1.2) + (p.swing || 0) * 0.05, h = ch.hair, hi = mix(h, ch.elder || rgb(h)[0] > 120 ? '#8a8078' : '#6a6490', 0.4), len = ch.kind === 'monk' ? 0.82 : 0.76;
  rFill(x, rPath([[-0.3, -0.45], [-0.53, -0.2], [-0.6, 0.15], [-0.63 + sw, 0.5], [-0.56 + sw, len], [-0.36 + sw, len + 0.06], [-0.12, len - 0.04], [0.0, 0.42], [0.1, 0.2], [0.2, -0.1], [0.1, -0.4]]), h);
  for (let i = 0; i < 8; i++) { const a = -0.56 + i * 0.065; line(x, [[a + 0.1, -0.1], [a - 0.02 + 0.03 * Math.sin(i * 2), 0.28], [a + sw + 0.04 * Math.sin(i * 3 + 1), len - 0.02 - (i % 3) * 0.05]], 0.012, i % 2 ? hi : mix(h, '#000000', 0.4), 0.45); }
  if (R.hairCurl > 0.2) for (let i = 0; i < 6; i++) { const cx = -0.58 + i * 0.09 + sw, cy = len + 0.02 - Math.abs(i - 2) * 0.02; dab(x, cx, cy, 0.062, 0.058, 0, h); line(x, [[cx - 0.03, cy - 0.02], [cx, cy + 0.028], [cx + 0.03, cy - 0.01], [cx + 0.004, cy - 0.022]], 0.01, hi, 0.55); }
}
function rEar(x, ch, R, sw) {
  const c = mix(ch.skin, ch.skinSh, 0.22); rFill(x, rPath([[-0.335, -0.11], [-0.385, -0.152], [-0.44, -0.11], [-0.437, -0.01], [-0.41, 0.09], [-0.375, 0.178], [-0.335, 0.165], [-0.325, 0.03]]), c); line(x, [[-0.35, -0.1], [-0.392, -0.118], [-0.415, -0.07], [-0.408, 0.01], [-0.385, 0.08]], 0.012, ch.skinSh, 0.8); line(x, [[-0.352, -0.04], [-0.382, -0.03], [-0.378, 0.04], [-0.352, 0.075]], 0.012, ch.skinSh, 0.7);
  if (R.ear === 'none') return; const ex = -0.368 + sw * 0.5, ey = 0.2;
  if (R.ear === 'sun') { glow(x, ex, ey + 0.08, 0.26, '#ffd870', 0.55); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; stroke(x, ex, ey + 0.08, ex + Math.cos(a) * 0.108, ey + 0.08 + Math.sin(a) * 0.108, 0.02, '#c8862a'); } dab(x, ex, ey + 0.08, 0.082, 0.082, 0, '#8c5a16'); dab(x, ex, ey + 0.08, 0.074, 0.074, 0, '#f6c650'); dab(x, ex, ey + 0.08, 0.05, 0.05, 0, '#fff0b4'); rGem(x, ex, ey + 0.08, 0.026, '#d8481a'); }
  else if (R.ear === 'makara') { line(x, [[ex, ey - 0.03], [ex - 0.055, ey + 0.05], [ex - 0.01, ey + 0.13], [ex + 0.05, ey + 0.08], [ex + 0.02, ey + 0.03]], 0.036, '#8c5a16'); line(x, [[ex, ey - 0.03], [ex - 0.055, ey + 0.05], [ex - 0.01, ey + 0.13], [ex + 0.05, ey + 0.08], [ex + 0.02, ey + 0.03]], 0.026, '#f2bd48'); rGem(x, ex, ey + 0.065, 0.018, '#1a8a6a'); rPearl(x, ex - 0.01, ey + 0.175, 0.02); }
  else { dab(x, ex, ey - 0.02, 0.034, 0.034, 0, '#8c5a16'); dab(x, ex, ey - 0.02, 0.028, 0.028, 0, '#f6c650'); poly(x, [[ex - 0.045, ey + 0.09], [ex, ey + 0.005], [ex + 0.045, ey + 0.09]], '#e0a636'); dab(x, ex, ey + 0.09, 0.047, 0.02, 0, '#ffe08a'); for (let i = -1; i <= 1; i++) rPearl(x, ex + i * 0.03, ey + 0.122, 0.014); }
}
function rCrown(x, ch, R) {
  const c = R.crown; if (c === 'none') return; const g = rGold(x, -0.46, 0, 0.44, 0), FC = 0.13;   // FC: the middle of the face (the front of the crown)
  if (c === 'band') { rBand(x, [[-0.45, -0.32], [-0.2, -0.345], [0.12, -0.36], [0.38, -0.36]], 0.075); rGem(x, FC, -0.37, 0.036); return; }
  const base = [[-0.47, -0.3], [-0.24, -0.315], [0.1, -0.335], [0.39, -0.37]], H0 = c === 'sun' ? -0.86 : c === 'mor' ? -0.9 : c === 'low' ? -0.8 : -1.1;
  if (c === 'sun') { for (let i = 0; i < 9; i++) { const a = -Math.PI * (0.1 + 0.8 * i / 8), l = i % 2 ? 0.2 : 0.29, cx = 0, cy = -0.55, r0 = 0.3; const bx = cx + Math.cos(a) * r0, by = cy + Math.sin(a) * r0 * 0.9, tx = cx + Math.cos(a) * (r0 + l), ty = cy + Math.sin(a) * (r0 + l), nx = -Math.sin(a) * 0.05, ny = Math.cos(a) * 0.05; poly(x, [[bx - nx, by - ny], [tx, ty], [bx + nx, by + ny]], i % 2 ? '#d98a24' : '#f6c650'); stroke(x, bx, by, lerp(bx, tx, 0.8), lerp(by, ty, 0.8), 0.012, '#fff0b4', 0.8); } }
  const body = c === 'low' ? rPath([[-0.47, -0.32], [-0.5, -0.5], [-0.36, -0.6], [-0.22, -0.56], [-0.08, -0.7], [0.04, -0.66], [FC, H0 - 0.06], [0.22, -0.66], [0.31, -0.68], [0.38, -0.55], [0.44, -0.58], [0.41, -0.38], [0.1, -0.33], [-0.24, -0.31]], 0.32)
    : rPath([[-0.47, -0.32], [-0.485, -0.52], [-0.38, -0.7], [-0.24, H0 + 0.14], [-0.02, H0], [0.2, H0 + 0.14], [0.34, -0.72], [0.425, -0.55], [0.4, -0.38], [0.1, -0.33], [-0.24, -0.31]], 0.45);
  rFill(x, body, g); x.strokeStyle = '#6a3e0e'; x.lineWidth = 0.014; x.stroke(body);
  rClip(x, body, () => {
    if (c !== 'low') for (const [y, s] of [[-0.56, 0.44], [-0.74, 0.36], [H0 + 0.17, 0.24]]) { if (y < H0 + 0.1) continue; line(x, [[-s - 0.06, y + 0.03], [FC - 0.05, y + 0.035], [s, y - 0.01]], 0.03, '#7a4a12', 0.75); line(x, [[-s - 0.06, y + 0.018], [FC - 0.05, y + 0.023], [s, y - 0.022]], 0.013, '#fff0b4', 0.9); }
    for (let i = 0; i < 7; i++) { const px = -0.4 + i * 0.125; line(x, [[px - 0.045, -0.44], [px, -0.525], [px + 0.045, -0.445]], 0.013, '#7a4a12', 0.7); dab(x, px, -0.462, 0.014, 0.018, 0, i % 2 ? '#1a7a5a' : '#b41a2a', 0.95); }
    rSoft(x, [[-0.5, -0.35], [-0.46, -0.7], [-0.3, H0]], 0.2, '#5a300a', 0.55);
  });
  if (c !== 'low') { dab(x, -0.02, H0 - 0.035, 0.05, 0.055, 0, '#8c5a16'); dab(x, -0.02, H0 - 0.035, 0.042, 0.047, 0, '#f6c650'); dab(x, -0.034, H0 - 0.05, 0.014, 0.014, 0, '#fff8d8'); }
  // the front plate: a leaf with a stone
  const pl = rPath([[FC - 0.1, -0.37], [FC - 0.115, -0.5], [FC, c === 'low' ? -0.76 : -0.72], [FC + 0.1, -0.51], [FC + 0.085, -0.38], [FC, -0.345]], 0.4); rFill(x, pl, rGold(x, FC - 0.12, -0.7, FC + 0.12, -0.35)); x.strokeStyle = '#6a3e0e'; x.lineWidth = 0.013; x.stroke(pl); rGem(x, FC, -0.495, 0.047, R.gem || '#c4162a'); dab(x, FC, -0.62, 0.016, 0.026, 0, '#fff0b4');
  rBand(x, base, 0.066); for (let i = 0; i <= 13; i++) { const u = i / 13, px = lerp(-0.46, 0.385, u), py = lerp(-0.268, -0.335, u) + 0.004 * Math.sin(u * 3); rPearl(x, px, py, 0.0165); }
  dab(x, -0.42, -0.2, 0.05, 0.05, 0, '#8c5a16'); dab(x, -0.42, -0.2, 0.042, 0.042, 0, '#f2bd48'); rGem(x, -0.42, -0.2, 0.017, '#1a7a5a');
  if (c === 'mor') { x.save(); x.translate(0.02, H0 + 0.1); x.rotate(0.16); x.scale(1, 1); line(x, [[0, 0.05], [0.01, -0.2], [0.04, -0.42]], 0.018, '#7a8a3a'); for (let i = 0; i < 26; i++) { const a = i / 25, s = i % 2 ? 1 : -1, y = -0.08 - a * 0.3; stroke(x, 0.012 + a * 0.02, y, 0.012 + a * 0.02 + s * (0.07 + 0.06 * a), y - 0.1, 0.011, i % 3 ? '#2a7a4a' : '#6a9a3a', 0.9, 0.12 * s); }
    dab(x, 0.045, -0.44, 0.115, 0.15, 0.1, '#2f8a50'); dab(x, 0.045, -0.43, 0.088, 0.115, 0.1, '#b98a2a'); dab(x, 0.047, -0.42, 0.064, 0.08, 0.1, '#1ea0a8'); dab(x, 0.048, -0.41, 0.04, 0.05, 0.1, '#1a2a7a'); x.restore(); }
}
function rBeard(x, ch, p, R) {
  const h = ch.hair, lite = rgb(h)[0] > 120, hi = lite ? '#ffffff' : '#5a5068', lo = lite ? '#a89c90' : '#000000', dn = clamp(p.mouth) * 0.05;
  if (R.beard === 'stubble') { rClip(x, rPath(rFacePts(R)), () => { for (const k of [0, 0.03]) rPlane(x, [[-0.36, 0.02], [-0.27 + k, 0.08], [-0.18 + k, 0.2], [-0.05, 0.262 + k], [0.03, 0.27 + k], [0.075, 0.36 + k], [0.17, 0.39 + k], [0.26, 0.36 + k], [0.3, 0.26 + k], [0.42, 0.17 + k], [0.44, 0.6], [-0.4, 0.6]], h, 0.1); }); }
  if (R.beard === 'short') { rFill(x, rPath([[-0.345, 0.0], [-0.27, 0.16], [-0.12, 0.27], [0.02, 0.265], [0.08, 0.375], [0.2, 0.385], [0.29, 0.27], [0.38, 0.17], [0.4, 0.27], [0.32, 0.46], [0.2, 0.585 + dn], [0.06, 0.58 + dn], [-0.12, 0.47], [-0.3, 0.27]], 0.4), h); for (let i = 0; i < 16; i++) { const u = i / 15, px = lerp(-0.26, 0.34, u), py = 0.3 + 0.14 * Math.sin(u * Math.PI); stroke(x, px, py, px + 0.015, py + 0.085, 0.008, hi, 0.4); } }
  if (R.beard === 'long') {
    const t = typeof NOW_T === 'number' ? NOW_T : 0, sw = 0.012 * Math.sin(t * 1.1);
    rFill(x, rPath([[-0.36, -0.04], [-0.29, 0.13], [-0.14, 0.24], [0.02, 0.23], [0.09, 0.375], [0.21, 0.385], [0.28, 0.25], [0.39, 0.13], [0.42, 0.27], [0.4, 0.5], [0.33 + sw, 0.8], [0.2 + sw, 1.02 + dn], [0.1 + sw, 0.98], [-0.06, 0.82], [-0.22, 0.58], [-0.34, 0.3]], 0.42), h);
    for (let i = 0; i < 17; i++) { const u = i / 16, x0 = lerp(-0.29, 0.38, u), y0 = 0.24 + 0.12 * Math.sin(u * Math.PI); line(x, [[x0, y0], [lerp(x0, 0.14, 0.25) + 0.02 * Math.sin(i * 2), 0.52 + 0.02 * (i % 3)], [lerp(x0, 0.15, 0.62) + sw, 0.72 + 0.2 * Math.sin(u * Math.PI)]], i % 3 ? 0.01 : 0.016, i % 2 ? lo : hi, i % 2 ? 0.4 : 0.6); }
  }
  if (R.mous) { const w = R.mous === 2 ? 0.062 : 0.05, m = lite || R.mous === 2 ? 0.03 : 0.0; for (const s of [-1, 1]) { const L = s < 0 ? 0.158 : 0.122, tb = rTube([[0.174 + s * 0.004, 0.236], [0.172 + s * L * 0.5, 0.232], [0.172 + s * L * 0.88, 0.272 + m], [0.172 + s * L * 1.16, 0.25 + m - (R.mous === 1.5 ? 0.05 : 0)]], [w * 0.7, w, w * 0.62, w * 0.16], 12); rFill(x, tb, h); for (let i = 1; i < 9; i += 2) stroke(x, tb.mid[i][0], tb.mid[i][1] - w * 0.25, tb.mid[i + 2][0], tb.mid[i + 2][1] + w * 0.12, 0.006, hi, 0.4); } }
}
function rMouth(x, ch, p, R) {
  const rd = clamp(p.rnd || 0), wd = clamp(p.wid || 0), o = clamp(p.mouth, 0, 1.1), s = p.smile, vf = (1 - 0.38 * rd + 0.2 * wd), cx = 0.17, cy = 0.305, wN = (0.114 + 0.018 * clamp(s)) * vf, wF = (0.089 + 0.01 * clamp(s)) * vf, blue = rgb(ch.skin)[2] > rgb(ch.skin)[0];
  const lip = mix(ch.skin, blue ? '#8a2a5a' : '#a43a34', 0.42), up = mix(lip, '#3a0c14', 0.28), L = [cx - wN, cy - s * 0.058], Q = [cx + wF, cy - s * 0.055 - 0.004], dn = o * 0.1 * (1 + 0.4 * rd - 0.3 * wd), f = R.lip;
  if (o > 0.06) { x.beginPath(); x.moveTo(L[0], L[1]); x.quadraticCurveTo(cx, cy - 0.018, Q[0], Q[1]); x.quadraticCurveTo(cx + 0.005, cy + dn * 2 + 0.012, L[0], L[1]); x.save(); x.clip(); x.fillStyle = '#2a0810'; x.fillRect(L[0], cy - 0.06, wN + wF, 0.3); x.fillStyle = '#f3ece0'; x.fillRect(cx - wN * 0.72, cy - 0.05, (wN + wF) * 0.74, 0.05 + 0.012 * Math.min(1, o * 2)); dab(x, cx, cy + dn + 0.04, 0.07, 0.04, 0, '#b8505a', 0.9); x.restore(); }
  x.fillStyle = up; x.beginPath(); x.moveTo(L[0], L[1]); x.bezierCurveTo(cx - wN * 0.5, cy - 0.036 * f, cx - 0.03, cy - 0.046 * f, cx, cy - 0.028 * f); x.bezierCurveTo(cx + 0.025, cy - 0.046 * f, cx + wF * 0.5, cy - 0.036 * f, Q[0], Q[1]); x.quadraticCurveTo(cx, cy + s * 0.028 + (o > 0.06 ? -0.016 : 0.008), L[0], L[1]); x.fill();
  const b0 = cy + (o > 0.06 ? dn : s * 0.012); x.fillStyle = lip; x.beginPath(); x.moveTo(L[0] + 0.012, L[1] + (o > 0.06 ? dn * 0.5 : 0.004)); x.quadraticCurveTo(cx, b0 + s * 0.02 + (o > 0.06 ? dn * 0.55 : 0.01), Q[0] - 0.008, Q[1] + (o > 0.06 ? dn * 0.5 : 0.004)); x.quadraticCurveTo(cx + 0.005, b0 + s * 0.026 + 0.082 * f + dn * 0.5, L[0] + 0.012, L[1] + (o > 0.06 ? dn * 0.5 : 0.004)); x.fill();
  dab(x, cx + 0.005, b0 + 0.034 * f + s * 0.012 + dn * 0.4, 0.035, 0.008, 0, '#fff0e0', 0.16);
  if (o <= 0.06) { x.strokeStyle = '#3c1016'; x.lineWidth = 0.012; x.lineCap = 'round'; x.beginPath(); x.moveTo(L[0] - 0.006, L[1] - 0.004 * s); x.quadraticCurveTo(cx, cy + s * 0.03 + 0.008, Q[0] + 0.004, Q[1] - 0.004 * s); x.stroke(); }
  if (s > 0.25) { const k = clamp((s - 0.25) * 1.4); line(x, [[L[0] - 0.03, L[1] - 0.05], [L[0] - 0.045, L[1]], [L[0] - 0.03, L[1] + 0.045]], 0.01, ch.skinSh, 0.5 * k); line(x, [[Q[0] + 0.022, Q[1] - 0.045], [Q[0] + 0.034, Q[1]], [Q[0] + 0.024, Q[1] + 0.035]], 0.009, ch.skinSh, 0.45 * k); }
}
function rHead(x, ch, p) {
  const R = richOf(ch), sk = ch.skin, sh = ch.skinSh, face = rPath(rFacePts(R)), blue = rgb(sk)[2] > rgb(sk)[0]; p = hfExpr(p, ch);
  if (ch.kind === 'monk') { const h = ch.hair; dab(x, -0.08, -0.7, 0.215, 0.2, 0, h); dab(x, -0.07, -0.88, 0.135, 0.12, 0, h); for (let i = 0; i < 6; i++) line(x, [[-0.27 + i * 0.075, -0.6], [-0.2 + i * 0.05, -0.75 - (i % 2) * 0.05], [0.08 - i * 0.03, -0.86]], 0.014, i % 2 ? mix(h, '#6a6058', 0.55) : '#ffffff', 0.55); }
  if (ch.kind === 'man' && R.crown === 'none' || R.crown === 'band') { dab(x, -0.12, -0.66, 0.18, 0.16, 0, ch.hair); rBand(x, [[-0.27, -0.56], [-0.12, -0.54], [0.03, -0.57]], 0.04); }
  rEar(x, ch, R, (p.swing || 0) * 0.07);
  rFill(x, face, sk);
  rClip(x, face, () => {
    const j = R.jaw - 1, rd = R.round, bl = blue ? '#8a4a9a' : '#d8503c', lt = '#ffeccc', la = blue ? 0.5 : 1;
    rPlane(x, [[-0.5, -0.5], [-0.27, -0.42], [-0.235, -0.22], [-0.215, -0.06], [-0.2, 0.06], [-0.1 + rd * -0.05, 0.135], [-0.035 - rd * 0.08, 0.2], [-0.075 - rd * 0.04, 0.29], [-0.03, 0.385], [0.06, 0.45], [0.16, 0.482], [0.24, 0.47], [0.3, 0.42], [0.36, 0.5], [0.15, 0.7], [-0.4, 0.6]], sh, 0.34);   // temple, under the cheekbone, under the jaw
    rPlane(x, [[-0.5, -0.4], [-0.33, -0.3], [-0.3, -0.05], [-0.265, 0.12], [-0.2 - j * 0.1, 0.25], [-0.06 - j * 0.06, 0.375], [0.07, 0.462], [0.2, 0.492], [0.2, 0.7], [-0.5, 0.6]], sh, 0.34);      // the core of the shadow along the jaw
    rPlane(x, [[0.45, -0.2], [0.372, -0.13], [0.348, -0.04], [0.366, 0.05], [0.352, 0.16], [0.325, 0.27], [0.31, 0.36], [0.36, 0.42], [0.46, 0.3]], sh, 0.2);                                          // the far cheek turns away
    rPlane(x, [[-0.125, -0.1], [-0.04, -0.128], [0.06, -0.122], [0.125, -0.13], [0.142, -0.075], [0.112, -0.03], [0.06, -0.07], [-0.04, -0.085], [-0.11, -0.045]], sh, 0.32); rPlane(x, [[0.225, -0.13], [0.29, -0.125], [0.35, -0.1], [0.345, -0.05], [0.29, -0.08], [0.245, -0.045]], sh, 0.32);   // sockets under the brow bone
    rPlane(x, [[-0.16, 0.055], [-0.08, 0.028], [0.02, 0.045], [0.045, 0.075], [-0.03, 0.115], [-0.13, 0.105]], lt, 0.17 * la); rPlane(x, [[0.29, 0.04], [0.345, 0.03], [0.355, 0.075], [0.31, 0.11], [0.285, 0.085]], lt, 0.15 * la); glow(x, -0.06, 0.07, 0.11, lt, 0.3 * la);   // cheekbones
    rPlane(x, [[0.0, -0.335], [0.17, -0.36], [0.31, -0.31], [0.3, -0.225], [0.17, -0.2], [0.03, -0.235]], lt, 0.15 * la); rPlane(x, [[0.125, 0.425], [0.18, 0.41], [0.235, 0.425], [0.225, 0.462], [0.175, 0.472], [0.13, 0.46]], lt, 0.16 * la);   // forehead, chin
    glow(x, -0.03, 0.13, 0.13, bl, 0.2); glow(x, 0.325, 0.12, 0.07, bl, 0.18);
    rPlane(x, [[0.115, 0.374], [0.175, 0.386], [0.235, 0.372], [0.215, 0.402], [0.17, 0.412], [0.135, 0.402]], sh, 0.42);   // under the lower lip
    line(x, [[0.022, 0.062], [0.052, 0.082], [0.082, 0.082]], 0.007, sh, 0.35);                                             // tear trough
    if (ch.elder) for (let i = 0; i < 3; i++) line(x, [[-0.1, -0.27 + i * 0.042], [0.1, -0.285 + i * 0.042], [0.3, -0.275 + i * 0.04]], 0.009, sh, 0.55);
  });
  // nose: bridge, side plane, ball, wing: drawn as planes with one clean contour
  const n = R.nose, nl = mix(sh, '#3a1410', 0.4), lt = '#ffeccc', tx_ = 0.236 + 0.014 * n, ty_ = 0.15 * (0.94 + 0.06 * n);
  rPlane(x, [[0.142, -0.13], [0.168, -0.1], [0.176, -0.02], [0.186, 0.07], [0.182, 0.125], [0.158, 0.15], [0.152, 0.186], [0.122, 0.184], [0.108, 0.152], [0.122, 0.11], [0.13, 0.03], [0.128, -0.05]], sh, 0.36);
  rPlane(x, [[0.186, -0.12], [0.206, -0.115], [0.208, -0.04], [0.222, 0.04], [0.236, 0.105], [0.222, 0.135], [0.2, 0.118], [0.194, 0.04], [0.186, -0.04]], lt, blue ? 0.3 : 0.55);
  rPlane(x, [[0.13, 0.186], [0.165, 0.172], [0.2, 0.184], [tx_ - 0.008, 0.176], [0.262, 0.168], [0.258, 0.19], [0.205, 0.208], [0.15, 0.2]], sh, 0.55);
  { const t = rTube([[0.232, -0.105], [0.219, -0.06], [0.226, 0.0], [0.244, 0.075], [tx_ + 0.012, ty_ - 0.03], [tx_ + 0.008, ty_ + 0.012], [tx_ - 0.022, ty_ + 0.046]], [0.003, 0.008, 0.007, 0.007, 0.01, 0.011, 0.006], 20); rFill(x, t, nl); }
  rFill(x, rTube([[0.124, 0.112], [0.107, 0.142], [0.111, 0.177], [0.136, 0.189]], [0.003, 0.011, 0.011, 0.004], 14), nl); rFill(x, rTube([[0.268, 0.13], [0.275, 0.156], [0.258, 0.18]], [0.003, 0.008, 0.004], 10), nl);
  dab(x, 0.162, 0.191, 0.019, 0.0085, 0.12, '#2e0e0c', 0.8); dab(x, 0.24, 0.187, 0.012, 0.006, -0.3, '#2e0e0c', 0.7); dab(x, 0.226, 0.122, 0.012, 0.014, 0, '#ffffff', blue ? 0.3 : 0.5);
  line(x, [[0.176, 0.215], [0.174, 0.25]], 0.012, sh, 0.35);   // philtrum
  if (R.beard !== 'none') rBeard(x, ch, p, Object.assign({}, R, { mous: 0 }));
  // eyes and brows
  const e = R.eye, by = -0.15 - (p.browUp || 0) * 0.045, b = p.brow, bc = mix(ch.hair, '#1a1010', ch.elder ? 0.05 : 0.3), bw = 0.042 * R.brow, soft = clamp((R.brow - 0.9) * 5, -0.25, 1);
  rEye(x, 0.012, -0.03, 0.095 * e, 0.0345 * e, p, R, false, ch); rClip(x, face, () => rEye(x, 0.284, -0.034, 0.058 * Math.min(e, 1.04), 0.033 * e, p, R, true, ch));
  rBrow(x, [[0.122, by + 0.016 * soft - b * 0.035], [0.06, by - 0.008 - b * 0.012], [-0.045, by - 0.034], [-0.142, by + 0.018 + b * 0.03]], bw, bc);
  rBrow(x, [[0.238, by + 0.012 * soft - b * 0.035], [0.278, by - 0.012 - b * 0.012], [0.325, by - 0.026], [0.37, by + 0.01 + b * 0.025]], bw * 0.92, bc);
  if (b < -0.3) { line(x, [[0.15, by - 0.01], [0.155, by + 0.05]], 0.01, sh, 0.7); line(x, [[0.195, by - 0.01], [0.19, by + 0.045]], 0.01, sh, 0.6); }
  rMouth(x, ch, p, R); if (R.mous) rBeard(x, ch, p, Object.assign({}, R, { beard: 'none' }));
  // hair over the forehead and temples, then the crown
  const h = ch.hair, hi = mix(h, rgb(h)[0] > 120 ? '#ffffff' : '#7a74a8', 0.4);
  const hp = rPath([[-0.5, 0.02], [-0.525, -0.24], [-0.38, -0.5], [-0.06, -0.605], [0.24, -0.555], [0.4, -0.34], [0.39, -0.21], [0.33, -0.3], [0.14, -0.365], [-0.08, -0.325], [-0.22, -0.22], [-0.275, -0.07], [-0.315, 0.09], [-0.345, -0.08], [-0.42, -0.1], [-0.455, 0.06]], 0.4); rFill(x, hp, h); rClip(x, hp, () => {
  for (let i = 0; i < 9; i++) { const u = i / 8; line(x, [[0.13 - u * 0.02, -0.58], [lerp(0.3, -0.36, u), lerp(-0.47, -0.4, u)], [lerp(0.37, -0.36, u), lerp(-0.33, -0.12, u) - 0.05 * Math.sin(u * Math.PI)]], 0.009, i % 2 ? hi : mix(h, '#000000', 0.4), 0.42); } });
  rFill(x, rTube([[-0.31, -0.06], [-0.295, 0.06], [-0.268, 0.17]], [0.07, 0.05, 0.006], 12, false), h);
  rCrown(x, ch, R);
  const tx = 0.158, ty = -0.235; if (R.tilak === 'u') { line(x, [[tx - 0.03, ty - 0.06], [tx - 0.022, ty + 0.03], [tx + 0.002, ty + 0.055], [tx + 0.024, ty + 0.03], [tx + 0.028, ty - 0.06]], 0.014, '#fff0c8'); line(x, [[tx, ty - 0.055], [tx + 0.002, ty + 0.02]], 0.014, '#d8301e'); }
  else if (R.tilak === 'tri') for (let i = 0; i < 3; i++) line(x, [[tx - 0.1, ty - 0.045 + i * 0.034], [tx, ty - 0.04 + i * 0.034], [tx + 0.09, ty - 0.05 + i * 0.034]], 0.013, '#f2ece0', 0.9);
  else if (R.tilak === 'line') { rFill(x, rTube([[tx, ty - 0.05], [tx, ty], [tx + 0.002, ty + 0.05]], [0.008, 0.03, 0.02], 8), '#c8241c'); } else if (R.tilak === 'sun') { dab(x, tx, ty, 0.03, 0.03, 0, '#e8501c'); dab(x, tx, ty, 0.017, 0.017, 0, '#ffd870'); }
  if (p.tear > 0.02) { const a = clamp(p.tear); line(x, [[-0.02, 0.03], [-0.03, 0.1 + 0.08 * a], [-0.02, 0.17 + 0.12 * a]], 0.018, '#dcefff', 0.8 * a); dab(x, -0.02, 0.18 + 0.12 * a, 0.018, 0.026, 0, '#f0f8ff', 0.9 * a); }
}

// ---------- a painted face (owner, Dec 22 2026: "more real facial structure"; Gemini face + our body) ----------
// ch.rich.face = '<key>': series/<s>/art/faces/<key>/ made by engine/py/face_pack.py from 4 aligned pictures. Loaded before the first frame.
const FACES = {};
async function richLoadFaces() {
  if (!RICH()) return; const keys = [...new Set(Object.values(CH).map(c => c.rich && c.rich.face).filter(Boolean))];
  await Promise.all(keys.map(async k => { const P_ = await (await fetch(`faces/${k}/pack.json`)).json(), im = async n => { const i = new Image(); i.src = `faces/${k}/${n}.webp`; await i.decode(); return i; };
    P_.base = await im('base'); for (const n in P_.parts) P_.parts[n].im = await im(n); P_.cv = mk(P_.w, P_.h); FACES[k] = P_; }));
}
function rFacePaint(F, p) {   // the head with today's eyes, mouth and smile, on its own small canvas
  const c = F.cv.getContext('2d'), put = (n, v) => { const q = F.parts[n], f = clamp(v) * q.n, i = Math.floor(f), g = f - i, at = (j, a) => { if (j < 1 || a <= 0.01) return; c.globalAlpha = a; c.drawImage(q.im, 0, (j - 1) * q.h, q.w, q.h, q.x, q.y, q.w, q.h); c.globalAlpha = 1; };
    if (n === 'eyes') return at(Math.round(f), 1); at(i, 1); if (i < q.n) at(i + 1, g); };
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, F.w, F.h); c.imageSmoothingQuality = 'high'; c.drawImage(F.base, 0, 0);
  const o = clamp((p.mouth - 0.05) / 0.7) * (1 - 0.25 * clamp(p.rnd || 0)), sm_ = clamp((p.smile - 0.2) / 0.55) * (1 - 0.8 * Math.min(1, o * 1.6)); put('smile', sm_); put('mouth', o); put('eyes', clamp((0.86 - p.eye) / 0.7));
  return F.cv;
}
function rFaceDraw(x, F, p) { const cv = rFacePaint(F, hfExpr(p, null)); x.save(); x.scale(1 / F.unit, 1 / F.unit); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(cv, -F.cx, -F.cy); x.restore(); }

// ---------- the body ----------
function rFlowerGarland(x, pt, R) {   // a real garland: marigolds and jasmine, a double row, a tassel
  const n = 46; for (let i = 0; i < n; i++) { const u = i / (n - 1), q = pt(u); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + i; dab(x, q[0] + Math.cos(a) * 0.0085, q[1] + Math.sin(a) * 0.0085, 0.0075, 0.0065, a, i % 4 === 3 ? '#efe6d2' : i % 2 ? '#e8801c' : '#c8301c'); } dab(x, q[0], q[1], 0.0075, 0.0075, 0, i % 4 === 3 ? '#fffaf0' : i % 2 ? '#ffb83a' : '#f0583a'); }
}
function richBody(x, ch, p) { RPAINT = !!(ch.rich && FACES[ch.rich.face]); try { return richBody_(x, ch, p); } finally { RPAINT = false; } }
function richBody_(x, ch, p) {
  const R = richOf(ch), F_ = R.face && FACES[R.face], monk = ch.kind === 'monk', B = R.build * (monk ? 0.96 : 1), TH = 0.245, SHN = 0.245, UA = 0.168, FA = 0.155;
  const sk = ch.skin, sh = ch.skinSh, li = mix(sk, '#fff4e0', 0.6), cl = ch.cloth, cs = ch.clothSh, chi = mix(cl, '#ffffff', 0.42), skF = mix(sk, sh, 0.18), sash = ch.sash || mix(cl, '#ffffff', 0.25), sashS = mix(sash, '#14060a', 0.45), jew = !ch.plain && !ch.poor && !monk;
  const leg = (off, a, b) => { const kn = [off + Math.sin(a) * TH, Math.cos(a) * TH], ft = [kn[0] + Math.sin(a - b) * SHN, kn[1] + Math.cos(a - b) * SHN]; return { kn, ft }; };
  const ox = 0.044 * (0.5 + B * 0.5); let LN = leg(-ox, p.lN[0] * 0.92 - 0.02, p.lN[1]), LF = leg(ox * 0.86, p.lF[0] * 0.92 + 0.13, p.lF[1]);
  const low = Math.max(LN.kn[1], LN.ft[1] + 0.022, LF.kn[1], LF.ft[1] + 0.022); let hipY = -low + p.dy; if (p.sit > 0) hipY = lerp(hipY, -0.085, p.sit);
  const hip = [0, hipY], ah = q => add(q, hip); LN = { kn: ah(LN.kn), ft: ah(LN.ft) }; LF = { kn: ah(LF.kn), ft: ah(LF.ft) };
  const lean = p.lean, tq = q => add(hip, rot([q[0] * B, q[1]], lean)), tp = a => a.map(tq), N = add(hip, rot([0, -0.3], lean));
  const sN = tq([-0.104, -0.253]), sF = tq([0.1, -0.255]);
  // hands: poses were made for narrow shoulders; hanging arms move out to the sides, gestures stay where they were
  const out = (a, d) => { const k = clamp((a[1] - 0.2) / 0.14); return [a[0] + d * k, a[1] - 0.01 * k]; };
  // a forward gesture is made with the arm on the side it points to, so it never cuts across the chest (g = 0..1, continuous while a pose tweens)
  const g = (ch.bow && p.bow === 'N') || p.pot || (ch.mace && p.mace !== 0) || p.handN === 'namaste' ? 0 : ease(p.aN[0], 0.07, 0.125) * clamp((p.aF[1] - 0.26) / 0.07), mx = (a, b) => a.map((v, i) => lerp(v, b[i], g));
  const pN = mx(p.aN, POSE0.aN), pF = mx(p.aF, p.aN), hN = g > 0.5 ? 'relaxed' : p.handN, hF = g > 0.5 ? p.handN : p.handF;
  const aN = ik(sN, add(N, out(pN, -0.085 * B)), UA, FA, p.elN), aF = ik(sF, add(N, out(pF, 0.085 * B)), UA, FA, pF[1] > 0.2 ? -p.elF : p.elF);
  const hr = p.head + lean * 0.45, HS = 0.136, HC = add(N, rot([0.013, -0.1], lean * 0.8 + p.head * 0.3)), inHead = fn => { x.save(); x.translate(HC[0], HC[1]); x.rotate(hr); x.scale(HS, HS); fn(); x.restore(); };
  const mid = (a, b, t, o = 0) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [lerp(a[0], b[0], t) - dy / l * o, lerp(a[1], b[1], t) + dx / l * o]; };
  const ring = (a, b, t, w, gem) => { const c = mid(a, b, t), an = Math.atan2(b[1] - a[1], b[0] - a[0]); x.save(); x.translate(c[0], c[1]); x.rotate(an); const g = x.createLinearGradient(0, -w / 2, 0, w / 2); (RPAINT ? [[0, '#3e210a'], [0.3, '#e6bf70'], [0.6, '#a87430'], [1, '#381c08']] : [[0, '#8c5a16'], [0.3, '#ffe9a0'], [0.6, '#f0b840'], [1, '#8a5210']]).forEach(s => g.addColorStop(...s)); x.fillStyle = g; x.beginPath(); x.ellipse(0, 0, 0.0125, w / 2, 0, 0, TAU); x.fill(); x.fillRect(-0.009, -w / 2, 0.018, w); x.strokeStyle = '#6a3e0e'; x.lineWidth = 0.002; x.strokeRect(-0.009, -w / 2, 0.018, w); if (RPAINT) { for (const e of [-0.0075, 0.0075]) for (let i = 0; i < 9; i++) { const y = lerp(-w / 2, w / 2, (i + 0.5) / 9); dab(x, e, y, 0.0022, 0.0022, 0, '#f0d490', 0.9); } } if (gem) rGem(x, 0, w * 0.08, 0.008); x.restore(); };
  const arm = (a, s, far, type) => {
    const c = far ? skF : sk, m = 0.96 + (B - 1) * 1.2, fs = far ? 1 : -1, path = rTube([s, mid(s, a.el, 0.24), mid(s, a.el, 0.55), mid(s, a.el, 0.84), mid(a.el, a.hand, 0.04), mid(a.el, a.hand, 0.3), mid(a.el, a.hand, 0.66), a.hand], [0.066 * m, 0.078 * m, 0.066 * m, 0.05 * m, 0.049 * m, 0.057 * m, 0.04 * m, 0.029 * m], 30);
    rFill(x, path, c); rTubePlane(x, path, 0.066 * m, sh, li, far ? 0.8 : 1);
    rClip(x, path, () => { const mu = ch.elder ? 0.6 : R.muscle, q = (t, o) => mid(s, a.el, t, o * m), f = (t, o) => mid(a.el, a.hand, t, o * m);   // deltoid, biceps, forearm
      rPlane(x, [q(0.3, 0.04), q(0.38, 0.018), q(0.47, 0), q(0.4, -0.016), q(0.3, -0.03), q(0.42, -0.034), q(0.54, -0.004), q(0.46, 0.022)], sh, 0.3 * mu); rPlane(x, [q(0.5, 0.008), q(0.66, 0.017), q(0.82, 0.008), q(0.88, -0.004), q(0.8, 0.0), q(0.66, 0.006)], sh, 0.24 * mu);
      rPlane(x, [q(0.02, -0.012), q(0.16, -0.021), q(0.28, -0.014), q(0.2, -0.004), q(0.08, -0.002)], li, 0.24 * mu); rPlane(x, [q(0.52, -0.012), q(0.66, -0.014), q(0.78, -0.008), q(0.66, -0.003)], li, 0.2 * mu);
 rPlane(x, [f(0.06, 0.0), f(0.26, 0.009), f(0.5, 0.005), f(0.62, 0.0), f(0.42, -0.001), f(0.22, 0.0)], sh, 0.16 * mu); });
    if (RPAINT) rClip(x, path, () => { const f = path.mid.filter((_, i) => i % 3 === 0); rSoft(x, f.map(q => [q[0] + 0.036 * m, q[1]]), 0.03 * m, sh, 0.6); glow(x, ...mid(s, a.el, 0.3, -0.008), 0.032, li, 0.5); glow(x, ...mid(a.el, a.hand, 0.25, -0.004), 0.024, li, 0.4); rSoft(x, [mid(s, a.el, 0.78, -0.02), mid(s, a.el, 0.92, 0), mid(a.el, a.hand, 0.1, 0.02)], 0.016, sh, 0.5); });
    if (monk) { for (const [q, r, t] of [[s, a.el, 0.55]]) ring2(q, r, t); } else if (!ch.poor) { ring(s, a.el, 0.54, 0.071 * m, true); ring(a.el, a.hand, 0.87, 0.037 * m); if (jew) ring(a.el, a.hand, 0.78, 0.041 * m); }
    if (type !== 'namaste') { x.save(); x.translate(a.hand[0], a.hand[1]); x.scale(0.98, 0.98); x.translate(-a.hand[0], -a.hand[1]); drawHand(x, a.hand, a.el, type, c, sh); x.restore(); }
  };
  const ring2 = (a, b, t) => { for (let i = -2; i <= 2; i++) { const q = mid(a, b, t, i * 0.013); dab(x, q[0], q[1], 0.0075, 0.0075, 0, '#4a2414'); dab(x, q[0] - 0.002, q[1] - 0.002, 0.003, 0.003, 0, '#a86a40'); } };
  const NT = typeof NOW_T === 'number' ? NOW_T : 0, sw = (p.swing || 0), br = 0.008 * Math.sin(NT * 1.4 + hip[0]);
  // --- behind: hair, a long scarf over both shoulders falling behind
  if (!F_) inHead(() => rHairBack(x, ch, p, R));
  if (!monk && !ch.poor && p.sit < 0.5) { const sc = R.scarf || mix(sash, cs, 0.3), pts = [tq([-0.085, -0.285]), tq([-0.15, -0.13]), add(hip, [-0.165 * B - 0.05 * sw + br, 0.06]), add(hip, [-0.185 * B - 0.09 * sw + br * 2, 0.24])], t = rTube(pts, [0.03, 0.06, 0.07, 0.085], 22, false); rFill(x, t, sc);
    rClip(x, t, () => { for (let i = -2; i <= 2; i++) line(x, pts.map((q, j) => [q[0] + i * 0.014 * (0.5 + j * 0.25), q[1]]), 0.006, i % 2 ? mix(sc, '#ffffff', 0.35) : mix(sc, '#000000', 0.45), 0.55); const e = pts[3]; rBand(x, [[e[0] - 0.06, e[1] + 0.012], [e[0], e[1] + 0.02], [e[0] + 0.06, e[1] + 0.012]], 0.022); }); }
  if (ch.bow && p.quiver !== 0) { const q0 = tq([-0.16, -0.4]), q1 = tq([-0.05, -0.1]); limb(x, q1, q0, 0.044, 0.06, '#5c3a2a'); rBand(x, [mid(q0, q1, 0.02, 0.03), mid(q0, q1, 0.02, -0.03)], 0.014); for (let i = 0; i < 4; i++) { const e = add(q0, rot([-0.03 + i * 0.016, -0.07 - (i % 2) * 0.012], lean)); stroke(x, q0[0] + (i - 1.5) * 0.01, q0[1], e[0], e[1], 0.005, '#3a2a22'); dab(x, e[0], e[1], 0.009, 0.022, -0.3, i % 2 ? '#c4261e' : '#ece4d4'); } }
  if (ch.bow && p.bow === 'F') drawBow(x, aF.hand, p.bowAng); if (ch.bow && p.bow === 'B') drawBow(x, tq([-0.1, -0.27]), 0.3 + lean);
  if (typeof LK !== 'undefined' && LK && LK.props && ch.mace && p.mace !== 0 && p.sit < 0.5 && !maceCarry(p, ch)) drawMace(x, [-0.24, -0.01], [0.16, -0.99], 0.4);
  const farFront = pF[1] < 0.28; if (!farFront) arm(aF, sF, true, hF);
  // --- legs in a silk dhoti
  const foot = (L, far) => { const f = L.ft, c = far ? skF : sk, d = far ? 0.012 : 0; const P_ = rPath([[f[0] - 0.026, f[1] - 0.02], [f[0] + 0.024, f[1] - 0.022], [f[0] + 0.056 + d, f[1] + 0.002], [f[0] + 0.076 + d, f[1] + 0.013], [f[0] + 0.07 + d, f[1] + 0.024], [f[0] - 0.024, f[1] + 0.024], [f[0] - 0.036, f[1] + 0.01]], 0.45); rFill(x, P_, c); rClip(x, P_, () => { rSoft(x, [[f[0] - 0.05, f[1] + 0.022], [f[0] + 0.06, f[1] + 0.028]], 0.02, sh, 0.7); }); for (let i = 0; i < 4; i++) stroke(x, f[0] + 0.045 + d + i * 0.0075, f[1] + 0.008 + i * 0.002, f[0] + 0.05 + d + i * 0.0075, f[1] + 0.02, 0.0025, sh, 0.7); };
  const legD = (L, far) => {
    const h = add(hip, [far ? ox * 0.86 : -ox, 0.0]), c = far ? mix(cl, cs, 0.6) : cl, k = L.kn, f = L.ft, en = mid(k, f, 0.6), m = 0.94 + (B - 1);
    const calf = rTube([k, mid(k, f, 0.3, 0.005), mid(k, f, 0.68, 0.001), mid(k, f, 0.88), f], [0.064 * m, 0.076 * m, 0.05 * m, 0.037 * m, 0.036 * m]); rFill(x, calf, far ? skF : sk); rTubePlane(x, calf, 0.058, sh, li, far ? 0.8 : 1); foot(L, far); if (jew) ring(k, f, 0.93, 0.045 * m);
    const t = rTube([h, mid(h, k, 0.5), k, en], [0.118 * m, 0.125 * m, 0.108 * m, 0.1 * m], 22, false); rFill(x, t, c); rTubeShade(x, t, 0.125, cs, chi, far ? 0.5 : 0.85);
    rClip(x, t, () => {
      for (let i = 0; i < 5; i++) { const u = i / 4; line(x, [mid(h, k, 0.05 + u * 0.12, 0.055 - u * 0.02), mid(h, k, 0.38 + u * 0.12, 0.01), mid(h, k, 0.62 + u * 0.22, -0.06)], 0.0055, cs, 0.6); line(x, [mid(h, k, 0.07 + u * 0.12, 0.05 - u * 0.02), mid(h, k, 0.41 + u * 0.12, 0.006), mid(h, k, 0.65 + u * 0.22, -0.06)], 0.0045, chi, 0.4); }
      for (let i = -2; i <= 2; i++) line(x, [mid(k, f, -0.05, i * 0.024), mid(k, f, 0.3, i * 0.021), mid(k, f, 0.62, i * 0.023)], 0.005, i % 2 ? chi : cs, 0.5);
      if (jew) for (let i = 0; i < 4; i++) for (let j = -1; j <= 1; j++) { const q = mid(h, k, 0.2 + i * 0.22 + (j & 1) * 0.1, j * 0.036); dab(x, q[0], q[1], 0.0042, 0.0042, 0, GOLD, 0.8); }   // woven gold butis
    });
    const e0 = mid(k, f, 0.575, 0.054 * m), e1 = mid(k, f, 0.6, 0), e2 = mid(k, f, 0.575, -0.054 * m); if (jew) { line(x, [e0, e1, e2], 0.026, mix(sash, '#000000', 0.12)); line(x, [e0, e1, e2].map(q => [q[0], q[1] + 0.007]), 0.009, rG('#f0c050', '#b98434')); line(x, [e0, e1, e2].map(q => [q[0], q[1] - 0.009]), 0.004, '#ffe49a'); } else line(x, [e0, e1, e2], 0.014, sash);
  };
  if (p.sit < 0.5 && !monk) { legD(LF, true); legD(LN, false); }
  if (monk && p.sit < 0.5) {   // a sage's long robe down to the ankles
    foot(LF, true); foot(LN, false); const yb = Math.max(LN.ft[1], LF.ft[1]) - 0.022, l = Math.min(LN.ft[0], LF.ft[0]) - 0.055, r = Math.max(LN.ft[0], LF.ft[0]) + 0.06, rb = rPath([add(hip, [-0.105, -0.03]), add(hip, [-0.118, 0.12]), [l - 0.012, yb - 0.13], [l, yb], [(l + r) / 2, yb + 0.014], [r, yb], [r + 0.008, yb - 0.13], add(hip, [0.115, 0.12]), add(hip, [0.1, -0.03])], 0.4);
    rFill(x, rb, cl); rClip(x, rb, () => { rSoft(x, [add(hip, [-0.13, 0]), [l - 0.02, yb - 0.1], [l - 0.01, yb + 0.02]], 0.13, cs, 0.85); for (let i = 0; i < 9; i++) { const u = i / 8, a = add(hip, [lerp(-0.07, 0.085, u), 0.0]), b = [lerp(l + 0.012, r - 0.01, u), yb + 0.01]; line(x, [a, [lerp(a[0], b[0], 0.5) + 0.008 * Math.sin(i * 2.3), (a[1] + b[1]) / 2], b], i % 3 ? 0.006 : 0.011, i % 2 ? chi : cs, i % 2 ? 0.45 : 0.75); } line(x, [[l - 0.02, yb - 0.018], [(l + r) / 2, yb - 0.004], [r + 0.02, yb - 0.018]], 0.02, cs); line(x, [[l - 0.02, yb - 0.018], [(l + r) / 2, yb - 0.004], [r + 0.02, yb - 0.018]], 0.007, '#f0b860', 0.8); }); }
  if (p.sit >= 0.5) { const lap = rPath([[-0.15, hipY - 0.04], [-0.235, hipY + 0.045], [-0.12, hipY + 0.092], [0.14, hipY + 0.092], [0.265, hipY + 0.06], [0.2, hipY - 0.02], [0.08, hipY - 0.05]], 0.45); rFill(x, lap, cl); rClip(x, lap, () => { rSoft(x, [[-0.24, hipY + 0.09], [0.26, hipY + 0.1]], 0.06, cs, 0.9); for (let i = 0; i < 7; i++) line(x, [[-0.02 + i * 0.01, hipY - 0.03], [-0.12 + i * 0.045, hipY + 0.03], [-0.19 + i * 0.066, hipY + 0.08]], 0.006, i % 2 ? chi : cs, 0.6); }); dab(x, 0.2, hipY + 0.078, 0.05, 0.016, 0, sk); dab(x, -0.15, hipY + 0.082, 0.045, 0.014, 0, skF); }
  // --- torso
  const T = rPath(tp([[-0.078, 0.01], [-0.07, -0.075], [-0.088, -0.14], [-0.109, -0.2], [-0.132, -0.25], [-0.114, -0.286], [-0.066, -0.304], [-0.034, -0.326], [0.036, -0.326], [0.066, -0.305], [0.11, -0.287], [0.127, -0.25], [0.107, -0.2], [0.087, -0.14], [0.072, -0.075], [0.079, 0.01], [0, 0.03]]), 0.42);
  rFill(x, T, sk);
  rClip(x, T, () => {
    const S_ = ch.elder ? 0.55 : R.muscle, pa = (q, c, a) => rPlane(x, tp(q), c, a * S_), M = 0.021;   // M: the middle line of the chest
    rPlane(x, tp([[-0.16, -0.3], [-0.1, -0.262], [-0.086, -0.205], [-0.066, -0.15], [-0.05, -0.1], [-0.052, -0.04], [-0.046, 0.04], [-0.12, 0.04]]), sh, 0.34); rPlane(x, tp([[-0.16, -0.28], [-0.118, -0.24], [-0.1, -0.18], [-0.078, -0.12], [-0.066, -0.06], [-0.064, 0.04], [-0.12, 0.04]]), sh, 0.34);   // the near side turns away
    rPlane(x, tp([[0.15, -0.27], [0.118, -0.23], [0.098, -0.18], [0.078, -0.12], [0.066, -0.07], [0.07, 0.03], [0.13, 0.03]]), sh, 0.3);
    pa([[-0.104, -0.215], [-0.085, -0.184], [-0.045, -0.168], [-0.008, -0.174], [M - 0.004, -0.19], [M + 0.004, -0.172], [-0.004, -0.157], [-0.05, -0.15], [-0.092, -0.164]], sh, 0.5); pa([[M, -0.19], [0.04, -0.174], [0.072, -0.17], [0.098, -0.186], [0.108, -0.212], [0.1, -0.172], [0.074, -0.154], [0.038, -0.157], [M + 0.004, -0.17]], sh, 0.46);   // under the chest muscles
    pa([[M - 0.002, -0.262], [M + 0.005, -0.262], [M + 0.006, -0.19], [M, -0.18], [M - 0.006, -0.19]], sh, 0.42);
    pa([[-0.078, -0.25], [-0.03, -0.258], [0.004, -0.244], [0.004, -0.212], [-0.03, -0.192], [-0.07, -0.2]], li, 0.3); pa([[0.04, -0.246], [0.074, -0.255], [0.1, -0.244], [0.098, -0.21], [0.072, -0.192], [0.044, -0.205]], li, 0.26);
    if (!ch.elder) { pa([[M - 0.003, -0.15], [M + 0.003, -0.15], [M + 0.003, -0.05], [M - 0.002, -0.04]], sh, 0.42);   // stomach: the centre line, three pairs, the side lines, the navel
      for (let i = 0; i < 3; i++) { const y = -0.121 + i * 0.03; pa([[-0.028, y - 0.002], [0.0, y + 0.004], [M - 0.004, y - 0.001], [0.0, y + 0.0085], [-0.028, y + 0.003]], sh, 0.42); pa([[M + 0.004, y - 0.001], [0.044, y + 0.004], [0.062, y - 0.003], [0.044, y + 0.0085]], sh, 0.38); pa([[-0.024, y - 0.02], [0.002, y - 0.021], [0.004, y - 0.007], [-0.02, y - 0.005]], li, 0.2); pa([[0.034, y - 0.021], [0.052, y - 0.02], [0.05, y - 0.006], [0.034, y - 0.006]], li, 0.18); }
      for (let i = 0; i < 3; i++) pa([[-0.076 + i * 0.006, -0.146 + i * 0.022], [-0.05 + i * 0.004, -0.14 + i * 0.022], [-0.062 + i * 0.005, -0.13 + i * 0.022]], sh, 0.32); }
    dab(x, ...tq([M, -0.052]), 0.0036, 0.0052, 0, sh, 0.8);
    pa([[-0.1, -0.286], [-0.06, -0.283], [-0.02, -0.275], [0.008, -0.262], [0.004, -0.257], [-0.024, -0.268], [-0.062, -0.275], [-0.1, -0.279]], sh, 0.55); pa([[0.032, -0.262], [0.056, -0.276], [0.1, -0.285], [0.1, -0.278], [0.06, -0.268], [0.038, -0.257]], sh, 0.5);   // collarbones
    pa([[-0.096, -0.293], [-0.055, -0.291], [-0.02, -0.282], [-0.022, -0.277], [-0.06, -0.285], [-0.096, -0.288]], li, 0.45);
  });
  if (F_) { x.save(); x.translate(HC[0], HC[1]); x.rotate(hr * 0.6); x.scale(HS, HS); rFaceDraw(x, F_, p); x.restore(); }   // head, neck and collarbones in one painting; armour and necklaces go over its lower edge
  if (!monk && p.sit < 0.98) {   // hip wrap, front pleats with the woven border, the tied sash and belt
    const wr = rPath(tp([[-0.084, -0.045], [-0.098, 0.045], [-0.09, 0.1], [0, 0.118], [0.09, 0.1], [0.095, 0.045], [0.084, -0.045], [0, -0.03]]), 0.4); if (p.sit < 0.5) { rFill(x, wr, cl); rClip(x, wr, () => { rSoft(x, tp([[-0.12, -0.04], [-0.12, 0.1]]), 0.09, cs, 0.8); for (let i = 0; i < 5; i++) { line(x, tp([[0.05, -0.02 + i * 0.012], [-0.02, 0.022 + i * 0.022], [-0.11, 0.03 + i * 0.026]]), 0.0055, i % 2 ? chi : cs, 0.6); line(x, tp([[0.04, -0.015 + i * 0.014], [0.08, 0.02 + i * 0.022], [0.11, 0.025 + i * 0.026]]), 0.005, i % 2 ? chi : cs, 0.5); } }); }
    const pl = lerp(0.36, 0.07, clamp(p.sit * 2 - 0.4)), px = p.pleat + (LN.kn[0] + LF.kn[0]) * 0.22, fan = [], nF = 6, c0 = add(hip, [0.02, -0.02]); for (let i = 0; i <= nF * 2; i++) { const u = i / (nF * 2); fan.push([hip[0] + px + lerp(-0.05, 0.078, u), hip[1] + pl - 0.03 * Math.abs(u - 0.5) + (i % 2 ? 0.012 : 0)]); }
    const F = new Path2D(); F.moveTo(c0[0] - 0.022, c0[1]); F.quadraticCurveTo(c0[0] - 0.035, c0[1] + pl * 0.5, fan[0][0], fan[0][1]); fan.forEach(q => F.lineTo(q[0], q[1])); F.quadraticCurveTo(c0[0] + 0.045, c0[1] + pl * 0.5, c0[0] + 0.028, c0[1]); F.closePath();
    rFill(x, F, mix(cl, '#ffffff', 0.1)); x.save(); x.strokeStyle = cs; x.lineWidth = 0.003; x.globalAlpha = 0.7; x.stroke(F); x.restore();
    rClip(x, F, () => { fan.forEach((q, i) => { const a = [c0[0] + lerp(-0.02, 0.026, i / (nF * 2)), c0[1]]; line(x, [a, [lerp(a[0], q[0], 0.45), lerp(a[1], q[1], 0.5)], q], i % 2 ? 0.0085 : 0.005, i % 2 ? cs : chi, i % 2 ? 0.7 : 0.65); }); if (jew) { line(x, fan.map(q => [q[0], q[1] - 0.012]), 0.03, mix(sash, '#000000', 0.1), 1, false); line(x, fan.map(q => [q[0], q[1] - 0.006]), 0.009, rG('#f0c050', '#b98434'), 1, false); line(x, fan.map(q => [q[0], q[1] - 0.026]), 0.004, rG('#ffe49a', '#e0b868'), 1, false); } });
    // sash tails
    for (const [dx, L_, c] of [[-0.075, 0.2, sashS], [-0.052, 0.25, sash]]) { const t = rTube([tq([dx + 0.01, -0.01]), add(hip, [dx * B - 0.012 - 0.03 * sw, L_ * 0.5]), add(hip, [dx * B - 0.004 - 0.06 * sw + br, L_])], [0.022, 0.034, 0.042], 14, false); if (p.sit < 0.5) { rFill(x, t, c); rClip(x, t, () => { const e = t.mid; line(x, e.filter((_, i) => i % 3 === 0).map(q => [q[0] - 0.007, q[1]]), 0.004, sashS, 0.7); line(x, e.filter((_, i) => i % 3 === 0).map(q => [q[0] + 0.006, q[1]]), 0.004, mix(sash, '#ffffff', 0.45), 0.6); const q = e[e.length - 1]; line(x, [[q[0] - 0.03, q[1] + 0.004], [q[0] + 0.03, q[1] + 0.004]], 0.016, rG('#f0c050', '#b98434')); }); } }
    const wst = tp([[-0.081, -0.036], [-0.03, -0.016], [0.03, -0.014], [0.081, -0.038]]); line(x, wst, 0.046, sashS); line(x, wst.map(q => [q[0], q[1] - 0.004]), 0.037, sash); for (let i = -1; i <= 1; i++) line(x, wst.map(q => [q[0], q[1] + i * 0.011 - 0.003]), 0.0035, i ? sashS : mix(sash, '#ffffff', 0.5), 0.7);
    if (jew) { rBand(x, wst.map(q => [q[0], q[1] - 0.001]), 0.017); const q = tq([0.026, -0.012]); dab(x, q[0], q[1], 0.024, 0.021, 0, '#8c5a16'); dab(x, q[0], q[1], 0.021, 0.018, 0, '#f6c650'); rGem(x, q[0], q[1], 0.0095); for (let i = 0; i < 5; i++) { const s = tq([-0.03 + i * 0.028, 0.012 + 0.004 * Math.sin(i)]); line(x, [[s[0] - 0.011, s[1] - 0.008], [s[0], s[1] + 0.008], [s[0] + 0.011, s[1] - 0.008]], 0.003, '#f0c050'); rPearl(x, s[0], s[1] + 0.012, 0.0042); } }
  }
  if (monk) {   // the upper cloth over one shoulder, sacred beads
    const up = rPath(tp([[-0.098, 0.03], [0.098, 0.03], [0.095, -0.09], [0.118, -0.19], [0.13, -0.262], [0.1, -0.302], [0.05, -0.32], [0.0, -0.22], [-0.09, -0.11]]), 0.35); rFill(x, up, cl); rClip(x, up, () => { rSoft(x, tp([[-0.1, -0.1], [-0.1, 0.04]]), 0.08, cs, 0.8); for (let i = 0; i < 8; i++) { const u = i / 7; line(x, tp([[lerp(0.05, 0.12, u), -0.31], [lerp(0.0, 0.1, u), -0.17], [lerp(-0.1, 0.085, u), lerp(-0.08, 0.04, Math.min(1, u * 1.6))]]), i % 3 ? 0.0055 : 0.01, i % 2 ? chi : cs, i % 2 ? 0.5 : 0.7); } }); line(x, tp([[-0.092, -0.108], [0.0, -0.218], [0.052, -0.318]]), 0.015, cs); line(x, tp([[-0.092, -0.108], [0.0, -0.218], [0.052, -0.318]]), 0.005, '#f0b860', 0.9);
    for (const [d, r, n] of [[0.1, 0.0082, 17], [0.165, 0.0098, 21]]) for (let i = 0; i < n; i++) { const u = i / (n - 1), q = tq([lerp(-0.058, 0.07, u), -0.3 + Math.sin(u * Math.PI) * d]); dab(x, q[0], q[1], r, r, 0, '#3a1a0e'); dab(x, q[0] - r * 0.25, q[1] - r * 0.3, r * 0.5, r * 0.45, 0, '#9a5a34'); } }
  else if (R.armor && p.armor !== 0) {   // Karna's kavacha: a golden breastplate with scales, a sun on the chest, shoulder plates
    const A = rPath(tp([[-0.086, -0.05], [-0.08, -0.1], [-0.108, -0.19], [-0.118, -0.262], [-0.07, -0.3], [-0.04, -0.275], [0.02, -0.252], [0.06, -0.278], [0.085, -0.3], [0.118, -0.262], [0.111, -0.19], [0.083, -0.1], [0.086, -0.05], [0, -0.028]]), 0.35), a = tq([-0.12, -0.3]), b = tq([0.13, -0.05]); rFill(x, A, rGold(x, a[0], a[1], b[0], b[1]));
    if (RPAINT) rClip(x, A, () => {
      const E_ = (pts, w) => { line(x, tp(pts.map(q => [q[0] + 0.0014, q[1] + 0.0018])), w, '#f4d998', 0.8); line(x, tp(pts), w, '#3e210a', 0.85); };   // an engraved line: a dark cut with a lit lower lip
      for (let j = 7; j >= 0; j--) for (let i = 0; i < 15; i++) { const q = tq([-0.118 + i * 0.017 + (j % 2) * 0.0085, -0.15 + j * 0.0155]), r_ = 0.0102, g = x.createLinearGradient(q[0] - r_, q[1] - r_, q[0] + r_ * 0.6, q[1] + r_); g.addColorStop(0, '#4a280c'); g.addColorStop(0.5, '#a06c28'); g.addColorStop(0.8, '#e2ba68'); g.addColorStop(1, '#5a3410'); x.fillStyle = g; x.strokeStyle = '#2e1606'; x.lineWidth = 0.0014; x.beginPath(); x.moveTo(q[0] - r_, q[1] - 0.006); x.lineTo(q[0] + r_, q[1] - 0.006); x.quadraticCurveTo(q[0] + r_, q[1] + 0.006, q[0], q[1] + 0.0125); x.quadraticCurveTo(q[0] - r_, q[1] + 0.006, q[0] - r_, q[1] - 0.006); x.fill(); x.stroke(); }
      const br_ = rPath(tp([[-0.13, -0.31], [0.13, -0.31], [0.13, -0.19], [0.105, -0.163], [0.062, -0.152], [0.021, -0.166], [-0.035, -0.148], [-0.09, -0.16], [-0.125, -0.19]]), 0.4), u0 = tq([-0.12, -0.3]), u1 = tq([0.12, -0.15]); rFill(x, br_, rGold(x, u0[0], u0[1], u1[0], u1[1]));   // the breast plate
      glow(x, ...tq([-0.045, -0.222]), 0.052, '#f6dda0', 0.75); glow(x, ...tq([0.074, -0.222]), 0.038, '#f6dda0', 0.65); rSoft(x, tp([[0.021, -0.25], [0.021, -0.165]]), 0.03, '#3e210a', 0.5); rSoft(x, tp([[-0.12, -0.2], [-0.085, -0.163], [-0.035, -0.152], [0.021, -0.17], [0.062, -0.156], [0.112, -0.18]]), 0.026, '#3e210a', 0.7);
      for (const s_ of [-1, 1]) { const k = s_ < 0 ? 1.12 : 0.86, X = v => 0.021 + s_ * v * k; for (const [v0, y0, z] of [[0.052, -0.2, 1], [0.072, -0.236, 0.85], [0.045, -0.24, 0.6]]) { const c_ = []; for (let i = 0; i <= 14; i++) { const a_ = i / 14 * 4.6 - 0.6, r2 = 0.0155 * z * (1 - i / 17); c_.push([X(v0 + Math.cos(a_) * r2), y0 + Math.sin(a_) * r2]); } E_(c_, 0.0021); } E_([[X(0.03), -0.178], [X(0.055), -0.172], [X(0.085), -0.186], [X(0.1), -0.215]], 0.0023); E_([[X(0.088), -0.2], [X(0.094), -0.23], [X(0.084), -0.262]], 0.0019); }
      line(x, tp([[-0.118, -0.193], [-0.087, -0.16], [-0.035, -0.148], [0.021, -0.166], [0.062, -0.152], [0.104, -0.163], [0.124, -0.193]]), 0.0095, '#2e1606'); line(x, tp([[-0.118, -0.195], [-0.087, -0.162], [-0.035, -0.15], [0.021, -0.168], [0.062, -0.154], [0.104, -0.165], [0.124, -0.195]]), 0.0055, '#d9ab52');
      rSoft(x, tp([[-0.135, -0.29], [-0.105, -0.14], [-0.1, -0.03]]), 0.085, '#2a1004', 0.78); rSoft(x, tp([[0.135, -0.28], [0.108, -0.14], [0.1, -0.03]]), 0.04, '#2a1004', 0.6); rSoft(x, tp([[-0.1, -0.03], [0, -0.012], [0.1, -0.03]]), 0.05, '#2a1004', 0.6);
    }); else
    rClip(x, A, () => { for (let j = 0; j < 6; j++) for (let i = 0; i < 12; i++) { const q = tq([-0.115 + i * 0.021 + (j % 2) * 0.0105, -0.142 + j * 0.019]); x.strokeStyle = '#7a4a12'; x.globalAlpha = 0.75; x.lineWidth = 0.0026; x.beginPath(); x.arc(q[0], q[1], 0.0108, 0.1, Math.PI - 0.1); x.stroke(); x.globalAlpha = 1; dab(x, q[0], q[1] + 0.004, 0.0032, 0.0028, 0, '#fff4c0', 0.7); } rPlane(x, tp([[-0.115, -0.2], [-0.085, -0.17], [-0.04, -0.153], [0.02, -0.17], [0.065, -0.155], [0.115, -0.19], [0.108, -0.168], [0.068, -0.14], [0.02, -0.154], [-0.04, -0.137], [-0.095, -0.152]]), '#6a3a0a', 0.62); rPlane(x, tp([[-0.15, -0.31], [-0.098, -0.27], [-0.085, -0.2], [-0.064, -0.13], [-0.062, -0.02], [-0.15, 0]]), '#6a3a0a', 0.3); rPlane(x, tp([[-0.15, -0.3], [-0.112, -0.25], [-0.098, -0.18], [-0.08, -0.12], [-0.078, -0.02], [-0.15, 0]]), '#5a300a', 0.34); rPlane(x, tp([[0.15, -0.28], [0.1, -0.23], [0.092, -0.17], [0.08, -0.11], [0.082, -0.02], [0.15, 0]]), '#6a3a0a', 0.3); glow(x, ...tq([-0.04, -0.225]), 0.05, '#fffbe0', 0.7); glow(x, ...tq([0.075, -0.225]), 0.036, '#fffbe0', 0.6); });
    x.strokeStyle = '#6a3e0e'; x.lineWidth = 0.0045; x.stroke(A); rBand(x, tp([[-0.07, -0.298], [-0.04, -0.273], [0.02, -0.25], [0.06, -0.276], [0.085, -0.298]]), 0.013);
    const c = tq([0.02, -0.196]); for (let i = 0; i < 16; i++) { const an = i / 16 * TAU, r = i % 2 ? 0.03 : 0.039; poly(x, [[c[0] + Math.cos(an - 0.16) * 0.02, c[1] + Math.sin(an - 0.16) * 0.02], [c[0] + Math.cos(an) * r, c[1] + Math.sin(an) * r], [c[0] + Math.cos(an + 0.16) * 0.02, c[1] + Math.sin(an + 0.16) * 0.02]], i % 2 ? rG('#8c4a10', '#5a3410') : rG('#fff0b4', '#ecca80')); } dab(x, c[0], c[1], 0.022, 0.022, 0, '#8c5a16'); dab(x, c[0], c[1], 0.0195, 0.0195, 0, rG('#ffdf80', '#c8944a')); rGem(x, c[0], c[1], 0.0105, '#d8401a'); }
  else if (jew) {   // necklaces on the bare chest + the silk uttariya across it
    const dr = rTube(tp([[0.105, -0.29], [0.045, -0.18], [-0.04, -0.09], [-0.088, -0.03]]), [0.036, 0.05, 0.05, 0.04]); rFill(x, dr, sash); rClip(x, dr, () => { const m = dr.mid.filter((_, i) => i % 3 === 0); for (const [o, c, w] of [[-0.018, '#f0c050', 0.007], [-0.006, sashS, 0.004], [0.006, mix(sash, '#ffffff', 0.4), 0.004], [0.018, '#f0c050', 0.007]]) line(x, m.map(q => [q[0] + o, q[1] + o * 0.8]), w, c, 0.9); });
    for (let i = 0; i < 15; i++) { const u = i / 14, q = tq([lerp(-0.056, 0.074, u), -0.302 + Math.sin(u * Math.PI) * 0.078]); rPearl(x, q[0], q[1], 0.0066); } rBand(x, tp([[-0.066, -0.3], [-0.03, -0.215], [0.016, -0.188], [0.056, -0.215], [0.084, -0.3]]), 0.013); for (let i = 1; i < 8; i++) { const u = i / 8, q = tq([lerp(-0.058, 0.078, u), -0.3 + Math.sin(u * Math.PI) * 0.117]); dab(x, q[0], q[1] + 0.006, 0.005, 0.008, 0, '#e0a636'); } const g = tq([0.016, -0.172]); dab(x, g[0], g[1], 0.02, 0.022, 0, '#8c5a16'); dab(x, g[0], g[1], 0.017, 0.019, 0, '#f6c650'); rGem(x, g[0], g[1], 0.0095, R.gem || '#1a7a5a'); }
  if (R.garland === 'flowers' || p.garland === 'flowers' || ch.garland === 'flowers') rFlowerGarland(x, u => tq([lerp(-0.082, 0.092, u) - sw * 0.035 * Math.sin(u * Math.PI), -0.298 + Math.pow(Math.sin(u * Math.PI), 0.8) * 0.285]), R);
  else if (p.garland === 'gold' || ch.garland === 'gold') rBand(x, tp([[-0.075, -0.3], [-0.05, -0.12], [0.01, -0.06], [0.07, -0.12], [0.09, -0.3]]), 0.02);
  if (typeof LK !== 'undefined' && LK && LK.props && ch.flute && p.flute !== 0) drawFlute(x, tq([0.1, -0.085]), tq([-0.085, 0.03]));
  if (farFront) arm(aF, sF, true, hF);
  // --- neck, head
  if (!F_) { const nk = rTube([tq([0.006, -0.285]), add(HC, rot([-0.004, 0.012], hr))], [0.088 * (0.5 + 0.5 * B), 0.066 * (0.5 + 0.5 * B)], 8, false); rFill(x, nk, sk); rClip(x, nk, () => { const c = add(HC, rot([0.01, 0.076], hr)), q = (a, b) => [c[0] + a * 0.86, c[1] + b * 0.86]; rPlane(x, [q(-0.09, -0.06), q(0.06, -0.03), q(0.052, 0.0), q(0.02, 0.014), q(-0.012, 0.03), q(-0.032, 0.056), q(-0.05, 0.07), q(-0.09, 0.05)], sh, 0.42); rPlane(x, [q(-0.09, -0.06), q(0.06, -0.04), q(0.045, -0.012), q(0.01, -0.002), q(-0.03, 0.006), q(-0.05, 0.036), q(-0.09, 0.03)], sh, 0.4); line(x, [q(-0.026, 0.01), q(-0.008, 0.045), q(0.012, 0.078)], 0.0028, sh, 0.6); line(x, [q(0.034, 0.012), q(0.028, 0.045), q(0.02, 0.078)], 0.0022, sh, 0.5); });
  inHead(() => rHead(x, ch, p)); }
  // --- near arm and what it holds
  if (ch.bow && p.bow === 'N') drawBow(x, aN.hand, p.bowAng);
  if (p.pot) { const h = aN.hand; dab(x, h[0] + 0.03, h[1] + 0.005, 0.042, 0.04, 0, '#8a4e3a'); dab(x, h[0] + 0.03, h[1] - 0.034, 0.024, 0.009, 0, '#6a3628'); }
  if (typeof LK !== 'undefined' && LK && LK.props && ch.mace && p.mace !== 0 && p.sit < 0.5 && maceCarry(p, ch)) { const tg = add(sN, rot([-0.1, -0.17], lean)), d = [tg[0] - aN.hand[0], tg[1] - aN.hand[1]], l = Math.hypot(d[0], d[1]) || 1; drawMace(x, aN.hand, [d[0] / l, d[1] / l], 0.36); }
  arm(aN, sN, false, hN);
  if (R.armor && p.armor !== 0) { const c = add(sN, rot([-0.002, 0.004], lean)); for (let i = 2; i >= 0; i--) { const q = add(c, rot([-0.004 * i, 0.017 * i], lean)); dab(x, q[0], q[1], 0.049 - i * 0.002, 0.036, lean - 0.12, '#6a3e0e'); if (RPAINT) { const g = x.createRadialGradient(q[0] + 0.008, q[1] - 0.012, 0.002, q[0], q[1], 0.05); g.addColorStop(0, '#f2d590'); g.addColorStop(0.35, '#c08c3c'); g.addColorStop(0.75, '#7a4a18'); g.addColorStop(1, '#3e210a'); x.fillStyle = g; x.beginPath(); x.ellipse(q[0], q[1] - 0.002, 0.046 - i * 0.002, 0.033, lean - 0.12, 0, TAU); x.fill(); for (let k = 0; k < 22; k++) { const a_ = k / 22 * TAU; dab(x, q[0] + Math.cos(a_) * 0.0415, q[1] - 0.002 + Math.sin(a_) * 0.0288, 0.0021, 0.0021, 0, '#f0d490', 0.85); } if (!i) for (let k = 0; k < 10; k++) { const a_ = k / 10 * TAU; line(x, [[q[0] + Math.cos(a_ - 0.2) * 0.016, q[1] + Math.sin(a_ - 0.2) * 0.012], [q[0] + Math.cos(a_) * 0.031, q[1] + Math.sin(a_) * 0.0215], [q[0] + Math.cos(a_ + 0.2) * 0.016, q[1] + Math.sin(a_ + 0.2) * 0.012]], 0.0018, '#3e210a', 0.8); } }
      else { dab(x, q[0], q[1] - 0.002, 0.046 - i * 0.002, 0.033, lean - 0.12, i % 2 ? '#d99a2e' : '#edb644'); dab(x, q[0] + 0.01, q[1] - 0.014, 0.02, 0.008, -0.2, '#fff2b8', 0.7); } } rGem(x, c[0], c[1] - 0.002, 0.0095); }
  if (p.handN === 'namaste') { const h = aN.hand; x.save(); x.translate(h[0], h[1]); x.rotate(0.12); rFill(x, rPath([[-0.024, 0.03], [-0.026, -0.02], [-0.014, -0.072], [0.001, -0.094], [0.014, -0.072], [0.024, -0.02], [0.022, 0.03]], 0.4), sk); stroke(x, 0.002, -0.088, 0.0, 0.022, 0.004, sh, 0.85); for (const o of [-0.013, 0.013]) stroke(x, o, -0.055, o * 1.1, -0.02, 0.0025, sh, 0.5); x.restore(); }
  if (F_) {   // brush strokes + a painter's light on everything but the face
    const c = [HC[0] + 0.01, HC[1] - 0.03]; x.save(); const k = new Path2D(); k.rect(-1.2, -1.6, 2.4, 1.9); k.ellipse(c[0], c[1], 0.105, 0.135, hr, 0, TAU, true); x.clip(k, 'evenodd');
    x.globalCompositeOperation = 'source-atop'; x.globalAlpha = 0.55; const S_ = 0.42; for (let i = -2; i < 2; i++) for (let j = -3; j < 1; j++) x.drawImage(rBrush(), i * S_, j * S_, S_, S_); x.restore();
    x.save(); x.globalCompositeOperation = 'source-atop'; const g2 = x.createLinearGradient(0, hip[1] - 0.05, 0, 0); g2.addColorStop(0, 'rgba(50,20,8,0)'); g2.addColorStop(1, 'rgba(50,20,8,0.42)'); x.fillStyle = g2; x.fillRect(-1.2, hip[1] - 0.05, 2.4, 1.2); x.restore();
  }
  return { hip, N, HC, handN: g > 0.5 ? aF.hand : aN.hand, handF: g > 0.5 ? aN.hand : aF.hand, ftN: p.sit < 0.5 ? LN.ft : null, ftF: p.sit < 0.5 ? LF.ft : null };
}
const _figureBodyR = figureBody;
figureBody = function (x, ch, p) { return richCan(ch) ? richBody(x, rWarm(ch), p) : _figureBodyR(x, ch, p); };

const _drawFigureR = drawFigure;
drawFigure = function (ctx, ch, pose, pl, light = {}) {   // a painting has no ink line round it
  return _drawFigureR(ctx, ch, pose, pl, richCan(ch) && ch.rich && FACES[ch.rich.face] ? Object.assign({}, light, { outline: 0, rimA: (light.rimA === undefined ? 0.8 : light.rimA) * 0.3 }) : light);
};
