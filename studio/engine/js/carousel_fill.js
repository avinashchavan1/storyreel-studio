// Eight type-led carousel themes that FILL the frame (owner, Dec 21 2026: "better fonts", "lots of empty spaces", one colour per post/scripture).
// Each theme = one font pairing + one palette per post (carousel.json "palette", else series.json "carousel_palette").
// Every text block is a [data-fit] zone: carousel.js grows its font-size until it fills the zone; children are sized in em.
// Photo slides are full-bleed (or a full-width photo panel); slides without a photo get a colour field + one giant numeral/letter.
const pal = (th, c) => th.pals[c.C.palette] || Object.values(th.pals)[0];
const vars = (p) => Object.entries(p).map(([k, v]) => `--${k}:${v}`).join(';');
const n2 = (i) => String(i + 1).padStart(2, '0');
const PH = (c, s, css = '') => s.bg ? `<img src="${c.pic(s.bg)}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:${s.bg_pos || '50% 50%'};${css};${s.bg_css || ''}">` : '';
const IMG = (c, s, css = '') => `<img src="${c.pic(s.bg)}" style="width:100%;height:100%;object-fit:cover;object-position:${s.bg_pos || '50% 50%'};display:block;${css};${s.bg_css || ''}">`;
const Z = (o) => `<div class="z" data-fit data-h="${o.h}" data-top="${o.top}" data-max="${o.max || 72}" data-v="${o.v || 'top'}" style="position:absolute;left:${o.l ?? 64}px;right:${o.r ?? 64}px;top:${o.top}px;${o.st || ''}">${o.html}</div>`;

// The words of each slide, in em units, so a zone scales them together.
const words = {
  hook: (c, s) => `<div class="kk">${c.esc(c.C.tag || 'Myth vs Text')}</div><div class="hw" data-fitw>${c.rich(s.word)}</div><div class="ln">${c.rich(s.the)}</div>${s.box ? `<div class="bxw"><span class="bx">${c.richb(s.box)}&nbsp;→</span></div>` : ''}`,
  text: (c, s) => `<div class="kk ch">${c.esc(s.chapter || '')}</div><div class="hw" data-fitw>${c.rich(s.word || '')}</div><div class="ln">${c.richb(s.big || '')}</div>${(s.text || []).map((t) => `<div class="ln2">${c.richb(t)}</div>`).join('')}${s.circles ? `<div class="cr">${s.circles.map(([t, b]) => `<div><span>${c.esc(t)}</span><b>${c.esc(b)}</b></div>`).join('')}</div>` : ''}${s.ref ? `<div class="rf">${c.esc(s.ref)}</div>` : ''}${s.box ? `<div class="bxw"><span class="bx">${c.richb(s.box)}</span></div>` : ''}`,
  verse: (c, s) => `<div class="kk ch">${c.esc(s.chapter || '')}</div><div class="hw hv" data-fitw>${c.rich(s.word || '')}</div><div class="rf">${c.esc(s.source)} · ${c.esc(s.ref)}</div><div class="dv">${s.lines.map(c.esc).join('<br>')}</div><div class="en">${c.esc(s.en)}</div><div class="bxw"><span class="bx">${c.richb(s.meaning)}</span></div>`,
  cta: (c, s) => `<div class="ln">${c.richb(s.big || '')}</div><div class="kk" style="margin-top:.9em">${c.esc(s.comment_lead || 'Comment')}</div><div class="cw" data-fitw>${c.esc(s.word_cta)}</div><div class="q">${c.esc(s.question || '')}</div>`,
};
const top = (c, s, i, cls) => `<div class="${cls}" style="position:absolute;top:46px;left:64px;right:64px;display:flex;justify-content:space-between;z-index:2"><span>${i ? `<span class="num">${n2(i)} · ${c.esc(s.chapter || '')}</span>` : c.esc(c.C.brand || '')}</span><span class="num">${i + 1}/${c.C.slides.length}</span></div>`;
const hdl = (c, cls) => `<div class="${cls}" style="position:absolute;left:64px;bottom:44px">${c.esc(c.C.handle || '')}</div>`;
const theme = (o) => { const th = { pals: o.pals, css: o.css };
  th.frame = (c, i, n, inner) => `<div style="position:absolute;inset:0;${vars(pal(th, c))}">${inner}</div>`;
  for (const t of ['hook', 'text', 'verse', 'cta']) th[t] = (c, s, i) => (s.bg ? o.photo : o.type)(c, s, i, words[t](c, s), t);
  return th; };

