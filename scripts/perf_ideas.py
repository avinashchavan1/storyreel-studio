#!/usr/bin/env python3
"""Performance → ideas (FEATURES_PLAN.md §3): what is working on the channel, from the real numbers.
   python3 scripts/perf_ideas.py            read every posted reel's stats, write studio/series/<id>/PERF.md, store a perf_insights row,
                                            then re-score the idea bank with it (scripts/idea_bank.py rescore)
   python3 scripts/perf_ideas.py --dry      print the findings only (writes nothing)
Per post: views at 48 h (from stats_log, so old and new posts compare fairly), total views, views/day, engagement rate
(likes + comments + shares + saves per view; the channel's own first comment is not counted), YouTube average % viewed.
Each post is compared with its platform's median (index 1.0 = a typical post there); a reel's index = mean over the platforms
whose views can be read (Facebook views are left out while the API returns 0). Buckets: category, style (Vox if shots.js calls
VOX.reel, else photo + clip / kbAuto), hook type (first English line), length, posting slot (weekday + hour IST).
Small samples: every bucket shows n; a bucket needs n >= 2 reels to be called working / not working, and its index is shrunk
toward 1.0 by n / (n + 2) before it moves an idea's score. Few posts → mostly neutral, on purpose."""
import json, math, os, re, statistics, subprocess, sys, urllib.request
from collections import defaultdict
from datetime import datetime, timezone, timedelta
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from channel import C, SUPA, SID, SER, REELS

KEY = os.environ.get("SUPABASE_SECRET", "proxy-injected")
H = {"apikey": KEY, "Authorization": f"Bearer {KEY}", "Content-Type": "application/json"}
IST = timezone(timedelta(hours=5, minutes=30))
MIN_AGE_D = 2                               # posts younger than this (days) are shown but not compared: their views are still climbing
LAUNCH_DAYS = 3                             # the channel's first days got almost no reach; deep_checks re-tests hook types without them
MIN_N = 2                                   # a bucket needs this many reels before it can win or lose
UP, DOWN = 1.15, 0.85                       # index above/below which a bucket (n >= MIN_N) counts as over/under-performing
CAT_PTS, STYLE_PTS = (-4, 8), (-2, 3)       # score points an idea can gain/lose (on the 0-100 virality score)
PL = {"instagram": "IG", "youtube": "YT", "facebook": "FB"}
WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
CATS = C.get("categories") or []
CAT_BY = {k.lower(): c["name"] for c in CATS for k in (c["id"], c["name"], c.get("hashtag", "").lstrip("#"))if k}
VOX_CATS = {next((c["name"] for c in CATS if c["id"] == i), i) for i in C.get("vox_categories") or []}

def rest(method, q, body=None, prefer="return=representation"):
    rq = urllib.request.Request(f"{SUPA}/rest/v1/{q}", json.dumps(body).encode() if body is not None else None, {**H, "Prefer": prefer}, method=method)
    b = urllib.request.urlopen(rq, timeout=60).read(); return json.loads(b) if b else None
def get_all(q):
    out, off = [], 0
    while True:
        b = rest("GET", f"{q}&limit=1000&offset={off}"); out += b; off += 1000
        if len(b) < 1000: return out
def ts(s): return datetime.fromisoformat(s.replace("Z", "+00:00"))
def num(v): return v if isinstance(v, (int, float)) and not isinstance(v, bool) else 0
def mean(xs): xs = [x for x in xs if x is not None]; return sum(xs) / len(xs) if xs else None
def gmean(xs):
    """geometric mean: the fair average of 'times typical' ratios (one viral post can't drag a whole bucket up)"""
    xs = [max(x, 0.05) for x in xs if x is not None]; return math.exp(sum(map(math.log, xs)) / len(xs)) if xs else None
def cat_name(s): return CAT_BY.get((s or "").strip().lower().lstrip("#"), s) if s else None

def hook_type(en):
    """claim = a statement, no question · claim+question = a claim first, then a question · question = opens with a question"""
    t = re.sub(r"\.{2,}|…", " ", en or "").strip()
    m = re.search(r"(?<!\d)[.!?](?!\d)", t)
    if not t: return "unknown"
    if m and m.group() == "?": return "question"
    return "claim+question" if "?" in t else "claim"
