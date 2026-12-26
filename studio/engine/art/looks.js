// ===== storyreel-studio art library: LOOKS (animation lab, owner Dec 5 2026) =====
// A look = a finish preset applied to every frame (grade, edges, texture, light, particles, border) + figure options
// (outline, idle "life") + a transition library between shots. Chosen with env LOOK=<name> (render.js puts it in series.js).
// DEFAULT (owner, Dec 6 2026: "make v4 default"): no LOOK = 'smooth' (v4). LOOK=classic = the old finish, motion and dark soft cut exactly as before.
//   paper     painted-paper, polished: our gouache look with less boil, richer warm light, dust in the light, smoother camera
//   miniature Indian miniature (Pahari/Rajput feel): crisp flat colour, warm gold grade, fine dark outlines, ornate border
//   comic     comic-book ink: posterized colour, ink edges, halftone, bold figure outlines, panel frame (original art)
//   cinema    cinematic 2.5D: bloom, volumetric light shafts, depth particles with parallax, teal/amber grade, deeper camera
//   anime     hand-painted anime-film feel: clean soft edges, lush saturated colour, lifted shadows, soft bloom, drifting petals
//   smooth    the CLASSIC look unchanged (same gouache finish, grain, colours); only the motion is smoother: the paper boil on sixes
//             (half the jitter), stronger figure life (breathing, weight shift, head + gaze drift, blinks, cloth sway), eased camera
//             beats, 0.7 s dissolves between shots, a few dust motes drifting in the light; v3: boil on eights, pose springs
//             (every limb eases into a new pose with a small settle), a slow handheld camera float, a faint warm light breathing;
//             v4: 2.5D depth (the set's layers drift at their own speed: far hills slow, near trees fast), talking gestures
//             (a speaking figure nods and moves its hands with the words), low mist drifting through the set;
//             v5 (owner, Dec 6 2026: "do all"): lip-sync to the voice, listeners look at the speaker and nod, focus pulls (far layers
//             soften on close-ups and reveals), one shared breeze, glints on crowns + firelight flicker, particles that fit the set
//             (embers / fireflies / petals / snow / dust), speed blur on fast moves, cuts chosen by the beat (glow / whip / dissolve)
//             v6 (owner, Dec 6 2026: "do all 14"): held props (mace, flute), finger poses, foot shadows + dust on steps + grass at the feet,
//             faces that follow each line's tag (stern / joy / sad / devout...), a walk with weight, birds + drifting sky + swaying trees +
//             fluttering flags, trailing scarves + swinging garlands/earrings, mood grade + light from the rim side + god rays on reveals,
//             divine aura / blessing sparkles, match cuts in the same place, auto-acting (beats on each sentence), story-timed camera with
//             auto face close-ups, a moving first second, sound events for foley (scripts/foley.py) and QA telemetry (scripts/reel_qa.py)
// A shot may pick its transition in script.json → shots[].in ('dissolve' | 'glow' | 'flash' | 'whip' | 'paper' | 'ink' | 'iris' | 'cut').
const LOOK_NAME = (typeof LOOK !== 'undefined' && LOOK) || 'clean';   // the default look (owner, Dec 12 2026); LOOK=smooth for the painted-paper finish, LOOK=classic for the old renderer
const LOOKS = {
  smooth:    { label: 'Classic, smoother', classic: true, boil: 8, life: 1.8, camAmp: 1.0, camEase: 1.0, transD: 0.7,
               spring: { w: 15, z: 0.62 }, float: 6, light: { col: '#ffd59a', a: 0.06, from: -1 },
               parallax: { x: 46, y: 14, zDepth: 0.65 }, talk: 1, mist: { a: 0.07, col: '#e8e0f0' },
               lipsync: true, listen: true, dof: { base: 0.25, close: 0.45, reveal: 0.35 }, wind: true, glint: true, flicker: true,
               scene: true, mblur: 0.38, smartCuts: true,
               props: true, hands: true, contact: true, emote: true, gait: true, live: true, secondary: true, mood: true, divine: true,
               matchCuts: true, autoAct: true, storyCam: true, hookMotion: true, sfx: true, qa: true, bloom: 0.14,
               vfx: { keepFig: 0.85, rays: 1, flare: 1, figLight: 1, longShadow: 1, occlude: 1, haze: 1, smoke: 1, weather: 1, shock: 1, paint: 1 },
               motes: { n: 16, col: '#ffe7b0', a: 0.32, size: 2.6 }, fig: { outline: 0 }, cuts: ['dissolve', 'dissolve', 'glow'] },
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
// clean (owner, Dec 12 2026: "I don't want that paper burning like effect ... the shots are like burning/breathing ... I was expecting characters
// and environment to look clean and smooth"): the smooth look's motion and acting, without the paper finish. No rough painted edges redrawn
// every few frames, no brush or paper-grain texture, a light that holds still instead of pulsing, no dust specks drifting up, and plain
// cross-fades (no warm glow wash into reveals, no blotchy paint bleed on a change of place). Battle embers and smoke stay part of the scene.
LOOKS.clean = Object.assign({}, LOOKS.smooth, { label: 'Clean, smooth', clean: true, boil: 0, flicker: false, motes: null,
  light: { col: '#ffd59a', a: 0.05, from: -1, still: true }, vig: 0.6, float: 0, calmCam: true, sharpen: 1, calmZ0: 1.06, calmZ: 0.10, calmFrame: 0.37, calmFaceR: 72, calmMaxZ: 1.45,
  hifi: { mouthK: 1.18, nightK: 0.45, faceLight: '#ffd6a0', faceLightA: 0.26, fgSoft: 0.5, shadow: '#2a1c48', shadowA: 0.38, light: '#fff1d8', lightA: 0.18, limbA: 0.34, setSat: 0.86 }, fig: { outline: 1.3, outlineCol: '#3a2418' }, vfx: Object.assign({}, LOOKS.smooth.vfx, { paint: 0 }) });
LOOKS.clean_steps = Object.assign({}, LOOKS.clean, { calmCam: false, float: LOOKS.smooth.float });
LOOKS.rich = Object.assign({}, LOOKS.clean, { label: 'Clean, richer figures (trial)', rich: true, hifi: Object.assign({}, LOOKS.clean.hifi, { shadow: '#4a1c1c', shadowA: 0.26, lightA: 0.22 }) });   // figures redrawn by rich.js (owner trial, Dec 22 2026); off unless LOOK=rich
const LK = LOOKS[LOOK_NAME] || null;
let NOW_T = 0;   // current time (s), set by main.js before painting a shot (figures use it for idle life)
let NOW_SHOT = -1;   // current shot index, set by main.js (pose springs keep their state per shot, so a cut still cuts)
let NOW_SH = null, NOW_U = 0, SCENE_KIND = '', FIG_SPEED = 0;   // shot + time in shot, the set being drawn (tagged), fastest limb this frame

// ---------- one shared breeze (LOOK.wind): gusts 0..1 and a slowly wandering sideways drift (px), used by cloth, mist, particles ----------
const WIND = t => 0.55 + 0.45 * noise1(t * 0.22 + 2.1), WINDX = t => 90 * noise1(t * 0.09 + 5.3) + 30 * t * 0.0;
// ---------- sets tagged by type (LOOK.scene): wraps every build*() so its layers know what place they are ----------
const SCENE_FX = { Battlefield: 'embers', Forest: 'fireflies', WideRiver: 'fireflies', SnowRange: 'snow', Dawn: 'petals', Hermitage: 'petals',
  LakeHermitage: 'petals', Shore: 'petals', Palace: 'dust', Court: 'dust', Doorway: 'dust' };
const FIRE_SCENES = { Palace: 1, Court: 1, Doorway: 1, Battlefield: 1 };
function tagSets() {
  if (!LK || !LK.scene || tagSets.done) return; tagSets.done = 1;
  for (const n of Object.keys(window)) { if (!/^build[A-Z]/.test(n) || typeof window[n] !== 'function') continue;
    const orig = window[n], kind = n.slice(5);
    window[n] = function () { const r = orig.apply(this, arguments);
      if (r && typeof r === 'object') { if (!r.kind) r.kind = kind; const tag = L => { if (L && L.c && typeof L.depth === 'number' && !L.kind) L.kind = r.kind; };
        Object.values(r).forEach(v => Array.isArray(v) ? v.forEach(tag) : tag(v)); }
      return r; }; }
}

// ---------- pose springs (LOOK.spring): a figure's pose follows the shot's pose through a slightly underdamped spring, so a
// pose change (raise the bow, turn, bow down) eases in with follow-through instead of moving stiffly. State per shot + figure
// (n-th drawing of the same character in a frame); a jump in time (new chunk, transition frame) just snaps to the pose.
const _talk = new Map();   // per figure: how much it is talking (0..1), eased over ~0.3 s so gestures start and stop softly
function talkLevel(id, on) { const st = _talk.get(id) || { t: NOW_T, v: 0, last: -9 }, dt = NOW_T - st.t;
  if (on) st.last = NOW_T; const want = NOW_T - st.last < 0.4 ? 1 : 0;   // stays 'talking' through the gaps of a mouth loop
  if (dt < 0 || dt > 0.15) { st.v = want; } else if (dt > 0) st.v += (want - st.v) * (1 - Math.exp(-dt / 0.3));
  st.t = NOW_T; _talk.set(id, st); return st.v; }
const _speakers = new Map();   // who is talking right now (per shot): figure id → { x, t, shot }
const SPR_N = ['lean', 'head', 'brow', 'smile', 'bowAng', 'sit', 'elN', 'elF', 'dy', 'pleat'], SPR_A = ['aN', 'aF', 'lN', 'lF', 'gaze'];
const _spr = new Map(), _sprCount = new Map(); let _sprT = -1, FIG_KEY = '';
// one key per figure drawing: shot | character | n-th drawing of that character in this frame (drawFigure sets FIG_KEY)
function figKey(ch) { if (NOW_T !== _sprT) { _sprT = NOW_T; _sprCount.clear(); } if (!_lifeSeed.has(ch)) _lifeSeed.set(ch, ++_lifeN * 7.31);
  const c = _sprCount.get(ch) || 0; _sprCount.set(ch, c + 1); return NOW_SHOT + '|' + _lifeSeed.get(ch) + '|' + c; }
function _sprVals(p) { const v = []; for (const k of SPR_N) v.push(+p[k] || 0); for (const k of SPR_A) { const a = p[k] || [0, 0]; v.push(+a[0] || 0, +a[1] || 0); } return v; }
function _sprPose(p, x) { const q = Object.assign({}, p); let j = 0; for (const k of SPR_N) { if (typeof p[k] === 'number') q[k] = x[j]; j++; }
  for (const k of SPR_A) { if (Array.isArray(p[k])) q[k] = [x[j], x[j + 1]]; j += 2; } return q; }
function springPose(ch, p) {
  if (!LK || !LK.spring || p.still) return p;
  const key = FIG_KEY || figKey(ch), tgt = _sprVals(p); let st = _spr.get(key);
  if (!st || NOW_T < st.t || NOW_T - st.t > 0.15) { _spr.set(key, { t: NOW_T, x: tgt.slice(), v: tgt.map(() => 0) }); return p; }
  if (NOW_T > st.t) {
    const w = LK.spring.w, z = LK.spring.z, N = 4, h = (NOW_T - st.t) / N;
    for (let i = 0; i < tgt.length; i++) for (let k = 0; k < N; k++) { const a = w * w * (tgt[i] - st.x[i]) - 2 * z * w * st.v[i]; st.v[i] += a * h; st.x[i] += st.v[i] * h; }
    st.t = NOW_T; for (let i = SPR_N.length; i < SPR_N.length + 8; i++) FIG_SPEED = Math.max(FIG_SPEED, Math.abs(st.v[i]));   // arms + legs
  }
  return _sprPose(p, st.x);
}

// ---------- figure life: breathing sway, weight shift, head + gaze drift, auto blinks, cloth/tail sway ----------
const _lifeSeed = new WeakMap(); let _lifeN = 0;
function lifePose(ch, p, pl) {
  if (!LK || p.still) return p;
  if (!_lifeSeed.has(ch)) _lifeSeed.set(ch, ++_lifeN * 7.31);
  const s = _lifeSeed.get(ch), t = NOW_T, q = Object.assign({}, p), A = LK.life || 1;   // A: how much life (smooth = 1.8)
  const breath = Math.sin(t * TAU / 3.6 + s), sway = noise1(t * 0.32 + s * 3);
  q.lean = p.lean + A * (0.014 * sway + 0.004 * breath);
  q.head = p.head + A * (0.035 * noise1(t * 0.45 + s * 5) + 0.01 * breath);
  // gaze: a new target every 1.7 s, reached with a quick eased glance (0.25 s) instead of a jump
  const gt = t / 1.7 + s, gz = Math.floor(gt), gk = sm(clamp((gt - gz) * 1.7 / 0.25));
  const gj = i => [hash(i * 3.1 + s) - 0.5, hash(i * 5.7 + s) - 0.5], g0 = gj(gz - 1), g1 = gj(gz);
  q.gaze = [p.gaze[0] + lerp(g0[0], g1[0], gk) * 0.22 * Math.min(A, 1.3), p.gaze[1] + lerp(g0[1], g1[1], gk) * 0.14 * Math.min(A, 1.3)];
  if (p.handN === 'relaxed') q.aN = [p.aN[0] + A * 0.006 * noise1(t * 0.6 + s), p.aN[1] - A * 0.005 * breath];
  if (p.handF === 'relaxed') q.aF = [p.aF[0] + A * 0.006 * noise1(t * 0.55 + s + 9), p.aF[1] - A * 0.005 * breath];
  q.pleat = p.pleat + A * 0.012 * Math.sin(t * 1.6 + s);
  if (typeof p.tail === 'number') q.tail = p.tail + A * 0.25 * Math.sin(t * 1.3 + s);
  if (LK.wind) { const w = WIND(t); q.pleat += A * 0.018 * (w - 0.5) + 0.01 * w * Math.sin(t * 4.1 + s); if (typeof p.tail === 'number') q.tail += 0.2 * (w - 0.5); }
  const speaking = (p.mouth || 0) > 0.03 || !!p.speak;
  if (LK.talk) {   // talking: while the mouth moves, small nods on the words, brows lift, the open hand beats with the speech
    const tk = talkLevel(s, speaking), b = Math.sin(t * 6.3 + s) * 0.5 + 0.5, nod = Math.sin(t * 3.1 + s);
    if (LK.lipsync && tk > 0.02 && NOW_SH && typeof mouthEnv === 'function') {   // lip-sync: the mouth follows the voice's loudness
      const e = mouthEnv(NOW_SH, NOW_U), held = (p.mouth || 0) > 0.35 ? p.mouth * 0.7 : 0;   // a held open mouth (a roar) stays open
      q.mouth = lerp(p.mouth || 0, Math.max(held, 0.03 + 0.85 * e), tk);
      if (typeof mouthVis === 'function') { const v = mouthVis(NOW_SH, NOW_U); q.rnd = lerp(p.rnd || 0, v[0], tk); q.wid = lerp(p.wid || 0, v[1], tk); }   // round 'o/oo', wide 'ee'
    }
    if (pl && tk > 0.3) _speakers.set(s, { x: pl.x, t: NOW_T, shot: NOW_SHOT });
    if (tk > 0.01) { q.head += LK.talk * tk * (0.045 * nod + 0.02 * b); q.brow = (q.brow || 0) + LK.talk * tk * 0.18 * b; q.lean += LK.talk * tk * 0.012 * nod;
      for (const [h, a] of [['handN', 'aN'], ['handF', 'aF']]) if (p[h] === 'palm' || p[h] === 'relaxed' || p[h] === 'bless') q[a] = [q[a][0] + LK.talk * tk * 0.03 * b, q[a][1] - LK.talk * tk * 0.025 * b]; }
  }
  if (LK.listen && pl && !speaking) {   // listeners: look toward whoever is talking in this shot, with a small nod now and then
    let sp = null; for (const [k, v] of _speakers) if (k !== s && v.shot === NOW_SHOT && NOW_T - v.t < 0.12 && NOW_T >= v.t) sp = v;
    const ls = talkLevel('L' + s, !!sp);
    if (ls > 0.02) { const fs = pl.face < 0 ? -1 : 1, gx = sp ? 0.6 * Math.sign((sp.x - pl.x) * fs || 1) : q.gaze[0];
      q.gaze = [lerp(q.gaze[0], gx, 0.75 * ls), q.gaze[1]]; q.head += 0.035 * ls * Math.pow(Math.max(0, Math.sin(t * TAU / 2.7 + s)), 6); q.smile = (q.smile || 0) + 0.06 * ls; }
  }
  if (LK.emote && NOW_SH) {   // faces follow the line: the current sentence's tag (stern / joy / sad / devout...), full on a speaker, half on the rest
    const o = emoOffsets(NOW_SH, NOW_U), k = speaking ? 1 : 0.5, eyeFree = Math.abs(p.eye - 1) < 0.06;
    q.brow = (q.brow || 0) + k * o.brow; q.smile = (q.smile || 0) + k * o.smile; q.browUp = (p.browUp || 0) + k * o.browUp; q.head += k * o.head;
    if (eyeFree) q.eye = p.eye + k * o.eye; if (!speaking && o.mouth) q.mouth = Math.max(q.mouth || 0, k * o.mouth);
  }
  if (LK.autoAct && NOW_SH && !p.acted && !p._gait && !p.sit) {   // auto-acting: a beat on every new sentence (nod + the near hand lifts with the word)
    const n = Math.max(1, (NOW_SH.units || []).length), st = NOW_SH.en ? sentenceStarts(NOW_SH, n) : [];
    let b = 0; for (const x of st) { const d = NOW_U - x; if (d >= 0 && d < 1.2) b = Math.max(b, Math.sin(Math.PI * clamp(d / 1.1)) * (d < 0.15 ? d / 0.15 : 1)); }
    if (b > 0.01) { const g = speaking ? 1 : 0.35; q.head += g * 0.05 * b * Math.sin(NOW_U * 7 + s); q.lean += g * 0.012 * b;
      if (speaking && (p.handN === 'relaxed' || p.handN === 'palm')) q.aN = [q.aN[0] + 0.07 * b, q.aN[1] - 0.13 * b];
      if (!speaking) q.gaze = [q.gaze[0], q.gaze[1] - 0.15 * b]; }
  }
  if (LK.secondary && pl) q.swing = swingOf(pl, s);   // trailing cloth, garland + earrings lag behind moves and drift in the breeze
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

// ---------- focus pulls (LOOK.dof): how soft a set layer is (0 sharp .. 1 fully the blurred copy) ----------
function dofAmount(depth, cam) {
  if (LK && LK.hifi && LK.hifi.fgSoft && depth > 1) return LK.hifi.fgSoft;   // hifi: the near foreground (grass, leaves) sits a little out of focus, so the eye goes to the people
  if (!LK || !LK.dof || depth >= 0.6) return 0;
  const far = clamp((0.6 - depth) / 0.5), close = clamp((((cam && cam.z) || 1) - 1.02) / 0.16), rev = NOW_SH && NOW_SH.reveal ? sm(clamp(NOW_U / 1.2)) : 0;
  return clamp(far * (LK.dof.base + LK.dof.close * close + LK.dof.reveal * rev), 0, 0.92);
}
const _blurC = new WeakMap();
function blurredLayer(L) { let b = _blurC.get(L); if (!b) { b = mk(L.c.width, L.c.height); const x = b.getContext('2d'); x.filter = 'blur(9px)'; x.drawImage(VX('haze') ? hazedLayer(L) : L.c, 0, 0); x.filter = 'none'; _blurC.set(L, b); } return b; }
// ---------- glints (LOOK.glint): a small star twinkles on a crown / gold band now and then ----------
function glint(ctx, x, y, r, a) {
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, r * 1.6, '#fff0c0', 0.35 * a);
  ctx.fillStyle = rgba('#fffbe8', a); for (const [w, h] of [[r * 0.13, r], [r, r * 0.13]]) { ctx.beginPath(); ctx.ellipse(x, y, w, h, 0, 0, TAU); ctx.fill(); }
  ctx.restore();
}

// ---------- camera: a look scales the shot's camera; reels without one get a slow eased drift ----------
function lookCam(cam, sh, u, i) {
  if (!LK) return cam;
  if (!cam) { const d = sh.dur || 4, k = sm(clamp(u / d)), side = i % 2 ? 1 : -1; cam = { z: 1 + 0.045 * k, dx: side * 14 * (k - 0.5), dy: -6 * k }; }
  const a = LK.camAmp, F = LK.float || 0, t = NOW_T;   // float: a slow handheld drift (px), on top of the shot's own camera
  return { z: 1 + ((cam.z || 1) - 1) * a + (F ? 0.004 : 0), dx: (cam.dx || 0) * a + F * noise1(t * 0.23 + 1.3), dy: (cam.dy || 0) * a + F * 0.7 * noise1(t * 0.19 + 7.1),
           rot: (cam.rot || 0) * a + (F ? 0.0012 * noise1(t * 0.17 + 3.7) : 0) };
}

// ---------- finish ----------
const LBUF = {};
function lbuf(name, w = FW, h = FH) { if (!LBUF[name]) LBUF[name] = mk(w, h); return LBUF[name]; }
function lookTextures() {
  tagSets();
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
  if (!LK || LK.classic) return false;   // classic finish (main.js); a 'classic' look changes only motion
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
  const fx = LK.scene ? (SCENE_FX[SCENE_KIND] || 'dust') : 'dust', wx = LK.wind ? WINDX(t) : 0, wg = LK.wind ? WIND(t) : 0.5;
  if (LK.lift) { fctx.globalCompositeOperation = 'screen'; fctx.globalAlpha = LK.lift.a; fctx.fillStyle = LK.lift.col; fctx.fillRect(0, 0, FW, FH); }
  if (LK.warm) { fctx.globalCompositeOperation = 'soft-light'; fctx.globalAlpha = LK.warm.a * 3; fctx.fillStyle = LK.warm.col; fctx.fillRect(0, 0, FW, FH); }
  if (LK.grade) {   // teal shadows, amber highlights
    fctx.globalCompositeOperation = 'soft-light'; fctx.globalAlpha = LK.grade.shA * 2; fctx.fillStyle = LK.grade.sh; fctx.fillRect(0, 0, FW, FH);
    const g = fctx.createLinearGradient(0, 0, 0, FH); g.addColorStop(0, rgba(LK.grade.hi, 1)); g.addColorStop(0.6, rgba(LK.grade.hi, 0.2)); g.addColorStop(1, rgba(LK.grade.hi, 0));
    fctx.globalCompositeOperation = 'overlay'; fctx.globalAlpha = LK.grade.hiA * 2; fctx.fillStyle = g; fctx.fillRect(0, 0, FW, FH);
  }
  if (LK.vfx && LK.vfx.keepFig) figClean(fctx);   // v7: the characters' true colour, before any glow / shafts / glare
  if (typeof hfSetGrade === 'function') hfSetGrade(fctx);   // hi-fi: the set softer/warmer + the reel's palette; figRestore brings the characters' own colour back
  if (LK.bloom) {   // glow of the bright parts: a small, blurred, contrasty copy screened back
    const b = lbuf('bloom', FW / 6 | 0, FH / 6 | 0), bx = b.getContext('2d'); bx.setTransform(1, 0, 0, 1, 0, 0); bx.globalAlpha = 1; bx.globalCompositeOperation = 'source-over';
    bx.filter = 'brightness(0.7) contrast(2.8) saturate(1.3) blur(5px)'; bx.drawImage(fctx.canvas, 0, 0, b.width, b.height); bx.filter = 'none';
    fctx.globalCompositeOperation = 'screen'; fctx.globalAlpha = LK.bloom; fctx.imageSmoothingQuality = 'high'; fctx.drawImage(b, 0, 0, FW, FH);
  }
  if (LK.haze) { const g = fctx.createLinearGradient(0, FH * 0.45, 0, FH); g.addColorStop(0, 'rgba(255,236,200,0)'); g.addColorStop(1, rgba('#ffe2b0', LK.haze)); fctx.globalCompositeOperation = 'screen'; fctx.globalAlpha = 1; fctx.fillStyle = g; fctx.fillRect(0, 0, FW, FH); }
  if (LK.light) {   // a soft warm light leak from a top corner, breathing slowly
    const from = LK.mood && LIGHT_DIR ? Math.sign(LIGHT_DIR) : LK.light.from;   // v6: the leak comes from the side the figures are rim-lit from
    const fire = LK.flicker && FIRE_SCENES[SCENE_KIND], lx = from < 0 ? -FW * 0.1 : FW * 1.1;
    const a = LK.light.still ? LK.light.a : fire ? LK.light.a * 1.6 * (0.75 + 0.25 * (0.5 + 0.5 * noise1(t * 7 + 1)) + 0.1 * Math.sin(t * 13)) : LK.light.a * (0.85 + 0.15 * Math.sin(t * 0.7));
    const g = fctx.createRadialGradient(lx, -FH * 0.05, 0, lx, -FH * 0.05, FH * 0.75); g.addColorStop(0, rgba(LK.light.col, a)); g.addColorStop(1, rgba(LK.light.col, 0));
    fctx.globalCompositeOperation = 'screen'; fctx.globalAlpha = 1; fctx.fillStyle = g; fctx.fillRect(0, 0, FW, FH);
  }
  if (LK.mood && sh) {   // mood grade: cooler for sorrow, warmer for devotion and joy, a little red for anger; warmer on a reveal
    const m = emoOffsets(sh, u).mood; if (m && m.a > 0.003) { fctx.globalCompositeOperation = 'soft-light'; fctx.globalAlpha = 1; fctx.fillStyle = rgba(m.col, m.a); fctx.fillRect(0, 0, FW, FH); }
  }
  const divA = LK.divine ? Math.max(sh && sh.reveal ? 0.7 * ease(u, 0.2, 1.4) : 0, (POST_NOW && POST_NOW.divine) || 0) : 0;
  if (LK.rays || divA > 0.02) {    // volumetric shafts from above, slowly turning (v6: god rays on reveals / divine moments)
    const RY = LK.rays || { col: '#ffe2a8', a: 0.13 * divA }, side = LIGHT_DIR ? Math.sign(LIGHT_DIR) : -1;
    fctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < 6; i++) { const h1 = hash(i * 9.1 + 2), x0 = LK.rays ? FW * (0.05 + 0.9 * h1) - cx * 0.4 : FW * (side < 0 ? 0.02 + 0.5 * h1 : 0.48 + 0.5 * h1) - cx * 0.4, sw = 60 + 120 * hash(i * 3.3), ang = (LK.rays ? 0.28 : -0.28 * side) + 0.06 * Math.sin(t * 0.15 + i), a = RY.a * (0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 0.4 + i * 2)));
      fctx.save(); fctx.translate(x0, -40); fctx.rotate(ang); const g = fctx.createLinearGradient(0, 0, 0, FH * 1.2); g.addColorStop(0, rgba(RY.col, a)); g.addColorStop(1, rgba(RY.col, 0));
      const gx = fctx.createLinearGradient(-sw, 0, sw, 0); fctx.fillStyle = g; fctx.globalAlpha = 1; fctx.beginPath(); fctx.moveTo(-sw * 0.3, 0); fctx.lineTo(sw * 0.3, 0); fctx.lineTo(sw, FH * 1.2); fctx.lineTo(-sw, FH * 1.2); fctx.closePath(); fctx.filter = 'blur(18px)'; fctx.fill(); fctx.filter = 'none'; fctx.restore(); }
  }
  if (LK.vfx) { fctx.restore(); vfxLight(fctx, t, sh, u, divA); if (LK.vfx.keepFig) figRestore(fctx, LK.vfx.keepFig); fctx.save(); fctx.setTransform(1, 0, 0, 1, 0, 0); }   // v7: light shafts + sun glare
  fctx.globalCompositeOperation = 'source-over'; fctx.globalAlpha = 1;
  if (LK.mist) {    // low mist: two soft bands drifting across the lower third, at different speeds (near band faster, with parallax)
    for (let j = 0; j < 2; j++) { const y = FH * (0.68 + 0.1 * j) + 30 * Math.sin(t * 0.2 + j * 2), sp = j ? 26 : 12, par = j ? 1.4 : 0.6;
      for (let i = 0; i < 5; i++) { const x = ((i * 420 + t * sp + wx * par - cx * par) % (FW + 840) + FW + 840) % (FW + 840) - 420, h1 = hash(i * 5.1 + j * 13);
        fctx.save(); fctx.translate(x, y + 40 * (h1 - 0.5)); fctx.scale(1, 0.28); glow(fctx, 0, 0, 340 + 120 * h1, LK.mist.col, LK.mist.a * (0.6 + 0.4 * Math.sin(t * 0.3 + i + j))); fctx.restore(); } }
  }
  if (LK.scene && fx === 'embers') {   // battlefield: embers rising and flickering, blown by the breeze
    for (let i = 0; i < 30; i++) { const h1 = hash(i * 3.3 + 2), h2 = hash(i * 9.7 + 1), sp = 60 + 90 * h1, y = FH - ((h2 * FH * 1.3 + t * sp) % (FH * 1.3)), x = (h1 * FW + wx * 1.5 * (1 - y / FH) + noise1(t * 0.8 + i) * 40 - cx * 0.8 + FW * 3) % FW;
      const a = 0.75 * (0.5 + 0.5 * Math.sin(t * 9 + i * 2)) * clamp(y / FH * 1.4); glow(fctx, x, y, 14, '#ff8a2a', a * 0.4); dab(fctx, x, y, 2.6, 2.6, 0, '#ffd27a', a); }
  } else if (LK.scene && fx === 'fireflies') {   // forest / night river: fireflies wandering and pulsing, low in the frame
    for (let i = 0; i < 18; i++) { const h1 = hash(i * 5.1 + 3), h2 = hash(i * 2.3 + 8), x = (h1 * FW + noise1(t * 0.25 + i * 3) * 120 + wx * 0.5 - cx * 0.7 + FW * 3) % FW, y = FH * (0.45 + 0.45 * h2) + noise1(t * 0.3 + i * 7) * 80;
      const a = Math.pow(0.5 + 0.5 * Math.sin(t * (1.4 + h2) + i * 4), 3); glow(fctx, x, y, 26, '#d8ff8a', a * 0.45); dab(fctx, x, y, 3, 3, 0, '#f4ffc8', a * 0.9); }
  } else if (LK.scene && fx === 'snow') {   // mountains: soft snow, drifting with the wind
    for (let i = 0; i < 40; i++) { const h1 = hash(i * 7.1 + 4), h2 = hash(i * 1.9 + 6), sp = 40 + 50 * h2, y = (h2 * FH + t * sp) % FH, x = (h1 * FW + wx * (0.6 + h2) + Math.sin(t + i) * 20 - cx * 0.6 + FW * 3) % FW;
      dab(fctx, x, y, 2.5 + 2.5 * h2, 2.5 + 2.5 * h2, 0, '#ffffff', 0.55 + 0.3 * h1); }
  } else if (LK.scene && fx === 'petals') {   // dawn / hermitage / shore: a few petals on the breeze, plus the dust below
    for (let i = 0; i < 7; i++) { const h1 = hash(i * 4.3 + 11), h2 = hash(i * 7.9 + 5), sp = (30 + 40 * h1) * (0.6 + wg), ph = t * sp + h2 * 3000;
      const x = (ph * 0.9 + h1 * FW + wx - cx + FW * 3) % (FW + 200) - 100, y = (h2 * FH * 0.8 + Math.sin(t * 0.9 + i) * 70 + ph * 0.3) % FH, rr = t * (1 + h1) + i;
      dab(fctx, x, y, 8 + 4 * h2, 3.5 + 2 * Math.abs(Math.sin(rr * 1.7)), rr, i % 3 ? '#ffc8a8' : '#fff0e0', 0.6); }
  }
  if (LK.live && BIRD_SETS[SCENE_KIND]) birds(fctx, t, cx);   // v6: a small flock crossing the sky now and then
  if (LK.hookMotion && NOW_SHOT === 0 && u < 1.3) {   // v6: the first second moves: a soft light sweep across the hook
    const k = clamp(u / 1.1), x0 = lerp(-FW * 0.6, FW * 1.4, sm(k)), g = fctx.createLinearGradient(x0 - 220, 0, x0 + 220, 0);
    g.addColorStop(0, 'rgba(255,240,200,0)'); g.addColorStop(0.5, rgba('#fff0c8', 0.16 * Math.sin(Math.PI * k))); g.addColorStop(1, 'rgba(255,240,200,0)');
    fctx.save(); fctx.globalCompositeOperation = 'screen'; fctx.translate(FW / 2, FH / 2); fctx.rotate(-0.35); fctx.translate(-FW / 2, -FH / 2); fctx.fillStyle = g; fctx.fillRect(-FW, -FH, FW * 3, FH * 3); fctx.restore();
  }
  if (LK.motes) {   // dust in the light: tiny warm specks, drifting up
    const m = LK.motes; for (let i = 0; i < m.n; i++) { const h1 = hash(i * 3.7 + 1), h2 = hash(i * 8.1 + 4), sp = 14 + 22 * hash(i * 5.3);
      const x = (h1 * FW + noise1(t * 0.3 + i) * 50 + wx * 0.4 - cx * 0.6 + FW * 3) % FW, y = FH - ((h2 * FH + t * sp) % FH), a = m.a * (0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 1.3 + i))) * clamp(1 - y / FH * 0.3);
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
  if (LK.vfx) { fctx.globalCompositeOperation = 'source-over'; fctx.globalAlpha = 1; vfxNear(fctx, t, cx, sh, u); }   // v7: falling leaves, occluders, rain / storm
  if (LK.brush) { fctx.globalCompositeOperation = 'overlay'; fctx.globalAlpha = LK.brush; fctx.drawImage(TEX.brush[k], 0, 0); }
  if (LK.grain) { fctx.globalCompositeOperation = 'soft-light'; fctx.globalAlpha = LK.grain; fctx.drawImage(TEX.grain, -(k * 37 % 40), -(k * 53 % 40), FW + 40, FH + 40); }
  if (LK.halftone) { fctx.globalCompositeOperation = 'multiply'; fctx.globalAlpha = LK.halftone; fctx.drawImage(LBUF.half, 0, 0); }
  if (LK.vig) { fctx.globalCompositeOperation = 'source-over'; fctx.globalAlpha = LK.vig; fctx.drawImage(TEX.vig, 0, 0); } fctx.globalAlpha = 1;
  if (LK.border) fctx.drawImage(LBUF.border, 0, 0);
  fctx.restore();
}