// 1 DESI POSTER: Teko (Indian film-poster condensed caps) + Eczar (Indian serif). Full-bleed photo, deep colour rising from the bottom.
const DESI = {
  pals: { saffron: { a: '#ff8a00', d: '#160800', tb: '#ff8a00', tt: '#160800', ta: '#ffffff' }, peacock: { a: '#18c5c0', d: '#001a1c', tb: '#0b6f72', tt: '#ffffff', ta: '#ffd35a' }, crimson: { a: '#ff3d4f', d: '#170206', tb: '#b3122a', tt: '#ffffff', ta: '#ffd35a' }, indigo: { a: '#8f9cff', d: '#05061a', tb: '#2c3192', tt: '#ffffff', ta: '#ffd35a' } },
  css: () => `.z{color:var(--t,#fff)}.kk{font:600 .5em teko;letter-spacing:.2em;text-transform:uppercase;color:var(--a)}.hw{font:700 3.6em/.78 teko;text-transform:uppercase;margin-top:.12em}.hv{font-size:2.6em}
    .hw em,.ln em,.ln b,.ln2 b{color:var(--a);font-style:normal}.ln{font:600 1em/1.2 eczar;margin-top:.3em}.ln2{font:500 .8em/1.25 eczar;margin-top:.3em}.bxw{margin-top:.55em}
    .bx{display:inline-block;background:var(--a);color:var(--d);font:600 .9em/1 teko;text-transform:uppercase;padding:.18em .45em .06em;letter-spacing:.02em}.bx b{font-weight:700}
    .rf{font:500 .48em teko;letter-spacing:.2em;text-transform:uppercase;opacity:.85;margin-top:.5em}.dv{font:700 .95em/1.45 Mukta;color:var(--a);margin-top:.2em}.en{font:500 .82em/1.25 eczar;margin-top:.3em}
    .cw{font:700 4em/.82 teko;color:var(--a);text-transform:uppercase}.q{font:600 .75em eczar;opacity:.9;margin-top:.3em}
    .cr{display:flex;gap:.35em;margin-top:.5em}.cr div{flex:1;border:.06em solid var(--a);padding:.35em .2em .2em;text-align:center;font:500 .55em eczar}.cr b{display:block;font:700 1.7em/.95 teko;text-transform:uppercase;color:var(--a)}
    .tp{font:600 30px teko;letter-spacing:.2em;text-transform:uppercase;color:#fff}.hd{font:500 28px teko;letter-spacing:.1em;color:#fffc}`,
  photo: (c, s, i, w, t) => `${PH(c, s)}<div style="position:absolute;inset:0;background:linear-gradient(180deg,#0006 0%,#0000 18%,#0000 32%,color-mix(in srgb,var(--d) 88%,transparent) 62%,var(--d) 100%)"></div>${top(c, s, i, 'tp')}${Z({ top: t === 'verse' ? 380 : 560, h: t === 'verse' ? 860 : 680, v: 'bottom', max: 70, html: w })}${i ? hdl(c, 'hd') : ''}`,
  type: (c, s, i, w) => `<div style="position:absolute;inset:0;--t:var(--tt);--a:var(--ta);--d:var(--tb);background:radial-gradient(ellipse at 20% 0%,#ffffff30,#0000 55%),var(--tb)">
    <div style="position:absolute;right:-60px;bottom:-230px;font:700 1150px/1 teko;color:transparent;-webkit-text-stroke:5px color-mix(in srgb,var(--tt) 18%,transparent)">${n2(i)}</div>${top(c, s, i, 'tp')}${Z({ top: 150, h: 1060, v: 'center', max: 84, html: w })}${hdl(c, 'hd')}</div>`,
};
const desi = theme(DESI);

// 1b DESI ART (Dec 21 2026): Desi Poster tuned for painted images (oil painting / graphic novel). Same layout and fonts;
// deep, rich scripture colours instead of flat bright fields, a warm lamp-glow on text slides, gold for the Devanagari and highlights.
const ART = { saffron: { a: '#ff9a1f', d: '#1a0a02', tb: '#8f3800', tt: '#fff3e2', ta: '#ffd35a' }, peacock: { a: '#2fd0c0', d: '#021819', tb: '#0b4648', tt: '#f0fffd', ta: '#ffd35a' },
  crimson: { a: '#ff4d58', d: '#1a0306', tb: '#690a18', tt: '#fff1f1', ta: '#ffd35a' }, indigo: { a: '#9fabff', d: '#05061a', tb: '#1e1c5c', tt: '#f2f2ff', ta: '#ffd35a' } };