def len_bucket(s):
    if not s: return "unknown"
    return "under 50 s" if s < 50 else "50-60 s" if s < 60 else "60-70 s" if s < 70 else "70 s+"

def local(code):
    """category / style / hook from the reel's source folder (falls back to the app's reels row)"""
    d = os.path.join(REELS, code, "src"); sj, sh = os.path.join(d, "script.json"), os.path.join(d, "shots.js")
    s = json.load(open(sj, encoding="utf-8")) if os.path.exists(sj) else None
    vox = os.path.exists(sh) and "VOX.reel" in open(sh, encoding="utf-8").read()
    return s, ("vox" if vox else "kbauto")

def v_at(log, t0, hours=48):
    """views at `hours` after posting, interpolated between readings (latest reading if the post is younger; None if no readings)"""
    pts = sorted(((ts(r["at"]) - t0).total_seconds() / 3600, num(r["views"])) for r in log if r.get("views") is not None)
    if not pts: return None, None
    if pts[-1][0] <= hours: return pts[-1][1], round(pts[-1][0], 1)
    prev = (0.0, 0)
    for h, v in pts:
        if h >= hours:
            f = (hours - prev[0]) / (h - prev[0]) if h > prev[0] else 1
            return round(prev[1] + f * (v - prev[1])), float(hours)
        prev = (h, v)

def load():
    reels = {r["id"]: r for r in get_all(f"reels?select=id,code,title,stage,kind,length_s,hook_en,script&series_id=eq.{SID}")}
    pubs = [p for p in get_all("publications?select=reel_id,platform,posted_at,stats&state=eq.posted") if p["reel_id"] in reels and p.get("posted_at")]
    log = defaultdict(list)
    for r in get_all("stats_log?select=reel_id,platform,at,views&order=at"): log[(r["reel_id"], r["platform"])].append(r)
    return reels, pubs, log

