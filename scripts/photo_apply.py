#!/usr/bin/env python3
"""Photo finder, step 2: install the photos the owner approved in the app (reel page → Photos) for an UNPUBLISHED reel.
  python3 scripts/photo_apply.py <ID> [--dry]
kbAuto reels: each approved photo fills an EMPTY proof slot of its shot (`proof: { key, credit: '' }` in shots.js) through
  scripts/photo_add.py. No empty slot in that shot → a TODO is printed (add the slot by hand, rerun); the row stays 'approved'.
Vox reels (shots.js calls VOX.reel): the photo is downloaded to src/proof_<key>.jpg (photo_add.py: 1280px copy + script.json → media),
  added to the `photos:` map, and the exact VOX.print line to place in that shot's station is printed.
Installed rows are marked 'installed'. LOOK at every photo before rendering: no logos, text or identifiable people."""
import json, os, re, subprocess, sys, urllib.parse, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from channel import SID, SUPA, SER, refuse_if_published

H = {"apikey": os.environ.get("SUPABASE_SECRET", "proxy-injected"), "Authorization": "Bearer " + os.environ.get("SUPABASE_SECRET", "proxy-injected")}
def rest(method, q, body=None, prefer="return=representation"):
    r = urllib.request.Request(f"{SUPA}/rest/v1/{q}", json.dumps(body).encode() if body is not None else None, {**H, "Content-Type": "application/json", "Prefer": prefer}, method=method)
    b = urllib.request.urlopen(r, timeout=60).read(); return json.loads(b) if b else None

def key_for(title, used):
    """short unique key from the photo title: 'File:Chathurangam-1.jpg' → 'chathurangam'"""
    t = re.sub(r"^File:|\.[a-z]{3,4}$", "", title, flags=re.I).split(" · ")[-1]
    ws = [w for w in re.findall(r"[a-z]+", t.lower()) if len(w) > 2][:2] or ["photo"]
    k = "_".join(ws)[:20]; base, n = k, 2
    while k in used: k = f"{base}{n}"; n += 1
    used.add(k); return k

def shot_block(js, shot):
    """(start, end) of `  <shot>: { ... }` in a kbAuto SHOTS map (up to the next shot entry)"""
    m = re.search(r"^\s*%d:\s*\{" % shot, js, re.M)
    if not m: return None
    n = re.search(r"^\s*\d+:\s*\{", js[m.end():], re.M)
    return m.start(), m.end() + (n.start() if n else len(js) - m.end())

def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]; dry = "--dry" in sys.argv
    if not args: sys.exit(__doc__)
    code = args[0]
    refuse_if_published(code, "photo install")
    rows = rest("GET", f"reels?select=id,stage&series_id=eq.{urllib.parse.quote(SID)}&code=eq.{urllib.parse.quote(code)}")
    if not rows: sys.exit(f"{code}: not in the app")
    if rows[0]["stage"] == "published": sys.exit(f"REFUSED: {code} is published (frozen).")
    cands = rest("GET", f"photo_candidates?select=*&reel_id=eq.{rows[0]['id']}&status=eq.approved&order=shot,id")
    if not cands: print(f"{code}: no approved photos waiting."); return
    d = f"{SER}/reels/{code}/src"; shots_js = f"{d}/shots.js"
    js = open(shots_js, encoding="utf-8").read(); vox = "VOX.reel(" in js
    script = json.load(open(f"{d}/script.json", encoding="utf-8"))
    order = [sh["id"] for sh in script.get("shots", [])]
    used = set(re.findall(r"proof_([A-Za-z0-9_]+)\.jpg", js)) | {os.path.basename(m["file"])[6:-4] for m in script.get("media", []) if m["file"].startswith("src/proof_")}
    adder = os.path.join(os.path.dirname(os.path.abspath(__file__)), "photo_add.py")
    print(f"{code} · {'Vox' if vox else 'kbAuto'} · {len(cands)} approved")
    todo, done = [], 0
    for c in cands:
        src = f"nasa:{c['title'].split(' · ')[0]}" if c["source"] == "nasa" else c["title"]
        what = re.sub(r"^File:|\.[a-z]{3,4}$", "", c["title"], flags=re.I).split(" · ")[-1].replace("_", " ")[:80]
        if vox: key = key_for(c["title"], used)
        else:
            b = shot_block(js, c["shot"])
            slot = re.search(r"proof:\s*\{\s*key:\s*'([^']+)'[^}]*?credit:\s*''", js[b[0]:b[1]]) if b else None
            if not slot:
                todo.append(f"TODO shot {c['shot']}: no empty proof slot for “{what}” ({c['page_url']}). Add `proof: {{ key: '<key>', at: 0.3, len: 3.8, label: '…', credit: '' }}` to shot {c['shot']} in shots.js, then rerun.")
                continue
            key = slot.group(1)
        if dry: print(f"  would install shot {c['shot']} → {key} ← {src}"); continue
        r = subprocess.run([sys.executable, adder, code, key, src, str(c["shot"]), what], capture_output=True, text=True)
        if r.returncode:
            print(f"  FAILED shot {c['shot']} {src}: {r.stderr.strip()[-300:]}"); continue
        out = r.stdout.strip().splitlines()[-1]; credit = out.split(" | ")[1] if " | " in out else ""
        print("  ", out)
        js = open(shots_js, encoding="utf-8").read()
        note = f"installed as proof_{key}.jpg"
        if vox:
            m = re.search(r"photos:\s*\{([^}]*)\}", js)
            if m and f'"{key}"' not in m.group(1):
                inner = m.group(1).strip()
                js = js[:m.start(1)] + (inner + ", " if inner else "") + f'"{key}": "proof_{key}.jpg"' + js[m.end(1):]
                open(shots_js, "w", encoding="utf-8").write(js)
            elif not m: todo.append(f"TODO: shots.js has no `photos: {{}}` map; add \"{key}\": \"proof_{key}.jpg\" to VOX.reel's photos.")
            st = order.index(c["shot"]) if c["shot"] in order else c["shot"] - 1
            cap = credit.replace(" · Wikimedia · ", " / Wikimedia Commons · ").replace('"', "'")
            todo.append(f"PLACE in st{st}() (shot {c['shot']}):\n    const pr = print(c, '{key}', 540, y + 930, 560, T, cue(1) + 0.4, {{ rot: 0.03, push: 0.12, s: pop(T, cue(1) + 0.4, 0.4), cap: \"{cap}\" }});")
            note += f"; VOX.print line for st{st} to place by hand"
        rest("PATCH", f"photo_candidates?id=eq.{c['id']}", {"status": "installed", "note": note}, "return=minimal"); done += 1
    for t in todo: print(t)
    print(f"{code}: {done} installed, {len(todo)} note(s). LOOK at each photo, then render stills (make_reel.py stills {code}).")

if __name__ == "__main__":
    main()