const artType = (c, s, i, w) => `<div style="position:absolute;inset:0;--t:var(--tt);--a:var(--ta);--d:var(--tb);background:radial-gradient(ellipse 90% 60% at 50% 0%,#ffc85a40,#0000 70%),radial-gradient(ellipse at 50% 120%,#0008,#0000 60%),var(--tb)">
    <div class="num" style="position:absolute;right:-60px;bottom:-230px;font:700 1150px/1 teko;color:transparent;-webkit-text-stroke:5px color-mix(in srgb,var(--ta) 22%,transparent)">${n2(i)}</div>${top(c, s, i, 'tp')}${Z({ top: 150, h: 1060, v: 'center', max: 84, html: w })}${hdl(c, 'hd')}</div>`;
// No slide numbers on Desi Art (owner, Dec 21 2026: "don't put any numbers, say 1/7 or two of seven"): counter, chapter labels and the big numeral hidden.
const NONUM = '.num,.ch{display:none!important}';
const desiart = theme({ ...DESI, pals: ART, type: artType, css: () => DESI.css() + NONUM });
// 1c DESI ART SERIF: the same, with Rozha One (Indian display serif) for the big words, closer to the oil-painting look.
const desiserif = theme({ ...DESI, pals: ART, type: artType, css: () => DESI.css() + NONUM + `.hw{font:400 2.9em/.95 rozha-one;text-transform:none}.hv{font-size:2.1em}.cw{font:400 3.1em/1 rozha-one;text-transform:none}.cr b{font:400 1.5em/1 rozha-one;text-transform:none}` });

// 2 ROYAL: Rozha One (Indian high-contrast display serif) + Eczar. Photo panel on top, a gold triple rule, deep royal colour below.
const royal = theme({
  pals: { maroon: { bg: '#4a0c15', g: '#f0b84f', t: '#fff1da' }, indigo: { bg: '#18194a', g: '#f2c45e', t: '#eef0ff' }, emerald: { bg: '#0b3a2c', g: '#f0c25a', t: '#effbf2' } },
  css: () => `.z{color:var(--t)}.kk{font:500 .42em eczar;letter-spacing:.32em;text-transform:uppercase;color:var(--g)}.hw{font:400 2.9em/.95 rozha-one;color:var(--g)}.hv{font-size:2.2em}.hw em{font-style:normal;color:var(--t)}
    .ln{font:600 1em/1.22 eczar;margin-top:.3em}.ln em,.ln b,.ln2 b{color:var(--g);font-style:normal;font-weight:800}.ln2{font:500 .8em/1.25 eczar;margin-top:.3em}.bxw{margin-top:.6em}
    .bx{display:inline-block;border:.05em solid var(--g);font:600 .72em/1.25 eczar;padding:.3em .6em}.bx b{color:var(--g)}.rf{font:500 .4em eczar;letter-spacing:.25em;text-transform:uppercase;color:var(--g);margin-top:.5em}
    .dv{font:700 .95em/1.45 Mukta;color:var(--g);margin-top:.2em}.en{font:500 .82em/1.25 eczar;margin-top:.3em}.cw{font:400 3.2em/1 rozha-one;color:var(--g)}.q{font:500 .72em eczar;opacity:.85}
    .cr{display:flex;gap:.35em;margin-top:.55em}.cr div{flex:1;border:.05em solid var(--g);border-radius:2em 2em .3em .3em;padding:.9em .2em .35em;text-align:center;font:500 .5em eczar}.cr b{display:block;font:400 1.6em/1.05 rozha-one;color:var(--g)}
    .tp{font:500 22px eczar;letter-spacing:.3em;text-transform:uppercase;color:var(--g)}.hd{font:500 24px eczar;letter-spacing:.12em;color:var(--g)}
    .rule{position:absolute;left:0;right:0;height:14px;border-top:3px solid var(--g);border-bottom:3px solid var(--g)}.rule:after{content:'';position:absolute;left:0;right:0;top:3px;border-top:2px solid var(--g)}`,
  photo: (c, s, i, w, t) => { const ph = t === 'verse' ? 440 : 700; return `<div style="position:absolute;inset:0;background:radial-gradient(ellipse at 50% 100%,#ffffff14,#0000 60%),var(--bg)"></div><div style="position:absolute;left:0;right:0;top:0;height:${ph}px">${IMG(c, s)}</div><div style="position:absolute;left:0;right:0;top:0;height:${ph}px;background:linear-gradient(#0008,#0000 25%)"></div><div class="rule" style="top:${ph}px"></div>${top(c, s, i, 'tp')}${Z({ top: ph + 56, h: 1350 - ph - 56 - 100, v: 'center', max: 66, html: w })}${i ? hdl(c, 'hd') : ''}`; },
  type: (c, s, i, w) => `<div style="position:absolute;inset:0;background:radial-gradient(ellipse at 50% 20%,#ffffff18,#0000 60%),var(--bg)"></div><div style="position:absolute;left:-30px;top:-260px;font:400 1300px/1 rozha-one;color:color-mix(in srgb,var(--g) 9%,transparent)">“</div>
    <div style="position:absolute;inset:26px;border:2px solid color-mix(in srgb,var(--g) 60%,transparent)"></div>${top(c, s, i, 'tp')}${Z({ top: 150, h: 1060, v: 'center', max: 84, html: w })}${hdl(c, 'hd')}`,
});

