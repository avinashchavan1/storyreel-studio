#!/usr/bin/env python3
"""Auto Vox per topic (owner, 10 Dec 2026): write a first-draft Vox cut-paper shots.js for a scripted reel.
  python3 scripts/vox_draft.py <ID> [--force]
For a reel whose category is a Vox topic (channel.json → vox_categories; default HIS, MON, WRD, INV, FIRST) this reads
script.json (+ timeline.json words when recorded) and writes src/shots.js on the shared kit (studio/engine/art/vox.js):
  - theme from the category, claim-first tearing hook from shot 1's cards, loop on
  - one station per shot: the shot's cards as headline / strips (cued on its sentences), numbers from the English line as
    cut-paper glyph cards, the shot's real photos (script.json → media) as taped prints with a ring, Bean at the reveal
  - the last shot = VOX.endCard; a coverCard from the title; captions highlight numbers
The draft is a starting point: refine the stations by hand (word cues with VOX.word, devices, capAnchors) and check with stills.
Keeps the old file as src/shots_kbauto_old.js. Refuses published reels (PLAYBOOK 45) and non-Vox topics (use --force)."""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from channel import C, SER, refuse_if_published

def js(s): return json.dumps(s, ensure_ascii=False)

def main(code, force=False):
    refuse_if_published(code, "Vox draft")
    d = f"{SER}/reels/{code}/src"; S = json.load(open(f"{d}/script.json", encoding="utf-8"))
    cats = {c["name"]: c["id"] for c in C.get("categories", [])}
    cat = cats.get(S.get("category"), S.get("category")); vox_cats = C.get("vox_categories", ["HIS", "MON", "WRD", "INV", "FIRST"])
    if cat not in vox_cats and not force: sys.exit(f"{code}: category {S.get('category')} ({cat}) is not a Vox topic {vox_cats}; use --force")
    shots = [s for s in S["shots"]]; last = shots[-1]["id"]
    media = {}
    for m in S.get("media", []):
        f = os.path.basename(m["file"])
        if f.endswith((".jpg", ".png")) and os.path.exists(f"{d}/{f}"): media.setdefault(m.get("shot"), []).append((re.sub(r"\W", "", f.rsplit(".", 1)[0].replace("proof_", "")) or "p", f, m.get("credit", "")))
    photos = {k: f for v in media.values() for k, f, _ in v}
    cards = lambda s: [c[0] if isinstance(c, list) else c for c in (s.get("card") or []) if c]
    first = cards(shots[0]) or [S.get("title", "")]
    kicker, claim = (first[0], first[1:]) if len(first) > 1 else ("", [first[0]])
    out = [f"// ===== {code} · {S.get('title', '')} — VOX draft (scripts/vox_draft.py, {S.get('category')}). Refine the stations, then check with stills. =====",
           "const KB_SAFE = true;", "const KB_MOTION = false;", "const SUB_STYLE = { maxW: 640, bottom: 1400 };",
           "const { C: VC, SY, stp, pop, inn, SENT, paper, strip, head, marker, doodle, ring, tape, credit, glyph, print } = VOX;", ""]
    cols = ["MUSTARD", "TERRA", "SKY", "CREAM"]
    st_names = []
    for i, s in enumerate(shots):
        sid = s["id"]; name = f"st{i}"; st_names.append(name)
        if sid == last and (s.get("cta") or i == len(shots) - 1):
            out.append(f"function {name}(c, T, B) {{ VOX.endCard(c, T, SY({i}), B.st[{i}]); }}"); continue
        ns = max(1, len(s.get("units") or [1])); cs = cards(s)
        L = [f"function {name}(c, T, B) {{   // {s.get('en', '')[:110]}", f"  const y = SY({i}), t0 = B.st[{i}], cue = k => SENT({sid}, Math.min(k, {ns}));"]
        if not cs and s.get("en"): cs = [" ".join(re.sub(r"[^\w\s'-]", "", s["en"]).split()[:3]).upper()]
        if cs: L.append(f"  head(c, {js(cs[0][:26])}, 540, y + 470, {{ size: {96 if len(cs[0]) < 16 else 74}, s: pop(T, cue(1) + 0.1, 0.35), rot: -0.02 }});")
        for j, txt in enumerate(cs[1:3]):
            L.append(f"  strip(c, {js(txt[:30])}, 540, y + {560 + j * 80}, {{ s: pop(T, cue({min(j + 2, ns)}) + {0.2 + j * 0.3:.1f}), col: VC.{cols[j % 4]}, font: '800 40px Montserrat', ls: '4px', rot: {(-0.03 if j % 2 == 0 else 0.03)} }});")
        ph = media.get(sid, [])
        if ph:
            k, f, cr = ph[0]
            L.append(f"  const pr = print(c, '{k}', 540, y + 930, 560, T, cue(1) + 0.4, {{ rot: 0.03, push: 0.12, s: pop(T, cue(1) + 0.4, 0.4), cap: {js((cr or '')[:60])} }});")
            L.append(f"  if (pr) ring(c, 540, y + 930, 150, 90, inn(T, cue({min(2, ns)}) + 0.3, 0.5), VC.TERRA, 8);")
        else:
            unit = r"(?:st|nd|rd|th)?(?:\s+(?:century|centuries|years?|km|kilometres?|metres?|kg|tonnes?|crore|lakh|million|billion|percent|%|degrees?|people|days?|hours?|minutes?|seconds?|carats?|pieces?|squares?|languages?|countries))?"
            nums = [n.strip(" .,") for n in re.findall(r"\d[\d,.]*" + unit, s.get("en", ""), flags=re.I)][:2]
            for j, n in enumerate(nums):   # a number with its unit as one cut-paper card ("6th century", "2,000 years"), never a bare digit
                big, unit_txt = (re.match(r"([\d,.]+(?:st|nd|rd|th)?)\s*(.*)", n, re.I).groups())
                x = 540 + (j * 2 - (len(nums) - 1)) * 230
                L.append(f"  glyph(c, {js(big)}, {x}, y + 900, {200 if len(big) <= 4 else 140}, VC.PAPER, {{ font: 'Playfair', weight: 800, s: pop(T, cue({min(j + 1, ns)}) + 0.3), rot: {(-0.04 if j % 2 == 0 else 0.04)} }});")
                if unit_txt: L.append(f"  strip(c, {js(unit_txt.upper())}, {x}, y + 1050, {{ s: pop(T, cue({min(j + 1, ns)}) + 0.5), col: VC.{cols[(j + 1) % 4]}, font: '800 36px Montserrat', ls: '4px', rot: 0.02 }});")
            if not nums:   # no number: the line's key sentence on a paper note (refine by hand into a device)
                sent = re.split(r"(?<=[.!?])\s+", s.get("en", "").replace("...", "…"))
                note = max(sent, key=len)[:90] if sent else ""
                if note: L.append(f"  VOX.paper(c, 540, y + 930, 760, 300, VC.PAPER, {{ rot: -0.015, seed: {40 + i}, s: pop(T, cue({ns}) + 0.1, 0.4), lift: 1.2 }});\n  if (T > cue({ns}) + 0.1) {{ c.save(); c.font = 'italic 600 44px PlayfairI, Playfair'; c.fillStyle = VC.INK; c.textAlign = 'center'; const ws = {js(note)}.split(' '); let ln = '', yy = y + 870; for (const w of ws) {{ if (c.measureText(ln + w).width > 660) {{ c.fillText(ln, 540, yy); ln = ''; yy += 56; }} ln += w + ' '; }} c.fillText(ln, 540, yy); c.restore(); }}")
        if s.get("reveal") or "kya baat" in s.get("en", "").lower():
            L.append(f"  VOX.buddy(c, 860, y + 1120, 0.8, T, {{ pose: 'cheer', at: cue({ns}), out: B.st[{i + 1}] - 0.3, look: [540, y + 600], seed: {i} }});")
        L.append("}"); out += L
    out += ["", f"const STATIONS = [{', '.join(st_names)}];", "", "const SHOTS = VOX.reel({",
            f"  photos: {js(photos)},", f"  tagText: {js(C.get('name', '').upper())},",
            f"  theme: {js(cat)},",
            f"  hook: {{ tear: true, kicker: {js(kicker[:30].upper())}, claim: {js([c[:22] for c in claim][:3] or [S.get('title', '')[:22]])} }},",
            "  loop: true,", "  stations: STATIONS,",
            "  focus: (B, add) => B.st.forEach((t, i) => { add(t, 540, i, 960, 1.0); add(t + 1.2, 540, i, 940, 1.04); }),",
            "  punches: B => [], sounds: B => [],",
            "  blocks: [[820, 600, 520, 1100, 'TERRA', 0.12], [60, 2600, 340, 1100, 'SKY', -0.06], [900, 3500, 420, 600, 'MUSTARD', 0.09], [860, 4600, 560, 1000, 'TERRA', 0.07], [60, 6300, 320, 1200, 'SKY', -0.05], [900, 8300, 480, 1100, 'CREAM', 0.1], [200, 9500, 420, 700, 'TERRA', -0.12], [880, 10600, 520, 1000, 'SKY', 0.08], [160, 12300, 500, 900, 'MUSTARD', -0.09], [880, 14300, 480, 1000, 'CREAM', 0.08]],",
            "  near: [[-60, 900, 260, 520, 'TERRA', 0.2], [1130, 2300, 240, 600, 'CREAM', -0.15], [1150, 5200, 260, 560, 'MUSTARD', 0.18], [-70, 6700, 280, 600, 'CREAM', 0.12], [1140, 8000, 300, 520, 'TERRA', -0.2], [-80, 12000, 300, 600, 'TERRA', 0.16]],",
            f"  cover: c => VOX.coverCard(c, {{ claim: {js([w[:14] for w in (S.get('title', '') or '').split(':')[0].split()[:2]] or ['?'])}, sub: {js((first[1] if len(first) > 1 else '')[:22].upper())}, bean: 'point' }}),",
            "});", "function buildScenes() { return VOX.load(); }", ""]
    p = f"{d}/shots.js"
    if os.path.exists(p) and not os.path.exists(f"{d}/shots_kbauto_old.js"): os.rename(p, f"{d}/shots_kbauto_old.js")
    open(p, "w", encoding="utf-8").write("\n".join(out))
    S.setdefault("thumbnail", {}).update({"frame": "1.5s", "plain": True}); json.dump(S, open(f"{d}/script.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"{code}: Vox draft written ({len(shots)} stations, theme {cat}, photos {list(photos)}) -> {p}")

if __name__ == "__main__":
    main(sys.argv[1], "--force" in sys.argv)
