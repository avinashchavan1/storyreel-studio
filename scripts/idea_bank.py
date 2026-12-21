#!/usr/bin/env python3
"""Idea bank: story ideas from the scriptures, scored for virality AND engagement; the owner sees them on the Ideas page ("Claude's picks").
   python3 scripts/idea_bank.py push            upsert every studio/ideas/*.json into the app (keeps the owner's status: approved/dropped stay;
                                                 new ideas wait in the Ideas tab for the owner; bank "verdict" {"v","why"} shows as Claude's badge)
   python3 scripts/idea_bank.py approved        what to make next, highest PRIORITY first (priority = 0.6 score + 0.4 engage)
   python3 scripts/idea_bank.py top [N]         the N best waiting picks (default 15)
   python3 scripts/idea_bank.py inbox           the owner's own story notes Claude has not checked yet (do this at session start)
   python3 scripts/idea_bank.py accept <id> <bank-slug> ["note"]   an owner note became bank idea <bank-slug> (add it to the bank + push first)
   python3 scripts/idea_bank.py drop <id> "why"                    an owner note can't be made (e.g. no readable verse); the owner sees why
   python3 scripts/idea_bank.py research        ideas the owner sent back with "Research more" (do this at session start): read the text, answer each
   python3 scripts/idea_bank.py answer <slug-or-id> "what I found"  write the answer on the idea (stays in "Asked Claude"; the owner decides)
   python3 scripts/idea_bank.py link <slug> <REEL>  a reel was made from bank idea <slug>: writes "reel" into the bank file + marks it made
   python3 scripts/idea_bank.py made            mark every made idea (bank "reel" field, or script.json "idea": "<slug>") as made in the app;
                                                 push / approved / top run this first, so a made idea never shows as a pick again
   python3 scripts/idea_bank.py rejected        what the owner rejected (+ why): read it BEFORE adding ideas; push/check refuse the same story again,
                                                 from any scripture (same slug, same "story" key, or a close title/ref match)
   python3 scripts/idea_bank.py check           lint the bank (scores, types, prompts, duplicate slugs) without pushing
Bank file: studio/ideas/<scripture slug>.json = {"scripture": "Mahabharata", "source": "...", "ideas": [
  {"slug": "mbh-karna-...", "title": "...", "hook": "...", "ref": "1.104", "why": "...", "type": "myth_buster",
   "parts": {"surprise": 5, "fame": 5, ...}, "engage": {"debate": 4, "share": 5, "save": 3, "comment": 4},
   "prompt": {"type": "debate", "en": "Who was right: Karna or Arjuna?", "hi": "..."}, "verse": "the line that proves it, as read online"}]}
Score = weighted parts (each 0-5): surprise 25, fame 20, emotion 15, proof 15, festival 10, fit 15 → 0-100.
Engage = debate 30, share 30, save 20, comment 20 → 0-100. The rubric is in studio/ideas/README.md.
Refs in the bank are leads: every claim is still read in the text before a script is written (CLAUDE.md, accuracy first)."""
import glob, json, os, re, sys, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from channel import C, SUPA, STUDIO
W = {"surprise": 25, "fame": 20, "emotion": 15, "proof": 15, "festival": 10, "fit": 15}
E = {"debate": 30, "share": 30, "save": 20, "comment": 20}
TYPES = {"myth_buster", "little_known", "festival", "character", "two_texts", "numbers", "villain_side", "women"}
PROMPTS = {"question", "comment_word", "debate", "save", "share", "reply"}
H = {"apikey": os.environ.get("SUPABASE_SECRET", "proxy-injected"), "Content-Type": "application/json"}

def weigh(parts, w): return round(sum(w[k] * max(0, min(5, (parts or {}).get(k, 0))) / 5 for k in w))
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