def analyse(reels, pubs, log, now=None):
    now = now or datetime.now(timezone.utc)
    posts = []
    for p in pubs:
        r = reels[p["reel_id"]]
        if r.get("kind") == "longform": continue
        s, t0 = p.get("stats") or {}, ts(p["posted_at"])
        views, age = num(s.get("views")), max((now - t0).total_seconds() / 86400, 0.5)
        v48, at_h = v_at(log.get((p["reel_id"], p["platform"]), []), t0)
        eng = num(s.get("likes")) + max(0, num(s.get("comments")) - 1) + num(s.get("shares")) + num(s.get("saved"))   # minus the channel's own first comment
        lt = t0.astimezone(IST)
        posts.append({"reel_id": p["reel_id"], "code": r["code"], "platform": p["platform"], "posted_at": p["posted_at"], "views": views,
                      "v48": v48 if v48 is not None else views, "v48_at_h": at_h, "per_day": round(views / age, 1), "age_days": round(age, 1),
                      "er": eng / views if views else None, "retention": (s.get("avg_view_pct") or None) if p["platform"] == "youtube" else None,   # 0 = not computed yet
                      "slot": f"{WEEKDAYS[lt.weekday()]} {lt.hour:02d}:00", "weekday": WEEKDAYS[lt.weekday()], "hour": lt.hour,
                      "likes": num(s.get("likes")), "comments_real": max(0, num(s.get("comments")) - 1), "shares": num(s.get("shares")),
                      "saves": num(s.get("saved")), "avg_view_s": num(s.get("avg_view_s")) or None})
    # platforms whose views can be read: at least 2 posts with views > 0
    plats, skipped = {}, {}
    for pl in sorted({x["platform"] for x in posts}):
        xs = [x for x in posts if x["platform"] == pl]
        live = [x["v48"] for x in xs if x["v48"] > 0 and x["age_days"] >= MIN_AGE_D]
        if len(live) < 2: skipped[pl] = f"{len(xs)} posts, views read as 0 (the API isn't returning views)"; continue
        plats[pl] = {"posts": len(xs), "median_v48": statistics.median(live), "median_views": statistics.median([x["views"] for x in xs]),
                     "total_views": sum(x["views"] for x in xs), "er": mean([x["er"] for x in xs])}
    for x in posts: x["idx"] = x["v48"] / plats[x["platform"]]["median_v48"] if x["platform"] in plats and x["age_days"] >= MIN_AGE_D else None
    # one row per reel
    per = defaultdict(list)
    for x in posts: per[x["reel_id"]].append(x)
    rows = []
    for rid, xs in per.items():
        r = reels[rid]; s, style = local(r["code"]); s = s or r.get("script") or {}
        en = (s.get("shots") or [{}])[0].get("en") or r.get("hook_en") or ""
        length = r.get("length_s") or (s.get("length_s"))
        used = [x for x in xs if x["idx"] is not None]
        rows.append({"code": r["code"], "title": r["title"], "category": cat_name(s.get("category")) or "Other", "style": style,
                     "hook": en, "hook_type": hook_type(en), "length_s": round(length, 1) if length else None, "length": len_bucket(length),
                     "idx": round(gmean([x["idx"] for x in used]), 2) if used else None,
                     "views": {x["platform"]: x["views"] for x in xs}, "v48": {x["platform"]: x["v48"] for x in xs},
                     "er": round(mean([x["er"] for x in used]), 4) if used and mean([x["er"] for x in used]) is not None else None,
                     "retention": next((x["retention"] for x in xs if x["retention"]), None), "posted": min(x["posted_at"] for x in xs),
                     "avg_view_s": next((x["avg_view_s"] for x in xs if x["platform"] == "youtube" and x["avg_view_s"]), None),
                     "likes": sum(x["likes"] for x in xs), "comments_real": sum(x["comments_real"] for x in xs),
                     "shares": sum(x["shares"] for x in xs), "saves": sum(x["saves"] for x in xs),
                     "pidx": {x["platform"]: round(x["idx"], 2) for x in used},
                     "contrast": (s.get("contrast") if isinstance(s.get("contrast"), (int, float)) else None)})
    rows = [r for r in rows if r["idx"] is not None]
    rows.sort(key=lambda r: -r["idx"])

    def bucket(key, items, of="reels"):
        g = defaultdict(list)
        for it in items: g[it[key]].append(it)
        out = []
        for k, xs in g.items():
            idx = gmean([x["idx"] for x in xs]); n = len(xs)
            verdict = "too few" if n < MIN_N else "working" if idx >= UP else "not working" if idx <= DOWN else "average"
            out.append({"key": k, "n": n, "of": of, "idx": round(idx, 2), "er": round(mean([x["er"] for x in xs]) or 0, 4),
                        "retention": round(mean([x.get("retention") for x in xs]), 1) if mean([x.get("retention") for x in xs]) is not None else None,
                        "verdict": verdict, "reels": sorted({x["code"] for x in xs})})
        return sorted(out, key=lambda b: (b["n"] < MIN_N, -b["idx"]))
    ix_posts = [x for x in posts if x["idx"] is not None]
    by = {"category": bucket("category", rows), "style": bucket("style", rows), "hook_type": bucket("hook_type", rows), "length": bucket("length", rows),
          "slot": {pl: bucket("slot", [x for x in ix_posts if x["platform"] == pl], "posts") for pl in plats},
          "weekday": bucket("weekday", ix_posts, "posts")}
    # correlation of length with the index (only a hint at this size)
    ls = [(r["length_s"], r["idx"]) for r in rows if r["length_s"]]
    corr = round(statistics.correlation([a for a, _ in ls], [math.log(max(b, 0.05)) for _, b in ls]), 2) if len(ls) >= 4 else None
    # does the index just rise with time (channel growing)? then length/hook links may be the calendar talking
    tl = [(ts(r["posted"]).timestamp(), math.log(max(r["idx"], 0.05))) for r in rows]
    trend = round(statistics.correlation([a for a, _ in tl], [b for _, b in tl]), 2) if len(tl) >= 4 else None
    return posts, plats, skipped, rows, by, corr, trend

