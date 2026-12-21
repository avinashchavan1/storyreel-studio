// Carousel themes (owner, Dec 21 2026: keep 1 Manuscript, 2 Museum, 3 Big type, 5 Fact-check; Manuscript first).
// Each theme: css(ctx) + one template per slide type (hook | text | verse | cta). ctx gives helpers and the carousel.
// Copy rule (owner, Dec 21 2026): simple, catchy English for an Indian audience; short lines, no literary phrasing.
// Photos: public-domain only (studio/assets/photos/photos.json); no credit on the slide, credit in the caption.

const pad = (n) => String(n).padStart(2, '0');

const manuscript = {
  css: ({ img }) => `
    .s{background:#e9dcc0;color:#2a1d12}
    .paper{position:absolute;inset:-40px;background:url(${img.paper}) center/cover;filter:sepia(.35) contrast(.9) brightness(1.05);opacity:.4}
    .veil{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 45%,#efe4cbee 30%,#e9dcc0b8 70%,#d9c59ccc)}
    .top{position:absolute;top:56px;left:72px;right:72px;display:flex;justify-content:space-between;font:700 22px Mont;letter-spacing:.3em;text-transform:uppercase;color:#7a2a16}
    .rule{position:absolute;left:72px;right:72px;height:2px;background:#7a2a16}
    .foot{position:absolute;bottom:60px;left:72px;right:72px;display:flex;justify-content:space-between;font:700 22px Mont;color:#7a2a16}
    .b{position:absolute;left:72px;right:72px}
    h1{font:400 100px/1.02 Play;letter-spacing:-.01em}
    h1 em,h2 em{font-family:PlayI;font-style:normal;color:#a3311a}
    h2{font:400 66px/1.12 Play}
    .sub{font:600 38px/1.4 Mont;color:#3b2a1c}
    .p{font:500 36px/1.45 Mont;color:#3b2a1c;margin-top:28px}.p b,.sub b,.m b{color:#a3311a;font-weight:800}
    .k{font:800 22px Mont;letter-spacing:.28em;text-transform:uppercase;color:#7a2a16}
    .seal{position:absolute;width:150px;height:150px;border-radius:50%;border:4px solid #a3311a;color:#a3311a;display:flex;align-items:center;justify-content:center;text-align:center;font:800 20px/1.25 Mont;letter-spacing:.12em;transform:rotate(-12deg);background:#efe4cb90}
    .inset{border:3px solid #2a1d12;box-shadow:10px 10px 0 #2a1d12;background-size:cover;background-position:center 30%;filter:sepia(.12)}
    .deva{font:700 60px/1.5 Mukta;color:#a3311a}
    .tr{font:italic 500 24px/1.4 Mont;color:#7a2a16b0;margin-top:10px}
    .en{font:400 46px/1.32 PlayI;color:#2a1d12;margin-top:40px}
    .m{font:600 38px/1.42 Mont;color:#2a1d12;margin-top:18px}
    .swipe{position:absolute;right:72px;bottom:140px;background:#2a1d12;color:#efe4cb;font:800 28px Mont;padding:16px 30px;border-radius:40px}
    .pill{display:inline-block;border:3px solid #2a1d12;border-radius:40px;padding:14px 28px;font:800 26px Mont;margin-right:16px}
    .pill.on{background:#a3311a;border-color:#a3311a;color:#fff}`,
  frame: (c, i, n, inner) => `<div class="paper"></div><div class="veil"></div>
    <div class="top"><span>${c.esc(c.C.brand || '')}</span><span>${pad(i + 1)} / ${pad(n)}</span></div><div class="rule" style="top:104px"></div>
    ${inner}<div class="rule" style="bottom:110px"></div><div class="foot"><span>${c.esc(c.C.handle || '')}</span><span>${c.esc(c.C.tag || 'Myth vs Text')}</span></div>`,
  hook: (c, s) => `
    <div class="b" style="top:170px"><h1>${c.rich(s.title)}</h1>${s.sub ? `<p class="sub" style="margin-top:34px;max-width:860px">${c.richb(s.sub)}</p>` : ''}</div>
    ${s.inset ? `<div class="b inset" style="top:${s.inset_top ?? 760}px;height:${s.inset_h ?? 360}px;right:${s.inset ? 260 : 72}px;background-image:url(${c.pic(s.inset)});${s.inset_pos ? `background-position:${s.inset_pos}` : ''}"></div>` : ''}
    <div class="seal" style="right:72px;bottom:${s.inset ? 300 : 240}px">MYTH<br>vs<br>TEXT</div>
    <div class="swipe" style="${s.inset ? 'bottom:140px' : ''}">Swipe &rarr;</div>`,
  text: (c, s) => `
    <div class="b" style="top:170px">${s.kicker ? `<div class="k">${c.esc(s.kicker)}</div>` : ''}
      <h2 style="margin-top:22px">${c.rich(s.big)}</h2>${(s.text || []).map((p) => `<p class="p">${c.richb(p)}</p>`).join('')}
      ${s.ref ? `<div class="k" style="margin-top:26px;letter-spacing:.12em;opacity:.8">${c.esc(s.ref)}</div>` : ''}</div>
    ${s.inset ? `<div class="b inset" style="bottom:170px;height:${s.inset_h ?? 400}px;background-image:url(${c.pic(s.inset)});${s.inset_pos ? `background-position:${s.inset_pos}` : ''}"></div>` : ''}`,
  verse: (c, s) => `
    <div class="b" style="top:170px">${s.kicker ? `<div class="k">${c.esc(s.kicker)}</div>` : ''}
      ${s.lead ? `<p class="p" style="margin-top:20px">${c.richb(s.lead)}</p>` : ''}
      <div class="k" style="margin-top:40px;letter-spacing:.18em">${c.esc(s.source)} · ${c.esc(s.ref)}</div>
      <div class="deva" style="margin-top:14px">${s.lines.map(c.esc).join('<br>')}</div>${s.translit ? `<div class="tr">${c.esc(s.translit)}</div>` : ''}
      <div class="en">${c.esc(s.en)}</div>
      <div style="width:160px;height:2px;background:#7a2a16;margin:44px 0 30px"></div>
      <div class="k">What it means</div><p class="m">${c.richb(s.meaning)}</p></div>`,
  cta: (c, s) => `
    <div class="b" style="top:170px">${s.kicker ? `<div class="k">${c.esc(s.kicker)}</div>` : ''}
      ${s.big ? `<h2 style="margin-top:22px">${c.rich(s.big)}</h2>` : ''}${(s.text || []).map((p) => `<p class="p">${c.richb(p)}</p>`).join('')}</div>
    <div class="b" style="bottom:170px">${s.question ? `<h2 style="font-size:56px;color:#a3311a">${c.rich(s.question)}</h2>` : ''}
      <div style="margin-top:40px"><span class="pill on">Save this</span><span class="pill">Follow for more</span></div></div>`,
};

