// ===== HI-FI character finish (owner, Dec 12 2026: "make it look best of the class and eye pleasing" → "do all 1-7") =====
// Loaded after rigs.js. Everything here runs only when the look sets `hifi` (LOOKS.clean); every other look draws exactly as before.
//  1 faces + hands: bigger, livelier eyes (iris gradient, two catchlights, a lid line with a soft wing, lower lid, crease), soft blush,
//    a nose shadow, fuller lips; hands with fingers that sit together and round tips (no spiky sticks)
//  2 soft shading: a form shadow on the side away from the light and a soft highlight on the lit side (each figure reads round, not
//    a flat cut-out), plus a thin warm outline
//  3/4 the set is graded softer and warmer than the characters (figures keep their own colour, so they stand out), a palette per reel
// The rest (calm camera framing, captions, fps, supersampling) lives in looks.js / main.js / ui.js / render.js, gated the same way.
const HIFI = () => typeof LK !== 'undefined' && LK && LK.hifi;
let HF_CH = null, HF_F34 = false;
// three-quarter face (trial, Dec 12 2026; owner sees stills first): a rounder outline, the nose drawn inside the face, a wider far eye.
// On for a character with ch.f34, a pose with p.f34, or a look with hifi.f34.
const FACE_PROFILE = FACE.map(q => q.slice()), FACE_34 = [[-0.02, -0.5], [0.25, -0.45], [0.4, -0.3], [0.455, -0.1], [0.465, 0.07], [0.43, 0.24], [0.35, 0.4], [0.2, 0.5], [0.0, 0.45], [-0.2, 0.3], [-0.36, 0.1], [-0.42, -0.15], [-0.3, -0.4]];
function hfSetFace(f34) { FACE.length = 0; (f34 ? FACE_34 : FACE_PROFILE).forEach(q => FACE.push(q.slice())); HF_F34 = f34; }   // the character whose head is being drawn (eyes need its skin tone)