def shrink(idx, n): return math.log2(max(idx, 0.05)) * n / (n + 2)        # log2 of the index, pulled toward 0 (= typical) for small n
def boosts(by, rows):
    """score points per category and style for idea scoring (+ a one-line reason each); neutral when n < MIN_N"""
    cats = {b["key"]: b for b in by["category"]}; cat = {}
    for c in [c["name"] for c in CATS] + [k for k in cats if k not in {c["name"] for c in CATS}]:
        b = cats.get(c)
        if not b: cat[c] = {"pts": 0, "n": 0, "idx": None, "why": f"{c}: not posted yet, untested (neutral; the fair rotation gives it a turn)"}; continue
        if b["n"] < MIN_N: cat[c] = {"pts": 0, "n": b["n"], "idx": b["idx"], "why": f"{c}: only {b['n']} posted reel ({b['idx']:.2f}× typical views), too early to judge (neutral)"}; continue
        lo, hi = CAT_PTS; pts = max(lo, min(hi, round(shrink(b["idx"], b["n"]) * 8)))      # 2× over 3 reels → +5; 0.5× over 2 reels → -4
        word = "over-performs" if pts > 0 else "under-performs" if pts < 0 else "is about average"
        cat[c] = {"pts": pts, "n": b["n"], "idx": b["idx"], "why": f"{c} {word}: {b['idx']:.2f}× typical views at 48 h over {b['n']} reels"}
    sty = {}; sb = {b["key"]: b for b in by["style"]}
    for s, label in (("vox", "Vox cut-paper"), ("kbauto", "photo + clip")):
        b, other = sb.get(s), sb.get("kbauto" if s == "vox" else "vox")
        if not b or b["n"] < MIN_N or not other or other["n"] < MIN_N:
            sty[s] = {"pts": 0, "n": b["n"] if b else 0, "idx": b["idx"] if b else None,
                      "why": f"{label} style: {b['n'] if b else 0} posted vs {other['n'] if other else 0} of the other style, no fair comparison yet (neutral)"}; continue
        lo, hi = STYLE_PTS; rel = b["idx"] / other["idx"] if other["idx"] else 1
        pts = max(lo, min(hi, round(shrink(rel, min(b["n"], other["n"])) * 4)))
        sty[s] = {"pts": pts, "n": b["n"], "idx": b["idx"], "why": f"{label} style: {rel:.2f}× the other style ({b['n']} vs {other['n']} reels)"}
    return {"category": cat, "style": sty, "min_n": MIN_N, "vox_categories": sorted(VOX_CATS)}

def idea_perf(category, boost):
    """(points, one-line reason) for an idea in this category; used by idea_bank.py and the 'next up' list"""
    c = cat_name(category)
    b = (boost.get("category") or {}).get(c) if c else None
    style = "vox" if c in set(boost.get("vox_categories") or []) else "kbauto"
    s = (boost.get("style") or {}).get(style) or {"pts": 0, "why": ""}
    if not b: return 0, "No category matched, so performance can't say (neutral)"
    pts = b["pts"] + s["pts"]
    why = b["why"] + (f"; {s['why']}" if s["pts"] else "")
    return pts, why

def next_up(boost, posted_codes):
    """unposted reels in the plan, ordered by what the numbers favour (the fair rotation still decides the day)"""
    st = {}
    try: st = {r["code"]: r["stage"] for r in get_all(f"reels?select=code,stage&series_id=eq.{SID}")}
    except Exception: pass
    out = []
    for code in sorted(os.listdir(REELS)):
        sj = os.path.join(REELS, code, "src", "script.json")
        if code in posted_codes or not os.path.exists(sj) or st.get(code) in ("published", "dropped"): continue
        s = json.load(open(sj, encoding="utf-8"))
        pts, why = idea_perf(s.get("category"), boost)
        out.append({"code": code, "title": s.get("title"), "category": cat_name(s.get("category")), "stage": st.get(code, "idea"), "pts": pts, "why": why})
    out.sort(key=lambda x: (-x["pts"], x["code"]))
    return out