const museum = {
  css: () => `
    .s{background:#f3f1ec;color:#141414}
    .b{position:absolute;left:90px;right:90px}
    .no{font:700 22px Mont;letter-spacing:.2em;color:#8a8278;text-transform:uppercase}
    h1{font:500 76px/1.08 Play;letter-spacing:-.015em}h2{font:500 60px/1.12 Play}
    h1 em,h2 em{font-family:PlayI;font-style:normal}
    .hr{height:1px;background:#14141440}
    .p{font:500 34px/1.5 Mont;color:#222;margin-top:22px}.p b,.m b{font-weight:800}
    .frame{position:absolute;left:90px;right:90px;background-size:cover;background-position:center;box-shadow:0 30px 60px #0003}
    .card{background:#fff;padding:56px 54px;box-shadow:0 20px 50px #0002}
    .deva{font:700 54px/1.5 Mukta}.tr{font:italic 500 24px Mont;color:#5b554d;margin-top:6px}
    .m{font:500 34px/1.5 Mont;color:#222}
    .pill{display:inline-block;border:2px solid #141414;border-radius:40px;padding:12px 26px;font:700 24px Mont;letter-spacing:.08em;margin-right:14px}.pill.on{background:#141414;color:#fff}
    .foot{position:absolute;left:90px;right:90px;bottom:70px;display:flex;justify-content:space-between;font:600 22px Mont;color:#5b554d}`,
  frame: (c, i, n, inner) => `${inner}<div class="foot"><span>${c.esc(c.C.handle || '')}</span><span>${i + 1} / ${n}</span></div>`,
  hook: (c, s) => `${s.inset ? `<div class="frame" style="top:110px;height:600px;background-image:url(${c.pic(s.inset)});${s.inset_pos ? `background-position:${s.inset_pos}` : ''}"></div>` : ''}
    <div class="b" style="top:${s.inset ? 780 : 260}px"><div class="no">Exhibit 01 · Myth vs Text</div><h1 style="margin-top:20px">${c.rich(s.title)}</h1>
    <div class="hr" style="margin:30px 0 22px"></div>${s.sub ? `<p class="p" style="margin-top:0">${c.richb(s.sub)}</p>` : ''}</div>`,
  text: (c, s) => `<div class="b" style="top:110px"><div class="no">${c.esc(s.kicker || '')}</div><h2 style="margin-top:20px">${c.rich(s.big)}</h2>
    ${(s.text || []).map((p) => `<p class="p">${c.richb(p)}</p>`).join('')}</div>
    ${s.inset ? `<div class="frame" style="bottom:150px;height:440px;background-image:url(${c.pic(s.inset)});${s.inset_pos ? `background-position:${s.inset_pos}` : ''}"></div>` : ''}`,
  verse: (c, s) => `<div class="b" style="top:110px"><div class="no">${c.esc(s.kicker || 'The source')}</div></div>
    <div class="b card" style="top:190px"><div class="no" style="color:#141414">${c.esc(s.source)} · ${c.esc(s.ref)}</div>
      <div class="deva" style="margin-top:24px">${s.lines.map(c.esc).join('<br>')}</div>${s.translit ? `<div class="tr">${c.esc(s.translit)}</div>` : ''}
      <div class="hr" style="margin:30px 0"></div><h2 style="font-size:48px">${c.esc(s.en)}</h2></div>
    <div class="b m" style="bottom:160px"><b>What it means.</b> ${c.richb(s.meaning)}</div>`,
  cta: (c, s) => `<div class="b" style="top:160px"><div class="no">${c.esc(s.kicker || '')}</div>${s.big ? `<h2 style="margin-top:20px">${c.rich(s.big)}</h2>` : ''}
    ${(s.text || []).map((p) => `<p class="p">${c.richb(p)}</p>`).join('')}</div>
    <div class="b" style="bottom:170px">${s.question ? `<h2>${c.rich(s.question)}</h2>` : ''}<div style="margin-top:34px"><span class="pill on">Save this</span><span class="pill">Follow</span></div></div>`,
};