// ---------- 1 eyes ----------
const _drawEye0 = drawEye;
drawEye = function (x, e, w, h, p, iris, fem, lash) {
  if (!HIFI() || iris.glow) return _drawEye0(x, e, w, h, p, iris, fem, lash);
  w *= 1.14; h *= 1.16;                                  // a little bigger: eyes carry the face on a phone
  if (HF_F34 && e[0] > 0.25) { w *= 1.22; h *= 1.06; e = [e[0] + 0.005, e[1]]; }   // three-quarter face: the far eye is seen almost as wide as the near one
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
// ready faces a shot can name: pose { expr: 'joy' } (or expr + exprK 0..1 for a softer one); added on top of the pose and the line's mood
const HF_EXPR = {
  joy:      { smile: 0.85, browUp: 0.35, eye: -0.2 },
  anger:    { brow: -0.95, smile: -0.45, eye: -0.12, mouth: 0.08, wid: 0.4 },
  sorrow:   { brow: 0.9, smile: -0.5, eye: -0.36, gaze: [0, 0.45] },
  surprise: { browUp: 1, eye: 0.28, mouth: 0.5, smile: -0.05, rnd: 0.75 },
  devotion: { smile: 0.35, eye: -0.55, browUp: 0.1 },
  fear:     { brow: 0.75, browUp: 0.7, eye: 0.26, mouth: 0.25, smile: -0.3, wid: 0.5 },
  resolve:  { brow: -0.45, smile: -0.1, eye: -0.08 },
};
function hfExpr(p, ch) {
  const E = p.expr && HF_EXPR[p.expr]; if (!E) return (ch && ch.kind === 'woman' && p.smile > 0.62) ? Object.assign({}, p, { smile: 0.62 }) : p; const k = p.exprK === undefined ? 1 : p.exprK, q = Object.assign({}, p);
  for (const key in E) { if (key === 'gaze') q.gaze = [(p.gaze || [0, 0])[0] + E.gaze[0] * k, (p.gaze || [0, 0])[1] + E.gaze[1] * k]; else q[key] = (p[key] || 0) + E[key] * k; }
  if (E.eye) q.eye = (p.eye === undefined ? 1 : p.eye) + E.eye * k;
  if (ch && ch.kind === 'woman') q.smile = Math.min(q.smile, 0.62);   // painted lips turn into a sharp V past this
  return q;
}
// the small signs that make a mood read on a phone: cheeks lift the lower lids in a smile, a frown crease, worry lines
function hfMoodMarks(x, ch, p) {
  const sk = ch.skinSh, sm_ = clamp(((p.smile || 0) - 0.4) / 0.4), fr = clamp((-(p.brow || 0) - 0.3) / 0.5), wo = clamp(((p.brow || 0) - 0.4) / 0.4);
  if (sm_ > 0.02 && (p.eye === undefined || p.eye > 0.2)) for (const [ex, ey, ew] of [[0.125, -0.055, 0.12], [0.35, -0.062, 0.071]]) {   // smiling eyes
    x.fillStyle = ch.skin; x.globalAlpha = sm_; x.beginPath(); x.moveTo(ex - ew * 1.05, ey + 0.05); x.quadraticCurveTo(ex, ey - 0.005, ex + ew * 1.05, ey + 0.04);
    x.lineTo(ex + ew * 1.05, ey + 0.08); x.lineTo(ex - ew * 1.05, ey + 0.08); x.closePath(); x.fill(); x.globalAlpha = 1;
    x.strokeStyle = rgba(sk, 0.55 * sm_); x.lineWidth = 0.009; x.beginPath(); x.moveTo(ex - ew * 0.8, ey + 0.05); x.quadraticCurveTo(ex, ey + 0.012, ex + ew * 0.85, ey + 0.042); x.stroke(); }
  if (sm_ > 0.02) { x.strokeStyle = rgba(sk, 0.65 * sm_); x.lineWidth = 0.01; x.lineCap = 'round';   // smile line at the near corner of the mouth
    x.beginPath(); x.moveTo(0.19, 0.2); x.quadraticCurveTo(0.17, 0.27, 0.2, 0.32); x.stroke(); }
  if (fr > 0.02) { x.strokeStyle = rgba(sk, 0.6 * fr); x.lineWidth = 0.011; x.lineCap = 'round';   // frown: two short creases between the brows
    x.beginPath(); x.moveTo(0.248, -0.215); x.lineTo(0.258, -0.15); x.moveTo(0.275, -0.21); x.lineTo(0.28, -0.155); x.stroke(); }
  if (wo > 0.02) { x.strokeStyle = rgba(sk, 0.45 * wo); x.lineWidth = 0.008;   // worry: soft lines on the forehead
    for (const y of [-0.34, -0.3]) { x.beginPath(); x.moveTo(0.1, y + 0.01); x.quadraticCurveTo(0.2, y - 0.02, 0.32, y + 0.01); x.stroke(); } }
}
drawHead = function (x, ch, p) {
  HF_CH = ch;
  if (!HIFI()) return _drawHead0(x, ch, p);
  const dem = ch.kind === 'demon', fem = ch.kind === 'woman';
  p = hfExpr(p, ch);
  const f34 = !!(ch.f34 || p.f34 || LK.hifi.f34) && !dem && !ch.vanara && !ch.bear; if (f34) hfSetFace(true);
  _drawHead0(x, ch, p);
  if (f34) hfNose34(x, ch);
  if (dem || ch.vanara) { HF_CH = null; return; }
  x.save(); x.beginPath(); curve(x, FACE, true); x.clip();
  hfMoodMarks(x, ch, p);
  x.restore(); hfHeadShine(x, ch, p); x.save(); x.beginPath(); curve(x, FACE, true); x.clip();
  const blush = mix(ch.skin, fem ? '#e2505e' : '#c8505a', ch.skin && rgb(ch.skin)[2] > rgb(ch.skin)[0] ? 0.32 : 0.45);   // blue skin: a softer rose
  glow(x, 0.24, 0.13, 0.13, blush, fem ? 0.42 : 0.28);                              // cheek
  glow(x, 0.395, 0.215, 0.045, ch.skinSh, 0.55);                                     // under the nose
  glow(x, 0.05, -0.31, 0.2, '#ffffff', 0.08);                                        // a soft highlight on the forehead
  glow(x, 0.3, 0.36, 0.06, ch.skinSh, 0.35);                                         // under the lower lip
  x.restore();
  if (f34) hfSetFace(false);
  HF_CH = null;
};
function hfNose34(x, ch) {   // the nose inside the face: a soft shadow down the near side of the bridge, a rounded tip, one nostril
  glow(x, 0.33, 0.06, 0.07, ch.skinSh, 0.45);
  line(x, [[0.3, -0.02], [0.33, 0.08], [0.35, 0.15]], 0.013, ch.skinSh, 0.7);
  line(x, [[0.33, 0.17], [0.37, 0.195], [0.42, 0.18]], 0.014, ch.skinSh, 0.75);
  dab(x, 0.39, 0.15, 0.03, 0.022, 0, mix(ch.skin, '#ffffff', 0.25), 0.5);
}

// ---------- cloth folds, jewellery shine, hair (hi-fi pass 2, Dec 12 2026) ----------
// static highlights only: nothing pulses or twinkles (the owner disliked "breathing" shots)
function hfGlint(x, px, py, r) { if (!HIFI()) return; glow(x, px, py, r * 2.2, '#fff6d8', 0.3); dab(x, px, py, r, r * 0.6, -0.5, '#ffffff', 0.72); }
function hfLegFolds(x, h, L, c, sh) {   // dhoti over the thigh: two diagonal folds, a soft bunch at the knee, a lit stripe
  if (!HIFI()) return; const d = [L.kn[0] - h[0], L.kn[1] - h[1]], dl = Math.hypot(d[0], d[1]) || 1, n = [-d[1] / dl, d[0] / dl];
  const P_ = (t, o) => [h[0] + d[0] * t + n[0] * o, h[1] + d[1] * t + n[1] * o];
  line(x, [P_(0.15, 0.03), P_(0.45, 0.012), P_(0.78, -0.012)], 0.006, sh, 0.5);
  line(x, [P_(0.38, -0.034), P_(0.65, -0.01), P_(0.95, 0.018)], 0.005, sh, 0.42);
  line(x, [P_(0.98, -0.036), P_(1.04, 0), P_(0.98, 0.034)], 0.006, sh, 0.45);
  line(x, [P_(0.2, -0.012), P_(0.5, -0.02), P_(0.82, -0.026)], 0.009, mix(c, '#ffffff', 0.35), 0.32);
}
function hfWrapFolds(x, hip, tp, p, cloth, sh) {   // hip wrap: tension folds fanning from the knot at the front
  if (!HIFI()) return;
  line(x, tp([[0.06, -0.022], [0.0, 0.028], [-0.075, 0.04]]), 0.005, sh, 0.45);
  line(x, tp([[0.068, 0.002], [0.0, 0.062], [-0.072, 0.072]]), 0.005, sh, 0.4);
  line(x, tp([[0.05, -0.036], [-0.01, 0.004], [-0.075, 0.006]]), 0.007, mix(cloth, '#ffffff', 0.35), 0.3);
}
function hfSkirtFolds(x, hipY, hem, sw, cloth, sh) {   // sari: lit ridges between the pleats, a soft ripple above the hem
  if (!HIFI()) return;
  for (let i = 0; i < 4; i++) stroke(x, 0.047 + i * 0.004, hipY + 0.03, 0.035 + i * 0.03 + sw, hem - 0.035, 0.006, mix(cloth, '#ffffff', 0.32), 0.38, 0.04);
  const wv = []; for (let i = 0; i <= 8; i++) { const t = i / 8; wv.push([lerp(-0.12, 0.13, t) + sw, hem - 0.07 + 0.008 * Math.sin(t * 9)]); } line(x, wv, 0.005, sh, 0.35);
}
function hfDrapeLights(x, tp, cloth) {   // pallu / robe: a lit ridge beside each fold
  if (!HIFI()) return; for (let i = 0; i < 3; i++) line(x, tp([[-0.015 + i * 0.03, -0.01], [0.034 + i * 0.022, -0.14], [0.062 + i * 0.012, -0.29]]), 0.006, mix(cloth, '#ffffff', 0.3), 0.32);
}
function hfHeadShine(x, ch, p) {   // in head space, after the head: hair sheen + fine strands, a glint on crown, earrings, tikka
  const k = ch.kind, fem = k === 'woman'; if (ch.vanara || k === 'demon') return;
  if ((k === 'man' || fem) && !ch.elder) {
    const sheen = mix(ch.hair, '#a8b0d8', 0.4);
    line(x, [[-0.36, -0.36], [-0.16, -0.5], [0.08, -0.5]], 0.045, sheen, 0.28);
    for (let i = 0; i < 4; i++) line(x, [[-0.42 + i * 0.05, -0.3 + i * 0.03], [-0.26 + i * 0.07, -0.48 + i * 0.01], [0.0 + i * 0.06, -0.5 + i * 0.02]], 0.007, mix(ch.hair, '#ffffff', 0.18), 0.35);
  }
  if (ch.plain || ch.elder) return;
  if (k === 'man') { hfGlint(x, -0.13, 0.15, 0.014); if (ch.god) { hfGlint(x, -0.16, -0.84, 0.03); hfGlint(x, -0.2, -0.57, 0.014); } }
  if (fem) { hfGlint(x, -0.13, 0.22, 0.016); hfGlint(x, 0.23, -0.555, 0.012); hfGlint(x, 0.12, -0.53, 0.012); }
}
const _drawHeadBack0 = drawHeadBack;
drawHeadBack = function (x, ch, p) {   // loose locks at the ends of long hair, moving a little with the breeze (slow, small)
  _drawHeadBack0(x, ch, p); if (!HIFI() || ch.vanara || ch.sage || !(ch.kind === 'man' || ch.kind === 'woman')) return;
  const base = ch.kind === 'man' ? [[-0.5, 0.62], [-0.42, 0.76], [-0.32, 0.82]] : [[-0.55, 0.4], [-0.46, 0.52], [-0.34, 0.56]], t = typeof NOW_T === 'number' ? NOW_T : 0;
  const w = typeof WIND === 'function' ? WIND(t) : 0.5;
  base.forEach((b, i) => { const sw = 0.035 * Math.sin(t * 1.3 + i * 1.7 + b[0] * 3) + 0.04 * (w - 0.5); limb(x, b, [b[0] - 0.03 + sw, b[1] + 0.16 + 0.01 * i], 0.06, 0.012, ch.hair); });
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

// ---- Night light (owner, Dec 13 2026: "I always want characters to look good and vibrant") ----
// A cool, dark light tint (moonlight, forest dusk) used to sink figures into the night and mute their colours. In the hi-fi look the tint on
// figures is reduced (LK.hifi.nightK) and a soft warm light falls on the face and upper body, so the scene stays night but the people stay in
// colour. Silhouettes on purpose (tintA ≥ 0.6) and warm tints (fire, lamp) are left alone.
function hfIsNight(col, a) { if (!col || a >= 0.6) return false; const c = rgb(col); return 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2] < 70 && c[2] >= c[0]; }
function hfTintA(col, a) { const H = typeof LK !== 'undefined' && LK && LK.hifi; return H && H.nightK && hfIsNight(col, a) ? a * H.nightK : a; }
function hfFaceLight(x, T, pl, S, f, info, col, a) {
  const H = typeof LK !== 'undefined' && LK && LK.hifi; if (!H || !H.faceLight || !info || !info.HC || !hfIsNight(col, a)) return;
  const w = [pl.x + S * f * info.HC[0], pl.y + S * info.HC[1]], sx = T.a * w[0] + T.c * w[1] + T.e, sy = T.b * w[0] + T.d * w[1] + T.f, zs = Math.hypot(T.a, T.b) * S;
  x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-atop';
  const g = x.createRadialGradient(sx, sy + zs * 0.08, 0, sx, sy + zs * 0.08, zs * 0.38);
  g.addColorStop(0, rgba(H.faceLight, H.faceLightA)); g.addColorStop(0.55, rgba(H.faceLight, H.faceLightA * 0.45)); g.addColorStop(1, rgba(H.faceLight, 0));
  x.fillStyle = g; x.fillRect(0, 0, W, 4000); x.restore();
}