def fmt_b(b): return f"{b['key']} — {b['idx']:.2f}× (n={b['n']})"
def write_md(path, summary):
    s, by = summary, summary["by"]
    L = [f"# What works: performance → ideas", "",
         f"Written by `scripts/perf_ideas.py` on {s['at'][:16].replace('T', ' ')} UTC from {s['reels']} posted reels ({s['posts']} posts). "
         "Re-run any time; the Stats page shows the latest as \"What works\" and the idea bank uses it for scoring.", "",
         "**How to read it:** each post is compared with the typical (median) post on its platform at 48 hours, so 1.00× = typical, "
         "2.00× = twice the usual views. n = how many reels are behind a number. Anything with n < 2 is a single reel: interesting, not a pattern.", ""]
    if s["reels"] < 6: L += ["> **Too little data yet.** With fewer than 6 posted reels these are hints, not findings.", ""]
    L += ["## Headline", ""] + [f"- {h}" for h in s["headline"]] + [""]
    w = [b for b in by["category"] if b["verdict"] == "working"]; nw = [b for b in by["category"] if b["verdict"] == "not working"]
    L += ["## What's working", ""] + ([f"- **{fmt_b(b)}**: {', '.join(b['reels'])}" for b in w] or ["- No category with 2+ reels is clearly above typical yet."]) + [""]
    L += ["## What isn't", ""] + ([f"- **{fmt_b(b)}**: {', '.join(b['reels'])}" for b in nw] or ["- No category with 2+ reels is clearly below typical yet."]) + [""]
    few = [b for b in by["category"] if b["verdict"] == "too few"]
    if few: L += ["## Too early to call (1 reel each)", "", ", ".join(f"{b['key']} {b['idx']:.2f}×" for b in few), ""]
    untested = [c for c, b in s["boost"]["category"].items() if b["n"] == 0]
    if untested: L += [f"Not posted yet: {', '.join(untested)}.", ""]
    def table(title, bs, extra=""):
        out = [f"## {title}", ""] + ([extra, ""] if extra else []) + ["| | n | views index | engagement | YT % viewed | verdict |", "|---|---|---|---|---|---|"]
        out += [f"| {b['key']} | {b['n']} | {b['idx']:.2f}× | {b['er'] * 100:.1f}% | {b['retention'] if b['retention'] is not None else '—'} | {b['verdict']} |" for b in bs]
        return out + [""]
    L += table("By category", by["category"])
    L += table("By style", by["style"], "vox = Vox cut-paper (VOX.reel); kbauto = photo + clip.")
    L += table("By hook", by["hook_type"], "claim = a statement only · claim+question = claim, then a question · question = opens with a question.")
    L += table("By length", by["length"], f"Length vs views index correlation: {s['length_corr'] if s['length_corr'] is not None else 'n/a'} (−1 … +1; near 0 = no link).")
    for pl, bs in by["slot"].items(): L += table(f"Posting slot on {pl} (IST, per post)", bs)
    L += ["## Platforms", ""] + [f"- **{pl}**: {p['posts']} posts, median {p['median_v48']:.0f} views at 48 h, {p['total_views']} views in all, engagement {p['er'] * 100 if p['er'] else 0:.1f}%" for pl, p in s["platforms"].items()]
    L += [f"- **{pl}**: left out ({why})" for pl, why in s["skipped"].items()] + [""]
    L += ["## Every reel", "", "| reel | category | style | hook | length | index | views (48 h) |", "|---|---|---|---|---|---|---|"]
    L += [f"| {r['code']} | {r['category']} | {r['style']} | {r['hook_type']} | {r['length_s'] or '—'} s | {r['idx']:.2f}× | " + ", ".join(f"{PL.get(k, k)} {r['v48'][k]}" for k in sorted(r["v48"]) if k in s["platforms"]) + " |" for r in s["rows"]] + [""]
    L += ["## Suggested next", "", "The fair rotation still decides which category posts each day; within that, these are the ones the numbers favour.", ""]
    L += [f"- {x}" for x in s["suggest"]] + [""]
    nx = [x for x in s["next"] if x["pts"] > 0][:8]
    if nx: L += ["Ready or planned reels in favoured categories:", ""] + [f"- **{x['code']}** {x['title']} ({x['category']}, {x['stage']}): +{x['pts']}" for x in nx] + [""]
    L += ["## How ideas are scored with this", "",
          f"`scripts/idea_bank.py` adds `score_parts.perf` to every idea: category {CAT_PTS[0]:+d}…{CAT_PTS[1]:+d} points and style {STYLE_PTS[0]:+d}…{STYLE_PTS[1]:+d} "
          f"(Vox vs photo + clip), 0 when a bucket has fewer than {MIN_N} reels. Points = 8 × log2(index) × n/(n+2) (style: 4 ×), so 2× over 3 reels ≈ +5 and one lucky reel can't swing it. Bucket indexes are geometric means, so a single viral post doesn't make a whole bucket look strong.", ""]
    open(path, "w", encoding="utf-8").write("\n".join(L))

