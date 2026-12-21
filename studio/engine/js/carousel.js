// Carousel slides (Instagram / Facebook, 4:5, 1080x1350): REEL=<carousel dir> [THEME=name] node carousel.js
// Reads <carousel>/src/carousel.json; art frames come from the source reel (frames/clean_NNNN.png, rendered first by
// engine/py/carousel.py) and public-domain photos from studio/assets/photos. Writes out/<ID>_slide_NN.png.
// Themes: engine/js/carousel_themes.js (manuscript, museum, bigtype, factcheck, editorial) + carousel_styles.js (cinema, poster,
// split, scrapbook, newspaper, heritage, swiss, glow, soft, casefile). Palette: carousel.json palette, else series.json carousel_palette.
// Slide types: hook | text | verse | cta. In text, *word* marks the highlighted word.
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const THEMES = { ...require('./carousel_themes'), ...require('./carousel_styles'), ...require('./carousel_fill') };
const REEL = path.resolve(process.env.REEL || process.argv[2]);
const ENGINE = path.dirname(__dirname), FONTS = path.join(ENGINE, 'fonts'), PHOTOS = path.join(path.dirname(ENGINE), 'assets', 'photos');
const C = JSON.parse(fs.readFileSync(path.join(REEL, 'src', 'carousel.json'), 'utf8'));
if (!C.brand) { try { C.brand = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', '..', 'channel.json'), 'utf8')).name; } catch (e) { C.brand = ''; } }   // header text: the channel's name
const SRC = path.resolve(REEL, '..', C.from);
if (!C.palette) { try { C.palette = JSON.parse(fs.readFileSync(path.resolve(REEL, '..', '..', 'series.json'), 'utf8')).carousel_palette; } catch (e) { } }   // one colour per scripture (owner, Dec 21 2026)
if (process.env.PALETTE) C.palette = process.env.PALETTE;
const W = 1080, H = 1350, N = C.slides.length, TN = process.env.THEME || C.theme || 'manuscript', TH = THEMES[TN];
if (!TH) throw new Error(`unknown theme ${TN}: ${Object.keys(THEMES).join(', ')}`);
const url = (p) => 'file://' + p.split(path.sep).map(encodeURIComponent).join('/');
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const frameOf = (t) => { t = String(t); return t.endsWith('s') ? Math.round(parseFloat(t) * (C.fps || 24)) : parseInt(t, 10); };
function pic(ref) {                 // "art:6s" = a frame of the source reel's art; "met_37929" = a public-domain photo
  const f = String(ref).startsWith('art:') ? path.join(SRC, 'frames', `clean_${String(frameOf(ref.slice(4))).padStart(4, '0')}.png`) : path.join(PHOTOS, `${ref}.jpg`);
  if (!fs.existsSync(f)) throw new Error(`missing picture ${f} (art frames: run engine/py/carousel.py first)`);
  return url(f);
}
const ctx = { C, esc, pic, rich: (s) => esc(s).replace(/\*([^*]+)\*/g, '<em>$1</em>'), richb: (s) => esc(s).replace(/\*([^*]+)\*/g, '<b>$1</b>') };
const FONT_CSS = `
@font-face{font-family:Cinzel;src:url(${url(path.join(FONTS, 'Cinzel.ttf'))})}
@font-face{font-family:Mont;src:url(${url(path.join(FONTS, 'Montserrat.ttf'))})}
@font-face{font-family:Mukta;src:url(${url(path.join(FONTS, 'Mukta-Bold.ttf'))});font-weight:700}
@font-face{font-family:Play;src:url(${url(path.join(FONTS, 'Playfair.ttf'))})}
@font-face{font-family:PlayI;src:url(${url(path.join(FONTS, 'PlayfairItalic.ttf'))})}
${fs.readdirSync(FONTS).filter((f) => f.endsWith('.woff2')).map((f) => { const m = f.match(/^(.+)-(\d+)\.woff2$/); return `@font-face{font-family:${m[1]};src:url(${url(path.join(FONTS, f))});font-weight:${m[2]}}`; }).join('\n')}
*{margin:0;padding:0;box-sizing:border-box}html,body{width:${W}px;height:${H}px;overflow:hidden}
.s{position:relative;width:${W}px;height:${H}px;overflow:hidden;font-family:Mont}`;

(async () => {
  const out = path.join(REEL, 'out'); fs.mkdirSync(out, { recursive: true });
  const css = FONT_CSS + TH.css({ img: { paper: pic(C.paper || 'met_37903') } });
  const browser = await chromium.launch(); const page = await browser.newPage({ viewport: { width: W, height: H } });
  const warn = [];
  for (let i = 0; i < N; i++) {
    const s = C.slides[i], inner = TH[s.type](ctx, s, i);
    const html = `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body><div class="s">${TH.frame(ctx, i, N, inner, s)}</div></body></html>`;
    const tmp = path.join(out, '_slide.html'); fs.writeFileSync(tmp, html);
    await page.goto(url(tmp)); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(150);
    await page.evaluate(() => {   // data-fit: grow the block's font-size (children in em) until it fills data-h px and its width
      for (const el of document.querySelectorAll('[data-fit]')) {
        const H = +el.dataset.h, ok = () => el.scrollHeight <= H && el.scrollWidth <= el.clientWidth + 1;
        let lo = +el.dataset.min || 14, hi = +el.dataset.max || 90;
        while (hi - lo > 1) { const m = (lo + hi) >> 1; el.style.fontSize = m + 'px'; if (ok()) lo = m; else hi = m; }
        el.style.fontSize = lo + 'px';
        el.querySelectorAll('[data-fitw]').forEach((w) => { let f = parseFloat(getComputedStyle(w).fontSize); while (w.scrollWidth > w.clientWidth + 1 && f > 10) { f *= 0.97; w.style.fontSize = f + 'px'; } });
        const v = el.dataset.v, t = +el.dataset.top; if (v === 'center') el.style.top = (t + (H - el.offsetHeight) / 2) + 'px'; if (v === 'bottom') el.style.top = (t + H - el.offsetHeight) + 'px';
      } });
    const bad = await page.evaluate(() => { const r = [], bs = [...document.querySelectorAll('.b')].map((b) => b.getBoundingClientRect());
      bs.forEach((b, k) => { if (b.bottom > 1350 - 100 || b.top < 100) r.push(`block ${k + 1} runs into the header/footer`);
        bs.forEach((o, j) => { if (j > k && b.left < o.right && o.left < b.right && b.top < o.bottom && o.top < b.bottom) r.push(`blocks ${k + 1} and ${j + 1} overlap`); }); });
      return r; });
    bad.forEach((b) => warn.push(`slide ${i + 1}: ${b}`));
    const f = path.join(out, `${C.code}_${process.env.THEME ? TN + '_' : ''}${process.env.PALETTE ? process.env.PALETTE + '_' : ''}slide_${String(i + 1).padStart(2, '0')}.png`);
    await page.screenshot({ path: f }); console.log('slide', f); fs.unlinkSync(tmp);
  }
  await browser.close();
  warn.forEach((w) => console.log('⚠', w));
})().catch((e) => { console.error(e); process.exit(1); });
