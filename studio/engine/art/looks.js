// ===== storyreel-studio art library: LOOKS (animation lab, owner Dec 5 2026) =====
// A look = a finish preset applied to every frame (grade, edges, texture, light, particles, border) + figure options
// (outline, idle "life") + a transition library between shots. Chosen with env LOOK=<name> (render.js puts it in series.js);
// with no LOOK the renderer keeps its classic gouache finish and soft cut exactly as before.
//   paper     painted-paper, polished: our gouache look with less boil, richer warm light, dust in the light, smoother camera
//   miniature Indian miniature (Pahari/Rajput feel): crisp flat colour, warm gold grade, fine dark outlines, ornate border
//   comic     comic-book ink: posterized colour, ink edges, halftone, bold figure outlines, panel frame (original art)
//   cinema    cinematic 2.5D: bloom, volumetric light shafts, depth particles with parallax, teal/amber grade, deeper camera
//   anime     hand-painted anime-film feel: clean soft edges, lush saturated colour, lifted shadows, soft bloom, drifting petals
// A shot may pick its transition in script.json → shots[].in ('dissolve' | 'glow' | 'flash' | 'whip' | 'paper' | 'ink' | 'iris' | 'cut').
const LOOK_NAME = (typeof LOOK !== 'undefined' && LOOK) || '';
const LOOKS = {
  paper:     { label: 'Painted paper', rough: 'roughS', boil: 4, brush: 0.30, grain: 0.30, vig: 1, filter: 'saturate(1.12) contrast(1.10)', camAmp: 1.15,
               light: { col: '#ffd59a', a: 0.12, from: -1 }, motes: { n: 34, col: '#ffe7b0', a: 0.55, size: 3.2 }, bloom: 0.10, haze: 0.04,
               fig: { outline: 0 }, cuts: ['paper', 'glow', 'dissolve'] },
  miniature: { label: 'Indian miniature', rough: null, boil: 0, brush: 0.10, grain: 0.22, vig: 0.55, filter: 'saturate(1.45) contrast(1.18)', camAmp: 0.6,
               warm: { col: '#e8b04a', a: 0.06 }, poster: 'posterM', border: 'mughal',
               fig: { outline: 2.2, outlineCol: '#2a1408' }, cuts: ['iris', 'glow', 'dissolve'] },
  comic:     { label: 'Comic ink', rough: null, boil: 0, brush: 0, grain: 0.12, vig: 0.8, filter: 'saturate(1.25) contrast(1.15)', camAmp: 1.3,
               poster: 'inkC', halftone: 0.16, border: 'panel', bloom: 0,
               fig: { outline: 5.5, outlineCol: '#08060c' }, cuts: ['whip', 'ink', 'flash'] },
  cinema:    { label: 'Cinematic 2.5D', rough: null, boil: 0, brush: 0.08, grain: 0.18, vig: 1.25, filter: 'saturate(1.15) contrast(1.18)', camAmp: 1.8,
               grade: { sh: '#0d3a4a', shA: 0.16, hi: '#ffb060', hiA: 0.10 }, rays: { col: '#ffd8a0', a: 0.16 }, bloom: 0.22, depth: { n: 26 },
               fig: { outline: 0, rim: true }, cuts: ['flash', 'dissolve', 'whip'] },
  anime:     { label: 'Anime-film paint', rough: null, boil: 0, brush: 0.06, grain: 0.10, vig: 0.55, filter: 'saturate(1.35) brightness(1.02) contrast(1.08)', camAmp: 1.0,
               lift: { col: '#a8c8ff', a: 0.045 }, light: { col: '#fff0c8', a: 0.14, from: 1 }, bloom: 0.22, petals: { n: 16 }, soft: true,
               fig: { outline: 1.6, outlineCol: '#3a2418' }, cuts: ['glow', 'dissolve', 'dissolve'] },
};
const LK = LOOKS[LOOK_NAME] || null;
let NOW_T = 0;   // current time (s), set by main.js before painting a shot (figures use it for idle life)