STOP = set("the a an of and or in on to is was not his her who what why how did does from for with by at as it be did never only also were their them than then this that".split())
def words(s): return {w for w in re.findall(r"[a-z0-9]+", (s or "").lower().replace("'s", "")) if len(w) > 2 and w not in STOP}
def norm_ref(s): return re.sub(r"[^a-z0-9.]", "", (s or "").lower().split(";")[0].split("(")[0])
def rejected_rows():
    try: return rest("GET", "ideas?select=slug,title,hook,ref,scripture,reject_reason,body&status=eq.dropped", prefer="return=representation") or []
    except Exception as e: print(f"(could not read rejected ideas: {e})"); return []
def like_rejected(i, rej):
    """The bank idea tells a story the owner rejected (any scripture): same story key, same ref, or most title words shared."""
    a = words(i.get("title")) | words(i.get("hook"))
    for r in rej:
        if r.get("slug") == i["slug"]: continue           # the rejected idea itself stays in the bank file; push keeps it rejected
        if i.get("story") and i["story"] == (r.get("story") or rejected_story.get(r.get("slug"))): return r
        if i.get("ref") and norm_ref(i["ref"]) and norm_ref(i["ref"]) == norm_ref(r.get("ref")): return r
        b = words(r.get("title") or r.get("body")) | words(r.get("hook"))
        if a and b and len(a & b) / min(len(a), len(b)) >= 0.6: return r
    return None
rejected_story = {}

def lint():
    seen, bad = set(), []
    rej = rejected_rows(); rslugs = {r["slug"] for r in rej if r.get("slug")}
    rejected_story.update({i["slug"]: i.get("story") for _, i, _ in bank() if i["slug"] in rslugs and i.get("story")})
    for scr, i, f in bank():
        s = i.get("slug", "?")
        if s in seen: bad.append(f"{f}: duplicate slug {s}")
        seen.add(s)
        for k in ("title", "hook", "ref"):
            if not i.get(k): bad.append(f"{f}: {s} has no {k}")
        if s not in rslugs and (r := like_rejected(i, rej)):
            bad.append(f"{f}: {s} looks like the rejected idea {r.get('slug') or 'owner note'} \"{r.get('title') or (r.get('body') or '')[:60]}\""
                       + (f" (owner: {r['reject_reason']})" if r.get("reject_reason") else "") + ": remove it (owner rejected this story)")
        if i.get("type") and i["type"] not in TYPES: bad.append(f"{f}: {s} type {i['type']!r} not in {sorted(TYPES)}")
        if i.get("prompt") and i["prompt"].get("type") not in PROMPTS: bad.append(f"{f}: {s} prompt type not in {sorted(PROMPTS)}")
        for k, v in {**i.get("parts", {}), **(i.get("engage") or {})}.items():
            if not (isinstance(v, (int, float)) and 0 <= v <= 5): bad.append(f"{f}: {s} {k}={v} not 0-5")
    return seen, bad

def made():
    """Ideas already made into reels leave the picks: bank "reel": "M02" (git) or a reel's script.json "idea": "<slug>"."""
    want = {i["slug"]: i["reel"] if isinstance(i["reel"], list) else [i["reel"]] for _, i, _ in bank() if i.get("reel")}   # "reel": "M03" or ["M03", "M21"]
    for f in glob.glob(os.path.join(STUDIO, "series", "*", "reels", "*", "src", "script.json")):
        try: s = json.load(open(f, encoding="utf-8")).get("idea")
        except Exception: continue
        for slug in ([s] if isinstance(s, str) else s or []): want.setdefault(slug, []).append(f.split(os.sep)[-3])
    if not want: return 0
    all_r = rest("GET", "reels?select=id,code,stage", prefer="return=representation") or []
    reels = {r["code"]: r["id"] for r in all_r}
    rows = {r["slug"]: r for r in rest("GET", "ideas?select=slug,status,reel_id&source=eq.claude", prefer="return=representation") or []}
    n = 0
    for slug, codes in want.items():
        code = next((c for c in codes if c in reels), codes[0]); r, rid = rows.get(slug), reels.get(code)
        if not r or not rid or (r["status"] == "promoted" and r["reel_id"] == rid): continue
        rest("PATCH", f"ideas?slug=eq.{slug}", {"status": "promoted", "reel_id": rid}); n += 1
        print(f"made: {slug} → {code}")
    linked = {c for cs in want.values() for c in cs} | {c for c, i in reels.items() if i in {r["reel_id"] for r in rows.values()}}
    loose = sorted(r["code"] for r in all_r if r["stage"] != "dropped" and not r["code"].startswith(("A", "LF")) and r["code"] not in linked)   # Ramayana reels follow PLAN_100, not the bank
    if loose: print("reels with no bank idea linked (link one if it came from the bank): " + " ".join(loose))
    return n

