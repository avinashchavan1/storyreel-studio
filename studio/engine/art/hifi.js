// ===== HI-FI character finish (owner, Dec 12 2026: "make it look best of the class and eye pleasing" → "do all 1-7") =====
// Loaded after rigs.js. Everything here runs only when the look sets `hifi` (LOOKS.clean); every other look draws exactly as before.
//  1 faces + hands: bigger, livelier eyes (iris gradient, two catchlights, a lid line with a soft wing, lower lid, crease), soft blush,
//    a nose shadow, fuller lips; hands with fingers that sit together and round tips (no spiky sticks)
//  2 soft shading: a form shadow on the side away from the light and a soft highlight on the lit side (each figure reads round, not
//    a flat cut-out), plus a thin warm outline
//  3/4 the set is graded softer and warmer than the characters (figures keep their own colour, so they stand out), a palette per reel
// The rest (calm camera framing, captions, fps, supersampling) lives in looks.js / main.js / ui.js / render.js, gated the same way.
const HIFI = () => typeof LK !== 'undefined' && LK && LK.hifi;
let HF_CH = null;   // the character whose head is being drawn (eyes need its skin tone)

// ---------- 1 eyes ----------
const _drawEye0 = drawEye;
drawEye = function (x, e, w, h, p, iris, fem, lash) {
  if (!HIFI() || iris.glow) return _drawEye0(x, e, w, h, p, iris, fem, lash);
  w *= 1.14; h *= 1.16;                                  // a little bigger: eyes carry the face on a phone
  const open = clamp(p.eye, 0, 1.3), skin = HF_CH ? HF_CH.skin : '#d8a880', skinSh = HF_CH ? HF_CH.skinSh : '#b07850';
  if (open < 0.18) {                                     // closed: a soft curved lid with lashes
    line(x, [[e[0] - w, e[1]], [e[0], e[1] + h * 0.55], [e[0] + w, e[1] - 0.005]], fem ? 0.03 : 0.024, lash);
    if (fem) for (let i = 0; i < 3; i++) stroke(x, e[0] - w * 0.4 + i * w * 0.45, e[1] + h * 0.45, e[0] - w * 0.5 + i * w * 0.45, e[1] + h * 0.95, 0.008, lash, 0.8);
    return;
  }
  const top = e[1] - h * 1.9 * open, bot = e[1] + h * 1.15 * open;
  // crease above the lid
  x.strokeStyle = rgba(skinSh, 0.55); x.lineWidth = 0.008; x.lineCap = 'round'; x.beginPath();
  x.moveTo(e[0] - w * 0.8, e[1] - h * 1.2 * open - 0.01); x.quadraticCurveTo(e[0] - w * 0.05, top - 0.03, e[0] + w * 0.85, e[1] - 0.012); x.stroke();
  x.save(); x.beginPath(); x.moveTo(e[0] - w, e[1] + 0.012); x.quadraticCurveTo(e[0] - w * 0.1, top, e[0] + w, e[1]); x.quadraticCurveTo(e[0], bot, e[0] - w, e[1] + 0.012); x.closePath();
  x.fillStyle = '#f4efe6'; x.fill(); x.clip();
  const ix = e[0] + p.gaze[0] * w * 0.4, iy = e[1] - h * 0.22 + p.gaze[1] * h * 0.7, ir = h * 1.3;
  const g = x.createRadialGradient(ix, iy + ir * 0.25, ir * 0.1, ix, iy, ir);   // iris: warm light at the bottom, a dark rim
  g.addColorStop(0, mix(iris.col, '#c8803a', 0.55)); g.addColorStop(0.62, iris.col); g.addColorStop(1, mix(iris.col, '#000000', 0.55));
  x.fillStyle = g; x.beginPath(); x.ellipse(ix, iy, ir, ir, 0, 0, TAU); x.fill();
  dab(x, ix, iy, ir * 0.5, ir * 0.5, 0, '#06040a');
  dab(x, ix - ir * 0.34, iy - ir * 0.38, ir * 0.3, ir * 0.27, 0, '#ffffff', 0.97);   // two catchlights
  dab(x, ix + ir * 0.36, iy + ir * 0.34, ir * 0.12, ir * 0.12, 0, '#ffffff', 0.75);
  const sg = x.createLinearGradient(0, top - 0.01, 0, top + h * 1.4); sg.addColorStop(0, 'rgba(40,20,40,0.42)'); sg.addColorStop(1, 'rgba(40,20,40,0)');   // lid shadow
  x.fillStyle = sg; x.fillRect(e[0] - w, top - 0.02, w * 2, h * 1.6);
  x.restore();
  // upper lid line with a soft wing (kajal on women, a lighter flick on men)
  x.strokeStyle = lash; x.lineCap = 'round'; x.lineWidth = fem ? 0.036 : 0.028; x.beginPath();
  x.moveTo(e[0] - w * 1.02, e[1] + 0.008); x.quadraticCurveTo(e[0] - w * 0.1, top - 0.008, e[0] + w, e[1] - 0.002); x.stroke();
  const near = e[0] < 0.25, sd = near ? -1 : 1, ox = near ? e[0] - w * 1.0 : e[0] + w * 0.92;   // the wing leaves from the OUTER corner: toward the ear on the near eye
  x.lineWidth = fem ? 0.022 : 0.014; x.beginPath(); x.moveTo(ox, e[1] + (near ? 0.008 : -0.004)); x.quadraticCurveTo(ox + sd * w * 0.25, e[1] - 0.012, ox + sd * w * (fem ? 0.45 : 0.25), e[1] - (fem ? 0.045 : 0.025)); x.stroke();
  // lower lid
  x.strokeStyle = rgba(fem ? lash : skinSh, fem ? 0.55 : 0.6); x.lineWidth = 0.01; x.beginPath(); x.moveTo(e[0] - w * 0.75, e[1] + h * 0.55 * open); x.quadraticCurveTo(e[0] + w * 0.1, bot + 0.012, e[0] + w * 0.95, e[1] + 0.004); x.stroke();
};

