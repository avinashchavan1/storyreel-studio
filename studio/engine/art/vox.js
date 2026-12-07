// ===== VOX kit: cut-paper explainer reels (one continuous paper world, stop-motion paper, type set in the world) =====
// Built for a channel's first Vox-style reel (owner's brief: "take full liberty, best vox style reel", then "keep upgrading").
// A reel opts in by calling VOX.reel({...}) from its shots.js; everything lives under VOX.* so nothing clashes with engine names.
// Load order: engine/js/index.html loads vox.js after brand.js and before the reel's shots.js (reel/src > series/art > engine/art).
//
// What a reel gives VOX.reel():
//   palette      colours (defaults below); fonts are Playfair / PlayfairI (headlines) + Montserrat + Mukta
//   photos       { key: 'file.jpg' }  → VOX.IMG[key];   clips: { key: { dir, n, fps } } (frames dir/f001.jpg…)
//   beats(TL)    → object of named absolute times (use VOX.SHOT / VOX.SENT / VOX.word); B.st[i] = station i's start (one station per shot)
//   stations     [fn(c, T, B)…] — station i draws at world y VOX.SY(i); the camera glides station to station and never cuts
//   focus(B, add) add(t, x, station, y, zoom): camera push-ins on the detail being talked about (zoom grows from VOX.AY, above the captions)
//   punches(B)   [[t, amount]…] quick zoom punches (a stamp, a reveal);   sounds(B) [[t, type, opts]…] extra foley moments
//   blocks/near  collage blocks on the desk (far layer, soft focus) / out-of-focus scraps passing the lens (near layer)
//   tag(c, T)    brand tag (top-left);  cover(c)  the cover drawn in art-only mode (thumbnail "plain": true)
//   hook         { tear: true } the opening frame is a paper sheet that tears open; loop: true → it closes again on the last frame
const VOX = (() => {
  const C = { NAVY: '#1D2230', NAVY2: '#12151D', INK: '#141823', CREAM: '#F1EADD', PAPER: '#F6F1E6', TERRA: '#D9714F', TERRA2: '#B9553A', SKY: '#8EC3E6', SKY2: '#5E9CC8', MUSTARD: '#E3B04B', SAFFRON: '#F08A2C', GREEN: '#2E8B57', GREY: '#B9B3A6', FIBRE: '#FBF8F0' };
  const IMG = {}, CLIP = {}; let CFG = null, BT = null, FOCUS = null;
  const STEP = 12, AY = 1150, SY = i => i * 2000;
  const stp = T => Math.floor(T * STEP) / STEP;
  const now = () => (typeof NOW_T !== 'undefined' ? NOW_T : 0);

  // ---------- timing ----------
  const SHOT = id => TL.shots.find(s => s.id === id);
  const SENT = (id, k = 1, off = 0) => { const s = SHOT(id); return s.start + sentenceStarts(s, Math.max(k, (s.sent || []).length || 1))[k - 1] + off; };
  // word-exact cue: the absolute time the narrator starts saying `text` (a word of the script line, as written) in shot `id`, k-th time;
  // from timeline words (build_voice.py aligns the script to the finished track); fallback: the shot's first sentence start
  function word(id, text, k = 1, off = 0) {
    const s = SHOT(id); const W_ = (s.words || []).filter(w => w.w.replace(/[^\p{L}\p{M}\p{N}]/gu, '') === text.replace(/[^\p{L}\p{M}\p{N}]/gu, ''));
    return W_.length >= k ? s.vStart + W_[k - 1].t + off : SENT(id, 1, off);
  }
  const beats = () => BT || (BT = Object.assign({ st: TL.shots.map(s => s.start), end: TL.shots[TL.shots.length - 1].start + TL.shots[TL.shots.length - 1].dur }, CFG.beats ? CFG.beats(TL) : {}));

  // ---------- sound events (scripts/foley.py): one per moment, only on the frame being rendered ----------
  let MAIN = true; const DONE = new Set();
  function sfx(T, t0, type, o) {
    if (!MAIN || typeof EV === 'undefined' || (typeof RENDER_T !== 'undefined' && now() !== RENDER_T) || (typeof window !== 'undefined' && (window.OVERLAY || window.CLEAN))) return;
    if (t0 > T || T - t0 >= 1 / FPS - 1e-6) return; const k = type + '@' + t0.toFixed(2); if (DONE.has(k)) return; DONE.add(k); EV.push(Object.assign({ t: +t0.toFixed(3), type }, o || {}));
  }
  function sfxOnce(key, type) { if (DONE.has('K' + key)) return; const n = typeof EV !== 'undefined' ? EV.length : 0; sfx(now(), now(), type); if (typeof EV !== 'undefined' && EV.length > n) DONE.add('K' + key); }

  // ---------- motion: paper lands (values > 1 = still in the air), eases, idle breathing ----------
  const pop = (T, t0, d = 0.32) => { const st = stp(T); if (st < t0) return 0; sfx(T, t0, 'paper'); const k = map(st, t0, t0 + d); return 1 + 0.14 * (1 - k) * (1 - k) - 0.022 * Math.sin(Math.PI * clamp((k - 0.55) / 0.45)); };
  const air = s => clamp((s - 1) / 0.14);
  const breathe = seed => 0.004 * Math.sin(stp(now()) * 1.7 + seed);
  const inn = (T, t0, d = 0.4) => easeOut(map(stp(T), t0, t0 + d));
  const smo = (T, t0, d = 0.5) => sm(map(T, t0, t0 + d));

  // ---------- paper textures: procedural grain, or a real scanned paper texture when the reel/engine provides one ----------
  let GRAIN = null, TEXP = null;
  function grain() {
    if (GRAIN) return GRAIN; GRAIN = mk(540, 540); const g = GRAIN.getContext('2d'), r = rng(7);
    for (let i = 0; i < 4200; i++) { g.fillStyle = r() < 0.55 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.10)'; g.fillRect(r() * 540, r() * 540, 1 + r() * 2, 1 + r() * 2); }
    g.strokeStyle = 'rgba(255,248,235,0.05)'; g.lineWidth = 1.1;
    for (let i = 0; i < 110; i++) { const x = r() * 540, y = r() * 540, a = r() * Math.PI, l = 16 + r() * 50; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 5, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    return GRAIN;
  }
  const texture = () => TEXP || grain();   // TEXP: a real paper scan (VOX.IMG.paper_tex), normalised to mid-grey for 'multiply'/'overlay'

  // ---------- cached paper sprites (fill + texture + cut edge + fibrous torn core) and their baked soft shadows ----------
  const SPR = new Map();
  function tornPath(w, h, torn, seed) {
    const p = new Path2D(), r = rng(seed); if (!torn) { p.rect(-w / 2, -h / 2, w, h); return p; }
    const st = 30, pts = [];
    for (let i = 0; i <= w; i += st) pts.push([-w / 2 + i, -h / 2 + (r() - 0.5) * torn]);
    for (let i = 0; i <= h; i += st) pts.push([w / 2 + (r() - 0.5) * torn, -h / 2 + i]);
    for (let i = w; i >= 0; i -= st) pts.push([-w / 2 + i, h / 2 + (r() - 0.5) * torn]);
    for (let i = h; i >= 0; i -= st) pts.push([-w / 2 + (r() - 0.5) * torn, -h / 2 + i]);
    pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); return p;
  }
  function sprite(w, h, col, seed, torn, crease) {
    w = Math.round(w); h = Math.round(h); const key = [w, h, col, seed, torn, crease ? 1 : 0].join('|'); let s = SPR.get(key); if (s) return s;
    const pad = 70, cv = mk(w + pad * 2, h + pad * 2), g = cv.getContext('2d'); g.translate(cv.width / 2, cv.height / 2);
    const path = tornPath(w, h, torn, seed);
    if (torn) {   // the white fibrous core a torn edge shows, peeking out under the colour
      g.save(); g.translate(1.5, 2.5); g.fillStyle = C.FIBRE; g.fill(path); const r = rng(seed + 9); g.strokeStyle = 'rgba(251,248,240,0.8)'; g.lineWidth = 1;
      for (let i = 0; i < (w + h) / 6; i++) { const e = r() < 0.5, x = e ? (r() - 0.5) * w : (r() < 0.5 ? -1 : 1) * w / 2, y = e ? (r() < 0.5 ? -1 : 1) * h / 2 : (r() - 0.5) * h, a = r() * 6.28; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 6, y + Math.sin(a) * 6); g.stroke(); }
      g.restore();
    }
    g.fillStyle = col; g.fill(path);
    g.save(); g.clip(path); g.globalAlpha = 0.55; g.globalCompositeOperation = 'multiply'; const G = texture();
    for (let gx = -w / 2 - (seed * 37 % 200); gx < w / 2; gx += G.width) for (let gy = -h / 2 - (seed * 53 % 200); gy < h / 2; gy += G.height) g.drawImage(G, gx, gy);
    g.restore();
    if (crease) {   // a soft fold across the sheet: light on one side, shade on the other
      g.save(); g.clip(path); const a = (seed % 7) / 7 * 1.2 - 0.6, L = Math.hypot(w, h); g.rotate(a);
      let gr = g.createLinearGradient(-12, 0, 12, 0); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.45, 'rgba(0,0,0,0.10)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(-12, -L, 24, L * 2); g.restore();
    }
    g.strokeStyle = 'rgba(255,255,255,0.28)'; g.lineWidth = 2; g.stroke(path);
    // baked shadows: the alpha of the piece, blurred at two heights (on the desk / just placed)
    const sh = [18, 46].map(b => { const sc = mk(cv.width, cv.height), sg = sc.getContext('2d'); sg.filter = `blur(${b / 2}px)`; sg.globalAlpha = 1; sg.drawImage(cv, 0, 0); sg.globalCompositeOperation = 'source-in'; sg.fillStyle = 'rgb(4,8,18)'; sg.fillRect(0, 0, sc.width, sc.height); return sc; });
    s = { cv, sh, pad }; if (SPR.size > 900) SPR.clear(); SPR.set(key, s); return s;
  }
  function shadowCtx(c, lift = 1) { c.shadowColor = `rgba(4,8,18,${0.38 + 0.12 * lift})`; c.shadowBlur = 16 + 18 * lift; c.shadowOffsetY = 6 + 9 * lift; c.shadowOffsetX = 2 * lift; }
  function noShadow(c) { c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0; c.shadowOffsetX = 0; }
  // a paper rectangle centred on (x, y); s > 1 = in the air (higher, bigger shadow, slight turn)
  function paper(c, x, y, w, h, col, { rot = 0, seed = 1, torn = 0, lift = 1, s = 1, alpha = 1, crease = false } = {}) {
    if (s <= 0 || alpha <= 0) return; const a = air(s), L = lift * (1 + a * 2.4), S = sprite(w, h, col, seed, torn, crease);
    c.save(); c.translate(x, y - a * 46); c.rotate(rot + a * 0.07 + breathe(seed)); c.scale(s, s); c.globalAlpha *= alpha;
    const k = clamp((L - 0.6) / 2.6), ox = 2 * L, oy = 6 + 9 * L, sa = 0.38 + 0.12 * Math.min(L, 3);
    const ga = c.globalAlpha * sa * alpha; c.save(); if (k < 1) { c.globalAlpha = ga * (1 - k); c.drawImage(S.sh[0], -S.cv.width / 2 + ox, -S.cv.height / 2 + oy); } if (k > 0) { c.globalAlpha = ga * k; c.drawImage(S.sh[1], -S.cv.width / 2 + ox, -S.cv.height / 2 + oy); } c.restore();
    c.drawImage(S.cv, -S.cv.width / 2, -S.cv.height / 2); c.restore();
  }
  function strip(c, str, x, y, { font = '800 46px Montserrat', col = C.CREAM, ink = C.INK, rot = -0.02, seed = 3, s = 1, padX = 34, padY = 22, ls = '2px', alpha = 1, lift = 1, torn = 6 } = {}) {
    if (s <= 0 || alpha <= 0) return;
    c.save(); c.font = font; c.letterSpacing = ls; const w = c.measureText(str).width + padX * 2, fs = parseInt(font.match(/(\d+)px/)[1]), h = fs * 1.05 + padY * 2; c.restore();
    paper(c, x, y, w, h, col, { rot, seed, torn, lift, s, alpha }); const a = air(s);
    c.save(); c.translate(x, y - a * 46); c.rotate(rot + a * 0.07 + breathe(seed)); c.scale(s, s); c.globalAlpha *= alpha; c.font = font; c.letterSpacing = ls; c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(str, 0, fs * 0.06); c.restore();
    return w;
  }
  function head(c, str, x, y, { size = 120, font = 'Playfair', weight = 800, col = C.PAPER, italic = false, rot = 0, s = 1, alpha = 1, align = 'center' } = {}) {
    if (s <= 0 || alpha <= 0) return; const a = air(s);
    c.save(); c.translate(x, y - a * 30); c.rotate(rot + a * 0.04); c.scale(s, s); c.globalAlpha *= alpha;
    c.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${italic ? 'PlayfairI, Playfair' : font}`; c.textAlign = align; c.textBaseline = 'alphabetic';
    c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = 14 + a * 20; c.shadowOffsetY = 6 + a * 16; c.fillStyle = col; c.fillText(str, 0, 0); c.restore();
  }
  function marker(c, x, y, w, h, col, p, seed = 1) {
    if (p <= 0) return; if (p < 1) sfxOnce('mk' + seed + ':' + Math.round(x) + ':' + Math.round(y), 'marker'); const r = rng(seed), ww = w * p;
    c.save(); c.globalAlpha *= 0.82; c.fillStyle = col; c.beginPath(); c.moveTo(x, y - h / 2 + r() * 6);
    for (let i = 0; i <= 10; i++) c.lineTo(x + ww * i / 10, y - h / 2 + (r() - 0.5) * 8);
    for (let i = 10; i >= 0; i--) c.lineTo(x + ww * i / 10, y + h / 2 + (r() - 0.5) * 8);
    c.closePath(); c.fill(); c.restore();
  }
  function doodle(c, pts, p, col = C.TERRA, wdt = 10, wob = 0) {
    if (p <= 0 || pts.length < 2) return; const L = []; let tot = 0;
    for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); L.push(d); tot += d; }
    let left = tot * clamp(p); c.save(); c.strokeStyle = col; c.lineWidth = wdt; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length && left > 0; i++) { const f = Math.min(1, left / L[i - 1]), [ax, ay] = pts[i - 1], [bx, by] = pts[i]; c.lineTo(ax + (bx - ax) * f + Math.sin(i * 3.1) * wob, ay + (by - ay) * f + Math.cos(i * 2.3) * wob); left -= L[i - 1]; }
    c.stroke(); c.restore();
  }
  function ring(c, x, y, rx, ry, p, col = C.TERRA, wdt = 9) {
    if (p <= 0) return; c.save(); c.strokeStyle = col; c.lineWidth = wdt; c.lineCap = 'round'; c.beginPath();
    const a0 = -2.3, a1 = a0 + Math.PI * 2.12 * clamp(p); for (let a = a0; a <= a1; a += 0.05) { const w = 1 + 0.05 * Math.sin(a * 3); c.lineTo(x + Math.cos(a) * rx * w, y + Math.sin(a) * ry * w); }
    c.stroke(); c.restore();
  }
  function arrowTo(c, x0, y0, x1, y1, p, col = C.TERRA, wdt = 8) {
    if (p <= 0) return; const mx = (x0 + x1) / 2 + (y1 - y0) * 0.18, my = (y0 + y1) / 2 - (x1 - x0) * 0.18, N = 18, pts = [];
    for (let i = 0; i <= N; i++) { const t = i / N; pts.push([(1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * mx + t * t * x1, (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * my + t * t * y1]); }
    doodle(c, pts, p, col, wdt);
    if (p > 0.95) { const [ax, ay] = pts[N - 1], ang = Math.atan2(y1 - ay, x1 - ax); c.save(); c.strokeStyle = col; c.lineWidth = wdt; c.lineCap = 'round'; c.beginPath();
      c.moveTo(x1 - Math.cos(ang - 0.5) * 34, y1 - Math.sin(ang - 0.5) * 34); c.lineTo(x1, y1); c.lineTo(x1 - Math.cos(ang + 0.5) * 34, y1 - Math.sin(ang + 0.5) * 34); c.stroke(); c.restore(); }
  }
  function tape(c, x, y, rot, w = 150, alpha = 0.8) { c.save(); c.translate(x, y); c.rotate(rot); c.globalAlpha *= alpha; c.fillStyle = '#E9DFC8'; c.fillRect(-w / 2, -22, w, 44); c.globalAlpha *= 0.4; c.fillStyle = '#fff'; c.fillRect(-w / 2, -22, w, 7); c.restore(); }
  function credit(c, str, x, y, alpha = 1) { c.save(); c.globalAlpha *= alpha; c.font = '600 22px Montserrat'; c.fillStyle = 'rgba(241,234,221,0.75)'; c.textAlign = 'center'; c.fillText(str, x, y); c.restore(); }
  const GT = new Map();
  function glyphTex(ch, size, col, font, weight) {
    const k = [ch, size, col, font, weight].join('|'); if (GT.has(k)) return GT.get(k); const n = Math.ceil(size * 2), cv = mk(n, n), g = cv.getContext('2d');
    g.translate(n / 2, n / 2); g.font = `${weight} ${size}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(ch, 0, 0);
    g.globalCompositeOperation = 'source-in'; g.drawImage(texture(), -n / 2, -n / 2, n, n); if (GT.size > 200) GT.clear(); GT.set(k, cv); return cv;
  }
  function glyph(c, ch, x, y, size, col, { font = 'Montserrat', weight = 900, rot = 0, s = 1, lift = 1.2, alpha = 1 } = {}) {
    if (s <= 0) return; const a = air(s); c.save(); c.translate(x, y - a * 46); c.rotate(rot + a * 0.07 + breathe(size)); c.scale(s, s); c.globalAlpha *= alpha; c.font = `${weight} ${size}px ${font}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    shadowCtx(c, lift * (1 + a * 2.4)); c.fillStyle = col; c.fillText(ch, 0, 0); noShadow(c);
    // paper grain on the letter only: compose letter + texture on a scratch canvas (source-atop on the frame would grey the whole square)
    const g = glyphTex(ch, size, col, font, weight); c.globalAlpha *= 0.35; c.drawImage(g, -g.width / 2, -g.height / 2); c.restore();
  }

  // ---------- photos: taped prints, torn cut-outs, newsprint, a lifted subject (2.5D), clips that play ----------
  const NEWS = new Map();
  function newsprint(im) {   // greyscale + halftone dots + paper tint, cached per image
    if (NEWS.has(im)) return NEWS.get(im); const w = Math.min(900, im.width), h = Math.round(w * im.height / im.width), cv = mk(w, h), g = cv.getContext('2d');
    g.drawImage(im, 0, 0, w, h); const d = g.getImageData(0, 0, w, h), px = d.data;
    for (let i = 0; i < px.length; i += 4) { const l = 0.3 * px[i] + 0.59 * px[i + 1] + 0.11 * px[i + 2]; px[i] = px[i + 1] = px[i + 2] = l; }
    g.putImageData(d, 0, 0); const out = mk(w, h), o = out.getContext('2d'); o.fillStyle = '#EEE7D8'; o.fillRect(0, 0, w, h); o.fillStyle = '#1B1E27';
    const step = 7; for (let y = 0; y < h; y += step) for (let x = (y / step) % 2 ? step / 2 : 0; x < w; x += step) { const l = px[(Math.floor(y) * w + Math.floor(x)) * 4] / 255, r = (1 - l) * step * 0.62; if (r > 0.3) { o.beginPath(); o.arc(x, y, r, 0, 6.283); o.fill(); } }
    NEWS.set(im, out); return out;
  }
  function source(key, T, t0) { const K = CLIP[key]; if (K && K.frames.length) { const i = Math.max(0, Math.floor((T - t0) * K.fps)) % K.frames.length; return K.frames[i] || K.frames[0]; } return IMG[key]; }
  function print(c, key, x, y, w, T, t0, { rot = -0.03, focus = [0.5, 0.5], push = 0.12, dur = 6, s = 1, cap = '', style = 'print', news = false, lift = null, torn = 18 } = {}) {
    let im = source(key, T, t0); if (!im || s <= 0) return null; if (news) im = newsprint(im); const h = w * im.height / im.width, pad = 22, a = air(s);
    const z = 1 + push * sm(map(T, t0, t0 + dur)), [fx, fy] = focus;
    c.save(); c.translate(x, y - a * 46); c.rotate(rot + a * 0.05); c.scale(s, s);
    let clip;
    if (style === 'torn') { clip = tornPath(w, h, torn, key.length * 7 + 3); const S = sprite(w + 16, h + 16, C.FIBRE, key.length * 7 + 3, torn, false);
      c.save(); c.globalAlpha *= 0.6; c.drawImage(S.sh[a > 0.3 ? 1 : 0], -S.cv.width / 2 + 3, -S.cv.height / 2 + 12); c.restore(); c.drawImage(S.cv, -S.cv.width / 2, -S.cv.height / 2); }
    else { clip = new Path2D(); clip.rect(-w / 2, -h / 2, w, h); shadowCtx(c, 1.4 * (1 + a * 2)); c.fillStyle = C.PAPER; c.fillRect(-w / 2 - pad, -h / 2 - pad, w + pad * 2, h + pad * 2 + 46); noShadow(c);
      if (cap) { c.font = '600 17px Montserrat'; c.fillStyle = 'rgba(20,24,35,0.75)'; c.textAlign = 'center'; c.fillText(cap, 0, h / 2 + pad + 26); } }
    const draw = (g, img) => { g.save(); g.translate(-(fx - 0.5) * w * (z - 1), -(fy - 0.5) * h * (z - 1)); g.scale(z, z); g.drawImage(img, -w / 2, -h / 2, w, h); g.restore(); };
    c.save(); c.clip(clip); draw(c, im); c.restore();
    if (lift && lift.poly) {   // 2.5D: the subject (a polygon in photo units) is cut out and lifted off its own photo: shadow + parallax nudge
      const k = inn(T, t0 + (lift.at ?? 0.6), 0.5) * (lift.k ?? 1), dx = (lift.dx ?? 0) * k, dy = (lift.dy ?? -14) * k;
      const P = new Path2D(); lift.poly.forEach(([u, v], i) => { const px = (u - 0.5) * w, py = (v - 0.5) * h; i ? P.lineTo(px, py) : P.moveTo(px, py); }); P.closePath();
      c.save(); c.translate(dx * 0.4 + 6 * k, dy * 0.2 + 14 * k); c.globalAlpha *= 0.5 * k; c.fillStyle = 'rgb(4,8,18)'; c.filter = 'blur(10px)'; c.fill(P); c.filter = 'none'; c.restore();
      c.save(); c.translate(dx, dy); c.scale(1 + 0.03 * k, 1 + 0.03 * k); c.clip(P); draw(c, im); c.restore();
      c.save(); c.translate(dx, dy); c.scale(1 + 0.03 * k, 1 + 0.03 * k); c.strokeStyle = `rgba(251,248,240,${0.9 * k})`; c.lineWidth = 5; c.stroke(P); c.restore();
    }
    if (style !== 'torn') { tape(c, -w * 0.38, -h / 2 - 14, -0.45); tape(c, w * 0.38, -h / 2 - 14, 0.4); }
    else tape(c, 0, -h / 2 - 6, 0.08, 170);
    c.restore(); if (style === 'torn' && cap) credit(c, cap, x, y + (h / 2 + 40) * s, 1);
    return { w, h, z };
  }

  // ---------- devices ----------
  // a line or bar chart that draws itself (values 0..1 of the box), with a moving marker so it keeps living
  function chart(c, x, y, w, h, vals, p, { kind = 'line', col = C.TERRA, axis = C.CREAM, labels = [] } = {}) {
    if (p <= 0) return; paper(c, x, y, w + 60, h + 80, C.PAPER, { seed: 401, rot: -0.01 });
    c.save(); c.translate(x - w / 2, y + h / 2); c.strokeStyle = 'rgba(20,24,35,0.35)'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -h); c.lineTo(0, 0); c.lineTo(w, 0); c.stroke();
    const n = vals.length, k = clamp(p) * (n - 1);
    if (kind === 'bar') vals.forEach((v, i) => { const q = clamp(k - i + 1); if (q <= 0) return; const bw = w / n * 0.6, bx = (i + 0.2) * w / n; c.fillStyle = col; c.fillRect(bx, -v * h * easeOut(q), bw, v * h * easeOut(q)); });
    else { c.strokeStyle = col; c.lineWidth = 9; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath();
      for (let i = 0; i <= Math.floor(k); i++) { const px = i / (n - 1) * w, py = -vals[i] * h; i ? c.lineTo(px, py) : c.moveTo(px, py); }
      const i0 = Math.floor(k), f = k - i0; if (i0 < n - 1) { const px = (i0 + f) / (n - 1) * w, py = -lerp(vals[i0], vals[i0 + 1], f) * h; c.lineTo(px, py); c.stroke(); c.fillStyle = col; c.beginPath(); c.arc(px, py, 14, 0, 6.283); c.fill(); } else c.stroke(); }
    c.font = '700 24px Montserrat'; c.fillStyle = C.INK; c.textAlign = 'center'; labels.forEach((l, i) => c.fillText(l, (i + 0.5) * w / labels.length, 34));
    c.restore();
  }
  // before / after: two prints side by side with a paper divider that slides in
  function split(c, x, y, w, h, keyA, keyB, T, t0, { labA = 'BEFORE', labB = 'AFTER' } = {}) {
    const p = inn(T, t0, 0.6), half = w / 2;
    print(c, keyA, x - half / 2 - 10, y, half - 20, T, t0, { rot: -0.03, s: pop(T, t0) }); print(c, keyB, x + half / 2 + 10, y, half - 20, T, t0 + 0.3, { rot: 0.03, s: pop(T, t0 + 0.3) });
    strip(c, labA, x - half / 2, y - h / 2 - 30, { s: pop(T, t0 + 0.4), col: C.SKY, font: '800 34px Montserrat', ls: '4px' }); strip(c, labB, x + half / 2, y - h / 2 - 30, { s: pop(T, t0 + 0.6), col: C.TERRA, ink: C.PAPER, font: '800 34px Montserrat', ls: '4px' });
    paper(c, x, y, 18, h * p, C.CREAM, { seed: 402 });
  }
  // a map: an outline (photo-unit polygon) draws itself, pins drop on it. Use only outlines that are right for the country shown.
  // a map: outline(s) in unit-square coords draw themselves, fill, then pins drop. `outline` is one ring or a list of rings (mainland + islands).
  // A national map must be that country's official view (India: VOX_MAPS.india from maps.js, Natural Earth POV IND); else don't draw one.
  function mapDraw(c, x, y, w, h, outline, pins, T, t0, { col = C.CREAM, ink = C.INK, sheet = C.SKY, credit: cr = '', draw = 1.2 } = {}) {
    const p = inn(T, t0, draw); if (p <= 0) return; const rings = Array.isArray(outline[0][0]) ? outline : [outline];
    const P = r => r.map(([u, v]) => [x + (u - 0.5) * w, y + (v - 0.5) * h]);
    paper(c, x, y, w + 80, h + 80, sheet, { seed: 403, torn: 14, rot: -0.02, s: pop(T, t0) });
    const fa = inn(T, t0 + draw, 0.4) * 0.92;
    rings.forEach((r, k) => { const pts = P(r);
      if (fa > 0) { c.save(); c.globalAlpha *= fa; c.fillStyle = col; shadowCtx(c, 0.6); c.beginPath(); pts.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py))); c.closePath(); c.fill(); c.restore(); }
      doodle(c, pts.concat([pts[0]]), k === 0 ? p : inn(T, t0 + draw * 0.8, 0.3), ink, k === 0 ? 5 : 3); });
    if (cr) credit(c, cr, x, y + h / 2 + 64, inn(T, t0 + draw, 0.4));
    pins.forEach(([u, v, lab, at], i) => { const s = pop(T, t0 + draw + 0.1 + (at ?? i * 0.3)); if (s <= 0) return; const px = x + (u - 0.5) * w, py = y + (v - 0.5) * h - air(s) * 40;
      c.save(); c.fillStyle = C.TERRA; shadowCtx(c, 1); c.beginPath(); c.arc(px, py - 34, 18, 0, 6.283); c.fill(); c.beginPath(); c.moveTo(px - 12, py - 26); c.lineTo(px, py); c.lineTo(px + 12, py - 26); c.fill(); c.restore();
      if (lab) strip(c, lab, px, py + 34, { s, font: '800 26px Montserrat', col: C.CREAM, ls: '2px' }); });
  }

  // ---------- the mascot: "Bean" — a round cut-paper bean with big googly eyes, blush, a hair curl, nub arms and little feet ----------
  // (owner picked the Bean look, 7 Dec 2026). Colours: VOX.reel({ buddy: { body, limb, ink, blush } }).
  // pose: 'idle' | 'peek' (rises from below) | 'point' (an arm toward target) | 'hold' (arms up) | 'cheer' (jumps, arms wiggle) | 'shock' | 'wave'
  // look: [x, y] (world) the pupils follow; at / out: enter / leave times; it squishes when it lands and blinks now and then.
  function bodyPath(w, h) { const p = new Path2D(); for (let i = 0; i <= 64; i++) { const a = i / 64 * 6.283, r = 1 + Math.sin(a) * 0.08, x = Math.cos(a) * w / 2 * r, y = Math.sin(a) * h / 2 * (Math.sin(a) > 0 ? 0.92 : 1.05); i ? p.lineTo(x, y) : p.moveTo(x, y); } p.closePath(); return p; }
  function cutFill(c, path, col, lift = 1) { c.save(); shadowCtx(c, lift); c.fillStyle = col; c.fill(path); noShadow(c); c.save(); c.clip(path); c.globalAlpha = 0.45; c.globalCompositeOperation = 'multiply'; c.drawImage(texture(), -300, -300, 600, 600); c.restore(); c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 3; c.stroke(path); c.restore(); }
  function buddy(c, x, y, s, T, { pose = 'idle', look = null, at = 0, out = 1e9, target = null, seed = 1, scale = 1 } = {}) {
    const k = pop(T, at, 0.35) * (1 - inn(T, out, 0.3)); if (k <= 0) return; const a = air(k), BC = Object.assign({ body: '#FFC83D', limb: '#F2A93B', ink: '#14123A', blush: '#FF8A7A' }, (CFG && CFG.buddy) || {});
    const t = stp(T), land = clamp((T - at) / 0.35), squish = land < 1 ? Math.sin(land * Math.PI) * 0.12 : 0;
    const hop = pose === 'cheer' ? -Math.abs(Math.sin(t * 8)) * 34 : 0, bob = Math.sin(t * 3.1 + seed) * 5, peek = pose === 'peek' ? (1 - inn(T, at, 0.6)) * 140 : 0;
    const blink = (Math.floor(t * 12 + seed * 7) % 37) === 0, sc = s * scale * Math.min(k, 1.1);
    c.save(); c.translate(x, y + bob + hop + peek - a * 40); c.scale(sc * (1 + squish), sc * (1 - squish));
    c.rotate((pose === 'shock' ? Math.sin(t * 40) * 0.04 : 0) + Math.sin(t * 1.4 + seed) * 0.03);
    // feet
    [-1, 1].forEach(d => { const P = new Path2D(); P.ellipse(d * 40, 118 + (pose === 'cheer' ? -6 : 0), 30, 17, 0, 0, 6.283); cutFill(c, P, BC.limb, 0.6); c.strokeStyle = BC.ink; c.lineWidth = 4; c.stroke(P); });
    // nub arms (behind the body edge, so they read as little paws)
    const nub = (d, ang) => { c.save(); c.translate(d * 108, 30); c.rotate(ang); const P = new Path2D(); P.ellipse(0, -26, 17, 30, 0, 0, 6.283); cutFill(c, P, BC.limb, 0.6); c.strokeStyle = BC.ink; c.lineWidth = 4; c.stroke(P); c.restore(); };
    let aL = -2.2, aR = 2.2;   // resting: hanging down-out
    if (pose === 'wave') { aL = -2.3; aR = 0.7 + Math.sin(t * 9) * 0.45; }
    if (pose === 'cheer') { aL = -0.6 + Math.sin(t * 9) * 0.3; aR = 0.6 - Math.sin(t * 9) * 0.3; }
    if (pose === 'hold') { aL = -0.35; aR = 0.35; }
    if (pose === 'shock') { aL = -1.0; aR = 1.0; }
    if (pose === 'point' && target) { const ang = Math.atan2(target[1] - y, target[0] - (x + 108 * sc)) + Math.PI / 2; aR = ang + Math.sin(t * 6) * 0.05; }
    nub(-1, aL); nub(1, aR);
    { const P = bodyPath(240, 250); cutFill(c, P, BC.body, 1.2); c.save(); c.strokeStyle = BC.ink; c.lineWidth = 5; c.stroke(P); c.restore(); }   // thin ink outline: reads on any background
    // hair curl
    c.save(); c.strokeStyle = BC.ink; c.lineWidth = 7; c.lineCap = 'round'; c.translate(0, -118); c.rotate(Math.sin(t * 5 + seed) * 0.15); c.beginPath(); c.moveTo(-4, 0); c.bezierCurveTo(-10, -42, 30, -52, 22, -22); c.stroke(); c.restore();
    // eyes: big, low, sparkly; pupils look at `look` (world) or wander
    let lx = Math.sin(t * 0.9 + seed) * 0.5, ly = 0.15; if (look) { const dx = look[0] - x, dy = look[1] - y, d = Math.hypot(dx, dy) || 1; lx = dx / d; ly = dy / d; }
    const er = 44, pr = pose === 'shock' ? 0.36 : 0.56;
    [-1, 1].forEach(d => { const ex = d * 44, ey = 4; c.save(); c.fillStyle = '#fff'; shadowCtx(c, 0.5); c.beginPath(); c.arc(ex, ey, er, 0, 6.283); c.fill(); noShadow(c); c.lineWidth = er * 0.1; c.strokeStyle = BC.ink; c.stroke();
      if (blink) { c.fillStyle = BC.body; c.beginPath(); c.arc(ex, ey, er - 2, 0, 6.283); c.fill(); c.strokeStyle = BC.ink; c.lineWidth = 7; c.beginPath(); c.moveTo(ex - 28, ey + 4); c.quadraticCurveTo(ex, ey + 18, ex + 28, ey + 4); c.stroke(); c.restore(); return; }
      const px = ex + lx * er * 0.3, py = ey + ly * er * 0.3; c.fillStyle = BC.ink; c.beginPath(); c.arc(px, py, er * pr, 0, 6.283); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(px - er * 0.2, py - er * 0.22, er * 0.17, 0, 6.283); c.fill(); c.beginPath(); c.arc(px + er * 0.18, py + er * 0.18, er * 0.07, 0, 6.283); c.fill(); c.restore(); });
    // blush + mouth
    c.save(); c.globalAlpha = 0.55; c.fillStyle = BC.blush; [-1, 1].forEach(d => { c.beginPath(); c.ellipse(d * 82, 52, 19, 11, 0, 0, 6.283); c.fill(); }); c.restore();
    c.save(); c.strokeStyle = BC.ink; c.fillStyle = BC.ink; c.lineWidth = 6; c.lineCap = 'round'; const my = 60;
    if (pose === 'shock' || pose === 'peek') { c.beginPath(); c.ellipse(0, my + 4, 8, 10, 0, 0, 6.283); c.fill(); }
    else if (pose === 'cheer') { c.beginPath(); c.ellipse(0, my, 16, 18, 0, 0, Math.PI); c.closePath(); c.fill(); c.fillStyle = '#FF4B3E'; c.beginPath(); c.ellipse(0, my + 10, 9, 6, 0, 0, Math.PI); c.fill(); }
    else { c.beginPath(); c.moveTo(-14, my); c.quadraticCurveTo(-7, my + 10, 0, my + 2); c.quadraticCurveTo(7, my + 10, 14, my); c.stroke(); }
    c.restore();
    if (pose === 'cheer' || pose === 'shock') sfxOnce('buddy' + pose + at, pose === 'cheer' ? 'boing' : 'gasp');
    c.restore();
  }

  // ---------- world: camera, layers, light ----------
  function focusList() {
    if (FOCUS) return FOCUS; const B = beats(), F = []; const add = (t, x, i, yy, z) => F.push([t, x, SY(i) + yy, z]);
    if (CFG.focus) CFG.focus(B, add); else B.st.forEach((t, i) => add(t, 540, i, 960, 1)); F.sort((a, b) => a[0] - b[0]); return (FOCUS = F);
  }
  function camRaw(T) { const F = focusList(); let fx = F[0][1], fy = F[0][2], z = F[0][3]; for (const [t, x, y, zz] of F) { const k = sm(map(T, t - 0.25, t + 0.75)); if (k <= 0) break; fx = lerp(fx, x, k); fy = lerp(fy, y, k); z = lerp(z, zz, k); } return { fx, fy, z }; }
  function camera(T) {
    const B = beats(), r = camRaw(T); let rot = 0;
    for (let i = 0; i < B.st.length; i++) { const k = i === 0 ? 1 : sm(map(T, B.st[i] - 0.45, B.st[i] + 0.55)); rot = lerp(rot, (i % 2 ? 0.012 : -0.01), k); }
    let pz = 0; (CFG.punches ? CFG.punches(B) : []).forEach(([t0, amt]) => { const d = T - t0; if (d >= 0 && d < 0.45) pz += amt * Math.exp(-d * 9) * Math.cos(d * 38); });
    const fx = r.fx + Math.sin(T * 0.37) * 12, fy = r.fy + Math.sin(T * 0.29) * 10;
    return { fx, fy, z: r.z * (1 + pz) * (1 + 0.012 * Math.sin(T * 0.6)), rot: rot + Math.sin(T * 0.21) * 0.004 };
  }
  function layerT(c, cam, k) { c.translate(W / 2, AY); c.rotate(cam.rot * k); c.scale(1 + (cam.z - 1) * k, 1 + (cam.z - 1) * k); c.translate(-(W / 2 + (cam.fx - W / 2) * k), -(cam.fy * k + AY - H / 2)); }
  function desk(c, y0) {
    c.fillStyle = C.NAVY; c.fillRect(-300, y0 - 500, W + 600, H + 1000);
    const g = c.createLinearGradient(0, y0, 0, y0 + H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.25)'); c.fillStyle = g; c.fillRect(-300, y0 - 500, W + 600, H + 1000);
    const G = grain(), ys = Math.floor((y0 - 500) / 540) * 540; for (let gy = ys; gy < y0 + H + 500; gy += 540) for (let gx = -540; gx < W + 540; gx += 540) c.drawImage(G, gx, gy);
  }
  const LAYER = new Map();   // pre-blurred far / near pieces
  function blurred(w, h, col, seed, torn, blur, dim) {
    const key = [w, h, col, seed, torn, blur, dim].join('|'); if (LAYER.has(key)) return LAYER.get(key);
    const S = sprite(w, h, col, seed, torn, false), pad = blur * 3 + 40, cv = mk(S.cv.width + pad * 2, S.cv.height + pad * 2), g = cv.getContext('2d');
    g.filter = `blur(${blur}px)${dim ? ' brightness(' + dim + ')' : ''}`; g.globalAlpha = 0.45; g.drawImage(S.sh[1], pad + 2 * 2.2, pad + 6 + 9 * 2.2); g.globalAlpha = 1; g.drawImage(S.cv, pad, pad);
    const o = { cv, cx: cv.width / 2, cy: cv.height / 2 }; LAYER.set(key, o); return o;
  }
  function drawWorld(c, T, cam) {
    const B = beats();
    c.save(); layerT(c, cam, 1); desk(c, cam.fy - H / 2); c.restore();
    c.save(); layerT(c, cam, 0.82); (CFG.blocks || []).forEach(([x, y, w, h, col, rot], i) => { if (Math.abs(y - cam.fy * 0.82) > H + h) return; const L = blurred(w, h, C[col] || col, 40 + i, 16, 1.6, 0.92); c.save(); c.translate(x, y); c.rotate(rot); c.globalAlpha = col === 'CREAM' ? 0.9 : 0.95; c.drawImage(L.cv, -L.cx, -L.cy); c.restore(); }); c.restore();
    c.save(); layerT(c, cam, 1); CFG.stations.forEach((fn, i) => { if (Math.abs(SY(i) + 960 - cam.fy) < 2300) fn(c, T, B); }); c.restore();
    const B_ = beats(), gl = Math.max(0, ...B_.st.slice(1).map(t => 1 - Math.abs(T - t) / 0.9));   // near scraps only pass the lens during a glide
    if (gl > 0.01) { c.save(); layerT(c, cam, 1.35); (CFG.near || []).forEach(([x, y, w, h, col, rot], i) => { if (Math.abs(y - cam.fy * 1.35) > H * 1.2) return; const L = blurred(w, h, C[col] || col, 300 + i, 22, 7, 0); c.save(); c.translate(x, y); c.rotate(rot); c.globalAlpha = 0.8 * sm(gl); c.drawImage(L.cv, -L.cx, -L.cy); c.restore(); }); c.restore(); }
  }
  let MB = null;
  function hookSheet(c, T, B) {   // the opening sheet that tears open (and, with loop, closes again on the last frame)
    if (!CFG.hook || !CFG.hook.tear) return; const open = inn(T, 0.12, 0.55), close = CFG.loop ? sm(map(T, B.end - 0.45, B.end - 1 / FPS)) : 0, k = Math.max(1 - open, close); if (k <= 0) return;
    sfx(T, 0.12, 'rip'); if (CFG.loop) sfx(T, B.end - 0.45, 'whoosh2');
    const r = rng(77), pts = [[0, 0]]; for (let i = 1; i < 14; i++) pts.push([i / 14 * W, H * 0.5 + (r() - 0.5) * 160 + (i / 14 - 0.5) * 260]); pts.push([W, 0]);
    const half = (sign) => { const P = new Path2D(); if (sign < 0) { P.moveTo(-60, -60); pts.forEach(([x, y]) => P.lineTo(x, y)); P.lineTo(W + 60, H * 0.5); P.lineTo(W + 60, -60); } else { P.moveTo(-60, H + 60); pts.forEach(([x, y]) => P.lineTo(x, y)); P.lineTo(W + 60, H * 0.5); P.lineTo(W + 60, H + 60); } P.closePath(); return P; };
    [-1, 1].forEach(sign => { const off = (1 - k) * H * 0.62 * sign, rot = (1 - k) * 0.12 * sign; c.save(); c.translate(W / 2, H / 2 + off); c.rotate(rot); c.translate(-W / 2, -H / 2);
      shadowCtx(c, 2); c.fillStyle = C.CREAM; c.fill(half(sign)); noShadow(c); c.save(); c.clip(half(sign)); c.globalAlpha = 0.5; c.globalCompositeOperation = 'multiply'; const G = texture(); for (let gx = 0; gx < W; gx += G.width) for (let gy = 0; gy < H; gy += G.height) c.drawImage(G, gx, gy); c.restore();
      c.strokeStyle = C.FIBRE; c.lineWidth = 6; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
      c.save(); c.clip(half(sign));
      if (CFG.hook.claim) { const L = [].concat(CFG.hook.claim), fs = CFG.hook.size || 128; c.textAlign = 'center'; c.textBaseline = 'middle';
        if (CFG.hook.kicker) { c.font = '800 40px Montserrat'; c.letterSpacing = '8px'; c.fillStyle = C.TERRA2; c.fillText(CFG.hook.kicker, W / 2, H * 0.5 - (L.length / 2) * fs * 1.05 - 70); c.letterSpacing = '0px'; }
        L.forEach((ln, i) => { c.font = `${i === L.length - 1 ? 'italic ' : ''}800 ${fs}px ${i === L.length - 1 ? 'PlayfairI, Playfair' : 'Playfair'}`; c.fillStyle = C.INK; c.fillText(ln, W / 2, H * 0.5 + (i - (L.length - 1) / 2) * fs * 1.05); });
        if (CFG.hook.mark !== false) { const wl = Math.min(W - 160, c.measureText(L[L.length - 1]).width); c.globalAlpha = 0.85; c.fillStyle = C.TERRA; c.fillRect(W / 2 - wl / 2, H * 0.5 + ((L.length - 1) / 2) * fs * 1.05 + fs * 0.42, wl, 14); c.globalAlpha = 1; } }
      if (CFG.hook.print) CFG.hook.print(c, sign, k);
      c.restore(); c.restore(); });
    // the mascot pops up over the sheet on frame 1 (shocked by the claim) and drops away as the sheet tears
    if (CFG.bean !== false && T < 1.0) { const up = 1 - inn(T, 0.45, 0.4); if (up > 0) buddy(c, W - 190, H - 330 + (1 - up) * 420, 0.95, Math.max(T, 0.36), { pose: 'shock', at: 0, look: [W / 2, H * 0.45], seed: 9 }); }
  }
  function world(c, T) {
    const B = beats(), cam = camera(T), prev = camera(T - 1 / FPS), v = Math.hypot(cam.fx - prev.fx, cam.fy - prev.fy) + Math.abs(cam.z - prev.z) * 900;
    if (v > 45 && !window.CLEAN) {   // a fast glide: draw the world ONCE, then smear it along the camera's screen motion (a clean streak, no ghost copies)
      if (!MB) MB = mk(W, H); const m = MB.getContext('2d'); m.setTransform(1, 0, 0, 1, 0, 0); drawWorld(m, T, cam);
      const dx = -(cam.fx - prev.fx) * cam.z, dy = -(cam.fy - prev.fy) * cam.z, n = 10, sh = 0.5;   // shutter: half a frame
      c.drawImage(MB, 0, 0); for (let k = 1; k < n; k++) { const f = (k / (n - 1)) * sh; c.globalAlpha = 1 / (k + 1); c.drawImage(MB, dx * f, dy * f); } c.globalAlpha = 1;
    } else drawWorld(c, T, cam);
    B.st.slice(1).forEach(t => sfx(T, t - 0.3, 'glide'));
    (CFG.sounds ? CFG.sounds(B) : []).forEach(([t0, type, o]) => sfx(T, t0, type, o));
    c.save(); const lx = 540 + Math.sin(T * 0.23) * 300, ly = 760 + Math.cos(T * 0.17) * 260, g = c.createRadialGradient(lx, ly, 80, lx, ly, 1100);
    g.addColorStop(0, 'rgba(255,214,160,0.16)'); g.addColorStop(0.6, 'rgba(255,214,160,0.03)'); g.addColorStop(1, 'rgba(0,0,0,0.30)');
    c.globalCompositeOperation = 'soft-light'; c.fillStyle = g; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over';
    const G = grain(), j = Math.floor(stp(T) * STEP) % 4; c.globalAlpha = 0.22; c.globalCompositeOperation = 'overlay';
    for (let gx = -(j * 97 % 540); gx < W; gx += 540) for (let gy = -(j * 131 % 540); gy < H; gy += 540) c.drawImage(G, gx, gy); c.restore();
    if (CFG.tag && T < B.st[B.st.length - 1]) CFG.tag(c, T);
    hookSheet(c, T, B);
  }

  // ---------- captions: on a dark paper strip; each English sentence follows its spoken unit (word-exact when the take has timestamps) ----------
  // English caption word → time it is said. The narration is Hindi, so a reel gives anchors: capAnchors[shotId] = [[english word, hindi word], …]
  // (in reading order; each matched after the previous one). Anchored words take the Hindi word's recorded time; the words between are
  // spread by length between their anchors; the first starts with the first spoken word, the last ends with the last.
  const AT_CACHE = {};
  function anchorTimes(sh, words) {
    if (sh.id in AT_CACHE) return AT_CACHE[sh.id]; const A = CFG && CFG.capAnchors && CFG.capAnchors[sh.id], HW = sh.words || [];
    if (!A || !HW.length) return (AT_CACHE[sh.id] = null);
    const nz = q => q.toLowerCase().replace(/[^a-z0-9\u0900-\u097f]/g, '').replace(/\u093c/g, '');
    const fix = [[0, HW[0].t]]; let ei = 0, hi = 0;
    for (const [en, hn] of A) {
      let a = -1; for (let i = ei; i < words.length; i++) if (nz(words[i]) === nz(en)) { a = i; break; }
      let b = -1; for (let i = hi; i < HW.length; i++) if (nz(HW[i].w) === nz(hn)) { b = i; break; }
      if (a < 0 || b < 0) { console.log('CAPTION ANCHOR NOT FOUND', sh.id, en, hn); continue; }
      fix.push([a, HW[b].t]); ei = a + 1; hi = b + 1;
    }
    fix.push([words.length, HW[HW.length - 1].e]); fix.sort((x, y) => x[0] - y[0]);
    const wt = w => w.replace(/[^\w]/g, '').length + 1.5, T_ = new Array(words.length).fill(0);
    for (let k = 0; k < fix.length - 1; k++) { const [i0, t0] = fix[k], [i1, t1] = fix[k + 1]; if (i1 <= i0) continue; let tot = 0; for (let i = i0; i < i1; i++) tot += wt(words[i]); let acc = 0;
      for (let i = i0; i < i1; i++) { T_[i] = t0 + (Math.max(t1, t0) - t0) * acc / tot; acc += wt(words[i]); } }
    for (let i = 1; i < T_.length; i++) T_[i] = Math.max(T_[i], T_[i - 1]);
    return (AT_CACHE[sh.id] = T_);
  }
  function caption(ctx, sh, u) {
    if (!sh.en) return; const lead = sh.vStart - sh.start, t0 = lead - 0.1, t1 = lead + sh.speech + 0.25; if (u < t0 || u > t1) return;
    const maxW = (typeof SUB_STYLE !== 'undefined' && SUB_STYLE.maxW) || 640, bottom = (typeof SUB_STYLE !== 'undefined' && SUB_STYLE.bottom) || 1400;
    ctx.save(); ctx.font = '700 46px Montserrat'; ctx.letterSpacing = '0px';
    const words = sh.en.split(' '), lines = []; let cur = [];
    words.forEach(w => { const t = cur.concat(w).join(' '); if (cur.length && ctx.measureText(t).width > maxW) { lines.push(cur); cur = [w]; } else cur.push(w); }); if (cur.length) lines.push(cur);
    // which word is being said: English sentences are mapped onto the recorded units (sent starts), then spread by length inside each
    const sents = sh.en.match(/[^.!?]+[.!?]+["')]*|[^.!?]+$/g) || [sh.en], st = (sh.sent || [0]).map(x => x + lead), nU = st.length;
    let ci = 0; const AT = anchorTimes(sh, words);
    if (AT) { for (let i = 0; i < AT.length; i++) if (u - lead >= AT[i]) ci = i; }   // word-exact: each English word starts when its Hindi counterpart is said
    else if (sents.length === nU && nU > 1) { let k = 0; for (let i = 0; i < nU; i++) if (u >= st[i]) k = i; let a = st[k], b = k + 1 < nU ? st[k + 1] : lead + sh.speech;
      if (sh.words && sh.words.length) { const inS = sh.words.filter(w => w.t + lead >= a - 0.05 && w.t + lead < b); if (inS.length) { a = inS[0].t + lead; b = Math.min(b, inS[inS.length - 1].e + lead + 0.1); } }   // the spoken span, without the pause
      const before = sents.slice(0, k).join(' ').trim().split(/\s+/).filter(Boolean).length, sw = sents[k].trim().split(/\s+/), wts = sw.map(w => w.replace(/[^\w]/g, '').length + 1.5 + (/[,.:!?]/.test(w) ? 2.2 : 0)), tot = wts.reduce((x, y) => x + y, 0);
      const f = clamp((u - a) / Math.max(0.1, b - a - 0.15), 0, 0.9999) * tot; let acc = 0, j = 0; for (let i = 0; i < sw.length; i++) { if (f >= acc) j = i; acc += wts[i]; } ci = before + j; }
    else { const wts = words.map(w => w.replace(/[^\w]/g, '').length + 1.5 + (/[,.:!?]/.test(w) ? 2.2 : 0)), tot = wts.reduce((a, b) => a + b, 0), W0 = sh.words && sh.words.length ? sh.words[0].t : 0, W1 = sh.words && sh.words.length ? sh.words[sh.words.length - 1].e : sh.speech, f = clamp((u - lead - W0) / Math.max(0.2, W1 - W0), 0, 0.9999) * tot; let acc = 0; for (let i = 0; i < words.length; i++) { if (f >= acc) ci = i; acc += wts[i]; } }
    let idx = 0, li0 = 0; for (let l = 0; l < lines.length; l++) { if (ci >= idx && ci < idx + lines[l].length) { li0 = l; break; } idx += lines[l].length; }
    const g0 = li0 - (li0 % 2), grp = lines.slice(g0, g0 + 2); let wi = lines.slice(0, g0).reduce((a, l) => a + l.length, 0);
    const al = Math.min(map(u, t0, t0 + 0.1), 1 - map(u, t1 - 0.1, t1)); ctx.globalAlpha = al;
    const lh = 62, yb = bottom - (grp.length - 1) * lh;
    { const bw = Math.max(...grp.map(ln => ctx.measureText(ln.join(' ')).width)) + 56, bh = grp.length * lh + 26; ctx.save(); ctx.globalAlpha = al * 0.78; ctx.fillStyle = C.NAVY2; ctx.translate(FW / 2, yb - 44 + bh / 2 - 13); ctx.rotate(-0.008); ctx.fillRect(-bw / 2, -bh / 2, bw, bh); ctx.restore(); ctx.globalAlpha = al; }
    grp.forEach((ln, k) => { const sp = ctx.measureText(' ').width, ws = ln.map(w => ctx.measureText(w).width), full = ws.reduce((x, y) => x + y, 0) + sp * (ln.length - 1); let x = FW / 2 - full / 2; const y = yb + k * lh;
      ln.forEach((w, j) => { const on = wi === ci && u >= lead, key = /\d/.test(w) || ((CFG && CFG.capKeys) || []).some(k => w.toLowerCase().replace(/[^\w']/g, '') === k.toLowerCase());
        ctx.textAlign = 'left'; ctx.shadowColor = 'rgba(0,0,0,0.85)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 3; ctx.fillStyle = key ? (C.KEY || '#FFC83D') : C.PAPER;
        ctx.fillText(w, x, on ? y - 4 : y);   // the word being said lifts a little (no size change, so spacing never breaks)
        ctx.shadowColor = 'transparent'; if (on) { ctx.fillStyle = C.TERRA; ctx.fillRect(x, y + 12, ws[j], 7); } x += ws[j] + sp; wi++; }); });
    ctx.restore();
  }

  // ---------- standard pieces every Vox reel can use ----------
  // end card: brand card + the mascot holding up the call to action (FOLLOW on Instagram / SUBSCRIBE on YouTube via CTA)
  function endCard(c, T, y, t0, { title = 'Kya Baat', sub = 'FACTS', line = 'Aise aur facts ke liye' } = {}) {
    const s = pop(T, t0 + 0.05, 0.45); paper(c, 540, y + 700, 820, 620, C.PAPER, { rot: -0.02, seed: 111, s, lift: 1.4, crease: true });
    if (s > 0) { c.save(); c.translate(540, y + 700); c.rotate(-0.02); c.scale(s, s); c.textAlign = 'center';
      c.font = '900 120px Playfair'; c.fillStyle = C.INK; c.fillText(title, 0, -40); c.font = '800 46px Montserrat'; c.letterSpacing = '12px'; c.fillStyle = C.TERRA2; c.fillText(sub, 0, 40);
      c.letterSpacing = '0px'; c.font = 'italic 600 42px PlayfairI, Playfair'; c.fillStyle = C.INK; c.fillText(line, 0, 150); c.restore(); }
    const cta = (typeof CTA !== 'undefined' && CTA.button) || 'FOLLOW', b = pop(T, t0 + 0.6, 0.4), pulse = 1 + Math.sin(T * 5) * 0.03;
    buddy(c, 540, y + 1150, 0.9, T, { pose: T < t0 + 2.2 ? 'hold' : 'cheer', at: t0 + 0.5, look: [540, y + 700], seed: 4 });   // holds the CTA up, then cheers (end card never sits still)
    strip(c, cta, 540, y + 1010 + Math.sin(stp(T) * 3.1 + 4) * 5, { s: b * pulse, col: C.TERRA, ink: C.PAPER, font: '900 64px Montserrat', ls: '6px', rot: -0.03, padX: 60, padY: 28 });
    const hl = (typeof CTA !== 'undefined' && CTA.handles_line) || (typeof SERIES !== 'undefined' && SERIES.handles_line); if (hl) [].concat(hl).forEach((l, i) => credit(c, l, 540, y + 1330 + i * 38, inn(T, t0 + 1.1)));
  }
  // cover: backdrop + big claim + the mascot reacting + the tag (Instagram grid crop keeps y 300–1600)
  function coverCard(c, { claim = [], sub = '', art = null, bean = 'shock' } = {}) {
    backdrop(c, 0); if (art) art(c);
    const L = [].concat(claim); L.forEach((ln, i) => head(c, ln, 540, 480 + i * 150, { size: 140, italic: i === L.length - 1, col: C.PAPER, rot: -0.03 }));
    if (L.length) marker(c, 230, 480 + (L.length - 1) * 150 + 25, 620, 30, C.TERRA, 1, 4);
    if (sub) strip(c, sub, 470, 1500, { col: C.MUSTARD, font: '900 60px Montserrat', ls: '4px', rot: -0.04, padX: 44, padY: 24 });
    if (bean) buddy(c, 860, 1360, 1.0, 1, { pose: bean, at: -1, look: [540, 600], seed: 5 });
    if (CFG.tag) CFG.tag(c, 0);
  }
  // per-category look: the channel defines VOX_THEMES = { CODE: { NAVY, NAVY2, TERRA, ... } } (series art); a reel passes theme: 'CODE'
  function theme(code) { const T_ = (typeof VOX_THEMES !== 'undefined' && VOX_THEMES[code]) || null; if (T_) Object.assign(C, T_); return T_; }

  // ---------- wiring a reel: const SHOTS = VOX.reel({...}); function buildScenes() { return VOX.load(); } ----------
  function backdrop(c, y0 = 0) { desk(c, y0); (CFG.blocks || []).forEach(([x, y, w, h, col, rot], i) => { if (Math.abs(y - y0 - H / 2) < H + h) paper(c, x, y, w, h, C[col] || col, { rot, seed: 40 + i, torn: 16, lift: 0.6, alpha: col === 'CREAM' ? 0.9 : 0.95 }); }); }
  function tag(c, T) {   // brand tag (top-left, inside the safe zone): the logo's googly eyes + the name on a cream strip
    const x = 350, y = 250; paper(c, x, y, 400, 64, C.CREAM, { rot: -0.03, seed: 5, lift: 0.8 }); c.save(); c.translate(x, y); c.rotate(-0.03);
    if (typeof kbEyes === 'function') kbEyes(c, -158, 0, 15, T, 'kya', 1);
    c.font = '800 26px Montserrat'; c.letterSpacing = '4px'; c.fillStyle = C.INK; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(CFG.tagText || String((typeof SERIES !== 'undefined' && (SERIES.short_name || SERIES.name)) || '').toUpperCase(), -118, 2); c.restore();
  }
  function load() {
    const cfg = CFG;
    const fonts = [['Playfair', '../fonts/Playfair.ttf', {}], ['PlayfairI', '../fonts/PlayfairItalic.ttf', { style: 'italic' }]].map(([n, u, o]) => new FontFace(n, `url(${u})`, o).load().then(f => document.fonts.add(f)).catch(() => console.log('FONT MISSING', n)));
    const img = (k, f) => new Promise(res => { const im = new Image(); im.onload = () => { IMG[k] = im; if (typeof KB_IMG !== 'undefined') KB_IMG[k] = im; res(); }; im.onerror = () => { console.log('PHOTO MISSING', f); res(); }; im.src = f; });
    const clips = Object.entries(cfg.clips || {}).flatMap(([k, K]) => { CLIP[k] = { fps: K.fps || 12, frames: new Array(K.n) }; return [...Array(K.n).keys()].map(i => new Promise(res => { const im = new Image(); im.onload = () => { CLIP[k].frames[i] = im; res(); }; im.onerror = res; im.src = `${K.dir}/f${String(i + 1).padStart(3, '0')}.jpg`; })); });
    const tex = cfg.paperTexture !== false ? img('paper_tex', cfg.paperTexture || 'vox_paper.jpg').then(() => { const im = IMG.paper_tex; if (!im) return; const cv = mk(540, 540), g = cv.getContext('2d'); g.drawImage(im, 0, 0, 540, 540);
      const d = g.getImageData(0, 0, 540, 540), p = d.data; let m = 0; for (let i = 0; i < p.length; i += 4) m += p[i] + p[i + 1] + p[i + 2]; m /= (p.length / 4) * 3;   // normalise: mean → white, so 'multiply' only darkens the fibres
      for (let i = 0; i < p.length; i += 4) { const l = (p[i] + p[i + 1] + p[i + 2]) / 3, v = clamp(255 - (m - l) * 1.6, 0, 255); p[i] = p[i + 1] = p[i + 2] = v; p[i + 3] = 255; } g.putImageData(d, 0, 0); TEXP = cv; }) : null;
    return Promise.all([...fonts, ...Object.entries(cfg.photos || {}).map(([k, f]) => img(k, f)), ...clips, tex].filter(Boolean));
  }
  function reel(cfg) {
    CFG = cfg; if (cfg.theme) theme(cfg.theme); if (cfg.palette) Object.assign(C, cfg.palette); if (!cfg.tag) cfg.tag = tag;
    if (typeof FX_CAM !== 'undefined') { FX_CAM = function () { return null; }; FX_CUT = function () {}; FX_UI = function () {}; }
    subtitle = function (ctx, sh, u) { caption(ctx, sh, u); };
    const one = (ctx, u, p, sh, t, post) => {   // every shot draws the same continuous world at its absolute time
      ctx.fillStyle = C.NAVY; ctx.fillRect(0, 0, W, H); post.noLogo = true; const T = sh.start + u;
      if (window.CLEAN && cfg.cover) { document.querySelectorAll('#rough0 feDisplacementMap, #rough1 feDisplacementMap, #rough2 feDisplacementMap').forEach(e => e.setAttribute('scale', '0')); cfg.cover(ctx, T); }
      else post.ui = c => world(c, T);
    };
    return new Proxy({}, { get: () => one });
  }

  return { C, IMG, CLIP, STEP, AY, SY, stp, pop, air, inn, smo, sfx, sfxOnce, SHOT, SENT, word, beats, paper, strip, head, marker, doodle, ring, arrowTo, tape, credit, glyph, print, newsprint, chart, split, mapDraw, buddy, desk, shadow: shadowCtx, noShadow, texture, reel, load, backdrop, tag, endCard, coverCard, theme, camera, world, tornPath, sprite };
})();