def link(slug, code):
    for f in sorted(glob.glob(os.path.join(STUDIO, "ideas", "*.json"))):
        t = open(f, encoding="utf-8").read()
        m = re.search(r'\n(\s*)"slug": "%s",(\n\s*"reel": ([^\n]*),)?' % re.escape(slug), t)
        if not m: continue
        had = json.loads(m.group(3)) if m.group(3) else []; had = had if isinstance(had, list) else [had]
        codes = had + [code] if code not in had else had
        t = t[:m.start()] + f'\n{m.group(1)}"slug": "{slug}",\n{m.group(1)}"reel": {json.dumps(codes[0] if len(codes) == 1 else codes)},' + t[m.end():]
        json.loads(t); open(f, "w", encoding="utf-8").write(t); return f
    sys.exit(f"{slug} is not in the bank")

cmd = sys.argv[1] if len(sys.argv) > 1 else "top"
if cmd in ("push", "check"):
    seen, bad = lint()
    if bad: sys.exit("bank problems:\n  " + "\n  ".join(bad))
    if cmd == "check": print(f"bank ok: {len(seen)} ideas"); sys.exit()
    rows = []
    for scr, i, _ in bank():
        body = f"{i['title']}\n{i.get('hook', '')}\n{scr} {i.get('ref', '')}".strip()[:4000]
        s, e = score(i.get("parts", {})), engage(i.get("engage"))
        rows.append({"source": "claude", "slug": i["slug"], "scripture": scr, "title": i["title"], "hook": i.get("hook"), "ref": i.get("ref"),
                     "why": i.get("why"), "score_parts": i.get("parts"), "score": s, "engage_parts": i.get("engage"), "engage": e,
                     "priority": priority(s, e), "story_type": i.get("type"), "prompt": i.get("prompt"), "body": body,
                     "tags": [scr.lower().replace(" ", "-")] + ([i["type"]] if i.get("type") else []), "created_by": "claude",
                     # Claude's verdict from our own results (bank "verdict": {"v": "make"|"skip", "why": "..."}); shown on the idea, the owner decides
                     "verdict": (i.get("verdict") or {}).get("v"), "verdict_why": ((i.get("verdict") or {}).get("why") or None) and i["verdict"]["why"][:300]})
    for k in range(0, len(rows), 200):
        rest("POST", "ideas?on_conflict=slug", rows[k:k + 200], prefer="resolution=merge-duplicates,return=minimal")   # status not sent: the owner's ticks stay
    auto = (C.get("ideas") or {}).get("auto_approve")      # channel.json → ideas.auto_approve: the owner approves every bank idea up front
    if auto: rest("PATCH", "ideas?source=eq.claude&status=eq.new", {"status": "approved"})
    print(f"pushed {len(rows)} ideas" + (" (all approved: channel.json → ideas.auto_approve)" if auto else ""))
    made()
elif cmd == "rejected":
    rows = rejected_rows()
    if not rows: print("nothing rejected"); sys.exit()
    for r in rows: print(f"✗ {r.get('scripture') or 'owner note':<16} {r.get('title') or (r.get('body') or '')[:70]}  [{r.get('ref') or ''}]"
                         + (f"  why: {r['reject_reason']}" if r.get("reject_reason") else "") + (f"  ({r['slug']})" if r.get("slug") else ""))
elif cmd == "made": print(f"{made()} ideas newly marked made")
elif cmd == "link" and len(sys.argv) >= 4:
    print(f"{sys.argv[2]} → {sys.argv[3]} in {os.path.basename(link(sys.argv[2], sys.argv[3]))}"); made()