// ---------- figure life: breathing sway, weight shift, head + gaze drift, auto blinks, cloth/tail sway ----------
const _lifeSeed = new WeakMap(); let _lifeN = 0;
function lifePose(ch, p) {
  if (!LK || p.still) return p;
  if (!_lifeSeed.has(ch)) _lifeSeed.set(ch, ++_lifeN * 7.31);
  const s = _lifeSeed.get(ch), t = NOW_T, q = Object.assign({}, p);
  const breath = Math.sin(t * TAU / 3.6 + s), sway = noise1(t * 0.32 + s * 3);
  q.lean = p.lean + 0.014 * sway + 0.004 * breath;
  q.head = p.head + 0.035 * noise1(t * 0.45 + s * 5) + 0.01 * breath;
  const gz = Math.floor(t / 1.7 + s), gj = [hash(gz * 3.1 + s) - 0.5, hash(gz * 5.7 + s) - 0.5];
  q.gaze = [p.gaze[0] + gj[0] * 0.22, p.gaze[1] + gj[1] * 0.14];
  if (p.handN === 'relaxed') q.aN = [p.aN[0] + 0.006 * noise1(t * 0.6 + s), p.aN[1] - 0.005 * breath];
  if (p.handF === 'relaxed') q.aF = [p.aF[0] + 0.006 * noise1(t * 0.55 + s + 9), p.aF[1] - 0.005 * breath];
  q.pleat = p.pleat + 0.012 * Math.sin(t * 1.6 + s);
  if (typeof p.tail === 'number') q.tail = p.tail + 0.25 * Math.sin(t * 1.3 + s);
  if (Math.abs(p.eye - 1) < 0.06) {   // natural blink every 3.2–4.8 s (0.16 s), only when the shot did not animate the eyes itself
    const per = 3.2 + 1.6 * hash(s), ph = (t + s * 1.7) % per; if (ph < 0.16) q.eye = p.eye * (0.05 + 0.95 * Math.abs(ph / 0.08 - 1));
  }
  return q;
}
// figure outline (comic ink / miniature line): the figure's silhouette, grown by `w` px, drawn behind it
function figOutline(ctx, A, B, w, col) {
  const b = B.getContext('2d'); b.setTransform(1, 0, 0, 1, 0, 0); b.globalCompositeOperation = 'source-over'; b.clearRect(0, 0, B.width, B.height);
  const n = 10; for (let i = 0; i < n; i++) { const a = i / n * TAU; b.drawImage(A, Math.cos(a) * w, Math.sin(a) * w); }
  b.globalCompositeOperation = 'source-in'; b.fillStyle = col; b.fillRect(0, 0, B.width, B.height); b.globalCompositeOperation = 'source-over';
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(B, 0, 0); ctx.restore();
}

// ---------- camera: a look scales the shot's camera; reels without one get a slow eased drift ----------
function lookCam(cam, sh, u, i) {
  if (!LK) return cam;
  if (!cam) { const d = sh.dur || 4, k = sm(clamp(u / d)), side = i % 2 ? 1 : -1; cam = { z: 1 + 0.045 * k, dx: side * 14 * (k - 0.5), dy: -6 * k }; }
  const a = LK.camAmp; return { z: 1 + ((cam.z || 1) - 1) * a, dx: (cam.dx || 0) * a, dy: (cam.dy || 0) * a, rot: (cam.rot || 0) * a };
}