// ---------- transitions between shots (the first TRANS_D s of a shot blend in from the last frame of the one before) ----------
const TRANS_D = 0.5;
function lookCutType(TL, i) {
  const sh = TL.shots[i]; if (sh.in) return sh.in; if (!LK) return null;
  if (LK.smartCuts) {   // the cut fits the beat: warm glow into a reveal, a quick whip into action, a soft dissolve for the rest
    if (sh.cta) return 'dissolve'; if (sh.reveal) return LK.clean ? 'dissolve' : 'glow';
    if (/\b(roar\w*|war|battle|fight\w*|strike|struck|arrows?|attack\w*|kill\w*|slay|slew|charge\w*|chase\w*)\b/i.test(sh.en || '')) return LK.clean ? 'dissolve' : 'whip';   // clean: plain cross-fades only (the whip read as a blurry glitch, M07 21 s, Dec 13)
    return 'dissolve';
  }
  return LK.cuts[(i - 1) % LK.cuts.length];
}
// from = finished last frame of the previous shot, to = this shot's frame (already in fctx); k: 0 → 1 over TRANS_D
function lookTransition(fctx, from, type, k, i) {
  const c = fctx; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); const e = sm(k), side = i % 2 ? 1 : -1;
  if (type === 'whip') {   // whip pan: both frames slide with motion blur, the new one arriving from the side
    const to = lbuf('to'); to.getContext('2d').drawImage(fctx.canvas, 0, 0); const s = easeIn(clamp(k * 1.6)) * (k < 0.62 ? 1 : 1), off = e * FW * side;
    c.fillStyle = '#000'; c.fillRect(0, 0, FW, FH); const bl = Math.round(28 * Math.sin(Math.PI * k));
    c.filter = `blur(${bl}px)`; c.drawImage(from, -off, 0); c.drawImage(to, FW * side - off, 0); c.filter = 'none'; void s;
  } else if (type === 'match') {   // v6 match cut (same place): the old frame pushes in and fades while the new one settles from a slight push, about the main face
    const to = lbuf('to'); to.getContext('2d').drawImage(fctx.canvas, 0, 0); const [px, py] = MATCH_PT || [FW / 2, FH * 0.45];
    const zt = 1.12 - 0.12 * e, zf = 1 + 0.2 * e; c.fillStyle = '#05060f'; c.fillRect(0, 0, FW, FH);
    c.save(); c.translate(px, py); c.scale(zt, zt); c.translate(-px, -py); c.drawImage(to, 0, 0); c.restore();
    c.save(); c.globalAlpha = 1 - e; c.translate(px, py); c.scale(zf, zf); c.translate(-px, -py); c.filter = `blur(${Math.round(6 * e)}px)`; c.drawImage(from, 0, 0); c.filter = 'none'; c.restore();
  } else if (type === 'paint') {   // v7 watercolour bleed (a change of place)
    paintBleed(c, from, k, i);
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

// =====================================================================================================================
// v6 (owner, Dec 6 2026: "do all 14"): everything below is used only when the look turns it on (LOOKS.smooth); LOOK=classic is untouched.
// =====================================================================================================================
let RENDER_T = -1;               // the frame being rendered (main.js); events fire only while painting THIS frame (not a transition's old shot)
const EV = [];                   // sound + QA events of this render: render.js writes them next to the chunk (<out>.events.json)
let FRAME_FIGS = [], LIGHT_DIR = 0, POST_NOW = null, MATCH_PT = null;   // figures drawn this frame (scene px), rim-light side, the shot's post
function ev(type, o) { if (!LK || !LK.sfx || NOW_T !== RENDER_T || (typeof window !== 'undefined' && window.OVERLAY)) return; EV.push(Object.assign({ t: +NOW_T.toFixed(3), type }, o || {})); }
// a shot asks for a sound at u = at (fires on exactly one frame): sfxAt(st[1], 'roar', { g: 1 })
function sfxAt(at, type, o) { if (NOW_U >= at && NOW_U - at < 1 / FPS - 1e-6) ev(type, o); }

// ---------- faces + grade follow the line (LOOK.emote / LOOK.mood): the narration tag of the sentence being spoken ----------
const EMO_TAG = { intense: 'stern', serious: 'stern', dramatically: 'stern', confident: 'proud', excited: 'joy', curious: 'curious', warmly: 'warm',
  reverently: 'devout', 'with deep devotion': 'devout', solemnly: 'devout', chanting: 'devout', sad: 'sad', sorrowfully: 'sad', sadly: 'sad', angry: 'angry',
  angrily: 'angry', shocked: 'surprise', surprised: 'surprise', storytelling: 'calm', engaged: 'calm' };
const EMO = { calm: {}, stern: { brow: -0.3, smile: -0.18, eye: -0.05 }, angry: { brow: -0.55, smile: -0.35, eye: 0.05 }, proud: { smile: 0.15, head: -0.035, browUp: 0.1 },
  joy: { smile: 0.32, browUp: 0.35, eye: -0.04 }, curious: { browUp: 0.55, head: 0.035, smile: 0.06 }, warm: { smile: 0.26, eye: -0.08 }, devout: { smile: 0.2, eye: -0.22, head: 0.05 },
  sad: { brow: 0.55, smile: -0.35, eye: -0.14, head: 0.06 }, surprise: { browUp: 0.8, eye: 0.18, mouth: 0.16 } };
const MOOD = { stern: ['#8a3a2a', 0.06], angry: ['#9a1e1e', 0.1], joy: ['#ffc870', 0.08], warm: ['#ffc070', 0.08], devout: ['#ffd890', 0.1], sad: ['#3a5a9a', 0.12],
  surprise: ['#fff4e0', 0.05], proud: ['#ffb050', 0.06], curious: ['#c0d8ff', 0.04] };
function unitEmo(txt) { const tags = (String(txt).match(/\[([^\]]+)\]/g) || []).map(x => x.slice(1, -1).toLowerCase()); for (const g of tags) if (EMO_TAG[g]) return EMO_TAG[g]; return 'calm'; }
function emoOffsets(sh, u) {
  if (!sh._emo) sh._emo = (sh.units || [sh.en || '']).map(unitEmo);
  const E0 = sh._emo, n = Math.max(1, E0.length), st = sh.en && n > 1 ? sentenceStarts(sh, n) : [0]; let j = 0; for (let i = 0; i < st.length; i++) if (u >= st[i]) j = i;
  const w = j > 0 ? sm(clamp((u - st[j]) / 0.5)) : sm(clamp(u / 0.4)), A = j > 0 ? E0[j - 1] : 'calm', B = E0[j] || 'calm', a = EMO[A] || {}, b = EMO[B] || {};
  const o = {}; for (const k of ['brow', 'smile', 'eye', 'head', 'browUp', 'mouth']) o[k] = lerp(a[k] || 0, b[k] || 0, w);
  const ma = MOOD[A] || ['#ffffff', 0], mb = MOOD[B] || ['#ffffff', 0], rv = sh.reveal ? 0.05 * ease(u, 0.3, 1.5) : 0;
  o.mood = { col: w < 0.5 ? (ma[1] ? ma[0] : mb[0]) : (mb[1] ? mb[0] : ma[0]), a: lerp(ma[1], mb[1], w) + rv };
  if (!o.mood.a) o.mood.col = '#ffc070';
  return o;
}