// ---------- 1 face extras: blush, nose shadow, lips (drawn in head space, after the head) ----------
const _drawHead0 = drawHead;
drawHead = function (x, ch, p) {
  HF_CH = ch;
  if (!HIFI()) return _drawHead0(x, ch, p);
  const dem = ch.kind === 'demon', fem = ch.kind === 'woman';
  _drawHead0(x, ch, p);
  if (dem || ch.vanara) { HF_CH = null; return; }
  x.save(); x.beginPath(); curve(x, FACE, true); x.clip();
  const blush = mix(ch.skin, fem ? '#e2505e' : '#c8505a', ch.skin && rgb(ch.skin)[2] > rgb(ch.skin)[0] ? 0.32 : 0.45);   // blue skin: a softer rose
  glow(x, 0.24, 0.13, 0.13, blush, fem ? 0.42 : 0.28);                              // cheek
  glow(x, 0.395, 0.215, 0.045, ch.skinSh, 0.55);                                     // under the nose
  glow(x, 0.05, -0.31, 0.2, '#ffffff', 0.08);                                        // a soft highlight on the forehead
  glow(x, 0.3, 0.36, 0.06, ch.skinSh, 0.35);                                         // under the lower lip
  x.restore();
  HF_CH = null;
};

// ---------- 1 hands: fingers that sit together, round tips, knuckle and nail hints ----------
const _drawHandFine0 = typeof drawHandFine === 'function' ? drawHandFine : null;
function hfFinger(x, a, b, w, col, colSh) { limb(x, a, b, w, w * 0.86, col); dab(x, b[0], b[1], w * 0.32, w * 0.24, Math.atan2(b[1] - a[1], b[0] - a[0]), mix(col, '#ffffff', 0.25), 0.55); }
function drawHandHi(x, h, el, type, col, colSh) {
  const a = Math.atan2(h[1] - el[1], h[0] - el[0]); x.save(); x.translate(h[0], h[1]); x.rotate(a);
  const fw = 0.0118;
  if (type === 'palm') {   // raised open hand: fingers together, gently fanned, the thumb apart
    x.rotate(-a - 0.15);
    blob(x, [[-0.026, 0.016], [-0.029, -0.028], [-0.012, -0.036], [0.014, -0.036], [0.029, -0.026], [0.027, 0.016], [0, 0.026]], col);
    const L = [0.04, 0.048, 0.046, 0.036];
    for (let i = 0; i < 4; i++) { const fx = -0.0195 + i * 0.0128; hfFinger(x, [fx, -0.028], [fx + (i - 1.5) * 0.0035, -0.028 - L[i]], fw, col, colSh); }
    for (let i = 1; i < 4; i++) { const fx = -0.0195 + i * 0.0128 - 0.0064; stroke(x, fx, -0.034, fx + (i - 2) * 0.002, -0.05, 0.0028, colSh, 0.55); }
    hfFinger(x, [0.022, -0.002], [0.046, -0.024], fw * 1.12, col, colSh);
    stroke(x, -0.016, -0.012, 0.014, -0.01, 0.0035, colSh, 0.45, 0.2);   // palm crease
  } else if (type === 'fist' || type === 'hold') {
    dab(x, 0.014, 0, 0.029, 0.026, 0, col);
    for (let i = 0; i < 4; i++) dab(x, 0.038, -0.017 + i * 0.0115, 0.0095, 0.0068, 0, mix(col, colSh, 0.35), 0.95);
    for (let i = 0; i < 3; i++) stroke(x, 0.03, -0.011 + i * 0.0115, 0.046, -0.011 + i * 0.0115, 0.0026, colSh, 0.55);
    limb(x, [0.004, -0.02], [0.03, -0.012], fw * 1.15, fw, mix(col, colSh, 0.15));
  } else if (type === 'point') {
    dab(x, 0.013, 0, 0.026, 0.023, 0, col);
    hfFinger(x, [0.028, -0.009], [0.098, -0.015], fw * 1.12, col, colSh);
    for (let i = 0; i < 3; i++) dab(x, 0.034, 0.004 + i * 0.009, 0.009, 0.0062, 0, mix(col, colSh, 0.35), 0.9);
    limb(x, [0.002, -0.018], [0.027, -0.008], fw * 1.1, fw * 0.95, mix(col, colSh, 0.2));
  } else if (type === 'none') {
  } else {   // relaxed: a soft half-curled hand, fingers together
    blob(x, [[-0.012, -0.018], [0.03, -0.02], [0.046, -0.008], [0.04, 0.016], [0.0, 0.02], [-0.012, 0.014]], col);
    for (let i = 0; i < 4; i++) { const y0 = -0.0135 + i * 0.0085; line(x, [[0.036, y0], [0.06, y0 + 0.004], [0.064, y0 + 0.014]], fw * 0.95, i % 2 ? col : mix(col, colSh, 0.12)); }
    hfFinger(x, [0.006, -0.016], [0.034, -0.028], fw * 1.05, col, colSh);
  }
  x.restore();
}
if (_drawHandFine0) drawHandFine = function (x, h, el, type, col, colSh) { return HIFI() ? drawHandHi(x, h, el, type, col, colSh) : _drawHandFine0(x, h, el, type, col, colSh); };

