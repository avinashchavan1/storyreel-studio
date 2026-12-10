#!/usr/bin/env python3
"""Idea bank: story ideas from the scriptures, scored for virality; the owner approves them on the Ideas page ("Claude's picks").
   python3 scripts/idea_bank.py push            upsert every studio/ideas/*.json into the app (keeps the owner's status: approved/dropped stay;
                                                 with channel.json → "ideas": {"auto_approve": true} new ideas go straight to "approved")
   python3 scripts/idea_bank.py approved        what the owner ticked "Make this" on (make these, highest score first)
   python3 scripts/idea_bank.py top [N]         the N best waiting picks (default 15)
   python3 scripts/idea_bank.py rescore         re-score every bank idea in the app with the latest performance insights (perf_ideas.py runs this)
Bank file: studio/ideas/<scripture slug>.json = {"scripture": "Mahabharata", "source": "...", "ideas": [
  {"slug": "mbh-karna-...", "title": "...", "hook": "...", "ref": "1.104", "why": "...", "parts": {"surprise": 5, "fame": 5, ...}}]}
Score = weighted parts (each 0-5): surprise 25, fame 20, emotion 15, proof 15, festival 10, fit 15 → 0-100. The rubric is in studio/ideas/README.md.
  + perf: points from the latest perf_insights (scripts/perf_ideas.py): ideas in categories/styles that over-perform gain up to +11, under-performers
    lose up to -6, buckets with fewer than 2 posted reels stay neutral. Stored as score_parts.perf = {pts, why} ("Why this next" on the Ideas page).
    An idea's category = its "category" field, else its scripture/tags matched to channel.json → categories (id, name or hashtag).
Refs in the bank are leads: every claim is still read in the text before a script is written (CLAUDE.md, accuracy first)."""
import glob, json, os, sys, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from channel import C, SUPA, STUDIO, SID
W = {"surprise": 25, "fame": 20, "emotion": 15, "proof": 15, "festival": 10, "fit": 15}
H = {"apikey": os.environ.get("SUPABASE_SECRET", "proxy-injected"), "Content-Type": "application/json"}

def score(parts): return round(sum(W[k] * max(0, min(5, parts.get(k, 0) if isinstance(parts.get(k, 0), (int, float)) else 0)) / 5 for k in W))
def rest(method, q, body=None, prefer="return=minimal"):
    r = urllib.request.Request(f"{SUPA}/rest/v1/{q}", json.dumps(body).encode() if body is not None else None, {**H, "Prefer": prefer}, method=method)
    b = urllib.request.urlopen(r, timeout=60).read(); return json.loads(b) if b else None

def bank():
    for f in sorted(glob.glob(os.path.join(STUDIO, "ideas", "*.json"))):
        d = json.load(open(f, encoding="utf-8"))
        for i in d["ideas"]: yield d["scripture"], i

_BOOST = []
def boost():
    """the latest perf_insights boost table ({} when perf_ideas.py hasn't run or the table isn't there yet)"""
    if not _BOOST:
        try: r = rest("GET", f"perf_insights?select=created_at,boost:summary->boost&series_id=eq.{SID}&order=created_at.desc&limit=1", prefer="return=representation") or []
        except Exception: r = []
        _BOOST.append((r[0].get("boost") or {}) if r else {})
    return _BOOST[0]
def perf(category_hints):
    """(points, reason) for the first hint that names a channel category; None when there are no insights yet"""
    b = boost()
    if not b: return None
    from perf_ideas import idea_perf, cat_name
    cats = set((b.get("category") or {}).keys())
    hit = next((cat_name(h) for h in category_hints if h and cat_name(h) in cats), None)
    return idea_perf(hit, b) if hit else (0, "No channel category matched, so performance can't say (neutral)")
def with_perf(parts, hints):
    parts = {k: v for k, v in (parts or {}).items() if k != "perf"}; p = perf(hints)
    if p: parts["perf"] = {"pts": p[0], "why": p[1]}
    return parts, max(0, min(100, score(parts) + (p[0] if p else 0)))

cmd = sys.argv[1] if len(sys.argv) > 1 else "top"
if cmd == "push":
    rows, seen = [], set()
    for scr, i in bank():
        assert i["slug"] not in seen, f"duplicate slug {i['slug']}"; seen.add(i["slug"])
        body = f"{i['title']}\n{i.get('hook', '')}\n{scr} {i.get('ref', '')}".strip()[:4000]
        parts, sc = with_perf(i.get("parts"), [i.get("category"), scr, *(i.get("tags") or [])])
        rows.append({"source": "claude", "slug": i["slug"], "scripture": scr, "title": i["title"], "hook": i.get("hook"), "ref": i.get("ref"),
                     "why": i.get("why"), "score_parts": parts, "score": sc, "body": body,
                     "tags": [scr.lower().replace(" ", "-")], "created_by": "claude"})
    for k in range(0, len(rows), 200):
        rest("POST", "ideas?on_conflict=slug", rows[k:k + 200], prefer="resolution=merge-duplicates,return=minimal")   # status not sent: the owner's ticks stay
    auto = (C.get("ideas") or {}).get("auto_approve")      # channel.json → ideas.auto_approve: the owner approves every bank idea up front
    if auto: rest("PATCH", "ideas?source=eq.claude&status=eq.new", {"status": "approved"})
    print(f"pushed {len(rows)} ideas" + (" (all approved: channel.json → ideas.auto_approve)" if auto else ""))
elif cmd == "rescore":
    if not boost(): print("no perf_insights yet: run scripts/perf_ideas.py first (scores unchanged)"); sys.exit()
    rows = rest("GET", "ideas?select=id,slug,scripture,tags,score,score_parts&source=eq.claude", prefer="return=representation") or []
    moved = 0
    for r in rows:
        parts, sc = with_perf(r.get("score_parts"), [r.get("scripture"), *(r.get("tags") or [])])
        if parts != (r.get("score_parts") or {}) or sc != r.get("score"):
            rest("PATCH", f"ideas?id=eq.{r['id']}", {"score_parts": parts, "score": sc}); moved += 1
    print(f"re-scored {len(rows)} bank ideas with the latest performance insights ({moved} changed)" if rows else "idea bank is empty: nothing to re-score (perf points apply on the next push)")
elif cmd in ("approved", "top"):
    st = "approved" if cmd == "approved" else "new"; n = int(sys.argv[2]) if len(sys.argv) > 2 else (100 if cmd == "approved" else 15)
    rows = rest("GET", f"ideas?select=slug,scripture,title,ref,score,status&source=eq.claude&status=eq.{st}&order=score.desc&limit={n}", prefer="return=representation") or []
    if not rows: print("nothing approved yet" if cmd == "approved" else "no picks waiting"); sys.exit()
    for r in rows: print(f"{r['score']:>3}  {r['scripture']:<16} {r['title']}   [{r['ref'] or ''}]  ({r['slug']})")
else: sys.exit(__doc__)