// ---------- secondary motion (LOOK.secondary): a lagging swing per figure from its sideways speed + the breeze ----------
const _mot = new Map();
function swingOf(pl, s) {
  const key = FIG_KEY || ('s' + s), st = _mot.get(key), wind = 0.35 * (WIND(NOW_T) - 0.5) + 0.12 * Math.sin(NOW_T * 2.3 + s);
  if (!st || NOW_T < st.t || NOW_T - st.t > 0.15) { _mot.set(key, { t: NOW_T, x: pl.x, v: 0, sw: wind, w: 0 }); return wind; }
  const dt = NOW_T - st.t; if (dt <= 0) return st.sw;
  const vx = (pl.x - st.x) / dt / Math.max(pl.s, 1), tgt = clamp(-vx * 1.4, -1, 1) * (pl.face < 0 ? -1 : 1) + wind;
  const w = 9, z = 0.45; for (let k = 0; k < 3; k++) { const h = dt / 3, a = w * w * (tgt - st.sw) - 2 * z * w * st.w; st.w += a * h; st.sw += st.w * h; }
  st.t = NOW_T; st.x = pl.x; return st.sw;
}

// ---------- a walk with weight (LOOK.gait): the hips dip on each step and rise between, the body leans in, arms swing fuller ----------
function gaitPose(q, ph, kind) {
  if (!LK || !LK.gait) return q; const s = Math.sin(ph), c = Math.cos(ph);
  if (kind === 'walk') { q.dy = (q.dy || 0) + 0.016 * (Math.abs(s) - 0.5); q.lean += 0.03 + 0.012 * Math.abs(s); q.head -= 0.025 * Math.abs(s);
    q.aN = [q.aN[0] - 0.05 * s, q.aN[1] - 0.05 * Math.max(0, -s)]; q.aF = [q.aF[0] + 0.05 * s, q.aF[1] - 0.05 * Math.max(0, s)]; }
  else { q.dy = (q.dy || 0) + 0.02 - 0.04 * Math.abs(c); q.head -= 0.04; }
  q._gait = kind; return q;
}