// ---------- 2 rounded limbs: every arm / leg / neck drawn inside a figure gets a cylinder shade (dark edge, soft light down the middle) ----------
let HF_IN_FIG = 0;
const _figureBody0 = figureBody;
figureBody = function (x, ch, p) { HF_IN_FIG++; try { return _figureBody0(x, ch, p); } finally { HF_IN_FIG--; } };
const _limb0 = limb;
limb = function (ctx, a, b, w1, w2, col, alpha = 1) {
  _limb0(ctx, a, b, w1, w2, col, alpha);
  if (!HF_IN_FIG || !HIFI() || alpha < 0.6 || typeof col !== 'string' || w1 < 0.012) return;
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], hw = Math.max(w1, w2) / 2;
  const g = ctx.createLinearGradient(m[0] + nx * hw, m[1] + ny * hw, m[0] - nx * hw, m[1] - ny * hw), H = LK.hifi;
  g.addColorStop(0, rgba(H.shadow, H.limbA)); g.addColorStop(0.42, rgba(H.shadow, 0)); g.addColorStop(0.7, rgba(H.light, H.limbA * 0.55)); g.addColorStop(1, rgba(H.light, 0));
  ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = g; ctx.beginPath();
  ctx.moveTo(a[0] + nx * w1 / 2, a[1] + ny * w1 / 2); ctx.lineTo(b[0] + nx * w2 / 2, b[1] + ny * w2 / 2);
  ctx.arc(b[0], b[1], w2 / 2, Math.atan2(ny, nx), Math.atan2(ny, nx) + Math.PI, true); ctx.lineTo(a[0] - nx * w1 / 2, a[1] - ny * w1 / 2);
  ctx.arc(a[0], a[1], w1 / 2, Math.atan2(-ny, -nx), Math.atan2(-ny, -nx) + Math.PI, true); ctx.closePath(); ctx.fill(); ctx.restore();
};