// 3 MAGAZINE: Instrument Serif (fashion-magazine serif, roman + italic) + Bricolage Grotesque. Full-bleed photos, paper type slides.
const magazine = theme({
  pals: { ink: { a: '#ff5a36', p: '#f4efe6', k: '#111' }, plum: { a: '#c06bff', p: '#f3eef5', k: '#160f1c' }, sea: { a: '#2fc4ff', p: '#eef3f5', k: '#0c161b' } },
  css: () => `.z{color:var(--t,#fff)}.kk{font:700 .4em bricolage-grotesque;letter-spacing:.24em;text-transform:uppercase;color:var(--a)}.hw{font:400 3.7em/.86 instrument-serif;letter-spacing:-.02em}.hv{font-size:2.6em}
    .hw em{font-family:instrument-serifi;color:var(--a)}.ln{font:700 1em/1.15 bricolage-grotesque;letter-spacing:-.02em;margin-top:.3em}.ln em,.ln b,.ln2 b{color:var(--a);font-style:normal}.ln2{font:500 .8em/1.25 bricolage-grotesque;margin-top:.3em}
    .bxw{margin-top:.6em}.bx{display:inline-block;background:var(--t,#fff);color:var(--k);font:700 .7em/1.25 bricolage-grotesque;padding:.35em .6em;border-radius:.2em}.bx b{color:var(--a)}.ty .bx{background:var(--k);color:var(--p)}
    .rf{font:600 .38em bricolage-grotesque;letter-spacing:.2em;text-transform:uppercase;opacity:.7;margin-top:.55em}.dv{font:700 .95em/1.45 Mukta;color:var(--a);margin-top:.2em}.en{font:400 1.05em/1.15 instrument-serifi;margin-top:.25em}
    .cw{font:400 3.6em/.9 instrument-serif;color:var(--a)}.q{font:600 .7em bricolage-grotesque;opacity:.85}
    .cr{display:flex;gap:.3em;margin-top:.55em}.cr div{flex:1;border-top:.08em solid currentColor;padding-top:.35em;font:600 .5em bricolage-grotesque;text-transform:uppercase;letter-spacing:.1em}.cr b{display:block;font:400 2em/1 instrument-serif;letter-spacing:0;text-transform:none;color:var(--a);margin-top:.15em}
    .tp{font:700 22px bricolage-grotesque;letter-spacing:.24em;text-transform:uppercase}.hd{font:600 24px bricolage-grotesque;opacity:.7}`,
  photo: (c, s, i, w, t) => `${PH(c, s)}<div style="position:absolute;inset:0;background:linear-gradient(180deg,#0007,#0000 20%,#0000 35%,#000d 70%,#000 100%)"></div><div style="color:#fff">${top(c, s, i, 'tp')}</div>${Z({ top: t === 'verse' ? 360 : 520, h: t === 'verse' ? 880 : 720, v: 'bottom', max: 68, html: w })}${i ? `<div style="color:#fff">${hdl(c, 'hd')}</div>` : ''}`,
  type: (c, s, i, w) => `<div class="ty" style="position:absolute;inset:0;background:var(--p);color:var(--k);--t:var(--k)"><div style="position:absolute;right:-40px;top:40px;font:400 1000px/1 instrument-serifi;color:color-mix(in srgb,var(--a) 16%,transparent)">${i + 1}</div>
    <div style="position:absolute;left:64px;right:64px;top:110px;border-top:3px solid var(--k)"></div>${top(c, s, i, 'tp')}${Z({ top: 150, h: 1060, v: 'center', max: 84, html: w })}${hdl(c, 'hd')}</div>`,
});