// ---------- finish ----------
const LBUF = {};
function lbuf(name, w = FW, h = FH) { if (!LBUF[name]) LBUF[name] = mk(w, h); return LBUF[name]; }
function lookTextures() {
  if (!LK || LBUF._tex) return; LBUF._tex = 1;
  if (LK.halftone) {   // halftone dot screen (one tile, repeated)
    const c = lbuf('half', FW, FH), x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, FW, FH); x.fillStyle = '#000000';
    const st = 9; for (let yy = 0; yy < FH + st; yy += st) for (let xx = 0; xx < FW + st; xx += st) { const o = (yy / st) % 2 ? st / 2 : 0, r = 1.25 + 1.2 * (yy / FH); x.beginPath(); x.arc(xx + o, yy, r, 0, TAU); x.fill(); }
  }
  if (LK.border) drawBorderTex();
}
// ornate border (miniature) or comic panel frame, painted once
function drawBorderTex() {
  const c = lbuf('border'), x = c.getContext('2d'); x.clearRect(0, 0, FW, FH);
  if (LK.border === 'panel') {
    x.fillStyle = '#f4efe4'; x.fillRect(0, 0, FW, FH); x.globalCompositeOperation = 'destination-out'; x.fillRect(22, 22, FW - 44, FH - 44); x.globalCompositeOperation = 'source-over';
    x.strokeStyle = '#08060c'; x.lineWidth = 7; x.strokeRect(25, 25, FW - 50, FH - 50); return;
  }
  const B = 40, r = rng(5);
  x.fillStyle = '#7a1414'; x.fillRect(0, 0, FW, FH); x.globalCompositeOperation = 'destination-out'; x.fillRect(B, B, FW - 2 * B, FH - 2 * B); x.globalCompositeOperation = 'source-over';
  x.strokeStyle = '#e8c060'; x.lineWidth = 3; x.strokeRect(B - 6, B - 6, FW - 2 * B + 12, FH - 2 * B + 12);
  x.strokeStyle = '#1e3a24'; x.lineWidth = 5; x.strokeRect(B - 1, B - 1, FW - 2 * B + 2, FH - 2 * B + 2);
  x.strokeStyle = '#e8c060'; x.lineWidth = 1.5; x.strokeRect(7, 7, FW - 14, FH - 14);
  const vine = (len, horiz, off) => { for (let i = 14; i < len - 14; i += 30) { const p = horiz ? [i, off] : [off, i], k = (i / 30) % 2 ? 1 : -1;
    dab(x, p[0], p[1], 6, 6, 0, '#f0c860'); dab(x, p[0], p[1], 2.6, 2.6, 0, '#7a1414');
    dab(x, p[0] + (horiz ? 15 : k * 9), p[1] + (horiz ? k * 9 : 15), 6.5, 3, horiz ? k * 0.7 : 0.9 + k * 0.7, '#3f7a3a'); } };
  vine(FW, true, 20); vine(FW, true, FH - 20); vine(FH, false, 20); vine(FH, false, FW - 20);
  for (const [cx, cy] of [[20, 20], [FW - 20, 20], [20, FH - 20], [FW - 20, FH - 20]]) { dab(x, cx, cy, 16, 16, 0, '#e8c060'); dab(x, cx, cy, 9, 9, 0, '#7a1414'); dab(x, cx, cy, 4, 4, 0, '#f6e2a0'); }
}
// the art pass: scene → frame with the look's grade/edges; returns false to let main.js use the classic finish
function lookFinish(fctx, scene, cr, cam, n, post) {
  if (!LK) return false;
  const k = LK.boil ? Math.floor(n / LK.boil) % 3 : 0;
  if (cam) { fctx.save(); fctx.translate(FW / 2 + (cam.dx || 0), FH / 2 + (cam.dy || 0)); fctx.rotate(cam.rot || 0); fctx.scale(cam.z || 1, cam.z || 1); fctx.translate(-FW / 2, -FH / 2); }
  const f = [LK.rough ? `url(#${LK.rough}${k})` : '', LK.poster ? `url(#${LK.poster})` : '', LK.filter || '', post && post.sat !== 1 ? `saturate(${post.sat})` : ''].filter(Boolean).join(' ');
  fctx.filter = f || 'none'; fctx.drawImage(scene, cr.x, cr.y, FW, FH, -10, -18, FW + 20, FH + 36); fctx.filter = 'none';
  if (cam) fctx.restore();
  return true;
}
// light, texture, particles, grade, border: on the finished art (under the UI)
function lookOverlay(fctx, n, t, cam, sh, u) {
  if (!LK) return;
  const k = LK.boil ? Math.floor(n / LK.boil) % 3 : (n >> 3) % 3, cx = cam ? (cam.dx || 0) : 0, cz = cam ? (cam.z || 1) : 1;
  fctx.save(); fctx.setTransform(1, 0, 0, 1, 0, 0);
  if (LK.lift) { fctx.globalCompositeOperation = 'screen'; fctx.globalAlpha = LK.lift.a; fctx.fillStyle = LK.lift.col; fctx.fillRect(0, 0, FW, FH); }
  if (LK.warm) { fctx.globalCompositeOperation = 'soft-light'; fctx.globalAlpha = LK.warm.a * 3; fctx.fillStyle = LK.warm.col; fctx.fillRect(0, 0, FW, FH); }
  if (LK.grade) {   // teal shadows, amber highlights
    fctx.globalCompositeOperation = 'soft-light'; fctx.globalAlpha = LK.grade.shA * 2; fctx.fillStyle = LK.grade.sh; fctx.fillRect(0, 0, FW, FH);
    const g = fctx.createLinearGradient(0, 0, 0, FH); g.addColorStop(0, rgba(LK.grade.hi, 1)); g.addColorStop(0.6, rgba(LK.grade.hi, 0.2)); g.addColorStop(1, rgba(LK.grade.hi, 0));
    fctx.globalCompositeOperation = 'overlay'; fctx.globalAlpha = LK.grade.hiA * 2; fctx.fillStyle = g; fctx.fillRect(0, 0, FW, FH);
  }
  if (LK.bloom) {   // glow of the bright parts: a small, blurred, contrasty copy screened back
    const b = lbuf('bloom', FW / 6 | 0, FH / 6 | 0), bx = b.getContext('2d'); bx.setTransform(1, 0, 0, 1, 0, 0); bx.globalAlpha = 1; bx.globalCompositeOperation = 'source-over';
    bx.filter = 'brightness(0.7) contrast(2.8) saturate(1.3) blur(5px)'; bx.drawImage(fctx.canvas, 0, 0, b.width, b.height); bx.filter = 'none';
    fctx.globalCompositeOperation = 'screen'; fctx.globalAlpha = LK.bloom; fctx.imageSmoothingQuality = 'high'; fctx.drawImage(b, 0, 0, FW, FH);
  }
  if (LK.haze) { const g = fctx.createLinearGradient(0, FH * 0.45, 0, FH); g.addColorStop(0, 'rgba(255,236,200,0)'); g.addColorStop(1, rgba('#ffe2b0', LK.haze)); fctx.globalCompositeOperation = 'screen'; fctx.globalAlpha = 1; fctx.fillStyle = g; fctx.fillRect(0, 0, FW, FH); }
  if (LK.light) {   // a soft warm light leak from a top corner, breathing slowly
    const lx = LK.light.from < 0 ? -FW * 0.1 : FW * 1.1, a = LK.light.a * (0.85 + 0.15 * Math.sin(t * 0.7));
    const g = fctx.createRadialGradient(lx, -FH * 0.05, 0, lx, -FH * 0.05, FH * 0.75); g.addColorStop(0, rgba(LK.light.col, a)); g.addColorStop(1, rgba(LK.light.col, 0));
    fctx.globalCompositeOperation = 'screen'; fctx.globalAlpha = 1; fctx.fillStyle = g; fctx.fillRect(0, 0, FW, FH);
  }
  if (LK.rays) {    // volumetric shafts from above, slowly turning
    fctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < 6; i++) { const h1 = hash(i * 9.1 + 2), x0 = FW * (0.05 + 0.9 * h1) - cx * 0.4, sw = 60 + 120 * hash(i * 3.3), ang = 0.28 + 0.06 * Math.sin(t * 0.15 + i), a = LK.rays.a * (0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 0.4 + i * 2)));
      fctx.save(); fctx.translate(x0, -40); fctx.rotate(ang); const g = fctx.createLinearGradient(0, 0, 0, FH * 1.2); g.addColorStop(0, rgba(LK.rays.col, a)); g.addColorStop(1, rgba(LK.rays.col, 0));
      const gx = fctx.createLinearGradient(-sw, 0, sw, 0); fctx.fillStyle = g; fctx.globalAlpha = 1; fctx.beginPath(); fctx.moveTo(-sw * 0.3, 0); fctx.lineTo(sw * 0.3, 0); fctx.lineTo(sw, FH * 1.2); fctx.lineTo(-sw, FH * 1.2); fctx.closePath(); fctx.filter = 'blur(18px)'; fctx.fill(); fctx.filter = 'none'; fctx.restore(); }
  }
  fctx.globalCompositeOperation = 'source-over'; fctx.globalAlpha = 1;
  if (LK.motes) {   // dust in the light: tiny warm specks, drifting up
    const m = LK.motes; for (let i = 0; i < m.n; i++) { const h1 = hash(i * 3.7 + 1), h2 = hash(i * 8.1 + 4), sp = 14 + 22 * hash(i * 5.3);
      const x = (h1 * FW + noise1(t * 0.3 + i) * 50 - cx * 0.6 + FW) % FW, y = FH - ((h2 * FH + t * sp) % FH), a = m.a * (0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 1.3 + i))) * clamp(1 - y / FH * 0.3);
      glow(fctx, x, y, m.size * 4, m.col, a * 0.35); dab(fctx, x, y, m.size * (0.6 + h2 * 0.6), m.size * (0.6 + h2 * 0.6), 0, m.col, a); }
  }
  if (LK.depth) {   // near (big, soft, fast parallax) and far (tiny, slow) specks: the 2.5D feel
    for (let i = 0; i < LK.depth.n; i++) { const near = i % 4 === 0, h1 = hash(i * 2.9 + 7), h2 = hash(i * 6.1 + 3), par = near ? 2.4 : 0.5;
      const x = ((h1 * (FW + 400) - cx * par * 3 + t * (near ? 18 : 6) + FW * 4) % (FW + 400)) - 200, y = (h2 * FH + noise1(t * 0.2 + i) * 60 - t * (near ? 20 : 8) + FH * 8) % FH, r = near ? 30 + 30 * h2 : 2 + 2 * h1;
      const a = near ? 0.13 * cz : 0.5 * (0.5 + 0.5 * Math.sin(t + i)); glow(fctx, x, y, r * (near ? 1 : 3), '#ffd9a0', a); if (!near) dab(fctx, x, y, r * 0.5, r * 0.5, 0, '#fff1cf', a); }
  }
  if (LK.petals) {  // a few petals drifting across on the breeze
    for (let i = 0; i < LK.petals.n; i++) { const h1 = hash(i * 4.3 + 11), h2 = hash(i * 7.9 + 5), sp = 40 + 50 * h1, ph = t * sp + h2 * 3000;
      const x = (ph * 0.9 + h1 * FW - cx) % (FW + 200) - 100, y = (h2 * FH * 0.85 + Math.sin(t * 0.9 + i) * 70 + ph * 0.35) % FH, rr = t * (1 + h1) + i;
      dab(fctx, x, y, 9 + 5 * h2, 4 + 2 * Math.abs(Math.sin(rr * 1.7)), rr, i % 3 ? '#ffd2dc' : '#fff4f0', 0.75); }
  }
  if (LK.brush) { fctx.globalCompositeOperation = 'overlay'; fctx.globalAlpha = LK.brush; fctx.drawImage(TEX.brush[k], 0, 0); }
  if (LK.grain) { fctx.globalCompositeOperation = 'soft-light'; fctx.globalAlpha = LK.grain; fctx.drawImage(TEX.grain, -(k * 37 % 40), -(k * 53 % 40), FW + 40, FH + 40); }
  if (LK.halftone) { fctx.globalCompositeOperation = 'multiply'; fctx.globalAlpha = LK.halftone; fctx.drawImage(LBUF.half, 0, 0); }
  fctx.globalCompositeOperation = 'source-over'; fctx.globalAlpha = LK.vig; fctx.drawImage(TEX.vig, 0, 0); fctx.globalAlpha = 1;
  if (LK.border) fctx.drawImage(LBUF.border, 0, 0);
  fctx.restore();
}