def deep_checks(rows, plats):
    """the content-framework analysis (CONTENT_FRAMEWORK.md): breakouts per platform, engagement totals, a launch-week check on
    hook types (the first week's reels get almost no reach, which can make any early pattern look real), and whether the
    CONTRAST score in script.json predicts views. Stored with every run so later runs can be compared with earlier ones."""
    out = {"breakouts": {}, "engagement": {}, "hook_excl_launch": [], "contrast": None, "notes": []}
    for pl, st in plats.items():
        out["breakouts"][pl] = [{"code": r["code"], "title": r["title"], "x": r["pidx"][pl], "views": r["views"].get(pl)}
                                for r in sorted(rows, key=lambda r: -r["pidx"].get(pl, 0)) if r["pidx"].get(pl, 0) >= 3]
    out["engagement"] = {k: sum(r[k] for r in rows) for k in ("likes", "comments_real", "shares", "saves")}
    if rows and out["engagement"]["comments_real"] == 0: out["notes"].append(f"No real comments yet on any of {len(rows)} reels (our own first comment isn't counted).")
    if rows:
        first = min(ts(r["posted"]) for r in rows); late = [r for r in rows if ts(r["posted"]) >= first + timedelta(days=LAUNCH_DAYS)]
        g = defaultdict(list)
        for r in late: g[r["hook_type"]].append(r["idx"])
        out["hook_excl_launch"] = sorted([{"key": k, "n": len(v), "idx": round(gmean(v), 2)} for k, v in g.items()], key=lambda b: -b["idx"])
        if len(out["hook_excl_launch"]) >= 2: out["notes"].append("Hooks without launch week: " + ", ".join(f"{b['key']} {b['idx']:.2f}× (n={b['n']})" for b in out["hook_excl_launch"]) + ".")
    cs = [(r["contrast"], math.log(max(r["idx"], 0.05))) for r in rows if r.get("contrast") is not None]
    if len(cs) >= 5 and len({a for a, _ in cs}) > 1:
        out["contrast"] = {"n": len(cs), "corr": round(statistics.correlation([a for a, _ in cs], [b for _, b in cs]), 2)}
        out["notes"].append(f"CONTRAST score vs views: correlation {out['contrast']['corr']:+.2f} over {len(cs)} reels.")
    else: out["contrast"] = {"n": len(cs), "corr": None}
    return out