const bigtype = {
  css: ({ img }) => `
    .s{background:#ff5b1f;color:#111}
    .grid{position:absolute;inset:0;background-image:linear-gradient(#0000001a 2px,transparent 2px),linear-gradient(90deg,#0000001a 2px,transparent 2px);background-size:135px 135px}
    .duo{position:absolute;right:-120px;bottom:-60px;width:800px;height:800px;background-size:cover;background-position:center 30%;filter:grayscale(1) contrast(1.4);mix-blend-mode:multiply;opacity:.45;border-radius:50%}
    .b{position:absolute;left:64px;right:64px}
    .tag{background:#111;color:#ff5b1f;font:800 26px Mont;letter-spacing:.16em;padding:12px 20px;display:inline-block;text-transform:uppercase}
    h1{font:900 120px/0.92 Mont;letter-spacing:-.045em;text-transform:uppercase}h2{font:900 74px/1.0 Mont;letter-spacing:-.035em}
    h1 em,h2 em{font-style:normal;color:#fff}
    .n{font:900 280px/0.8 Mont;letter-spacing:-.06em}
    .p{font:700 36px/1.3 Mont;margin-top:24px}.p b{color:#fff}
    .deva{font:700 62px/1.45 Mukta}.tr{font:italic 600 24px Mont;margin-top:6px}
    .bar{height:8px;background:#111;margin:36px 0}
    .foot{position:absolute;left:64px;right:64px;bottom:56px;display:flex;justify-content:space-between;font:800 24px Mont}`,
  frame: (c, i, n, inner) => `<div class="grid"></div>${inner}<div class="b" style="top:60px;display:flex;justify-content:space-between"><span class="tag">${c.esc(c.C.tag || 'Myth vs Text')}</span><span style="font:800 26px Mont">${i + 1}/${n}</span></div>
    <div class="foot"><span>${c.esc(c.C.handle || '')}</span><span>${i === 0 ? 'Swipe &rarr;' : ''}</span></div>`,
  hook: (c, s) => `${s.inset ? `<div class="duo" style="background-image:url(${c.pic(s.inset)});${s.inset_pos ? `background-position:${s.inset_pos}` : ''}"></div>` : ''}<div class="b" style="top:190px"><h1>${c.rich(s.title)}</h1></div>
    ${s.sub ? `<div class="b p" style="bottom:140px;max-width:620px">${c.richb(s.sub)}</div>` : ''}`,
  text: (c, s, i) => `<div class="b n" style="top:170px">${pad(i + 1)}</div><div class="b" style="top:460px">${s.kicker ? `<span class="tag">${c.esc(s.kicker)}</span>` : ''}
    <h2 style="margin-top:28px">${c.rich(s.big)}</h2>${(s.text || []).map((p) => `<p class="p">${c.richb(p)}</p>`).join('')}</div>`,
  verse: (c, s, i) => `<div class="b n" style="top:170px">${pad(i + 1)}</div><div class="b" style="top:460px"><span class="tag">${c.esc(s.source)} ${c.esc(s.ref)}</span>
    <div class="deva" style="margin-top:24px">${s.lines.map(c.esc).join('<br>')}</div>${s.translit ? `<div class="tr">${c.esc(s.translit)}</div>` : ''}
    <div class="bar"></div><h2 style="font-size:50px">${c.esc(s.en)}</h2><p class="p">${c.richb(s.meaning)}</p></div>`,
  cta: (c, s) => `<div class="b" style="top:190px">${s.kicker ? `<span class="tag">${c.esc(s.kicker)}</span>` : ''}${s.big ? `<h2 style="margin-top:28px">${c.rich(s.big)}</h2>` : ''}
    ${(s.text || []).map((p) => `<p class="p">${c.richb(p)}</p>`).join('')}</div>
    <div class="b" style="bottom:140px">${s.question ? `<h2 style="font-size:60px">${c.rich(s.question)}</h2>` : ''}<div class="p">SAVE IT. FOLLOW FOR MORE.</div></div>`,
};

