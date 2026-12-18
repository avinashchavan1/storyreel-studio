#!/usr/bin/env python3
"""Idea bank: story ideas from the scriptures, scored for virality AND engagement; the owner sees them on the Ideas page ("Claude's picks").
   python3 scripts/idea_bank.py push            upsert every studio/ideas/*.json into the app (keeps the owner's status: approved/dropped stay;
                                                 with channel.json → "ideas": {"auto_approve": true} new ideas go straight to "approved")
   python3 scripts/idea_bank.py approved        what to make next, highest PRIORITY first (priority = 0.6 score + 0.4 engage)
   python3 scripts/idea_bank.py top [N]         the N best waiting picks (default 15)
   python3 scripts/idea_bank.py rescore         re-score every bank idea in the app with the latest performance insights (perf_ideas.py runs this)
   python3 scripts/idea_bank.py inbox           the owner's own story notes Claude has not checked yet (do this at session start)
   python3 scripts/idea_bank.py accept <id> <bank-slug> ["note"]   an owner note became bank idea <bank-slug> (add it to the bank + push first)
   python3 scripts/idea_bank.py drop <id> "why"                    an owner note can't be made (e.g. no readable verse); the owner sees why
   python3 scripts/idea_bank.py check           lint the bank (scores, types, prompts, duplicate slugs) without pushing
Bank file: studio/ideas/<scripture slug>.json = {"scripture": "Mahabharata", "source": "...", "ideas": [
  {"slug": "mbh-karna-...", "title": "...", "hook": "...", "ref": "1.104", "why": "...", "type": "myth_buster",
   "parts": {"surprise": 5, "fame": 5, ...}, "engage": {"debate": 4, "share": 5, "save": 3, "comment": 4},
   "prompt": {"type": "debate", "en": "Who was right: Karna or Arjuna?", "hi": "..."}, "verse": "the line that proves it, as read online"}]}
Score = weighted parts (each 0-5): surprise 25, fame 20, emotion 15, proof 15, festival 10, fit 15 → 0-100.
Engage = debate 30, share 30, save 20, comment 20 → 0-100. The rubric is in studio/ideas/README.md.
  + perf: points from the latest perf_insights (scripts/perf_ideas.py): ideas in categories/styles that over-perform gain up to +11, under-performers
    lose up to -6, buckets with fewer than 2 posted reels stay neutral. Stored as score_parts.perf = {pts, why} ("Why this next" on the Ideas page).
    An idea's category = its "category" field, else its scripture/tags matched to channel.json → categories (id, name or hashtag).
Refs in the bank are leads: every claim is still read in the text before a script is written (CLAUDE.md, accuracy first)."""
import glob, json, os, sys, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from channel import C, SUPA, STUDIO, SID
W = {"surprise": 25, "fame": 20, "emotion": 15, "proof": 15, "festival": 10, "fit": 15}
E = {"debate": 30, "share": 30, "save": 20, "comment": 20}
TYPES = {"myth_buster", "little_known", "festival", "character", "two_texts", "numbers", "villain_side", "women"}
PROMPTS = {"question", "comment_word", "debate", "save", "share", "reply"}
H = {"apikey": os.environ.get("SUPABASE_SECRET", "proxy-injected"), "Content-Type": "application/json"}

def num(v): return v if isinstance(v, (int, float)) else 0
def weigh(parts, w): return round(sum(w[k] * max(0, min(5, num((parts or {}).get(k, 0)))) / 5 for k in w))
def score(parts): return weigh(parts, W)
def engage(parts): return weigh(parts, E) if parts else None
def priority(s, e): return s if e is None else round(0.6 * s + 0.4 * e)
def rest(method, q, body=None, prefer="return=minimal"):
    r = urllib.request.Request(f"{SUPA}/rest/v1/{q}", json.dumps(body).encode() if body is not None else None, {**H, "Prefer": prefer}, method=method)
    b = urllib.request.urlopen(r, timeout=60).read(); return json.loads(b) if b else None

def bank():
    for f in sorted(glob.glob(os.path.join(STUDIO, "ideas", "*.json"))):
        d = json.load(open(f, encoding="utf-8"))
        if "ideas" not in d: continue          # e.g. needs-source.json has "leads", not ideas
        for i in d["ideas"]: yield d["scripture"], i, os.path.basename(f)