def main():
    dry = "--dry" in sys.argv
    reels, pubs, log = load()
    posts, plats, skipped, rows, by, corr, trend = analyse(reels, pubs, log)
    boost = boosts(by, rows)
    nxt = next_up(boost, {r["code"] for r in rows})
    head, sug = [], []
    if not rows: head.append("No posted reel has readable views yet, so there is nothing to compare.")
    else:
        top, bot = rows[0], rows[-1]
        head.append(f"Best so far: {top['code']} \"{top['title']}\" ({top['category']}) at {top['idx']:.2f}× typical views; weakest: {bot['code']} ({bot['category']}) at {bot['idx']:.2f}×.")
        cw = [b for b in by["category"] if b["n"] >= MIN_N]
        if cw: head.append(f"Among categories with 2+ reels, {cw[0]['key']} leads ({cw[0]['idx']:.2f}×, n={cw[0]['n']}) and {cw[-1]['key']} trails ({cw[-1]['idx']:.2f}×, n={cw[-1]['n']}).")
        sb = {b["key"]: b for b in by["style"]}
        if "vox" not in sb: head.append(f"Every posted reel so far is photo + clip style ({sb.get('kbauto', {}).get('n', 0)} reels); Vox vs photo can't be compared until Vox reels are live.")
        ht = [b for b in by["hook_type"] if b["n"] >= MIN_N]
        if len(ht) >= 2: head.append(f"Hooks: {ht[0]['key']} {ht[0]['idx']:.2f}× (n={ht[0]['n']}) vs {ht[-1]['key']} {ht[-1]['idx']:.2f}× (n={ht[-1]['n']}).")
        if corr is not None: head.append(f"Length and views: correlation {corr:+.2f} " + ("(longer reels did better)" if corr > 0.3 else "(shorter reels did better)" if corr < -0.3 else "(no clear link)") + "."
                        + (f" Careful: views also rise with time (correlation {trend:+.2f} with posting date) so part of this may be the channel growing, not length." if trend is not None and trend > 0.3 else ""))
        slots = {b["key"] for bs in by["slot"].values() for b in bs}
        if len({s.split()[1] for s in slots}) <= 2: head.append("Posting hour barely varies (same evening slot almost every day), so the numbers can't pick a better hour yet; the Best time page uses wider signals.")
        for b in [b for b in by["category"] if b["verdict"] == "working"]: sug.append(f"More {b['key']}: {b['idx']:.2f}× typical views over {b['n']} reels; add 3-5 ideas to it in the next batch.")
        for b in [b for b in by["category"] if b["verdict"] == "too few" and b["idx"] >= 1.5]: sug.append(f"Give {b['key']} a second reel soon: its one reel did {b['idx']:.2f}×, one more tells us if it's real.")
        for b in [b for b in by["category"] if b["verdict"] == "not working"]: sug.append(f"Rethink {b['key']} hooks/topics ({b['idx']:.2f}×, n={b['n']}): keep it in rotation, but pick its strongest surprise.")
        un = [c for c, b in boost["category"].items() if b["n"] == 0]
        if un: sug.append(f"Untested so far: {', '.join(un[:8])}{'…' if len(un) > 8 else ''}; the rotation will tell us.")
        if "vox" not in sb: sug.append("Post the first Vox reels (history, money, words, inventions, firsts) so style can be compared.")
    deep = deep_checks(rows, plats)
    head += deep["notes"]
    fw = os.path.join(SER, "CONTENT_FRAMEWORK.md")
    summary = {"deep": deep, "framework_md": open(fw, encoding="utf-8").read() if os.path.exists(fw) else None,
               "at": datetime.now(timezone.utc).isoformat(), "series_id": SID, "reels": len(rows), "posts": len(posts), "min_n": MIN_N,
               "platforms": plats, "skipped": skipped, "by": by, "length_corr": corr, "time_trend": trend, "rows": rows, "boost": boost,
               "headline": head, "suggest": sug, "next": nxt[:20],
               "top": [{k: r[k] for k in ("code", "title", "category", "idx")} for r in rows[:3]],
               "bottom": [{k: r[k] for k in ("code", "title", "category", "idx")} for r in rows[-3:][::-1]] if len(rows) > 3 else []}
    print("\n".join(head)); print(); print("\n".join("→ " + s for s in sug))
    if dry: print(json.dumps(boost["category"], indent=1)); return
    md = os.path.join(SER, "PERF.md"); write_md(md, summary); print(f"\nwrote {os.path.relpath(md)}")
    rest("POST", "perf_insights", {"series_id": SID, "summary": summary, "notes": " ".join(head)[:2000]}, prefer="return=minimal")
    print("stored perf_insights row")
    subprocess.run([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), "idea_bank.py"), "rescore"], check=False)

if __name__ == "__main__": main()
