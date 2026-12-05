// ===== main: load timeline, build locations, render frames with the gouache finish =====
let TL, BG = {}; const scene = mk(W, H), sctx = scene.getContext('2d'), fin = document.getElementById('final'), fctx = fin.getContext('2d'); fin.width = FW; fin.height = FH;
async function init() {
  TL = await (await fetch('timeline.json')).json();
  await Promise.all(['900 40px Cinzel', '700 40px Cinzel', '800 40px Cinzel', '800 40px Montserrat', '600 40px Montserrat', 'italic 600 40px Montserrat', '700 40px Montserrat', '700 40px Mukta'].map(f => document.fonts.load(f))); await document.fonts.ready;
  makeTextures(); lookTextures();
  await (buildScenes() || Promise.resolve());   // defined by the reel's shots.js (may be async, e.g. to load proof photos)
  window.READY = true;
}
// paint shot i at time t into the scene canvas (world space); returns what the finish and UI need
function paintShot(i, t) {
  const sh = TL.shots[i], u = t - sh.start, p = clamp(u / sh.dur), post = { sat: 1, flash: 0 }; NOW_T = t;
  sctx.setTransform(1, 0, 0, 1, 0, 0); sctx.globalAlpha = 1; sctx.globalCompositeOperation = 'source-over'; sctx.fillStyle = '#05060f'; sctx.fillRect(0, 0, W, H);
  if (TL.short && sh.cta && TL.cta_over_art && i > 0) ctaOverArt(sctx, u, p, sh, t, post, TL.shots[i - 1]);   // SHORT40: no end card
  else SHOTS[sh.id](sctx, u, p, sh, t, post);
  if (TL.short && sh.quote && sh.quote.lines && !post.isBand) { post.isBand = true; post.ui = bandUI(u, sh, sh.quote); }   // a verse on a story shot: the band over its own art
  if (TL.short && i > 0 && !sh.cta && !post.isBand) post.ui = null;   // SHORT40 (owner): big title words only on the hook; then characters + captions
  sctx.setTransform(1, 0, 0, 1, 0, 0); sctx.globalAlpha = 1;
  return { sh, u, p, post };
}
// scene -> finished art in ctx (no UI): the classic gouache finish, or the LOOK's (engine/art/looks.js)
function finishArt(ctx, n, i, t, S) {
  const { sh, u, post } = S, k = Math.floor(n / 3) % 3;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#05060f'; ctx.fillRect(0, 0, FW, FH);
  const cr = post.crop || CROP;   // window into the world (tall: the whole world)
  // optional camera (a series may define FX_CAM(sh, u, i, t) → { z, dx, dy, rot }: push-ins, drift, punches, whip-ins on the art only)
  let cam = typeof FX_CAM === 'function' ? FX_CAM(sh, u, i, t) : (TL.short && FW <= FH ? shortCam(sh, u, i) : null);
  cam = lookCam(cam, sh, u, i);
  if (cam && TL.short && i === TL.shots.length - 1) { const lp = ease(u, sh.dur - 1.0, sh.dur - 0.05); cam = { z: lerp(cam.z, 1, lp), dx: lerp(cam.dx || 0, 0, lp), dy: lerp(cam.dy || 0, 0, lp) }; }   // loop: end on the opening framing   // SHORT40: a visual beat every 2.4 s
  if (!lookFinish(ctx, scene, cr, cam, n, post)) {
    // gouache finish: rough painted edges (boiling on threes), brush drag, paper grain, vignette
    if (cam) { ctx.save(); ctx.translate(FW / 2 + (cam.dx || 0), FH / 2 + (cam.dy || 0)); ctx.rotate(cam.rot || 0); ctx.scale(cam.z || 1, cam.z || 1); ctx.translate(-FW / 2, -FH / 2); }
    ctx.filter = `url(#rough${k})` + (post.sat !== 1 ? ` saturate(${post.sat})` : ''); ctx.drawImage(scene, cr.x, cr.y, FW, FH, -10, -18, FW + 20, FH + 36); ctx.filter = 'none';
    if (cam) ctx.restore();
    ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = 0.36; ctx.drawImage(TEX.brush[k], 0, 0);
    ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = 0.34; ctx.drawImage(TEX.grain, -(k * 37 % 40), -(k * 53 % 40), FW + 40, FH + 40);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.drawImage(TEX.vig, 0, 0);
  } else lookOverlay(ctx, n, t, cam, sh, u);
  if (post.flash > 0) { ctx.fillStyle = rgba(post.flashCol || '#ffffff', post.flash); ctx.fillRect(0, 0, FW, FH); }
}
let PREV_BUF = null;
function renderFrame(n, q) {
  const t = n / FPS; let i = TL.shots.findIndex(s => t < s.start + s.dur - 1e-6); if (i < 0) i = TL.shots.length - 1;
  // LOOK transitions: the first TRANS_D s of a shot blend in from the previous shot's last frame
  if (window.OVERLAY) return overlayFrame(i, t);   // UI layer only, transparent (composited over outside footage, e.g. AI video clips)
  const tr = LK && i > 0 ? lookCutType(TL, i) : null, u0 = t - TL.shots[i].start, inTr = tr && tr !== 'cut' && u0 < TRANS_D;
  if (inTr) { if (!PREV_BUF) PREV_BUF = mk(FW, FH); const pv = TL.shots[i - 1], tp = pv.start + pv.dur - 1 / FPS; const S0 = paintShot(i - 1, tp); finishArt(PREV_BUF.getContext('2d'), n, i - 1, tp, S0); }
  const S = paintShot(i, t), { sh, u, post } = S;
  finishArt(fctx, n, i, t, S);
  if (inTr) lookTransition(fctx, PREV_BUF, tr, u / TRANS_D, i);
  // soft cut-in on every shot, fade-in at the very start
  // a series may replace the soft cut with its own transition: FX_CUT(ctx, TL, i, u, t)
  else if (typeof FX_CUT === 'function') FX_CUT(fctx, TL, i, u, t);
  else if (!LK) { const cut = 1 - map(u, 0, 3 / FPS); if (cut > 0 && i > 0) { fctx.fillStyle = `rgba(4,4,14,${cut * 0.5})`; fctx.fillRect(0, 0, FW, FH); } }
  if (t < 0.25 && !TL.short) { fctx.fillStyle = `rgba(0,0,0,${1 - t / 0.25})`; fctx.fillRect(0, 0, FW, FH); }   // SHORT40 loop: no fade from black (the last frame IS the first)
  // UI on top (crisp): shot labels, subtitles, logo
  if (!window.CLEAN) {          // CLEAN = art only (thumbnails): no cards, subtitles or logo
    if (post.ui) post.ui(fctx);
    subtitle(fctx, sh, u);
    if (!post.noLogo) logo(fctx, 0.95);
    if (typeof FX_UI === 'function') FX_UI(fctx, sh, u, t, i, TL);   // series overlay on top: progress bar, beat sparkles, ...
  }
  return fin.toDataURL('image/jpeg', q || 0.92);
}
// OVERLAY mode (render.js overlay): the shot still runs (it sets post.ui: hook card, verse band, CTA button) but its art is thrown away;
// only post.ui + subtitle + logo + FX_UI go on a clear canvas, returned as PNG with alpha
function overlayFrame(i, t) {
  const { sh, u, post } = paintShot(i, t);
  fctx.setTransform(1, 0, 0, 1, 0, 0); fctx.globalAlpha = 1; fctx.globalCompositeOperation = 'source-over'; fctx.filter = 'none'; fctx.clearRect(0, 0, FW, FH);
  if (post.ui) post.ui(fctx);
  subtitle(fctx, sh, u);
  if (!post.noLogo) logo(fctx, 0.95);
  if (typeof FX_UI === 'function') FX_UI(fctx, sh, u, t, i, TL);
  return fin.toDataURL('image/png');
}
// SHORT40 (owner, Dec 3 2026): a visual change every 2-3 s on the art only (cards and captions stay put): every 2.4 s a quick
// push-in to the next zoom step (1.00 / 1.07 / 1.14) with a small sideways drift, eased over the first 0.5 s of the beat
function shortCam(sh, u, i) {
  const B = 2.4, k = Math.floor(u / B), f = (u - k * B), e = easeOut(clamp(f / 0.5)), step = n => 1 + 0.07 * ((n + i) % 3);
  const z = k === 0 ? step(0) + 0.015 * (u / B) : lerp(step(k - 1), step(k), e) + 0.012 * (f / B);
  const side = ((k + i) % 2 ? 1 : -1); return { z, dx: side * 16 * (k === 0 ? 0 : e), dy: -8 * (k === 0 ? 0 : e) };
}
init().catch(e => console.log('INIT ERROR', e.message, e.stack));