// ---------- finger poses (LOOK.hands): relaxed / fist / hold / palm / point, with fingers and a thumb ----------
function drawHandFine(x, h, el, type, col, colSh) {
  const a = Math.atan2(h[1] - el[1], h[0] - el[0]); x.save(); x.translate(h[0], h[1]); x.rotate(a);
  const fw = 0.0075;
  if (type === 'palm') {   // open hand raised: fingers up, slightly fanned, thumb out
    x.rotate(-a - 0.15); blob(x, [[-0.024, 0.014], [-0.026, -0.03], [0.026, -0.03], [0.024, 0.014], [0, 0.024]], col);
    for (let i = 0; i < 4; i++) { const fx = -0.018 + i * 0.012, len = [0.036, 0.044, 0.042, 0.032][i]; limb(x, [fx, -0.026], [fx + (i - 1.5) * 0.004, -0.026 - len], fw, fw * 0.8, col); }
    limb(x, [0.02, -0.004], [0.042, -0.026], fw * 1.1, fw * 0.85, col); stroke(x, -0.012, -0.02, 0.012, -0.02, 0.003, colSh, 0.5);
  } else if (type === 'fist' || type === 'hold') {
    dab(x, 0.014, 0, 0.027, 0.024, 0, col); for (let i = 0; i < 3; i++) dab(x, 0.036, -0.013 + i * 0.012, 0.008, 0.006, 0, colSh, 0.45);
    stroke(x, 0.004, -0.018, 0.03, -0.008, 0.007, mix(col, colSh, 0.35), 0.9);
  } else if (type === 'point') {
    dab(x, 0.012, 0, 0.024, 0.021, 0, col); limb(x, [0.026, -0.008], [0.095, -0.014], fw * 1.2, fw, col); stroke(x, 0.002, -0.016, 0.026, -0.006, 0.006, mix(col, colSh, 0.35), 0.9);
    dab(x, 0.03, 0.008, 0.01, 0.009, 0, colSh, 0.4);
  } else if (type === 'none') {
  } else {   // relaxed: a soft half-curled hand
    blob(x, [[-0.01, -0.016], [0.03, -0.018], [0.042, -0.006], [0.036, 0.014], [0.0, 0.018], [-0.01, 0.012]], col);
    for (let i = 0; i < 4; i++) { const y0 = -0.011 + i * 0.008; line(x, [[0.036, y0], [0.058, y0 + 0.003], [0.062, y0 + 0.012]], fw * 0.9, col); }
    limb(x, [0.006, -0.015], [0.032, -0.026], fw, fw * 0.8, col); stroke(x, 0.03, -0.01, 0.03, 0.012, 0.003, colSh, 0.45);
  }
  x.restore();
}

// ---------- held props (LOOK.props): a mace (ch.mace: Bhima, Hanuman ji) and a flute in the sash (ch.flute: Lord Krishna) ----------
function drawMace(x, base, dir, len = 0.4) {
  const [dx, dy] = dir, nx = -dy, ny = dx, top = [base[0] + dx * len, base[1] + dy * len], hd = [base[0] + dx * (len + 0.05), base[1] + dy * (len + 0.05)];
  limb(x, [base[0] - dx * 0.05, base[1] - dy * 0.05], top, 0.017, 0.022, '#7a5a24'); stroke(x, base[0], base[1], top[0], top[1], 0.004, '#c8a050', 0.5);
  dab(x, hd[0], hd[1], 0.068, 0.078, Math.atan2(dy, dx) + Math.PI / 2, '#c8962a'); for (let i = -2; i <= 2; i++) stroke(x, hd[0] + nx * i * 0.024 - dx * 0.055, hd[1] + ny * i * 0.024 - dy * 0.055, hd[0] + nx * i * 0.024 + dx * 0.055, hd[1] + ny * i * 0.024 + dy * 0.055, 0.006, '#8a5a14', 0.55);
  dab(x, hd[0] - nx * 0.02 - dx * 0.01, hd[1] - ny * 0.02 - dy * 0.01, 0.022, 0.03, 0, '#f6dc90', 0.75); dab(x, hd[0] + dx * 0.075, hd[1] + dy * 0.075, 0.018, 0.018, 0, '#e6b450');
  for (const k of [0.06, 0.3]) dab(x, base[0] + dx * len * k, base[1] + dy * len * k, 0.022, 0.016, Math.atan2(dy, dx), GOLD);
}
function drawFlute(x, a, b) {
  stroke(x, a[0], a[1], b[0], b[1], 0.016, '#6a3a1a'); stroke(x, a[0], a[1] - 0.004, b[0], b[1] - 0.004, 0.005, '#b8783a', 0.6);
  for (const k of [0.12, 0.88]) dab(x, lerp(a[0], b[0], k), lerp(a[1], b[1], k), 0.011, 0.011, 0, GOLD);
  line(x, [[lerp(a[0], b[0], 0.88), lerp(a[1], b[1], 0.88)], [lerp(a[0], b[0], 0.9) + 0.01, lerp(a[1], b[1], 0.9) + 0.05], [lerp(a[0], b[0], 0.9) + 0.004, lerp(a[1], b[1], 0.9) + 0.09]], 0.008, '#c41e3a', 0.9);
}

// ---------- feet on the ground (LOOK.contact): foot shadows, a dust puff + a footstep sound on each step, grass at the feet ----------
const _feet = new Map(), _puffs = [];
const GRASSY = { Forest: 1, Hermitage: 1, LakeHermitage: 1, WideRiver: 1 };
function contactFX(ctx, ch, pose, pl, info, S, f) {
  const T = ctx.getTransform(), zs = Math.hypot(T.a, T.b) * S, pt = q => [pl.x + S * f * q[0], pl.y + S * q[1]];
  if (pose.sit >= 0.5 || !info.ftN) return;
  for (const ft of [info.ftN, info.ftF]) { const up = clamp(-(ft[1] + 0.005) / 0.05), q = pt(ft); if (up >= 1) continue;
    ctx.save(); ctx.translate(q[0], pl.y + S * 0.006); ctx.scale(1, 0.24); glow(ctx, 0, 0, S * 0.075, '#02030a', 0.55 * (1 - up)); ctx.restore(); }
  const key = FIG_KEY, d = info.ftN[1] - info.ftF[1], low = d > 0.018 ? 'N' : d < -0.018 ? 'F' : null, st = _feet.get(key);
  if (!st || NOW_T < st.t || NOW_T - st.t > 0.15) _feet.set(key, { t: NOW_T, low });
  else { if (low && st.low && low !== st.low && zs > 120) { const q = pt(low === 'N' ? info.ftN : info.ftF);
      _puffs.push({ key, shot: NOW_SHOT, x: q[0], y: pl.y, s: S, t0: NOW_T }); ev('step', { g: +clamp(zs / 900, 0.3, 1.4).toFixed(2), pan: +clamp(pl.x / W * 2 - 1, -1, 1).toFixed(2) }); }
    if (low) st.low = low; st.t = NOW_T; }
  for (const P_ of _puffs) { const a = NOW_T - P_.t0; if (P_.key !== key || P_.shot !== NOW_SHOT || a < 0 || a > 0.8) continue; const k = a / 0.8;
    for (let i = 0; i < 3; i++) { const ox = (i - 1) * P_.s * 0.05 * (0.6 + k), oy = -P_.s * 0.02 * k - i * P_.s * 0.006;
      ctx.save(); ctx.translate(P_.x + ox, P_.y + oy); ctx.scale(1, 0.55); glow(ctx, 0, 0, P_.s * (0.035 + 0.05 * k), '#cdbb98', 0.22 * (1 - k)); ctx.restore(); } }
  while (_puffs.length > 60) _puffs.shift();
}
function contactFront(ctx, ch, pose, pl, info, S, f) {   // grass blades in front of the feet; they lean with the breeze and bend away from a foot
  if (!GRASSY[SCENE_KIND] || pose.sit >= 0.5 || !info.ftN) return;
  const pt = q => [pl.x + S * f * q[0], pl.y + S * q[1]], seed = (pl.x * 0.13) % 17, feet = [pt(info.ftN), pt(info.ftF)], w = WIND(NOW_T);
  for (let i = 0; i < 9; i++) { const h1 = hash(i * 3.7 + seed), bx = pl.x + (h1 - 0.5) * S * 0.42, by = pl.y + S * (0.004 + 0.01 * hash(i * 1.3 + seed)), hgt = S * (0.035 + 0.035 * hash(i * 7.1 + seed));
    let lean = 0.25 * (w - 0.5) + 0.08 * Math.sin(NOW_T * 2.2 + i); for (const fp of feet) { const dx = bx - fp[0]; if (Math.abs(dx) < S * 0.07 && fp[1] > pl.y - S * 0.03) lean += 0.6 * Math.sign(dx || 1) * (1 - Math.abs(dx) / (S * 0.07)); }
    for (let j = -1; j <= 1; j++) { const tipx = bx + j * S * 0.008 + Math.sin(lean + j * 0.25) * hgt, tipy = by - Math.cos(lean + j * 0.25) * hgt;
      ctx.strokeStyle = j ? '#1e3a26' : '#2c5236'; ctx.lineWidth = Math.max(1.2, S * 0.0045); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(bx + j * S * 0.006, by); ctx.quadraticCurveTo(bx + j * S * 0.007, by - hgt * 0.5, tipx, tipy); ctx.stroke(); } }
}