// 4 BIG BOLD: Unbounded (wide, heavy) + Space Grotesk. A colour block packed with giant type, the photo in a rounded panel below it.
const bold = theme({
  pals: { lime: { a: '#c8ff3c', k: '#0d0d0d' }, pink: { a: '#ff5fae', k: '#0d0d0d' }, sky: { a: '#58b4ff', k: '#0d0d0d' } },
  css: () => `.z{color:var(--k)}.kk{font:700 .4em space-grotesk;letter-spacing:.2em;text-transform:uppercase}.hw{font:900 2.6em/.9 unbounded;text-transform:uppercase;letter-spacing:-.03em;margin-top:.1em}.hv{font-size:1.9em}
    .hw em{font-style:normal;-webkit-text-stroke:.04em var(--k);color:transparent}.ln{font:700 1em/1.12 space-grotesk;letter-spacing:-.02em;margin-top:.3em}.ln em,.ln b,.ln2 b{font-style:normal;background:var(--k);color:var(--a);padding:0 .15em}
    .ln2{font:500 .8em/1.25 space-grotesk;margin-top:.3em}.bxw{margin-top:.55em}.bx{display:inline-block;background:var(--k);color:var(--a);font:700 .7em/1.25 space-grotesk;padding:.35em .6em;border-radius:1em}.bx b{color:#fff}
    .rf{font:700 .38em space-grotesk;letter-spacing:.18em;text-transform:uppercase;opacity:.75;margin-top:.5em}.dv{font:700 .92em/1.45 Mukta;margin-top:.2em}.en{font:600 .8em/1.25 space-grotesk;margin-top:.3em}
    .cw{font:900 2.8em/.9 unbounded;text-transform:uppercase}.q{font:600 .7em space-grotesk}
    .cr{display:flex;gap:.3em;margin-top:.5em}.cr div{flex:1;background:var(--k);color:var(--a);border-radius:.8em;padding:.5em .2em;text-align:center;font:600 .5em space-grotesk}.cr b{display:block;font:900 1.15em/1.05 unbounded;color:#fff;text-transform:uppercase;margin-top:.2em}
    .tp{font:700 24px space-grotesk;letter-spacing:.14em;text-transform:uppercase;color:var(--k)}.hd{font:700 24px space-grotesk;color:var(--k)}`,
  photo: (c, s, i, w, t) => { const zt = t === 'verse' ? 760 : 680; return `<div style="position:absolute;inset:0;background:var(--a)"></div>${top(c, s, i, 'tp')}${Z({ top: 110, h: zt - 140, v: 'center', max: 74, html: w })}<div style="position:absolute;left:32px;right:32px;top:${zt}px;bottom:${i ? 96 : 32}px;border-radius:44px;overflow:hidden">${IMG(c, s)}</div>${i ? hdl(c, 'hd') : ''}`; },
  type: (c, s, i, w) => `<div style="position:absolute;inset:0;background:var(--a)"></div><div style="position:absolute;right:-70px;bottom:-120px;font:900 760px/1 unbounded;color:transparent;-webkit-text-stroke:6px color-mix(in srgb,var(--k) 14%,transparent)">${i + 1}</div>${top(c, s, i, 'tp')}${Z({ top: 150, h: 1060, v: 'center', max: 84, html: w })}${hdl(c, 'hd')}`,
});

