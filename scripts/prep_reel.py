"""Prepare a reel ahead of recording: script.json + research notes + a data-driven shots.js (kbAuto in the series art).
Usage (Python): sys.path.insert(0, "scripts"); from prep_reel import reel; reel(code=..., title=..., category=..., shots=[...], claims=[...], research=..., vis_js=...)
The category must be in channel.json → categories (badge label + colour). Narration units carry expressive tags; {"cta": True} adds the end card."""
import json, os, subprocess, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from channel import C, ROOT, SID, SER
CAT = {c["name"]: c for c in C.get("categories", [])}
PREP = C.get("prep", {})   # channel.json → prep: {"cta_units": [...], "source_title": [...]} (the channel's end-card line and source-card title)

def reel(code, title, category, shots, claims, research, vis_js, photos=None, media=None, avoid=(), verify_note="",
         caption="", yt_title="", comment="", tags=(), thumb=None, score_prompt="", hooks=None, kind="R"):
    d = f"{SER}/reels/{code}"
    if not os.path.exists(d):
        subprocess.run(["python3", "make_reel.py", "new", SID, code, title], cwd=f"{ROOT}/studio", check=True, capture_output=True)
    os.makedirs(f"{d}/src", exist_ok=True)
    cat = CAT[category]
    out = []
    for i, s in enumerate(shots, 1):
        if s.get("cta"):
            cu = PREP.get("cta_units", ["[excited] Follow for more!"]); out.append({"id": i, "voice": "narrator", "hi": " ".join(re.sub(r"\[[^\]]+\]\s*", "", u) for u in cu), "en": "", "units": cu, "cta": True, "lead": 0.3, "tail": 0.7, "min": 3.7}); continue
        units = s["units"]
        hi = " ".join(re.sub(r"\[[^\]]+\]\s*", "", u) for u in units)
        sh = {"id": i, "voice": "narrator", "hi": hi, "en": s["en"], "units": units, "lead": 0.15, "tail": 0.45 if s.get("reveal") else 0.3, "unit_gap": 0.3}
        for k in ("card", "cite", "min"):
            if k in s: sh[k] = s[k]
        if s.get("reveal"): sh.update({"signature_unit": len(units) - 1, "no_cut": [len(units) - 1], "reveal": True})
        out.append(sh)
    script = {
        "reel": code, "title": title, "series": SID, "fps": 24, "status": "PREPARED — sources checked by web search; voice pending",
        "source": " · ".join(dict.fromkeys(c["ref"].split(";")[0].strip() for c in claims)),
        "source_card": {"title": PREP.get("source_title", ["SOURCES", "CHECKED"]), "sub": " · ".join(dict.fromkeys(c["ref"].split(";")[0].strip() for c in claims))[:60], "edition": "SOURCES CHECKED"},
        "category": category, "layout": "safe_v2",
        "claims": [{**c, "verified": True} for c in claims], "shots": out,
        "hook_options": hooks or [], "thumbnail": thumb or {},
        "score": {"engine": "elevenlabs music_v1", "file": "audio/score.mp3", "duration_s": 70, "gain": 2.0, "duck": 0.6, "prompt": score_prompt},
        "avoid": list(avoid), "verify_note": verify_note, "caption": caption, "youtube_title": yt_title, "comment_prompt": comment,
        "hashtags": list(tags), "media": media or []}
    if kind == "M": script["kind_hint"] = "myth_buster"
    json.dump(script, open(f"{d}/src/script.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    ph = ", ".join(f"{k}: '{v}'" for k, v in (photos or {}).items())
    js = f"""// ===== {code} · {title} ({category}) — data-driven (kbAuto in series/art) =====
const KB_SAFE = true;                                   // safe-zone layout (v2)
const KB_MOTION = true;                                 // motion kit: living camera, whip cuts, progress bar, beat sparkles
const SUB_STYLE = {{ maxW: 640, bottom: 1400 }};
const CAT = {{ label: {json.dumps(category.upper())}, col: '{cat["color"]}' }};
const PHOTOS = {{ {ph} }};
function buildScenes() {{ return kbAutoScenes(); }}
{vis_js.strip()}
const SHOTS = kbAuto(VIS);
"""
    open(f"{d}/src/shots.js", "w", encoding="utf-8").write(js)
    open(f"{SER}/research/{code}.md", "w", encoding="utf-8").write(research.strip() + "\n")
    print(code, "written:", sum(len(u) for s in out for u in s["units"]), "chars per take")
    # Auto Vox per topic (owner, 10 Dec 2026): Vox-topic categories start from a Vox draft (the kbAuto file is kept as shots_kbauto_old.js)
    try:
        from channel import C as _C
        _cats = {c["name"]: c["id"] for c in _C.get("categories", [])}
        if _cats.get(json.load(open(f"{d}/src/script.json", encoding="utf-8")).get("category")) in _C.get("vox_categories", ["HIS", "MON", "WRD", "INV", "FIRST"]):
            import subprocess; subprocess.run([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), "vox_draft.py"), code], check=False)
    except Exception as e: print("vox draft skipped:", e)