// ---------- living sets (LOOK.live): birds crossing the sky (sky drift, swaying trees + flag flutter live in core.js / templates.js) ----------
const BIRD_SETS = { Dawn: 1, Battlefield: 1, Hermitage: 1, LakeHermitage: 1, Shore: 1, WideRiver: 0, SnowRange: 1 };
const SWAY_SETS = { Forest: 1, Hermitage: 1, LakeHermitage: 1 };
function birds(c, t, cx) {
  const P = 13, k = Math.floor((t + 4) / P), ph = (t + 4) - k * P, D = 7; if (ph > D) return;
  if (ph < 1 / FPS) ev('birds', {});
  const dir = k % 2 ? 1 : -1, y0 = FH * (0.1 + 0.12 * hash(k * 3.1)), sz = 9 + 6 * hash(k * 5.7);
  for (let i = 0; i < 5; i++) { const lag = i * 0.16 + 0.1 * hash(i + k), xx = dir > 0 ? lerp(-120, FW + 120, (ph - lag) / D) : lerp(FW + 120, -120, (ph - lag) / D), yy = y0 + (i % 2 ? 1 : -1) * i * 14 + 10 * Math.sin(t * 1.3 + i) - cx * 0.2;
    const fl = Math.sin(t * 11 + i * 1.7), s = sz * (1 - 0.08 * i); c.strokeStyle = 'rgba(26,20,32,0.72)'; c.lineWidth = 2.6; c.lineCap = 'round';
    c.beginPath(); c.moveTo(xx - s, yy - s * 0.5 * fl); c.quadraticCurveTo(xx - s * 0.4, yy - s * 0.2, xx, yy); c.quadraticCurveTo(xx + s * 0.4, yy - s * 0.2, xx + s, yy - s * 0.5 * fl); c.stroke(); }
}

// ---------- divine moments (LOOK.divine): an aura behind a figure, sparkles from a blessing hand ----------
function divineAura(c, x, y, r, t, a) {
  if (a <= 0.01) return; c.save(); c.globalCompositeOperation = 'lighter'; glow(c, x, y, r, '#ffd27a', 0.3 * a);
  for (let i = 0; i < 14; i++) { const an = i / 14 * TAU + t * 0.12, al = 0.1 * a * (0.6 + 0.4 * Math.sin(t * 1.8 + i * 1.3)), w = 0.05;
    c.fillStyle = rgba('#ffe6a8', al); c.beginPath(); c.moveTo(x + Math.cos(an - w) * r * 0.3, y + Math.sin(an - w) * r * 0.3); c.lineTo(x + Math.cos(an) * r * 1.15, y + Math.sin(an) * r * 1.15); c.lineTo(x + Math.cos(an + w) * r * 0.3, y + Math.sin(an + w) * r * 0.3); c.closePath(); c.fill(); }
  c.strokeStyle = rgba('#fff0c0', 0.35 * a); c.lineWidth = Math.max(2, r * 0.018); c.beginPath(); c.arc(x, y, r * (0.5 + 0.03 * Math.sin(t * 2)), 0, TAU); c.stroke();
  c.restore();
}
function blessFX(c, x, y, s, t, a, dir) {
  if (a <= 0.02) return; c.save(); c.globalCompositeOperation = 'lighter';
  glow(c, x, y, s * 0.09, '#ffe6a0', 0.35 * a);
  for (let i = 0; i < 16; i++) { const h1 = hash(i * 4.1), ph = (t * 0.55 + h1) % 1, px = x + dir * ph * s * 0.45 + Math.sin(t * 2 + i) * s * 0.03, py = y - s * 0.04 + (h1 - 0.5) * s * 0.12 - ph * s * 0.08;
    const al = a * Math.sin(Math.PI * ph) * 0.9, r = s * (0.006 + 0.008 * hash(i * 2.3)); glow(c, px, py, r * 4, '#fff0b0', al * 0.4); c.fillStyle = rgba('#fffbe8', al);
    c.beginPath(); c.ellipse(px, py, r * 0.35, r * 1.6, 0, 0, TAU); c.fill(); c.beginPath(); c.ellipse(px, py, r * 1.6, r * 0.35, 0, 0, TAU); c.fill(); }
  c.restore();
}

// ---------- names of the cast (to find who a sentence is about) ----------
let _names = null;
function figName(ch) { if (!_names) { _names = new Map(); for (const k of Object.keys(CH)) { const n = k.replace(/_[a-z]$/, ''); if (!_names.has(CH[k]) || n.length < _names.get(CH[k]).length) _names.set(CH[k], n); } } return _names.get(ch) || ''; }

// ---------- story-timed camera (LOOK.storyCam) + auto face close-ups (LOOK.autoAct) + a moving first second (LOOK.hookMotion) ----------
// beats on each sentence start (and in between, so no beat is longer than 2.6 s); the beat of a key sentence (a reveal's last one, or one
// that names a character on screen) pushes in to that face; shots that move their own camera set post.ownCam (then only the beats run)
function storyBeats(sh) {
  if (sh._beats) return sh._beats; const n = Math.max(1, (sh.units || []).length), st = sh.en ? sentenceStarts(sh, n) : [0], B = [0];
  for (const x of st) if (x > 0.35 && x < sh.dur - 0.4) B.push(x); B.push(sh.dur); const out = [];
  for (let j = 0; j < B.length - 1; j++) { const g = B[j + 1] - B[j], m = Math.max(1, Math.ceil(g / 2.6)); for (let q = 0; q < m; q++) out.push({ at: B[j] + g * q / m, sent: j }); }
  sh._beats = out; return out;
}
function keySentence(sh, figs) {
  const n = Math.max(1, (sh.units || []).length), en = (sh.en || '').toLowerCase(), parts = en.split(/(?<=[.!?:])\s+/);
  const names = figs.map(F => F.name).filter(Boolean);
  for (let j = 0; j < Math.min(n, parts.length); j++) for (const nm of names) if (new RegExp('\\b' + nm + '\\b').test(parts.length === n ? parts[j] : en)) return { j: parts.length === n ? j : n - 1, name: nm };
  return sh.reveal ? { j: n - 1, name: null } : null;
}
const CALM_PICK = new Map();   // calm camera: the figure each shot frames (picked on its first frame, kept so the camera never jumps between people)
function storyCam(sh, u, i, post) {
  const ED = LK.camEase || 0.8, B = storyBeats(sh); let k = 0; for (let j = 0; j < B.length; j++) if (u >= B[j].at) k = j;
  const f = u - B[k].at, e = sm(clamp(f / ED)), step = j => 1 + 0.07 * ((j + i) % 3);
  const seen = FRAME_FIGS.filter(F => F.r > 18 && F.a > 0.5), figs = seen.filter(F => !F.extra), key = !post.ownCam && LK.autoAct ? keySentence(sh, figs) : null;
  const close = j => key && B[j] && B[j].sent === key.j && B[j].at === B.find(b => b.sent === key.j).at ? 1.24 : 0;
  const lvl = j => close(j) || step(j);
  let z = k === 0 ? step(0) + 0.015 * (u / 2.4) : lerp(lvl(k - 1), lvl(k), e) + 0.012 * (f / 2.4);
  const side = ((k + i) % 2 ? 1 : -1); let dx = side * 16 * (k === 0 ? 0 : e), dy = -8 * (k === 0 ? 0 : e);
  if (LK.calmCam) {   // calm camera: one slow push per shot (no zoom steps in and out), framed so the main face sits large in the upper third
    const pick = CALM_PICK.get(i), F = (pick !== undefined && figs.find(q => q.name === pick)) || (key && key.name && figs.find(q => q.name === key.name)) || figs.slice().sort((a, b) => b.r - a.r)[0];
    // owner Dec 13: bigger characters. The calm framing is unchanged (the main face pulled 55% toward centre, in the upper third); when the
    // main face is small the push starts closer, but only as far as every person already in the frame stays inside it (face and shoulders)
    // and no face lower in the frame (sitting, lying) reaches the caption line. Worked out each frame from the figures (continuous, so it
    // cannot jump at a render chunk boundary); never closer than calmMaxZ, never wider than the old framing.
    const ZP = LK.calmZ || 0.09; let z0 = LK.calmZ0 || 1;
    if (F && LK.calmFaceR && LK.calmFrame && !sh.wide) {
      const tx = FW / 2 + (F.fx - FW / 2) * 0.55, ty = FH * LK.calmFrame, capTop = FH * 0.727; let zC = LK.calmMaxZ || 1.45;
      for (const q of seen) { if (q === F || q.r < F.r * 0.3 || q.fx < 0 || q.fx > FW) continue; const m = q.r * 2.0;
        if (q.fx > F.fx) zC = Math.min(zC, (FW - tx) / (q.fx - F.fx + m)); else zC = Math.min(zC, tx / (F.fx - q.fx + m));
        if (q.fy > F.fy) zC = Math.min(zC, (capTop - ty) / (q.fy - F.fy + q.r * 1.1)); }
      z0 = Math.max(z0, Math.min(LK.calmFaceR / F.r - ZP * 0.5, zC - ZP));
    }
    z = z0 + ZP * sm(clamp(u / (sh.dur || 4))); dx = 0; dy = 0;
    if (F && LK.calmFrame) { if (pick === undefined) CALM_PICK.set(i, F.name);
      const tx = FW / 2 + (F.fx - FW / 2) * 0.55, ty = FH * LK.calmFrame; MATCH_PT = [F.fx, F.fy];
      dx = clamp(tx - FW / 2 - z * (F.fx - FW / 2), -(z - 1) * FW / 2, (z - 1) * FW / 2); dy = clamp(ty - FH / 2 - z * (F.fy - FH / 2), -(z - 1) * FH / 2, (z - 1) * FH / 2); }
    if (LK.hookMotion && i === 0) { const h = easeOut(clamp(u / 1.3)); z = lerp(Math.max(1.17, z), z, h); }
    return { z, dx, dy };
  }
  if (LK.hookMotion && i === 0) { const h = easeOut(clamp(u / 1.3)); z = lerp(1.17, z, h); dx = lerp(26, dx, h); dy = lerp(14, dy, h); }
  if (key && z > 1.0) {   // aim the push at the face (the face stays put while the frame closes in on it)
    let F = key.name ? figs.find(q => q.name === key.name) : null; if (!F) F = figs.slice().sort((a, b) => b.r - a.r)[0];
    if (F) { const fx = F.fx - FW / 2, fy = F.fy - FH / 2, aim = clamp((z - 1) / 0.24); MATCH_PT = [F.fx, F.fy];
      dx = lerp(dx, clamp((1 - z) * fx, -(z - 1) * FW / 2, (z - 1) * FW / 2), aim); dy = lerp(dy, clamp((1 - z) * fy, -(z - 1) * FH / 2, (z - 1) * FH / 2), aim); }
  }
  return { z, dx, dy };
}

// =====================================================================================================================
// v7 VFX (owner, Dec 6 2026: "upgraded vfx" → "all"): light shafts, bloom, figure light + long shadows, sun glare, foreground
// occluders, distance haze, fire smoke, water reflections + ripples, weather, shockwave + shake, action trails, divine forms,
// paint-bleed transitions. Each switch lives in LK.vfx (LOOKS.smooth); LOOK=classic is untouched.
// =====================================================================================================================
const VX = k => !!(typeof LK !== 'undefined' && LK && LK.vfx && LK.vfx[k]);
const RAY_SETS = { Dawn: 0.5, Forest: 0.65, Hermitage: 0.5, LakeHermitage: 0.5, Palace: 0.42, Court: 0.4, Doorway: 0.5, SkyHigh: 0.45, Shore: 0.5, WideRiver: 0.5, Battlefield: 0.4, SnowRange: 0.4 };
const FLARE_SETS = { Dawn: 0.5, SkyHigh: 0.55, Shore: 0.5, Hermitage: 0.4, LakeHermitage: 0.4, WideRiver: 0.5, SnowRange: 0.3 };
const HAZE_SETS = { Dawn: '#d88a80', Forest: '#8fb0a4', Battlefield: '#b0603e', Hermitage: '#c8b4cc', LakeHermitage: '#c8bcd8', SkyHigh: '#f0b8a8', SnowRange: '#a8b8e8', Shore: '#d8a888', WideRiver: '#9aa0c8' };
const SHADOW_SETS = { Dawn: 1, Shore: 0.9, Hermitage: 0.8, LakeHermitage: 0.8, Battlefield: 0.7, WideRiver: 0.8, Forest: 0.65 };
const KEY_LIGHT = { Dawn: '#ffb878', Forest: '#e8f4b0', Palace: '#ffc070', Court: '#ffc070', Doorway: '#ffc070', Battlefield: '#ff9050', Hermitage: '#ffd0a0', LakeHermitage: '#ffd8b0', Shore: '#ffc090', WideRiver: '#ffd0a8', SkyHigh: '#ffd0a0', SnowRange: '#c8d8ff' };
const OCC_SETS = { Forest: 'leaves', Hermitage: 'leaves', LakeHermitage: 'leaves', WideRiver: 'leaves', Dawn: 'twig' };   // no 'drape' on Palace/Court (owner, Dec 6 2026): it read as a hard dark-red block in the top-right corner
const LEAF_SETS = { Forest: 1, Hermitage: 0.6, LakeHermitage: 0.6, RuinedHermitage: 1 };