// 5 FASHION: Abril Fatface (heavy high-contrast serif) + Syne. Black and white photo, one colour accent, words overlapping the picture.
const fashion = theme({
  pals: { gold: { a: '#e9c46a' }, red: { a: '#ff3b3b' }, blue: { a: '#5fa8ff' } },
  css: () => `.z{color:#fff}.kk{font:700 .4em syne;letter-spacing:.32em;text-transform:uppercase;color:var(--a)}.hw{font:400 3.3em/.86 abril-fatface;letter-spacing:-.01em;margin-top:.08em}.hv{font-size:2.4em}.hw em{font-style:normal;color:var(--a)}
    .ln{font:700 .95em/1.18 syne;margin-top:.35em;letter-spacing:-.01em}.ln em,.ln b,.ln2 b{color:var(--a);font-style:normal}.ln2{font:500 .78em/1.25 syne;margin-top:.3em}.bxw{margin-top:.6em}
    .bx{display:inline-block;border-left:.12em solid var(--a);padding:.05em 0 .05em .5em;font:700 .7em/1.25 syne}.bx b{color:var(--a)}.rf{font:700 .36em syne;letter-spacing:.28em;text-transform:uppercase;opacity:.75;margin-top:.55em}
    .dv{font:700 .92em/1.45 Mukta;color:var(--a);margin-top:.2em}.en{font:500 .8em/1.25 syne;margin-top:.3em}.cw{font:400 3.3em/.9 abril-fatface;color:var(--a)}.q{font:600 .65em syne;opacity:.85}
    .cr{display:flex;gap:.4em;margin-top:.55em}.cr div{flex:1;border-top:.1em solid var(--a);padding-top:.35em;font:600 .5em syne;letter-spacing:.06em;text-transform:uppercase}.cr b{display:block;font:400 1.7em/1 abril-fatface;text-transform:none;letter-spacing:0;margin-top:.15em}
    .tp{font:700 22px syne;letter-spacing:.3em;text-transform:uppercase;color:#fff}.hd{font:600 22px syne;letter-spacing:.14em;color:#fffb}`,
  photo: (c, s, i, w, t) => `<div style="position:absolute;inset:0;background:#000"></div>${PH(c, s, 'filter:grayscale(1) contrast(1.2) brightness(.9)')}<div style="position:absolute;inset:0;background:linear-gradient(180deg,#0009,#0000 22%,#0000 38%,#000c 68%,#000 100%)"></div>${top(c, s, i, 'tp')}${Z({ top: t === 'verse' ? 360 : 520, h: t === 'verse' ? 880 : 720, v: 'bottom', max: 68, html: w })}${i ? hdl(c, 'hd') : ''}`,
  type: (c, s, i, w) => `<div style="position:absolute;inset:0;background:#0a0a0a"></div><div style="position:absolute;left:-40px;bottom:-300px;font:400 1250px/1 abril-fatface;color:color-mix(in srgb,var(--a) 13%,transparent)">${c.esc((s.word || 'A')[0])}</div>${top(c, s, i, 'tp')}${Z({ top: 150, h: 1060, v: 'center', max: 84, html: w })}${hdl(c, 'hd')}`,
});

// 6 STADIUM: Big Shoulders Display (tall, sporty) + Epilogue. Full photo cut by a slanted colour band that holds the words.
const stadium = theme({
  pals: { orange: { a: '#ff5b14', k: '#0e0e0e' }, blue: { a: '#2463ff', k: '#ffffff' }, green: { a: '#13b36b', k: '#ffffff' } },
  css: () => `.z{color:var(--k)}.kk{font:800 .42em epilogue;letter-spacing:.2em;text-transform:uppercase}.hw{font:900 3.4em/.82 big-shoulders-display;text-transform:uppercase;letter-spacing:-.01em;margin-top:.05em}.hv{font-size:2.5em}
    .hw em{font-style:normal;color:transparent;-webkit-text-stroke:.03em var(--k)}.ln{font:800 .95em/1.15 epilogue;letter-spacing:-.02em;margin-top:.3em}.ln em,.ln b,.ln2 b{font-style:normal;text-decoration:underline;text-decoration-thickness:.12em;text-underline-offset:.12em}
    .ln2{font:500 .78em/1.25 epilogue;margin-top:.3em}.bxw{margin-top:.55em}.bx{display:inline-block;background:var(--k);color:var(--a);font:800 .68em/1.25 epilogue;padding:.3em .55em;text-transform:uppercase}.bx b{font-weight:900}
    .rf{font:700 .38em epilogue;letter-spacing:.18em;text-transform:uppercase;opacity:.8;margin-top:.5em}.dv{font:700 .9em/1.45 Mukta;margin-top:.2em}.en{font:600 .78em/1.25 epilogue;margin-top:.3em}
    .cw{font:900 3.6em/.85 big-shoulders-display;text-transform:uppercase}.q{font:700 .66em epilogue}
    .cr{display:flex;gap:.3em;margin-top:.5em}.cr div{flex:1;background:var(--k);color:var(--a);padding:.4em .2em;text-align:center;font:700 .5em epilogue;text-transform:uppercase}.cr b{display:block;font:900 1.9em/.95 big-shoulders-display}
    .tp{font:800 22px epilogue;letter-spacing:.2em;text-transform:uppercase;color:#fff;text-shadow:0 2px 10px #0008}.hd{font:700 22px epilogue}`,
  photo: (c, s, i, w, t) => { const y = t === 'verse' ? 380 : 640; return `${PH(c, s)}<div style="position:absolute;inset:0;background:var(--a);clip-path:polygon(0 ${y + 70}px,100% ${y - 30}px,100% 100%,0 100%)"></div>${top(c, s, i, 'tp')}${Z({ top: y + 90, h: 1350 - y - 90 - 100, v: 'center', max: 70, html: w })}<div style="color:var(--k)">${i ? hdl(c, 'hd') : ''}</div>`; },
  type: (c, s, i, w) => `<div style="position:absolute;inset:0;background:var(--a)"></div><div style="position:absolute;inset:0;background:repeating-linear-gradient(-12deg,#0000 0 60px,#ffffff10 60px 64px)"></div><div style="position:absolute;right:-30px;bottom:-200px;font:900 1100px/1 big-shoulders-display;color:color-mix(in srgb,var(--k) 12%,transparent)">${n2(i)}</div>${top(c, s, i, 'tp')}${Z({ top: 150, h: 1060, v: 'center', max: 84, html: w })}<div style="color:var(--k)">${hdl(c, 'hd')}</div>`,
});

