#!/usr/bin/env python3
"""Idea bank: story ideas from the scriptures, scored for virality; the owner approves them on the Ideas page ("Claude's picks").
   python3 scripts/idea_bank.py push            upsert every studio/ideas/*.json into the app (keeps the owner's status: approved/dropped stay;
                                                 with channel.json → "ideas": {"auto_approve": true} new ideas go straight to "approved")
   python3 scripts/idea_bank.py approved        what the owner ticked "Make this" on (make these, highest score first)
   python3 scripts/idea_bank.py top [N]         the N best waiting picks (default 15)
Bank file: studio/ideas/<scripture slug>.json = {"scripture": "Mahabharata", "source": "...", "ideas": [
  {"slug": "mbh-karna-...", "title": "...", "hook": "...", "ref": "1.104", "why": "...", "parts": {"surprise": 5, "fame": 5, ...}}]}
Score = weighted parts (each 0-5): surprise 25, fame 20, emotion 15, proof 15, festival 10, fit 15 → 0-100. The rubric is in studio/ideas/README.md.
Refs in the bank are leads: every claim is still read in the text before a script is written (CLAUDE.md, accuracy first)."""
import glob, json, os, sys, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from channel import C, SUPA, STUDIO
W = {"surprise": 25, "fame": 20, "emotion": 15, "proof": 15, "festival": 10, "fit": 15}
H = {"apikey": os.environ.get("SUPABASE_SECRET", "proxy-injected"), "Content-Type": "application/json"}

def score(parts): return round(sum(W[k] * max(0, min(5, parts.get(k, 0))) / 5 for k in W))
def rest(method, q, body=None, prefer="return=minimal"):
    r = urllib.request.Request(f"{SUPA}/rest/v1/{q}", json.dumps(body).encode() if body is not None else None, {**H, "Prefer": prefer}, method=method)
    b = urllib.request.urlopen(r, timeout=60).read(); return json.loads(b) if b else None

def bank():
    for f in sorted(glob.glob(os.path.join(STUDIO, "ideas", "*.json"))):
        d = json.load(open(f, encoding="utf-8"))
        for i in d["ideas"]: yield d["scripture"], i

cmd = sys.argv[1] if len(sys.argv) > 1 else "top"
if cmd == "push":
    rows, seen = [], set()
    for scr, i in bank():
        assert i["slug"] not in seen, f"duplicate slug {i['slug']}"; seen.add(i["slug"])
        body = f"{i['title']}\n{i.get('hook', '')}\n{scr} {i.get('ref', '')}".strip()[:4000]
        rows.append({"source": "claude", "slug": i["slug"], "scripture": scr, "title": i["title"], "hook": i.get("hook"), "ref": i.get("ref"),
                     "why": i.get("why"), "score_parts": i.get("parts"), "score": score(i.get("parts", {})), "body": body,
                     "tags": [scr.lower().replace(" ", "-")], "created_by": "claude"})
    for k in range(0, len(rows), 200):
        rest("POST", "ideas?on_conflict=slug", rows[k:k + 200], prefer="resolution=merge-duplicates,return=minimal")   # status not sent: the owner's ticks stay
    auto = (C.get("ideas") or {}).get("auto_approve")      # channel.json → ideas.auto_approve: the owner approves every bank idea up front
    if auto: rest("PATCH", "ideas?source=eq.claude&status=eq.new", {"status": "approved"})
    print(f"pushed {len(rows)} ideas" + (" (all approved: channel.json → ideas.auto_approve)" if auto else ""))
elif cmd in ("approved", "top"):
    st = "approved" if cmd == "approved" else "new"; n = int(sys.argv[2]) if len(sys.argv) > 2 else (100 if cmd == "approved" else 15)
    rows = rest("GET", f"ideas?select=slug,scripture,title,ref,score,status&source=eq.claude&status=eq.{st}&order=score.desc&limit={n}", prefer="return=representation") or []
    if not rows: print("nothing approved yet" if cmd == "approved" else "no picks waiting"); sys.exit()
    for r in rows: print(f"{r['score']:>3}  {r['scripture']:<16} {r['title']}   [{r['ref'] or ''}]  ({r['slug']})")
else: sys.exit(__doc__)