const factcheck = {
  css: () => `
    .s{background:#0f1115;color:#f2f2f2}
    .ph{position:absolute;inset:0;background-size:cover;background-position:center 30%;filter:grayscale(.2) brightness(.4) blur(1px)}
    .b{position:absolute;left:64px;right:64px}
    .card{background:#fbfaf7;color:#14161a;border-radius:28px;padding:44px 48px;box-shadow:0 30px 80px #000a}
    .lab{font:800 22px Mont;letter-spacing:.2em;text-transform:uppercase}
    .myth{font:800 50px/1.15 Mont;text-decoration:line-through;text-decoration-color:#e5372a;text-decoration-thickness:7px;color:#6b6f78}
    h1,h2{font:800 58px/1.12 Mont;letter-spacing:-.02em}h2{font-size:50px}
    h1 em,h2 em{font-style:normal;background:#ffe066;padding:0 6px}
    .stamp{position:absolute;border:6px solid #e5372a;color:#e5372a;font:900 50px Mont;letter-spacing:.08em;padding:6px 24px;transform:rotate(-8deg);border-radius:10px;background:#fbfaf7e8}
    .ok{display:inline-flex;align-items:center;gap:12px;color:#138a52}.ok i{width:38px;height:38px;border-radius:50%;background:#138a52;color:#fff;display:inline-flex;align-items:center;justify-content:center;font:900 24px Mont;font-style:normal}
    .deva{font:700 50px/1.5 Mukta}.src{font:600 24px Mont;color:#555b66}
    .p{font:600 34px/1.42 Mont;margin-top:14px}.p b{background:#ffe066;padding:0 6px}
    .hr{height:2px;background:#e3e1db;margin:32px 0}
    .foot{position:absolute;left:64px;right:64px;bottom:66px;display:flex;justify-content:space-between;font:700 24px Mont}`,
  frame: (c, i, n, inner, s) => `${s.bg ? `<div class="ph" style="background-image:url(${c.pic(s.bg)})"></div>` : ''}
    <div class="b" style="top:64px;font:800 24px Mont;letter-spacing:.2em">${i === 0 ? 'FACT CHECK' : s.type === 'verse' ? 'EVIDENCE' : 'FACT CHECK'} · ${i + 1}/${n}</div>${inner}
    <div class="foot"><span>${c.esc(c.C.handle || '')}</span><span>${i === 0 ? 'Swipe &rarr;' : ''}</span></div>`,
  hook: (c, s) => `<div class="b card" style="top:300px"><div class="lab" style="color:#e5372a">What we heard</div><div class="myth" style="margin-top:16px">${c.esc(s.myth || '')}</div>
    <div class="hr"></div><div class="lab ok"><i>✓</i>What the text says</div><h1 style="margin-top:16px">${c.rich(s.title)}</h1>${s.sub ? `<div class="src" style="margin-top:20px">${c.richb(s.sub)}</div>` : ''}</div>
    <div class="stamp" style="right:70px;top:230px">${c.esc(s.stamp || 'NOT QUITE')}</div>`,
  text: (c, s) => `<div class="b card" style="top:220px">${s.kicker ? `<div class="lab" style="color:#555b66">${c.esc(s.kicker)}</div>` : ''}<h2 style="margin-top:16px">${c.rich(s.big)}</h2>
    ${(s.text || []).map((p) => `<p class="p">${c.richb(p)}</p>`).join('')}</div>`,
  verse: (c, s) => `<div class="b card" style="top:200px"><div class="lab ok"><i>✓</i>${c.esc(s.source)} · ${c.esc(s.ref)}</div>
    <div class="deva" style="margin-top:24px">${s.lines.map(c.esc).join('<br>')}</div>${s.translit ? `<div class="src" style="font-style:italic">${c.esc(s.translit)}</div>` : ''}
    <h2 style="margin-top:28px;font-size:44px">${c.esc(s.en)}</h2><div class="hr"></div><div class="lab" style="color:#555b66">Verdict</div><p class="p">${c.richb(s.meaning)}</p></div>`,
  cta: (c, s) => `<div class="b card" style="top:240px">${s.kicker ? `<div class="lab" style="color:#555b66">${c.esc(s.kicker)}</div>` : ''}${s.big ? `<h2 style="margin-top:16px">${c.rich(s.big)}</h2>` : ''}
    ${(s.text || []).map((p) => `<p class="p">${c.richb(p)}</p>`).join('')}<div class="hr"></div>${s.question ? `<h2 style="color:#e5372a">${c.rich(s.question)}</h2>` : ''}</div>`,
};