// ---------- 2 soft shading on the whole figure (called by drawFigure on its buffer A, before tint / rim) ----------
function hfShade(A, B, T, pl, light) {
  if (!HIFI()) return;
  const zs = Math.hypot(T.a, T.b) * pl.s; if (zs < 60) return;           // tiny far figures: no shading
  const d = light.dir || (typeof LIGHT_DIR !== 'undefined' && LIGHT_DIR ? Math.sign(LIGHT_DIR) : -1), x = A.getContext('2d'), b = B.getContext('2d');
  const off = clamp(zs * 0.026, 5, 30), bl = clamp(zs * 0.016, 3, 18);
  const band = (dx, dy, col, alpha) => {                                  // the part of the figure NOT covered by itself shifted (dx,dy), softened
    b.setTransform(1, 0, 0, 1, 0, 0); b.globalCompositeOperation = 'source-over'; b.globalAlpha = 1; b.filter = 'none'; b.clearRect(0, 0, B.width, B.height);
    b.drawImage(A, 0, 0); b.globalCompositeOperation = 'destination-out'; b.filter = `blur(${bl}px)`; b.drawImage(A, dx, dy); b.filter = 'none';
    b.globalCompositeOperation = 'source-in'; b.fillStyle = col; b.fillRect(0, 0, B.width, B.height); b.globalCompositeOperation = 'source-over';
    x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = alpha; x.drawImage(B, 0, 0); x.restore();
  };
  band(d * off, -off * 0.35, LK.hifi.shadow, LK.hifi.shadowA);            // form shadow on the side away from the light
  band(-d * off * 0.55, off * 0.3, LK.hifi.light, LK.hifi.lightA);        // soft highlight on the lit side
  // a gentle top-to-bottom falloff: heads and shoulders a touch brighter than feet (draws the eye to the face)
  const top = T.f + T.d * (pl.y - pl.s * 1.05), bot = T.f + T.d * pl.y;
  const g = x.createLinearGradient(0, top, 0, bot); g.addColorStop(0, 'rgba(255,240,220,0.06)'); g.addColorStop(0.55, 'rgba(0,0,0,0)'); g.addColorStop(1, rgba(LK.hifi.shadow, 0.16));
  x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = g; x.fillRect(0, 0, A.width, A.height); x.restore();
}

// ---------- 3/4 set grade: the world a little softer and warmer than the characters; a palette per reel ----------
// aerial haze for sets the library has no colour for (reel-made sets): the layer's own colour near the horizon, lifted toward a pale sky
const HF_HAZE = { dawn: '#e8a890', dusk: '#d89a88', night: '#3a4a78', storm: '#5a6478', sorrow: '#8a94b0', battle: '#b0705a', forest: '#9ab8a8' };
function hfHazeCol(L) {
  if (!HIFI()) return null; const p = typeof TL !== 'undefined' && TL && TL.palette; if (p && HF_HAZE[p]) return HF_HAZE[p];
  try { const y = Math.round(M + HORIZON - 120), d = L.c.getContext('2d').getImageData(0, Math.max(0, y), L.c.width, 160).data; let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < d.length; i += 64) if (d[i + 3] > 200) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
    if (n < 20) return null; r /= n; g /= n; b /= n; const lum = (0.3 * r + 0.59 * g + 0.11 * b) / 255, k = 0.55 * lum;   // dark (night/storm) sets barely lift
    const h = v => Math.round(v).toString(16).padStart(2, '0'); return '#' + h(r + (226 - r) * k) + h(g + (232 - g) * k) + h(b + (244 - b) * k);
  } catch (e) { return null; }
}
const HF_PALETTES = {   // script.json "palette" (copied into the timeline): soft-light colour on the set only
  dawn: ['#ffb07a', 0.10], day: ['#fff0d0', 0.05], dusk: ['#e0784a', 0.10], night: ['#3a4a8a', 0.14], devotion: ['#ffd27a', 0.10],
  court: ['#d89a50', 0.08], battle: ['#a0442a', 0.10], forest: ['#6aa07a', 0.08], sorrow: ['#5a6a9a', 0.12], storm: ['#4a5a7a', 0.12] };
function hfSetGrade(fctx) {
  if (!HIFI()) return;
  const H = LK.hifi, c = fctx.canvas, tmp = lbuf('hfGrade'), tx = tmp.getContext('2d');
  tx.setTransform(1, 0, 0, 1, 0, 0); tx.globalCompositeOperation = 'copy'; tx.globalAlpha = 1; tx.filter = `saturate(${H.setSat})`; tx.drawImage(c, 0, 0); tx.filter = 'none';
  fctx.save(); fctx.setTransform(1, 0, 0, 1, 0, 0); fctx.globalCompositeOperation = 'source-over'; fctx.globalAlpha = 1; fctx.drawImage(tmp, 0, 0);
  const pal = HF_PALETTES[(typeof TL !== 'undefined' && TL.palette) || ''] || null;
  if (pal) { fctx.globalCompositeOperation = 'soft-light'; fctx.fillStyle = rgba(pal[0], pal[1] * 3); fctx.fillRect(0, 0, FW, FH); }
  fctx.restore();
}
