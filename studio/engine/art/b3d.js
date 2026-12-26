// ===== 3D figures (trial, Dec 22 2026): frames rendered in Blender (engine/b3d) stand in for the drawn figure =====
// reel/src/b3d.json: { "sprites": [{ "shot": 1, "ch": "karna", "dir": "b3d/s1", "fps": 15, "n": 75, "box": [x0, y0, x1, y1] }] }, box in figure heights
// (feet = 0, up = negative; the drawing faces right, like every rig). Only with LOOK=rich; no file = nothing changes.
const B3D = [];
// 3D sets (engine/b3d/palace.py): one still per time of day, drawn as a set layer; its lamp flames flicker
const HALL3 = {};
async function b3dHalls() {
  for (const k of ['day', 'night']) try { const im = new Image(); im.src = `palace_${k}.webp`; await im.decode(); const f = await (await fetch(`palace_${k}.json`)).json();
    const L = newLayer(0.5), g = L.x.createLinearGradient(0, 200, 0, 1250); (k === 'day' ? ['#5f8fd6', '#a9c8ec', '#fbdcae'] : ['#0a1238', '#1a2860', '#4a5aa0']).forEach((c, i) => g.addColorStop(i / 2, c)); L.x.fillStyle = g; L.x.fillRect(-M, -M, W + 2 * M, H + 2 * M);
    if (k === 'night') for (let i = 0; i < 60; i++) dab(L.x, hash(i * 7) * W, 850 + hash(i * 13) * 260, 1.6, 1.6, 0, '#eaf0ff', 0.8);
    L.x.drawImage(im, -M, -M, W + 2 * M, H + 2 * M); HALL3[k] = { L, flames: f.flames }; } catch (e) { console.log('3D set missing, painted set used:', k); }
}
function hall3(ctx, k, cam, t, mid) {   // false = no 3D set: the reel draws its painted one
  const S = HALL3[k]; if (!S) return false; drawLayer(ctx, cam, S.L);
  withCam(ctx, cam, S.L.depth, c => { c.save(); c.globalCompositeOperation = 'lighter'; S.flames.forEach(([x, y, r], i) => { const q = 0.75 + 0.25 * noise1(t * 6 + i * 3.7); glow(c, x, y, r * 7 * q, '#ffb050', (k === 'night' ? 0.3 : 0.14) * q); }); c.restore(); });
  withCam(ctx, cam, 0.6, mid); return true;
}
async function b3dLoad() {
  if (typeof RICH !== 'function' || !RICH()) return; const r = await fetch('b3d.json'); if (!r.ok) return;
  b3dHook(); await b3dHalls();
  const J3 = await r.json();
  for (const s of J3.sprites) try { s.im = await Promise.all([...Array(s.n)].map(async (_, i) => { const m = new Image(); m.src = `${s.dir}/${String(i).padStart(4, '0')}.webp`; await m.decode(); return m; })); B3D.push(s); } catch (e) { console.log('3D frames missing, drawn figure used:', s.dir); }
}
let B3D_ON = false;   // the figure being drawn is a 3D frame: it is already lit, so the drawn figures' shading pass is skipped
if (typeof hfShade === 'function') { const _hf = hfShade; hfShade = function (...a) { if (!B3D_ON) _hf(...a); }; }
if (typeof hfFaceLight === 'function') { const _fl = hfFaceLight; hfFaceLight = function (...a) { if (!B3D_ON) _fl(...a); }; }   // no cream glow over a face that Blender has lit
// which shot is being drawn, and when in it: the closing CTA and the verse bands redraw other shots, so this follows the SHOTS call, not the timeline
let B3D_AT = [0, 0], B3D_GIFT = 1;   // B3D_GIFT: 0..1, the gift is on his palm (3D props are part of the frames)
function b3dHook() { for (const id of Object.keys(SHOTS)) { const f = SHOTS[id]; SHOTS[id] = function (ctx, u, ...a) { const o = B3D_AT; B3D_AT = [+id, u]; try { return f(ctx, u, ...a); } finally { B3D_AT = o; } }; } }
const _figureBody3 = figureBody;
figureBody = function (x, ch, p) {
  const u = B3D_AT[1], s = B3D.find(q => q.shot === B3D_AT[0] && CH[q.ch] === ch); B3D_ON = !!s; if (!s) return _figureBody3(x, ch, p);
  const i = Math.max(0, Math.min(s.n - 1, Math.floor(u * s.fps + 1e-6))), [a, b, c, d] = s.box; x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(s.im[i], a, b, c - a, d - b);
  B3D_GIFT = s.gift === undefined ? 0 : clamp((u - s.gift) / 0.5 + (s.gift ? 0 : 1));
  return { hip: [0, -0.5], N: [0, -0.86], HC: s.head ? s.head[i] : [0.01, -0.91], handN: s.hand ? s.hand[i] : [0.1, -0.45], handF: [-0.15, -0.45], ftN: null, ftF: null };
};
// a 3D figure fades with the scene (ctx.globalAlpha); drawn figures keep ignoring it, as they always have
const _drawFigure3 = drawFigure;
drawFigure = function (ctx, ch, pose, pl, light = {}) { return _drawFigure3(ctx, ch, pose, pl, light.alpha === undefined && ctx.globalAlpha < 1 && B3D.some(q => q.shot === B3D_AT[0] && CH[q.ch] === ch) ? Object.assign({}, light, { alpha: ctx.globalAlpha }) : light); };