def lint():
    seen, bad = set(), []
    for scr, i, f in bank():
        s = i.get("slug", "?")
        if s in seen: bad.append(f"{f}: duplicate slug {s}")
        seen.add(s)
        for k in ("title", "hook", "ref"):
            if not i.get(k): bad.append(f"{f}: {s} has no {k}")
        if i.get("type") and i["type"] not in TYPES: bad.append(f"{f}: {s} type {i['type']!r} not in {sorted(TYPES)}")
        if i.get("prompt") and i["prompt"].get("type") not in PROMPTS: bad.append(f"{f}: {s} prompt type not in {sorted(PROMPTS)}")
        for k, v in {**i.get("parts", {}), **(i.get("engage") or {})}.items():
            if not (isinstance(v, (int, float)) and 0 <= v <= 5): bad.append(f"{f}: {s} {k}={v} not 0-5")
    return seen, bad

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
if cmd in ("push", "check"):
    seen, bad = lint()
    if bad: sys.exit("bank problems:\n  " + "\n  ".join(bad))
    if cmd == "check": print(f"bank ok: {len(seen)} ideas"); sys.exit()
    rows = []
    for scr, i, _ in bank():
        body = f"{i['title']}\n{i.get('hook', '')}\n{scr} {i.get('ref', '')}".strip()[:4000]
        parts, s = with_perf(i.get("parts"), [i.get("category"), scr, *(i.get("tags") or [])])
        e = engage(i.get("engage"))
        rows.append({"source": "claude", "slug": i["slug"], "scripture": scr, "title": i["title"], "hook": i.get("hook"), "ref": i.get("ref"),
                     "why": i.get("why"), "score_parts": parts, "score": s, "engage_parts": i.get("engage"), "engage": e,
                     "priority": priority(s, e), "story_type": i.get("type"), "prompt": i.get("prompt"), "body": body,
                     "tags": [scr.lower().replace(" ", "-")] + ([i["type"]] if i.get("type") else []), "created_by": "claude"})
    for k in range(0, len(rows), 200):
        rest("POST", "ideas?on_conflict=slug", rows[k:k + 200], prefer="resolution=merge-duplicates,return=minimal")   # status not sent: the owner's ticks stay
    auto = (C.get("ideas") or {}).get("auto_approve")      # channel.json → ideas.auto_approve: the owner approves every bank idea up front
    if auto: rest("PATCH", "ideas?source=eq.claude&status=eq.new", {"status": "approved"})
    print(f"pushed {len(rows)} ideas" + (" (all approved: channel.json → ideas.auto_approve)" if auto else ""))
elif cmd == "rescore":
    if not boost(): print("no perf_insights yet: run scripts/perf_ideas.py first (scores unchanged)"); sys.exit()
    rows = rest("GET", "ideas?select=id,slug,scripture,tags,score,score_parts,engage&source=eq.claude", prefer="return=representation") or []
    moved = 0
    for r in rows:
        parts, sc = with_perf(r.get("score_parts"), [r.get("scripture"), *(r.get("tags") or [])])
        if parts != (r.get("score_parts") or {}) or sc != r.get("score"):
            rest("PATCH", f"ideas?id=eq.{r['id']}", {"score_parts": parts, "score": sc, "priority": priority(sc, r.get("engage"))}); moved += 1
    print(f"re-scored {len(rows)} bank ideas with the latest performance insights ({moved} changed)" if rows else "idea bank is empty: nothing to re-score (perf points apply on the next push)")
elif cmd in ("approved", "top"):
    st = "approved" if cmd == "approved" else "new"; n = int(sys.argv[2]) if len(sys.argv) > 2 else (100 if cmd == "approved" else 15)
    rows = rest("GET", f"ideas?select=slug,scripture,title,ref,score,engage,priority,story_type,status&source=eq.claude&status=eq.{st}"
                       f"&order=priority.desc.nullslast,score.desc&limit={n}", prefer="return=representation") or []
    if not rows: print("nothing approved yet" if cmd == "approved" else "no picks waiting"); sys.exit()
    print("prio score engage  scripture        title")
    for r in rows: print(f"{r['priority'] or r['score']:>4} {r['score']:>5} {r['engage'] if r['engage'] is not None else '-':>6}  {r['scripture']:<16} {r['title']}   [{r['ref'] or ''}]  ({r['slug']})")
elif cmd == "inbox":
    rows = rest("GET", "ideas?select=id,body,created_at,review&source=eq.owner&review=eq.pending&order=created_at.asc", prefer="return=representation") or []
    if not rows: print("no owner story notes waiting"); sys.exit()
    for r in rows: print(f"{r['id']}  {r['created_at'][:10]}\n    " + r["body"].replace("\n", "\n    "))
    print(f"\n{len(rows)} waiting: read the text for each; add the good ones to studio/ideas/<scripture>.json, push, then\n"
          "  idea_bank.py accept <id> <bank-slug>   or   idea_bank.py drop <id> \"why\"")
elif cmd == "accept" and len(sys.argv) >= 4:
    slug = sys.argv[3]
    if not rest("GET", f"ideas?select=id&slug=eq.{slug}", prefer="return=representation"): sys.exit(f"{slug} is not in the app yet: add it to the bank and push first")
    rest("PATCH", f"ideas?id=eq.{sys.argv[2]}&source=eq.owner", {"review": "accepted", "bank_slug": slug, "review_note": sys.argv[4] if len(sys.argv) > 4 else None})
    print(f"accepted → {slug}")
elif cmd == "drop" and len(sys.argv) >= 4:
    rest("PATCH", f"ideas?id=eq.{sys.argv[2]}&source=eq.owner", {"review": "dropped", "review_note": sys.argv[3]})
    print("dropped, the owner sees the reason on the Ideas page")
else: sys.exit(__doc__)