// ---------- transitions between shots (the first TRANS_D s of a shot blend in from the last frame of the one before) ----------
const TRANS_D = 0.5;
function lookCutType(TL, i) {
  const sh = TL.shots[i]; if (sh.in) return sh.in; if (!LK) return null;
  return LK.cuts[(i - 1) % LK.cuts.length];
}
// from = finished last frame of the previous shot, to = this shot's frame (already in fctx); k: 0 → 1 over TRANS_D
function lookTransition(fctx, from, type, k, i) {
  const c = fctx; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); const e = sm(k), side = i % 2 ? 1 : -1;
  if (type === 'whip') {   // whip pan: both frames slide with motion blur, the new one arriving from the side
    const to = lbuf('to'); to.getContext('2d').drawImage(fctx.canvas, 0, 0); const s = easeIn(clamp(k * 1.6)) * (k < 0.62 ? 1 : 1), off = e * FW * side;
    c.fillStyle = '#000'; c.fillRect(0, 0, FW, FH); const bl = Math.round(28 * Math.sin(Math.PI * k));
    c.filter = `blur(${bl}px)`; c.drawImage(from, -off, 0); c.drawImage(to, FW * side - off, 0); c.filter = 'none'; void s;
  } else if (type === 'flash') {   // light flash: quick white-gold bloom over the change
    if (k < 0.35) c.drawImage(from, 0, 0); const a = Math.sin(Math.PI * clamp(k / 0.7)) * 0.85; c.fillStyle = rgba('#fff4dc', a); c.fillRect(0, 0, FW, FH);
  } else if (type === 'glow') {    // dissolve through warm glow
    c.globalAlpha = 1 - e; c.drawImage(from, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'screen'; c.fillStyle = rgba('#ffd8a0', 0.45 * Math.sin(Math.PI * k)); c.fillRect(0, 0, FW, FH);
  } else if (type === 'paper' || type === 'ink') {   // a torn-paper / ink edge sweeping across, revealing the new shot
    const m = lbuf('mask'), mx = m.getContext('2d'); mx.setTransform(1, 0, 0, 1, 0, 0); mx.globalCompositeOperation = 'source-over'; mx.clearRect(0, 0, FW, FH);
    mx.drawImage(from, 0, 0); mx.globalCompositeOperation = 'destination-out'; mx.fillStyle = '#000'; mx.beginPath();
    const ink = type === 'ink', front = lerp(-260, FH + 260, e), N = 48; mx.moveTo(0, FH + 400);
    for (let j = 0; j <= N; j++) { const xx = j / N * FW, yy = FH - front + (ink ? 70 * noise1(j * 0.7 + i * 3) + 40 * Math.sin(j * 1.9) : 26 * noise1(j * 1.9 + i) + 12 * (hash(j + i) - 0.5)) + (xx - FW / 2) * 0.25 * side; mx.lineTo(xx, yy); }
    mx.lineTo(FW, FH + 400); mx.closePath(); mx.fill(); c.drawImage(m, 0, 0);
    if (!ink) { c.globalAlpha = 0.5 * Math.sin(Math.PI * k); c.strokeStyle = '#f6ead0'; c.lineWidth = 10; c.beginPath(); for (let j = 0; j <= N; j++) { const xx = j / N * FW, yy = FH - front + 26 * noise1(j * 1.9 + i) + 12 * (hash(j + i) - 0.5) + (xx - FW / 2) * 0.25 * side; j ? c.lineTo(xx, yy) : c.moveTo(xx, yy); } c.stroke(); }
  } else if (type === 'iris') {    // iris (circle) opening on the new shot, with a gold ring
    const m = lbuf('mask'), mx = m.getContext('2d'); mx.setTransform(1, 0, 0, 1, 0, 0); mx.globalCompositeOperation = 'source-over'; mx.clearRect(0, 0, FW, FH); mx.drawImage(from, 0, 0);
    const R = e * Math.hypot(FW, FH) * 0.55; mx.globalCompositeOperation = 'destination-out'; mx.beginPath(); mx.arc(FW / 2, FH * 0.45, R, 0, TAU); mx.fill(); c.drawImage(m, 0, 0);
    c.globalAlpha = Math.sin(Math.PI * k); c.strokeStyle = '#e8c060'; c.lineWidth = 8; c.beginPath(); c.arc(FW / 2, FH * 0.45, R, 0, TAU); c.stroke();
  } else {   // dissolve
    c.globalAlpha = 1 - e; c.drawImage(from, 0, 0);
  }
  c.restore();
}