elif cmd in ("approved", "top"):
    made()
    st = "approved" if cmd == "approved" else "new"; n = int(sys.argv[2]) if len(sys.argv) > 2 else (100 if cmd == "approved" else 15)
    rows = rest("GET", f"ideas?select=slug,scripture,title,ref,score,engage,priority,story_type,status&source=eq.claude&status=eq.{st}"
                       f"&order=priority.desc.nullslast,score.desc&limit={n}", prefer="return=representation") or []
    if not rows: print("nothing approved yet" if cmd == "approved" else "no picks waiting"); sys.exit()
    print("prio score engage  scripture        title")
    for r in rows: print(f"{r['priority'] or r['score']:>4} {r['score']:>5} {r['engage'] if r['engage'] is not None else '-':>6}  {r['scripture']:<16} {r['title']}   [{r['ref'] or ''}]  ({r['slug']})")
elif cmd == "research":
    rows = rest("GET", "ideas?select=id,slug,title,body,ref,research_ask,research_asked_at&status=eq.research&research_answer=is.null&order=research_asked_at.asc", prefer="return=representation") or []
    if not rows: print("no research asks waiting"); sys.exit()
    for r in rows: print(f"{r['slug'] or r['id']}  {(r['research_asked_at'] or '')[:10]}  {r['title'] or r['body'].splitlines()[0]}  [{r['ref'] or ''}]\n    owner: {r['research_ask']}")
    print(f"\n{len(rows)} waiting: research each in the text (and our results), update the bank idea/verdict if needed, push, then\n"
          "  idea_bank.py answer <slug-or-id> \"what I found, plainly, and my advice\"")
elif cmd == "answer" and len(sys.argv) >= 4:
    k = sys.argv[2]; key = f"slug=eq.{k}" if not re.fullmatch(r"[0-9a-f-]{36}", k) else f"id=eq.{k}"
    import datetime
    got = rest("PATCH", f"ideas?{key}&status=eq.research", {"research_answer": sys.argv[3][:3000], "research_answered_at": datetime.datetime.now(datetime.timezone.utc).isoformat()}, prefer="return=representation") or []
    print(f"answered {k}" if got else f"{k}: no idea waiting in Asked Claude")
elif cmd == "inbox":
    rows = rest("GET", "ideas?select=id,body,created_at,review&source=eq.owner&review=eq.pending&order=created_at.asc", prefer="return=representation") or []
    if not rows: print("no owner story notes waiting"); sys.exit()
    for r in rows: print(f"{r['id']}  {r['created_at'][:10]}\n    " + r["body"].replace("\n", "\n    "))
    print(f"\n{len(rows)} waiting: read the text for each; add the good ones to studio/ideas/<scripture>.json, push, then\n"
          "  idea_bank.py accept <id> <bank-slug>   or   idea_bank.py drop <id> \"why\"")
elif cmd == "accept" and len(sys.argv) >= 4:
    slug = sys.argv[3]
    if not rest("GET", f"ideas?select=id&slug=eq.{slug}", prefer="return=representation"): sys.exit(f"{slug} is not in the app yet: add it to the bank and push first")
    note = (rest("GET", f"ideas?select=status&id=eq.{sys.argv[2]}", prefer="return=representation") or [{}])[0]
    rest("PATCH", f"ideas?id=eq.{sys.argv[2]}&source=eq.owner", {"review": "accepted", "bank_slug": slug, "review_note": sys.argv[4] if len(sys.argv) > 4 else None})
    if note.get("status") in ("approved", "dropped"): rest("PATCH", f"ideas?slug=eq.{slug}&status=eq.new", {"status": note["status"]})   # the owner's call on the note carries over
    print(f"accepted → {slug}")
elif cmd == "drop" and len(sys.argv) >= 4:
    rest("PATCH", f"ideas?id=eq.{sys.argv[2]}&source=eq.owner", {"review": "dropped", "review_note": sys.argv[3]})
    print("dropped, the owner sees the reason on the Ideas page")
else: sys.exit(__doc__)