// 7 STICKER: Dela Gothic One (chunky) + Epilogue. Bright paper, the photo in a thick black frame with a hard shadow, sticker labels.
const sticker = theme({
  pals: { sun: { a: '#ffcf33', b: '#ff6b3d', p: '#fff4d6' }, berry: { a: '#ff7ab6', b: '#7a3cff', p: '#ffeaf3' }, mint: { a: '#55e3a6', b: '#2b6cff', p: '#e8fbf2' } },
  css: () => `.z{color:#111}.kk{display:inline-block;font:800 .4em epilogue;letter-spacing:.16em;text-transform:uppercase;background:#111;color:var(--a);padding:.25em .6em;border-radius:1em}
    .hw{font:400 2.7em/.95 dela-gothic-one;letter-spacing:-.02em;margin-top:.15em;text-shadow:.06em .06em 0 var(--a)}.hv{font-size:2em}.hw em{font-style:normal;color:var(--b)}
    .ln{font:800 .95em/1.18 epilogue;letter-spacing:-.02em;margin-top:.3em}.ln em,.ln b,.ln2 b{font-style:normal;background:var(--a);padding:0 .12em}.ln2{font:600 .78em/1.25 epilogue;margin-top:.3em}
    .bxw{margin-top:.6em}.bx{display:inline-block;background:#fff;border:.06em solid #111;box-shadow:.12em .12em 0 #111;font:700 .68em/1.25 epilogue;padding:.35em .6em;border-radius:.4em}.bx b{color:var(--b)}
    .rf{font:700 .38em epilogue;letter-spacing:.14em;text-transform:uppercase;opacity:.7;margin-top:.5em}.dv{font:700 .92em/1.45 Mukta;color:var(--b);margin-top:.2em}.en{font:600 .78em/1.25 epilogue;margin-top:.3em}
    .cw{font:400 2.9em/.95 dela-gothic-one;color:var(--b);text-shadow:.06em .06em 0 var(--a)}.q{font:700 .66em epilogue}
    .cr{display:flex;gap:.35em;margin-top:.55em}.cr div{flex:1;background:#fff;border:.06em solid #111;box-shadow:.1em .1em 0 #111;border-radius:.6em;padding:.45em .2em;text-align:center;font:600 .5em epilogue}.cr b{display:block;font:400 1.25em/1.05 dela-gothic-one;color:var(--b);margin-top:.15em}
    .tp{font:800 22px epilogue;letter-spacing:.16em;text-transform:uppercase;color:#111}.hd{font:700 22px epilogue;color:#111}`,
  photo: (c, s, i, w, t) => { const ph = t === 'verse' ? 380 : 600; return `<div style="position:absolute;inset:0;background:radial-gradient(#0000001a 2px,#0000 2.5px) 0 0/30px 30px,var(--p)"></div>${top(c, s, i, 'tp')}<div style="position:absolute;left:52px;right:68px;top:100px;height:${ph}px;border:8px solid #111;border-radius:34px;overflow:hidden;box-shadow:16px 16px 0 #111">${IMG(c, s)}</div>${Z({ top: ph + 150, h: 1350 - ph - 150 - 96, v: 'center', max: 68, html: w })}${i ? hdl(c, 'hd') : ''}`; },
  type: (c, s, i, w) => `<div style="position:absolute;inset:0;background:radial-gradient(#0000001a 2px,#0000 2.5px) 0 0/30px 30px,var(--a)"></div><div style="position:absolute;right:-40px;bottom:-140px;font:400 860px/1 dela-gothic-one;color:#fff6">${i + 1}</div>${top(c, s, i, 'tp')}${Z({ top: 150, h: 1060, v: 'center', max: 84, html: w })}${hdl(c, 'hd')}`,
});