// 6 Editorial (owner, Dec 21 2026: "I was expecting themes like this", a magazine-style reference carousel): every slide is a
// full-bleed picture with its own colour mood (the colour flips slide to slide so the swipe never goes flat), a chapter label,
// a small lead word over a giant serif word, white callout boxes, and a big "comment WORD" ending.
// Slide fields (all optional): bg (art:6s | met_x), bg_pos "x% y%", bg_zoom (1 = cover), mood (ember|sky|crimson|night|cream|gold),
// chapter ("ONE"), the (small lead word), word (giant word), box (white callout), circles [[top, big], ...], word_cta (the comment word).
// Keep faces in the lower half (bg_pos/bg_zoom): the colour wash only covers the top, never the characters (vibrant rule).
const MOODS = { ember: ['#c2340f', '#e8541c'], sky: ['#2f6fa8', '#5d9bd1'], crimson: ['#5e0a10', '#9a1a1f'], night: ['#0d0a1a', '#251a3d'], gold: ['#7a4a06', '#c98a16'], cream: ['#e9e1d0', '#e9e1d0'] };
const editorial = {
  css: ({ img }) => `
    .s{background:#111;color:#fff}
    .bg{position:absolute;inset:0;background-repeat:no-repeat}
    .wash{position:absolute;inset:0}
    .grain{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 120%,#0000 40%,#0006)}
    .cnt{position:absolute;top:44px;right:48px;background:#0007;color:#fff;font:600 24px Mont;padding:8px 18px;border-radius:30px}
    .ch{position:absolute;top:58px;left:72px;right:200px;display:flex;align-items:center;gap:26px;font:600 26px Mont;letter-spacing:.32em}
    .ch i{flex:1;height:2px;background:currentColor;opacity:.8}
    .b{position:absolute;left:72px;right:72px}
    .the{font:500 64px/1 Play;letter-spacing:-.01em}
    .word{font:700 158px/.92 Play;letter-spacing:-.035em;margin-top:2px}
    .word em,.h em{font-family:PlayI;font-style:normal;font-weight:400}
    .h{font:700 54px/1.1 Play;letter-spacing:-.01em}
    .sub{font:700 52px/1.14 Mont;letter-spacing:-.015em;margin-top:26px;text-shadow:0 2px 14px #0007}
    .sub b,.p b{font-weight:800}
    .p{font:500 40px/1.28 Mont;margin-top:22px;letter-spacing:-.01em;text-shadow:0 2px 12px #0006}
    .box{display:inline-block;background:#fff;color:#111;font:600 40px/1.25 Mont;padding:24px 32px;letter-spacing:-.01em}
    .box b{font-weight:800}
    .box.dark{background:#111;color:#fff}
    .circ{display:flex;gap:26px;margin-top:40px}
    .circ div{width:262px;height:262px;border-radius:50%;background:#fff;color:#111;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;font:600 28px/1.1 Mont;padding:0 18px}
    .circ div b{font:800 36px/1.08 Mont;margin-top:6px}
    .deva{font:700 50px/1.45 Mukta}
    .ref{font:700 22px Mont;letter-spacing:.24em;text-transform:uppercase;opacity:.85;text-shadow:0 2px 10px #0008}
    .en{font:400 50px/1.22 PlayI;margin-top:18px;text-shadow:0 2px 12px #0008}
    .swipe{position:absolute;right:72px;bottom:72px;background:#fff;color:#111;font:800 28px Mont;padding:16px 32px;border-radius:40px}
    .hdl{position:absolute;left:72px;bottom:84px;font:700 24px Mont;opacity:.9}
    .big{font:800 190px/.9 Mont;letter-spacing:-.04em;color:#ff5a1f;text-shadow:0 6px 30px #0008}`,
  bg: (c, s) => { if (!s.bg) return ''; const pos = s.bg_pos || '50% 50%';   // fills the slide (cover) at any photo shape; bg_zoom > 1 zooms in at bg_pos
    return `<img class="bg" src="${c.pic(s.bg)}" style="width:100%;height:100%;object-fit:cover;object-position:${pos};transform:scale(${s.bg_zoom || 1});transform-origin:${pos};filter:${s.bg_filter || 'saturate(1.08) contrast(1.04)'}">`; },
  wash: (s) => { const m = s.mood || 'night', [a, b] = MOODS[m] || MOODS.night, cut = s.wash ?? 52;
    return m === 'cream' ? `<div class="wash" style="background:${a}"></div>`
      : !s.bg ? `<div class="wash" style="background:linear-gradient(165deg,${b} 0%,${a} 62%,${a} 100%)"></div><div class="wash" style="background:radial-gradient(ellipse at 85% 15%,#fff2,#0000 55%)"></div>`   // no photo: a full colour type slide
      : `<div class="wash" style="background:linear-gradient(180deg,${a} 0%,${b}f0 ${cut * 0.7}%,${b}00 ${cut}%,#0000 70%,#000a 100%)"></div>`; },
  frame: (c, i, n, inner, s) => { const cream = s.mood === 'cream';
    return `${cream ? '' : editorial.bg(c, s)}${editorial.wash(s)}<div style="position:absolute;inset:0;color:${cream ? '#141414' : '#fff'}">
      ${s.chapter ? `<div class="ch"><span>${c.esc(s.chapter)}</span><i></i></div>` : ''}<div class="cnt">${i + 1}/${n}</div>${inner}
      ${i === 0 ? '' : `<div class="hdl" style="${cream ? '' : 'text-shadow:0 2px 10px #000c'}">${c.esc(c.C.handle || '')}</div>`}</div>`; },
  head: (c, s, top) => `<div class="b" style="top:${top}px">${s.the ? `<div class="the">${c.rich(s.the)}</div>` : ''}${s.word ? `<div class="word">${c.rich(s.word)}</div>` : ''}
      ${s.big ? `<div class="sub">${c.richb(s.big)}</div>` : ''}${(s.text || []).map((p) => `<p class="p">${c.richb(p)}</p>`).join('')}
      ${s.ref ? `<div class="ref" style="margin-top:20px;opacity:.75">${c.esc(s.ref)}</div>` : ''}</div>`,
  hook: (c, s) => `
    <div class="b" style="top:120px;text-align:center"><div class="ref">${c.esc(c.C.brand || '')} &nbsp;·&nbsp; ${c.esc(c.C.tag || 'Myth vs Text')}</div>
      <div class="word" style="font-size:${s.word_size || 190}px;margin-top:26px;text-shadow:0 6px 30px #0006">${c.rich(s.word || s.title)}</div>
      ${s.the ? `<div class="h" style="font-size:66px;margin-top:14px;text-shadow:0 4px 20px #0008">${c.rich(s.the)}</div>` : ''}</div>
    ${s.box ? `<div class="b" style="bottom:170px"><span class="box">${c.richb(s.box)}</span></div>` : ''}
    <div class="swipe">Swipe &rarr;</div><div class="hdl">${c.esc(c.C.handle || '')}</div>`,
  text: (c, s) => `${s.bg || s.circles ? editorial.head(c, s, 150) : editorial.head(c, { ...s, big: null, text: null, ref: null }, 150) + `<div class="b" style="top:${s.solo_top ?? 600}px"><div class="sub" style="font-size:${s.big_size || 78}px;line-height:1.1;text-shadow:none">${c.richb(s.big || '')}</div>${(s.text || []).map((p) => `<p class="p" style="font-size:48px;text-shadow:none">${c.richb(p)}</p>`).join('')}${s.ref ? `<div class="ref" style="margin-top:34px;opacity:.8;text-shadow:none">${c.esc(s.ref)}</div>` : ''}</div>`}
    ${s.circles ? `<div class="b" style="top:${s.circles_top ?? 640}px"><div class="circ">${s.circles.map(([t, b]) => `<div>${c.esc(t)}<b>${c.esc(b)}</b></div>`).join('')}</div></div>` : ''}
    ${s.box ? `<div class="b" style="bottom:${s.box_bottom ?? 150}px"><span class="box${s.mood === 'cream' ? ' dark' : ''}">${c.richb(s.box)}</span></div>` : ''}`,
  verse: (c, s) => `${editorial.head(c, { the: s.the, word: s.word, text: s.lead ? [s.lead] : [] }, 150)}
    <div class="b" style="top:${s.verse_top ?? 560}px"><div class="ref">${c.esc(s.source)} · ${c.esc(s.ref)}</div>
      <div class="deva" style="margin-top:12px;color:${s.mood === 'cream' ? '#a3311a' : '#ffd27a'}">${s.lines.map(c.esc).join('<br>')}</div>
      <div class="en">${c.esc(s.en)}</div></div>
    <div class="b" style="bottom:${s.box_bottom ?? 150}px"><span class="box${s.mood === 'cream' ? ' dark' : ''}">${c.richb(s.meaning)}</span></div>`,
  cta: (c, s) => `<div style="position:absolute;left:0;right:0;bottom:0;height:52%;background:linear-gradient(#0000,#000d 55%)"></div>${editorial.head(c, s, 150)}
    <div class="b" style="bottom:170px;text-align:center"><div style="font:700 52px Mont;text-shadow:0 3px 16px #000a">${c.esc(s.comment_lead || 'comment')}</div>
      <div class="big" style="${s.word_cta_size ? `font-size:${s.word_cta_size}px` : ''}">${c.esc(s.word_cta || 'YES')}</div>
      <div style="font:600 34px/1.3 Mont;margin-top:14px;text-shadow:0 3px 16px #000c">${c.richb(s.question || '')}</div></div>`,
};

module.exports = { manuscript, museum, bigtype, factcheck, editorial };