// ---- the brightest spot of the frame (the sun, a lamp): where light shafts and the glare come from ----
let VFX_SUN = null;
function brightSpot(src) {
  const w = 36, h = 64; let b = LBUF.lum; if (!b) { b = LBUF.lum = mk(w, h); b._x = b.getContext('2d', { willReadFrequently: true }); }
  const x = b._x; x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'copy'; x.drawImage(src, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data, L = new Float32Array(w * h), rows = Math.floor(h * 0.78); let mx = 0;
  for (let i = 0; i < w * rows; i++) { const l = (0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2]) / 255; L[i] = l; if (l > mx) mx = l; }
  const Bl = new Float32Array(w * h); for (let yy = 0; yy < rows; yy++) for (let xx = 0; xx < w; xx++) { let s = 0, n = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const X = xx + i, Y = yy + j; if (X >= 0 && X < w && Y >= 0 && Y < rows) { s += L[Y * w + X]; n++; } } Bl[yy * w + xx] = s / n; }   // a 5x5 box: a small glint can't win
  mx = 0; for (let i = 0; i < w * rows; i++) if (Bl[i] > mx) mx = Bl[i]; L.set(Bl);
  if (mx < 0.42) return null; const th = mx * 0.92; let sx = 0, sy = 0, sw = 0;
  for (let i = 0; i < w * rows; i++) if (L[i] >= th) { const q = L[i] - th + 0.01; sx += (i % w + 0.5) * q; sy += ((i / w | 0) + 0.5) * q; sw += q; }
  return { x: sx / sw * FW / w, y: sy / sw * FH / h, b: mx };
}
// ---- light shafts: a bright pass, zoom-blurred outward from the light (4 doubling passes = 16 taps), screened back ----
function vfxRays(fctx, S, amt) {
  const w = FW / 4 | 0, h = FH / 4 | 0, A = lbuf('rayA', w, h), B = lbuf('rayB', w, h), cx = S.x / 4, cy = S.y / 4;
  const ax = A.getContext('2d'); ax.setTransform(1, 0, 0, 1, 0, 0); ax.globalAlpha = 1; ax.globalCompositeOperation = 'copy'; ax.filter = 'brightness(0.74) contrast(3.0) saturate(1.35)'; ax.drawImage(fctx.canvas, 0, 0, w, h); ax.filter = 'none';
  const mg = ax.createRadialGradient(cx, cy, 0, cx, cy, w * 0.6); mg.addColorStop(0, 'rgba(0,0,0,1)'); mg.addColorStop(0.5, 'rgba(0,0,0,0.55)'); mg.addColorStop(1, 'rgba(0,0,0,0)');   // only light near the source makes shafts
  ax.globalCompositeOperation = 'destination-in'; ax.fillStyle = mg; ax.fillRect(0, 0, w, h);
  let src = A, dst = B;
  for (const s of [1.035, 1.075, 1.16, 1.36]) {
    const dx = dst.getContext('2d'); dx.setTransform(1, 0, 0, 1, 0, 0); dx.globalCompositeOperation = 'copy'; dx.globalAlpha = 0.5; dx.drawImage(src, 0, 0);
    dx.globalCompositeOperation = 'lighter'; dx.translate(cx, cy); dx.scale(s, s); dx.translate(-cx, -cy); dx.drawImage(src, 0, 0); dx.setTransform(1, 0, 0, 1, 0, 0); dx.globalAlpha = 1;
    const sw = src; src = dst; dst = sw;
  }
  fctx.save(); fctx.setTransform(1, 0, 0, 1, 0, 0); fctx.globalCompositeOperation = 'screen'; fctx.globalAlpha = amt; fctx.imageSmoothingQuality = 'high'; fctx.drawImage(src, 0, 0, FW, FH); fctx.restore();
}
// ---- sun glare: a soft anamorphic streak, a slow star, and a few faint ghosts on the line through the frame centre ----
function vfxFlare(c, S, amt, t) {
  const k = clamp((S.b - 0.55) / 0.2) * amt; if (k < 0.03) return;
  const cx = FW / 2, cy = FH * 0.45, vx = cx - S.x, vy = cy - S.y;
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'screen'; c.globalAlpha = 1;
  c.save(); c.translate(S.x, S.y); c.scale(1, 0.03); glow(c, 0, 0, FW * 0.7, '#ffd8a8', 0.3 * k); c.restore();
  glow(c, S.x, S.y, 130, '#fff4dc', 0.3 * k);
  for (let i = 0; i < 6; i++) { c.save(); c.translate(S.x, S.y); c.rotate(i * Math.PI / 3 + t * 0.04 + 0.3); c.scale(1, 0.018); glow(c, 0, 0, 240, '#fff0d0', 0.2 * k); c.restore(); }
  [[0.6, 30, '#ffb060', 0.10], [1.0, 66, '#80c0ff', 0.05], [1.3, 20, '#ffe0a0', 0.12], [1.6, 104, '#c080ff', 0.04], [2.05, 44, '#a0ffc0', 0.06]].forEach(([f, r, col, a]) => {
    const x = S.x + vx * f, y = S.y + vy * f, g = c.createRadialGradient(x, y, r * 0.55, x, y, r);
    g.addColorStop(0, rgba(col, a * k * 0.7)); g.addColorStop(0.85, rgba(col, a * k * 1.3)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); });
  const hx = S.x + vx * 1.8, hy = S.y + vy * 1.8; c.fillStyle = rgba('#ffd0a0', 0.05 * k); c.beginPath(); for (let j = 0; j < 6; j++) { const an = j * TAU / 6 + 0.3; j ? c.lineTo(hx + Math.cos(an) * 56, hy + Math.sin(an) * 56) : c.moveTo(hx + Math.cos(an) * 56, hy + Math.sin(an) * 56); } c.closePath(); c.fill();
  c.restore();
}
function vfxLight(fctx, t, sh, u, divA) {
  const kind = SCENE_KIND, ra = (RAY_SETS[kind] || 0) * (1 - 0.4 * divA), fl = FLARE_SETS[kind] || 0;
  if (!(VX('rays') && ra) && !(VX('flare') && fl)) return;
  const S = VFX_SUN = brightSpot(fctx.canvas); if (!S) return;
  if (VX('rays') && ra) vfxRays(fctx, S, ra * clamp((S.b - 0.38) / 0.22));
  if (VX('flare') && fl) vfxFlare(fctx, S, fl, t);
}
// ---- distance haze: far set layers take on the air's colour (cached per layer) ----
const _hazeC = new WeakMap();
function hazedLayer(L) {
  const col = HAZE_SETS[L.kind] || (typeof hfHazeCol === 'function' ? hfHazeCol(L) : null); if (!col || L.depth <= 0.12 || L.depth >= 0.6) return L.c;   // hifi: every set gets aerial haze, not only the library ones
  let b = _hazeC.get(L); if (b) return b;
  b = mk(L.c.width, L.c.height); const x = b.getContext('2d'); x.drawImage(L.c, 0, 0);
  const k = clamp((0.6 - L.depth) / 0.45), g = x.createLinearGradient(0, M + HORIZON - 520, 0, M + HORIZON + 260);
  g.addColorStop(0, rgba(col, 0.2 * k)); g.addColorStop(0.75, rgba(col, 0.42 * k)); g.addColorStop(1, rgba(col, 0.18 * k));
  x.globalCompositeOperation = 'source-atop'; x.fillStyle = g; x.fillRect(0, 0, b.width, b.height); _hazeC.set(L, b); return b;
}
// ---- figure light: key light wraps onto the lit side, the far side and the feet go a little darker (rigs.js drawFigure) ----
function figLightWrap(x, T, pl, S, light) {
  const col = KEY_LIGHT[SCENE_KIND]; if (!col) return; const d = light.dir || 1;
  const zs = Math.hypot(T.a, T.b) * S, px = T.a * pl.x + T.c * pl.y + T.e, py = T.b * pl.x + T.d * pl.y + T.f;
  x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-atop';
  const g = x.createLinearGradient(px + d * zs * 0.3, py - zs * 0.95, px - d * zs * 0.15, py - zs * 0.35); g.addColorStop(0, rgba(col, 0.18)); g.addColorStop(0.6, rgba(col, 0.04)); g.addColorStop(1, rgba(col, 0));
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  const g2 = x.createLinearGradient(px - d * zs * 0.32, 0, px + d * zs * 0.04, 0); g2.addColorStop(0, rgba('#0a0818', 0.3)); g2.addColorStop(1, rgba('#0a0818', 0)); x.fillStyle = g2; x.fillRect(0, 0, W, H);
  const g3 = x.createLinearGradient(0, py - zs * 0.22, 0, py); g3.addColorStop(0, rgba('#0a0818', 0)); g3.addColorStop(1, rgba('#0a0818', 0.32)); x.fillStyle = g3; x.fillRect(0, 0, W, H);
  x.restore();
}
// ---- long shadow: the figure's silhouette laid on the ground away from the low sun, fading with distance ----
function figLongShadow(ctx, A, T, pl, S, light, pose) {
  const k = SHADOW_SETS[SCENE_KIND]; if (!k || light.long === 0 || light.shadow === 0 || pose.sit) return;
  const d = light.dir || 1, zs = Math.hypot(T.a, T.b) * S, fx = T.a * pl.x + T.c * pl.y + T.e, fy = T.b * pl.x + T.d * pl.y + T.f;
  const w = W / 4 | 0, h = H / 4 | 0, sb = lbuf('lsh', w, h), sx = sb.getContext('2d');
  sx.setTransform(1, 0, 0, 1, 0, 0); sx.globalAlpha = 1; sx.globalCompositeOperation = 'copy'; sx.filter = 'blur(1.5px)'; sx.drawImage(A, 0, 0, w, h); sx.filter = 'none';
  sx.globalCompositeOperation = 'source-in'; sx.fillStyle = '#06040e'; sx.fillRect(0, 0, w, h);
  const g = sx.createRadialGradient(fx / 4, fy / 4, 0, fx / 4, fy / 4, zs / 4); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0.1)');
  sx.globalCompositeOperation = 'destination-in'; sx.fillStyle = g; sx.fillRect(0, 0, w, h); sx.globalCompositeOperation = 'source-over';
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 0.5 * k * (light.alpha === undefined ? 1 : light.alpha);
  ctx.translate(fx, fy); ctx.transform(1, 0, d * 1.45, -0.2, 0, 0); ctx.translate(-fx, -fy); ctx.drawImage(sb, 0, 0, W, H); ctx.restore();
}
// ---- smoke: soft puffs rising and curling off a flame / a fire (sets.js flame, templates.js fire) ----
function smokeWisp(c, x, y, s, t, seed = 0, a = 1, col = '#7a6a78') {
  const wx = typeof WINDX === 'function' ? WINDX(t) / 90 : 0;
  for (let i = 0; i < 9; i++) { const life = (t * 0.3 + i / 9 + hash(seed * 7.3 + 1)) % 1, yy = y - life * s * 22, xx = x + (noise1(life * 2.5 + seed * 3.1 + t * 0.15) * 3 + wx * 2) * s * life;
    glow(c, xx, yy, s * (0.6 + 2.6 * life), col, a * 0.14 * sm(clamp(life * 5)) * (1 - life)); }
}
function smokeColumn(c, x, y, w, t, seed = 0, a = 1) {
  const wx = typeof WINDX === 'function' ? WINDX(t) : 0;
  for (let i = 0; i < 12; i++) { const life = (t * 0.12 + i / 12 + hash(seed * 3.9 + 2)) % 1, yy = y - life * 760, xx = x + noise1(life * 2 + seed + t * 0.1) * w * 0.8 * life + wx * 1.6 * life;
    glow(c, xx, yy, w * (0.5 + 1.8 * life), i % 2 ? '#6a5a5a' : '#857070', a * 0.42 * sm(clamp(life * 4)) * (1 - life)); }
}
// ---- water: the canvas above the waterline, flipped and rippled into the water below; rings spreading on the surface ----
function waterReflect(c, wy, t, o = {}) {
  const m = c.getTransform(), cv = c.canvas, Y = Math.round(m.d * wy + m.f), Hh = Math.min(Math.round((o.depth || 520) * m.d), cv.height - Y, Y); if (Hh <= 4) return;
  const buf = lbuf('wref', W, H), bx = buf.getContext('2d');
  bx.setTransform(1, 0, 0, 1, 0, 0); bx.globalAlpha = 1; bx.globalCompositeOperation = 'copy'; bx.setTransform(1, 0, 0, -1, 0, Hh); bx.drawImage(cv, 0, Y - Hh, cv.width, Hh, 0, 0, cv.width, Hh); bx.setTransform(1, 0, 0, 1, 0, 0);
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); const st = 3, amp0 = o.amp || 9;
  for (let yy = 0; yy < Hh; yy += st) { const q = yy / Hh, amp = amp0 * (0.25 + q * 1.5), off = Math.sin(yy * 0.11 / (0.35 + q) + t * 2.4) * amp + noise1(yy * 0.04 + t * 0.8) * amp * 0.7;
    c.globalAlpha = (o.a || 0.6) * Math.pow(1 - q, 1.3); c.drawImage(buf, 0, yy, cv.width, st, off, Y + yy, cv.width, st); }
  const g = c.createLinearGradient(0, Y, 0, Y + Hh); g.addColorStop(0, rgba(o.col || '#2a3a6a', 0.12)); g.addColorStop(1, rgba(o.col || '#2a3a6a', 0.45));
  c.globalAlpha = 1; c.fillStyle = g; c.fillRect(0, Y, cv.width, Hh);
  for (let i = 0; i < 40; i++) { const h1 = hash(i * 3.7 + 9), h2 = hash(i * 1.9 + 4), yy = Y + Math.pow(h2, 1.6) * Hh, xx = (h1 * cv.width + t * (20 + 30 * h2)) % cv.width;   // glints on the ripples
    c.globalAlpha = 0.35 * Math.pow(0.5 + 0.5 * Math.sin(t * (1.5 + h1 * 2) + i), 3); c.fillStyle = '#fff4e0'; c.fillRect(xx, yy, 18 + 40 * h2, 2); }
  c.restore();
}
function ripples(c, x, y, t, a = 1, s = 1, seed = 0) {
  for (let i = 0; i < 4; i++) { const k = (t * 0.45 + i / 4 + hash(seed + 1)) % 1, rx = s * (24 + 240 * k);
    c.save(); c.globalAlpha = a * 0.6 * (1 - k) * sm(clamp(k * 6)); c.strokeStyle = '#eef2ff'; c.lineWidth = 3 * (1 - k) + 1; c.beginPath(); c.ellipse(x, y, rx, rx * 0.17, 0, 0, TAU); c.stroke(); c.restore(); }
}
// ---- weather: falling leaves (forest sets), rain, storm with lightning (post.weather = 'rain' | 'storm') ----
function vfxLeaves(c, t, cx, n) {
  const cols = ['#7a8a3a', '#a8902a', '#5a7a3a', '#c07a2a'];
  for (let i = 0; i < n; i++) { const h1 = hash(i * 5.7 + 1), h2 = hash(i * 2.9 + 3), sp = 60 + 60 * h1, y = ((h2 * FH * 1.2 + t * sp) % (FH * 1.2)) - FH * 0.1;
    const x = ((h1 * FW + Math.sin(t * (0.8 + h2) + i) * 90 + WINDX(t) * 1.2 - cx * 1.2) % FW + FW) % FW, rot = t * (1.1 + h1) + i, flip = Math.cos(t * (2 + h2 * 2) + i * 3), s = 0.8 + 0.6 * h2;
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(flip * s, s); c.globalAlpha = 0.85; c.fillStyle = cols[i % 4];
    c.beginPath(); c.moveTo(-14, 0); c.quadraticCurveTo(0, -8, 14, 0); c.quadraticCurveTo(0, 8, -14, 0); c.fill(); c.strokeStyle = 'rgba(40,30,10,0.5)'; c.lineWidth = 1; c.beginPath(); c.moveTo(-14, 0); c.lineTo(16, 0); c.stroke(); c.restore(); }
}
function vfxRain(c, t, cx, storm) {
  const ang = 0.16 + 0.12 * (WIND(t) - 0.5);
  c.save(); c.globalCompositeOperation = 'screen'; c.lineCap = 'round';
  for (let L = 0; L < 2; L++) { const n = L ? 90 : 170, sp = L ? 2600 : 1700, len = L ? 96 : 48, al = (L ? 0.42 : 0.28) * (storm ? 1.2 : 1);
    c.strokeStyle = rgba('#c8d4f0', al); c.lineWidth = L ? 2.4 : 1.3; c.beginPath();
    for (let i = 0; i < n; i++) { const h1 = hash(i * 3.17 + L * 50), h2 = hash(i * 7.31 + L * 20), y = ((h2 * (FH + 200) + t * sp) % (FH + 200)) - 100, x = ((h1 * (FW + 400) + y * Math.tan(ang) - cx * (L ? 1.6 : 0.6)) % (FW + 400) + FW + 400) % (FW + 400) - 200;
      c.moveTo(x, y); c.lineTo(x - Math.sin(ang) * len, y - Math.cos(ang) * len); }
    c.stroke(); }
  c.lineWidth = 1.5;
  for (let i = 0; i < 46; i++) { const h1 = hash(i * 9.1), per = 0.5 + 0.4 * hash(i * 4.4), cyc = Math.floor((t + h1 * 3) / per), ph = ((t + h1 * 3) % per) / per; if (ph > 0.4) continue;
    const k = ph / 0.4, x = hash(i * 2.2 + cyc * 1.31) * FW, y = FH * (0.74 + 0.24 * hash(i * 5.5 + cyc)); c.strokeStyle = rgba('#dce4ff', 0.4 * (1 - k)); c.beginPath(); c.ellipse(x, y, 4 + 18 * k, (4 + 18 * k) * 0.25, 0, 0, TAU); c.stroke(); }
  c.restore();
}
function vfxStormGrade(c) { c.save(); c.globalCompositeOperation = 'multiply'; c.globalAlpha = 1; c.fillStyle = 'rgba(80,90,130,0.5)'; c.fillRect(0, 0, FW, FH); c.restore(); }
function vfxLightning(c, t) {
  const per = 3.6, idx = Math.floor(t / per), ph = t - idx * per, h = hash(idx * 7.7 + 3); if (ph > 0.6) return;
  const fl = ph < 0.08 ? 1 : ph < 0.14 ? 0.3 : ph < 0.22 ? 0.85 : Math.max(0, 1 - (ph - 0.22) / 0.38) * 0.6, r = rng(idx * 13 + 1);
  const pts = [[FW * (0.15 + 0.7 * h), -20]]; let x = pts[0][0], y = -20; while (y < FH * 0.42) { x += (r() - 0.5) * 130; y += 50 + r() * 60; pts.push([x, y]); }
  const br = [pts[3]]; let bx = pts[3][0], by = pts[3][1]; for (let j = 0; j < 4; j++) { bx += 30 + r() * 60; by += 40 + r() * 40; br.push([bx, by]); }
  c.save(); c.globalCompositeOperation = 'lighter'; [pts, br].forEach((P, j) => { const q = j ? 0.6 : 1; line(c, P, 24 * q, '#6a7aff', 0.3 * fl, false); line(c, P, 7 * q, '#dde6ff', 0.8 * fl, false); line(c, P, 2.5 * q, '#ffffff', fl, false); });
  c.globalCompositeOperation = 'screen'; c.globalAlpha = 1; c.fillStyle = rgba('#dfe6ff', 0.45 * fl); c.fillRect(0, 0, FW, FH); c.restore();
  if (ph < 1 / FPS) ev('thunder', { g: 1 });
}
// ---- foreground occluders: soft dark shapes right by the lens (leaves, a curtain, smoke), moving more than the set ----
function occluderSprite(type) {
  const key = 'occ_' + type; if (LBUF[key]) return LBUF[key];
  const c = mk(560, 560), x = c.getContext('2d'), r = rng(type.length * 31 + 7);
  if (type === 'leaves' || type === 'twig') {
    const n = type === 'twig' ? 26 : 80; stroke(x, 560, 60, 230, 300, type === 'twig' ? 8 : 16, '#080e0a', 1); stroke(x, 400, 160, 330, 60, 6, '#080e0a', 1);
    for (let i = 0; i < n; i++) { const a = r() * TAU, dd = Math.pow(r(), 0.6) * (type === 'twig' ? 150 : 220), px = 340 + Math.cos(a) * dd, py = 200 + Math.sin(a) * dd * 0.75; dab(x, px, py, 24 + r() * 26, 9 + r() * 9, r() * TAU, jit(type === 'twig' ? '#1a1018' : '#0a1410', r, 6), 0.95); }
  } else if (type === 'drape') {
    for (let i = 0; i < 9; i++) { const xx = 330 + i * 26; stroke(x, xx, 0, xx + 18 * Math.sin(i), 560, 30, i % 2 ? '#3a0c1a' : '#2a0814', 0.95); }
    stroke(x, 300, 0, 300, 560, 40, '#5a3a10', 0.9); stroke(x, 300, 0, 300, 560, 10, '#c89a40', 0.6);
  } else { for (let i = 0; i < 26; i++) dab(x, 300 + r() * 260, 60 + r() * 300, 80 + r() * 90, 50 + r() * 50, r() * TAU, jit('#140c10', r, 6), 0.5); }
  const b = mk(560, 560), bx = b.getContext('2d'); bx.filter = 'blur(12px)'; bx.drawImage(c, 0, 0); bx.filter = 'none'; LBUF[key] = b; return b;
}
function vfxOcclude(c, t, cx) {
  const type = OCC_SETS[SCENE_KIND]; if (!type) return; const s = occluderSprite(type), sw = WIND(t) - 0.5, par = -cx * 2.4;
  c.save(); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 0.95;
  c.translate(FW - 470 + par + 10 * Math.sin(t * 0.6), -150 + 6 * Math.sin(t * 0.8)); c.translate(280, 280); c.rotate(0.05 + 0.05 * sw); c.translate(-280, -280); c.drawImage(s, 0, 0); c.restore();
  if (type === 'leaves' && SCENE_KIND === 'Forest' && !LK.clean) {   // a tree trunk right at the left edge, passing with the camera (not in the clean look: owner Dec 13, it slid across Hanuman ji in A08 as a dark stripe)
    c.save(); c.globalAlpha = 0.9; c.filter = 'blur(10px)'; c.fillStyle = '#060a08'; c.beginPath(); const x0 = -70 + par * 1.2; c.moveTo(x0, -20); c.lineTo(x0 + 90, -20); c.lineTo(x0 + 70, FH + 20); c.lineTo(x0 - 20, FH + 20); c.closePath(); c.fill(); c.filter = 'none'; c.restore();
  }
}
function vfxNear(fctx, t, cx, sh, u) {
  const w = (POST_NOW && POST_NOW.weather) || '';
  fctx.save(); fctx.setTransform(1, 0, 0, 1, 0, 0);
  if (VX('weather') && w === 'storm') vfxStormGrade(fctx);
  if (VX('weather') && LEAF_SETS[SCENE_KIND] && !w) vfxLeaves(fctx, t, cx, Math.round(10 * LEAF_SETS[SCENE_KIND]));
  if (VX('occlude') && NOW_SHOT !== 0) vfxOcclude(fctx, t, cx);
  if (VX('weather') && (w === 'rain' || w === 'storm')) vfxRain(fctx, t, cx, w === 'storm');
  if (VX('weather') && w === 'storm') vfxLightning(fctx, t);
  fctx.restore();
}
// ---- impact: a shockwave ring that bends the picture behind it (post.shock = { x, y (world), k 0..1 }), after the finish ----
function vfxShock(c, s, cr, cam) {
  for (const q of (Array.isArray(s) ? s : [s])) { const k = q.k; if (!(k > 0 && k < 1)) continue;
    const z = (cam && cam.z) || 1, fx0 = -10 + (q.x - cr.x) * (FW + 20) / FW, fy0 = -18 + (q.y - cr.y) * (FH + 36) / FH;
    const x = FW / 2 + ((cam && cam.dx) || 0) + z * (fx0 - FW / 2), y = FH / 2 + ((cam && cam.dy) || 0) + z * (fy0 - FH / 2);
    const R = (q.r || FW * 1.1) * sm(k) * z, w = (80 * (1 - k) + 20) * z, a = (q.a === undefined ? 1 : q.a) * (1 - k);
    const buf = lbuf('shk'), bx = buf.getContext('2d'); bx.setTransform(1, 0, 0, 1, 0, 0); bx.globalAlpha = 1; bx.globalCompositeOperation = 'copy'; bx.drawImage(c.canvas, 0, 0);
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.beginPath(); c.arc(x, y, R + w, 0, TAU); c.arc(x, y, Math.max(0, R - w), 0, TAU, true); c.clip();
    const sc = 1 + 0.08 * a; c.translate(x, y); c.scale(sc, sc); c.translate(-x, -y); c.drawImage(buf, 0, 0); c.restore();
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'screen'; c.strokeStyle = rgba(q.col || '#fff0d0', 0.4 * a); c.lineWidth = w * 0.3; c.filter = 'blur(6px)';
    c.beginPath(); c.arc(x, y, R + w * 0.5, 0, TAU); c.stroke(); c.filter = 'none'; c.restore();
  }
}
function shakeCam(cam, s, t) {
  const c = Object.assign({ z: 1, dx: 0, dy: 0, rot: 0 }, cam || {});
  return { z: (c.z || 1) + 0.02 * s, dx: (c.dx || 0) + s * 28 * noise1(t * 38 + 1), dy: (c.dy || 0) + s * 22 * noise1(t * 33 + 7), rot: (c.rot || 0) + s * 0.009 * noise1(t * 27 + 3) };
}
// ---- action: a glowing arrow trail, sparks on an impact, a dust cloud on a landing (shots call these) ----
function arrowTrail(c, x0, y0, x1, y1, k, t, o = {}) {
  if (k <= 0) return; const kk = Math.min(1, k), x = lerp(x0, x1, kk), y = lerp(y0, y1, kk), ang = Math.atan2(y1 - y0, x1 - x0), col = o.col || '#ffd27a', s = o.s || 1;
  const tl = Math.min(kk, o.trail || 0.4), tx = lerp(x0, x1, kk - tl), ty = lerp(y0, y1, kk - tl);
  c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createLinearGradient(tx, ty, x, y); g.addColorStop(0, rgba(col, 0)); g.addColorStop(1, rgba(col, 0.8));
  c.strokeStyle = g; c.lineCap = 'round'; c.lineWidth = 18 * s; c.globalAlpha = 0.35; c.beginPath(); c.moveTo(tx, ty); c.lineTo(x, y); c.stroke();
  c.lineWidth = 5 * s; c.globalAlpha = 0.95; c.stroke(); c.globalAlpha = 1; glow(c, x, y, 80 * s, col, 0.55); c.restore();
  c.save(); c.translate(x, y); c.rotate(ang); stroke(c, -110 * s, 0, 0, 0, 4 * s, '#5a3a1a', 1);
  c.fillStyle = '#e0d8c8'; c.beginPath(); c.moveTo(16 * s, 0); c.lineTo(-8 * s, -8 * s); c.lineTo(-8 * s, 8 * s); c.closePath(); c.fill();
  for (const sg of [-1, 1]) { c.fillStyle = '#c84a3a'; c.beginPath(); c.moveTo(-100 * s, 0); c.lineTo(-124 * s, sg * 12 * s); c.lineTo(-90 * s, sg * 2 * s); c.closePath(); c.fill(); }
  c.restore();
}
function sparks(c, x, y, u, seed = 1, n = 28, a = 1) {
  if (u < 0 || u > 1.4) return; c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
  for (let i = 0; i < n; i++) { const h1 = hash(seed + i * 3.1), h2 = hash(seed + i * 5.7), life = 0.5 + 0.7 * h2; if (u > life) continue;
    const an = -Math.PI / 2 + (h1 - 0.5) * 2.8, v = 500 + 700 * h2, G = 1500, px = x + Math.cos(an) * v * u, py = y + Math.sin(an) * v * u + 0.5 * G * u * u, vx = Math.cos(an) * v, vy = Math.sin(an) * v + G * u, q = 1 - u / life, dt = 0.03;
    c.globalAlpha = 1; c.strokeStyle = rgba(q > 0.5 ? '#fff0b0' : '#ff9a3a', a * q); c.lineWidth = 2 + 2.5 * q; c.beginPath(); c.moveTo(px, py); c.lineTo(px - vx * dt, py - vy * dt); c.stroke(); }
  glow(c, x, y, 180, '#ffc870', a * 0.7 * Math.max(0, 1 - u * 4)); c.restore();
}
function dustBurst(c, x, y, u, seed = 1, a = 1, s = 1) {
  if (u < 0 || u > 2.2) return;
  for (let i = 0; i < 18; i++) { const h1 = hash(seed + i * 2.3), h2 = hash(seed + i * 6.1), dir = (h1 - 0.5) * 2, k = 1 - Math.exp(-u * (2.2 + h2 * 2));
    const px = x + dir * 380 * s * k, py = y - (30 + 110 * h2) * s * k + 10, rr = s * (40 + 100 * k) * (0.6 + 0.6 * h2);
    glow(c, px, py, rr, h2 < 0.5 ? '#9a8068' : '#c0a688', a * 0.42 * (1 - u / 2.2)); }
}
// ---- divine: a turning cosmos (the universal form), a rayed halo, a glowing trail ----
function cosmos(c, x, y, r, t, a = 1) {
  if (a <= 0) return; const b = lbuf('cosmos', 1024, 1024), bx = b.getContext('2d'), R = 500;
  bx.setTransform(1, 0, 0, 1, 0, 0); bx.globalAlpha = 1; bx.globalCompositeOperation = 'source-over'; bx.clearRect(0, 0, 1024, 1024);
  const g = bx.createRadialGradient(512, 512, 0, 512, 512, R); g.addColorStop(0, '#2a1850'); g.addColorStop(0.5, '#120c34'); g.addColorStop(1, '#05041a'); bx.fillStyle = g; bx.beginPath(); bx.arc(512, 512, R, 0, TAU); bx.fill();
  bx.globalCompositeOperation = 'lighter';
  [['#6a2aa8', 0], ['#1a6ab0', 2.1], ['#b03a7a', 4.2], ['#2a9a9a', 1.0]].forEach(([col, ph], i) => { const an = ph + t * 0.06, dd = 150 + 60 * Math.sin(t * 0.3 + i); glow(bx, 512 + Math.cos(an) * dd, 512 + Math.sin(an) * dd, 260, col, 0.35); });
  for (let i = 0; i < 560; i++) { const h1 = hash(i * 1.37 + 3), h2 = hash(i * 7.11 + 1), arm = i % 3, dd = Math.pow(h1, 0.7) * R * 0.95, an = arm * TAU / 3 + dd * 0.012 + (h2 - 0.5) * 0.7 + t * 0.08;
    const tw = 0.5 + 0.5 * Math.sin(t * (2 + h2 * 3) + i), s = 0.8 + 2.4 * h2 * h2; bx.fillStyle = rgba(h2 > 0.8 ? '#ffe8c0' : h2 > 0.5 ? '#c8d8ff' : '#ffffff', (0.4 + 0.6 * tw) * (1 - dd / R * 0.5));
    bx.fillRect(512 + Math.cos(an) * dd - s / 2, 512 + Math.sin(an) * dd - s / 2, s, s); }
  glow(bx, 512, 512, 150, '#fff0d0', 0.7); glow(bx, 512, 512, 50, '#ffffff', 0.9);
  bx.globalCompositeOperation = 'destination-in'; const e = bx.createRadialGradient(512, 512, R * 0.7, 512, 512, R); e.addColorStop(0, 'rgba(0,0,0,1)'); e.addColorStop(1, 'rgba(0,0,0,0)'); bx.fillStyle = e; bx.fillRect(0, 0, 1024, 1024);
  c.save(); c.globalAlpha *= a; c.drawImage(b, x - r, y - r, r * 2, r * 2); c.restore();
}
function halo(c, x, y, r, t, a = 1) {
  c.save(); c.globalCompositeOperation = 'lighter'; glow(c, x, y, r * 1.5, '#ffd27a', 0.3 * a);
  for (let i = 0; i < 36; i++) { const an = i / 36 * TAU + t * 0.15, L = r * (i % 2 ? 1.25 : 1.55); c.save(); c.translate(x, y); c.rotate(an); const g = c.createLinearGradient(r * 0.7, 0, L, 0);
    g.addColorStop(0, rgba('#fff0c0', 0.5 * a)); g.addColorStop(1, rgba('#ffc860', 0)); c.fillStyle = g; c.beginPath(); c.moveTo(r * 0.7, -r * 0.025); c.lineTo(L, 0); c.lineTo(r * 0.7, r * 0.025); c.closePath(); c.fill(); c.restore(); }
  c.globalAlpha = 1; c.strokeStyle = rgba('#ffe8a0', 0.8 * a); c.lineWidth = r * 0.03; c.beginPath(); c.arc(x, y, r * 0.72, 0, TAU); c.stroke();
  c.strokeStyle = rgba('#fff8e0', 0.5 * a); c.lineWidth = r * 0.012; c.beginPath(); c.arc(x, y, r * 0.8, 0, TAU); c.stroke(); c.restore();
}
function glowTrail(c, pts, t, a = 1, col = '#ffd27a') {
  c.save(); c.globalCompositeOperation = 'lighter'; line(c, pts, 34, col, 0.18 * a); line(c, pts, 12, col, 0.5 * a); line(c, pts, 4, '#fffbe8', 0.9 * a); c.globalAlpha = 1;
  for (let i = 0; i < 18; i++) { const q = (t * 0.35 + i / 18) % 1, j = q * (pts.length - 1), k0 = Math.floor(j), f = j - k0, p0 = pts[k0], p1 = pts[Math.min(k0 + 1, pts.length - 1)];
    const px = lerp(p0[0], p1[0], f) + Math.sin(i * 7 + t * 3) * 14, py = lerp(p0[1], p1[1], f) + Math.cos(i * 5 + t * 2) * 14, s = Math.sin(Math.PI * q);
    glow(c, px, py, 20, col, 0.4 * a * s); dab(c, px, py, 3, 3, 0, '#fffbe8', a * s); }
  c.restore();
}
// ---- paint-bleed transition: the old picture dissolves away in spreading, soft-edged blooms of wet paint ----
function paintBleed(c, from, k, i) {
  const e = sm(k), m = lbuf('mask'), mx = m.getContext('2d'); mx.setTransform(1, 0, 0, 1, 0, 0); mx.globalAlpha = 1; mx.globalCompositeOperation = 'copy'; mx.drawImage(from, 0, 0);
  mx.globalCompositeOperation = 'destination-out'; mx.filter = 'blur(18px)'; mx.fillStyle = '#000';
  for (let b = 0; b < 7; b++) { const h1 = hash(i * 13 + b * 3.3), h2 = hash(i * 7 + b * 5.1), h3 = hash(b * 9.9 + i), bx = FW * (0.1 + 0.8 * h1), by = FH * (0.1 + 0.8 * h2), st = h3 * 0.35;
    const kk = clamp((e - st) / (1 - st)), R = kk * Math.hypot(FW, FH) * (0.45 + 0.35 * h3); if (R <= 0) continue;
    mx.beginPath(); for (let j = 0; j <= 56; j++) { const an = j / 56 * TAU, rr = R * (1 + 0.22 * noise1(Math.cos(an) * 1.6 + Math.sin(an) * 1.1 + b * 5 + i) + 0.07 * Math.sin(an * 9 + b)), px = bx + Math.cos(an) * rr, py = by + Math.sin(an) * rr; j ? mx.lineTo(px, py) : mx.moveTo(px, py); }
    mx.closePath(); mx.fill(); }
  mx.filter = 'none'; mx.globalCompositeOperation = 'source-over'; c.drawImage(m, 0, 0);
  c.globalCompositeOperation = 'overlay'; c.globalAlpha = 0.35 * Math.sin(Math.PI * k); c.drawImage(TEX.brush[i % 3], 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
}

// ---- keep the characters' colour (owner, Dec 6 2026: "too much flares making the main characters lose the real vibrant colour"):
// every figure is also stamped into a mask; the finish takes a clean copy of the frame before bloom / shafts / glare / light leak,
// and puts most of it back on the characters, so the light plays on the set while the faces and clothes stay true ----
let FIG_MASK = null, FIG_ANY = false;
function figMaskReset() { if (!FIG_MASK) FIG_MASK = mk(W, H); const x = FIG_MASK.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H); FIG_ANY = false; }
function figMaskAdd(ctx, A, a) {
  if (typeof scene === 'undefined' || ctx.canvas !== scene) return; if (!FIG_MASK) figMaskReset();
  const x = FIG_MASK.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = a; x.globalCompositeOperation = 'source-over'; x.drawImage(A, 0, 0); x.globalAlpha = 1; FIG_ANY = true;
}
let FIG_FRAME = null;   // { cr, cam } of the frame being finished (main.js finishArt)
function figClean(fctx) {
  if (!FIG_ANY || !FIG_FRAME) return; const c = lbuf('figClean'), x = c.getContext('2d');
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'copy'; x.drawImage(fctx.canvas, 0, 0);
  const m = lbuf('figMaskF'), mx = m.getContext('2d'), { cr, cam } = FIG_FRAME;   // the mask in frame space: same window + camera as the art
  mx.setTransform(1, 0, 0, 1, 0, 0); mx.globalAlpha = 1; mx.globalCompositeOperation = 'source-over'; mx.clearRect(0, 0, FW, FH);
  if (cam) { mx.translate(FW / 2 + (cam.dx || 0), FH / 2 + (cam.dy || 0)); mx.rotate(cam.rot || 0); mx.scale(cam.z || 1, cam.z || 1); mx.translate(-FW / 2, -FH / 2); }
  mx.filter = 'blur(2px)'; mx.drawImage(FIG_MASK, cr.x, cr.y, FW, FH, -10, -18, FW + 20, FH + 36); mx.filter = 'none'; mx.setTransform(1, 0, 0, 1, 0, 0);
  x.globalCompositeOperation = 'destination-in'; x.drawImage(m, 0, 0); x.globalCompositeOperation = 'source-over'; c._ok = true;
}
function figRestore(fctx, k) {
  const c = LBUF.figClean; if (!c || !c._ok) return; c._ok = false;
  fctx.save(); fctx.setTransform(1, 0, 0, 1, 0, 0); fctx.globalCompositeOperation = 'source-over'; fctx.globalAlpha = k; fctx.drawImage(c, 0, 0); fctx.restore();
}