// 8 STORYBOOK: Gloock (warm book serif) + Young Serif. Warm paper, a full-width photo with a soft torn edge, a giant initial letter.
const storybook = theme({
  pals: { terracotta: { a: '#b8442a', p: '#f3e8d6', k: '#2a1a10' }, indigo: { a: '#2f3e8f', p: '#ecebe4', k: '#181a2a' }, forest: { a: '#2f6b3a', p: '#eef0e2', k: '#18231a' } },
  css: () => `.z{color:var(--k)}.kk{font:400 .42em young-serif;letter-spacing:.22em;text-transform:uppercase;color:var(--a)}.hw{font:400 3em/.92 gloock;letter-spacing:-.01em;margin-top:.08em}.hv{font-size:2.3em}.hw em{font-style:normal;color:var(--a)}
    .ln{font:400 1em/1.22 young-serif;margin-top:.3em}.ln em,.ln b,.ln2 b{color:var(--a);font-style:normal}.ln2{font:400 .8em/1.28 young-serif;margin-top:.3em}.bxw{margin-top:.55em}
    .bx{display:inline-block;background:var(--a);color:var(--p);font:400 .7em/1.28 young-serif;padding:.35em .65em;border-radius:.15em}.bx b{color:#fff}
    .rf{font:400 .38em young-serif;letter-spacing:.2em;text-transform:uppercase;opacity:.75;margin-top:.5em}.dv{font:700 .92em/1.45 Mukta;color:var(--a);margin-top:.2em}.en{font:400 .82em/1.25 young-serif;margin-top:.3em}
    .cw{font:400 3.1em/.95 gloock;color:var(--a)}.q{font:400 .68em young-serif;opacity:.85}
    .cr{display:flex;gap:.35em;margin-top:.55em}.cr div{flex:1;border:.05em solid var(--a);padding:.45em .2em;text-align:center;font:400 .52em young-serif;border-radius:.2em}.cr b{display:block;font:400 1.5em/1.05 gloock;color:var(--a);margin-top:.15em}
    .tp{font:400 22px young-serif;letter-spacing:.22em;text-transform:uppercase}.hd{font:400 22px young-serif;opacity:.7}`,
  photo: (c, s, i, w, t) => { const ph = t === 'verse' ? 440 : 680; return `<div style="position:absolute;inset:0;background:var(--p)"></div><div style="position:absolute;left:0;right:0;top:0;height:${ph}px;-webkit-mask:linear-gradient(#000 calc(100% - 60px),#0000)">${IMG(c, s)}</div><div style="color:#fff;text-shadow:0 2px 8px #0009">${top(c, s, i, 'tp')}</div>${Z({ top: ph + 10, h: 1350 - ph - 10 - 96, v: 'center', max: 66, html: w })}${i ? hdl(c, 'hd') : ''}`; },
  type: (c, s, i, w) => `<div style="position:absolute;inset:0;background:var(--p)"></div><div style="position:absolute;right:-20px;top:-120px;font:400 1150px/1 gloock;color:color-mix(in srgb,var(--a) 11%,transparent)">${c.esc((s.word || 'A')[0])}</div><div style="color:var(--k)">${top(c, s, i, 'tp')}</div>${Z({ top: 150, h: 1060, v: 'center', max: 84, html: w })}${hdl(c, 'hd')}`,
});

module.exports = { desi, desiart, desiserif, royal, magazine, bold, fashion, stadium, sticker, storybook };
