#!/usr/bin/env python3
"""Photo finder, step 1: suggest openly licensed photos for every shot of an UNPUBLISHED reel (FEATURES_PLAN §2).
  python3 scripts/photo_suggest.py <ID> [per_shot=4]
For each shot it builds 1-2 search queries from the shot's English line + (nouns, places, objects; filler dropped),
plus the reel's topic words, searches Wikimedia Commons (and the NASA library for space/science shots), keeps only open licences
(CC0, public domain, CC BY, CC BY-SA), images >= 800 px wide, and drops titles that look like logos, portraits or posters.
Candidates go to public.photo_candidates (deduped by reel + page URL; the owner's Approve/Skip is never overwritten).
The owner approves in the app (reel page → Photos); scripts/photo_apply.py installs the approved ones. LOOK at every photo
before it ships: no logos, text or identifiable people."""
import json, os, re, sys, time, urllib.parse, urllib.request
from collections import Counter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from channel import SID, SUPA, SER, refuse_if_published
import photo_find as pf

H = {"apikey": os.environ.get("SUPABASE_SECRET", "proxy-injected"), "Authorization": "Bearer " + os.environ.get("SUPABASE_SECRET", "proxy-injected")}
def rest(method, q, body=None, prefer="return=representation"):
    r = urllib.request.Request(f"{SUPA}/rest/v1/{q}", json.dumps(body).encode() if body is not None else None, {**H, "Content-Type": "application/json", "Prefer": prefer}, method=method)
    b = urllib.request.urlopen(r, timeout=60).read(); return json.loads(b) if b else None

STOP = set("""a an the and or but so if then than that this these those there here it its it's is are was were be been being am do does did done
have has had having of in on at to from by for with about into over under after before between through during without within as like
up down out off again once just only very really more most much many some any all each every both few other such no not nor own same
too can could will would shall should may might must also even still yet ever never always today now back later around because while
what which who whom whose when where why how one two three four five six seven eight nine ten first second third you your we our they
their them he she his her him i me my us thing things way lot lots fun part secret means called became become becomes made make makes
known name named new old big small whole half look see seen kya baat hai yes really guess wait know story fact facts true people
remember next time times play played game world here from went got get gets came come comes went today's years year""".split())
SPACE = re.compile(r"\b(space|planet|moon|sun|solar|star|stars|galaxy|nasa|rocket|astronaut|mars|jupiter|saturn|venus|mercury|neptune|uranus|"
                   r"comet|asteroid|orbit|satellite|telescope|nebula|eclipse|iss|apollo|hubble|universe|cosmic|meteor)\b", re.I)
BAD_TITLE = re.compile(r"logo|emblem|coat of arms|insignia|icon|wordmark|signature|portrait|headshot|selfie|\bme\b|poster|banner|screenshot|"
                       r"flag of|stamp of|cover|album|meeting|conference|interview|award|ceremony|press|crowd|selfportrait|svg", re.I)
OPEN_LIC = re.compile(r"^(cc0|cc[- ]?zero|public domain|pd\b|pd-|no restrictions|cc by(-sa)? ?[0-9.]*( [a-z]{2,3})?$|cc-by(-sa)?-[0-9.]+)", re.I)

def words(text):
    return re.findall(r"[A-Za-z][A-Za-z'\-]+|\d{3,4}", text or "")

def content(text):
    """content words in order, scored: proper nouns and longer words first; filler and verbs-ish (-ing/-ed) down."""
    ws, out = words(text), []
    for i, w in enumerate(ws):
        lw = w.lower().strip("'-")
        if lw in STOP or len(lw) < 3 or ("'" in lw and not lw.endswith("'s")) or lw.endswith("'s") and lw[:-2] in STOP: continue
        sc = 1 + (2 if w[0].isupper() and i > 0 else 0) + (1 if len(lw) >= 6 else 0) - (1 if re.search(r"(ing|ed|ly)$", lw) else 0)
        out.append((lw[:-2] if lw.endswith("'s") else lw, sc, i))
    seen, res = set(), []
    for w, sc, i in sorted(out, key=lambda x: (-x[1], x[2])):
        if w not in seen: seen.add(w); res.append(w)
    return res

def queries(sh, topics):
    """1-2 Commons queries: the shot's own top content words, then the reel's topic words + the shot's best word (for context)."""
    main = content(sh.get("en", ""))
    qs = []
    if main: qs.append(" ".join(main[:3]))
    alt = [t for t in topics if t not in main[:3]][:2]
    alt += [w for w in main if w not in alt][:3 - len(alt)]
    if alt and " ".join(alt) not in qs: qs.append(" ".join(alt))
    return qs[:2]

def lic_ok(lic):
    l = (lic or "").strip()
    return bool(OPEN_LIC.match(l)) and not re.search(r"\b(nc|nd)\b", l, re.I)

def commons(q, n):
    r = json.loads(pf.get(pf.API + "action=query&list=search&srnamespace=6&srlimit=%d&srsearch=%s" % (n, urllib.parse.quote(q + " filetype:bitmap"))))
    ts = [x["title"] for x in r["query"]["search"] if not BAD_TITLE.search(x["title"])]
    if not ts: return []
    time.sleep(1.5)
    out = []
    for p in pf.info(ts, 330):
        if "imageinfo" not in p: continue
        ii = p["imageinfo"][0]; m = ii.get("extmetadata", {}); g = lambda k: pf.strip(m.get(k, {}).get("value", ""))
        lic, w, h = g("LicenseShortName"), ii.get("width", 0), ii.get("height", 0)
        if not lic_ok(lic) or w < 800: continue
        thumb = ii.get("thumburl", "")
        big = thumb.replace("/330px-", "/1280px-") if w > 1280 and "/330px-" in thumb else ii.get("url")
        author = re.sub(r"\s+", " ", g("Artist")).split(" from ")[0][:120]
        out.append({"source": "commons", "title": p["title"], "page_url": f'https://commons.wikimedia.org/w/index.php?curid={p["pageid"]}',
                    "thumb_url": thumb, "image_url": big, "width": w, "height": h, "license": lic, "author": author or None})
    return out

def nasa(q, n):
    d = json.loads(pf.get("https://images-api.nasa.gov/search?media_type=image&q=" + urllib.parse.quote(q)))
    out = []
    for it in d["collection"]["items"]:
        x = it["data"][0]; t = x.get("title", "")
        if BAD_TITLE.search(t): continue
        thumb = next((l["href"] for l in it.get("links", []) if l.get("rel") == "preview"), None)
        if not thumb: continue
        out.append({"source": "nasa", "title": f'{x["nasa_id"]} · {t}'[:200], "page_url": f'https://images.nasa.gov/details/{x["nasa_id"]}',
                    "thumb_url": thumb.replace("http:", "https:"), "image_url": thumb.replace("~thumb", "~large").replace("http:", "https:"),
                    "width": None, "height": None, "license": "Public domain (NASA)", "author": (x.get("secondary_creator") or x.get("center") or "NASA")[:120]})
        if len(out) >= n: break
    return out

def main():
    if len(sys.argv) < 2: sys.exit(__doc__)
    code = sys.argv[1]; per = int(sys.argv[2]) if len(sys.argv) > 2 else 4
    refuse_if_published(code, "photo suggestions")
    rows = rest("GET", f"reels?select=id,stage&series_id=eq.{urllib.parse.quote(SID)}&code=eq.{urllib.parse.quote(code)}")
    if not rows: sys.exit(f"{code}: not in the app (run scripts/sync.py first)")
    reel = rows[0]
    if reel["stage"] == "published": sys.exit(f"REFUSED: {code} is published (frozen).")
    s = json.load(open(f"{SER}/reels/{code}/src/script.json", encoding="utf-8"))
    shots = [sh for sh in s.get("shots", []) if sh.get("en") and not sh.get("cta")]
    freq = Counter(w for sh in shots for w in set(content(sh["en"])))
    topics = [w for w, k in freq.most_common(3) if k >= 2]   # the reel's subject (e.g. chess, chaturanga) gives every query context
    space = SPACE.search(" ".join(sh["en"] for sh in shots) + " " + str(s.get("category", "")))
    have = Counter(m.get("shot") for m in s.get("media", []))
    print(f"{code} · {len(shots)} shots · topic words: {', '.join(topics) or '-'} · NASA: {'yes' if space else 'no'}")
    total, limited, taken = 0, False, set()   # taken: one photo is suggested for one shot only
    for sh in shots:
        found, qs = {}, queries(sh, topics)
        for q in qs:
            for attempt in (q, " ".join(q.split()[:2])) if len(q.split()) > 2 else (q,):
                if limited: break
                try: hits = commons(attempt, per * 3)
                except (Exception, SystemExit) as e:   # photo_find.get already backs off on 429 (10 s, 20 s … 50 s)
                    print("  commons error:", e); hits = []
                    if "429" in str(e): limited = True; print("  Commons is rate-limiting us: skipping it for the rest of this run (rerun later; stored rows are kept).")
                time.sleep(2)
                for x in hits:
                    if x["page_url"] not in taken: found.setdefault(x["page_url"], {**x, "query": attempt})
                if hits: break
            if space or SPACE.search(sh["en"]):
                try:
                    nq = " ".join(w for w in q.split() if SPACE.match(w)) or q   # NASA matches space words best ("moon", not "moon india august")
                    for x in nasa(nq, 6):
                        if x["page_url"] not in taken and len([1 for v in found.values() if v["source"] == "nasa"]) < 2: found.setdefault(x["page_url"], {**x, "query": nq})
                except (Exception, SystemExit) as e: print("  nasa error:", e)
                time.sleep(1)
            if len(found) >= per: break
        keep = list(found.values())[:per]; taken |= {x["page_url"] for x in keep}
        if keep:
            rest("POST", "photo_candidates?on_conflict=reel_id,page_url",
                 [{**x, "reel_id": reel["id"], "series_id": SID, "shot": sh["id"]} for x in keep], "resolution=ignore-duplicates,return=minimal")
        total += len(keep)
        print(f"  shot {sh['id']:>2} ({have.get(sh['id'], 0)} photo(s) already) · {' | '.join(qs) or '-'} → {len(keep)}")
        for x in keep: print(f"       {x['license'][:16]:<16} {x['title'][:70]}")
    if limited: print(f"PARTIAL: Commons rate limit hit; rerun python3 scripts/photo_suggest.py {code} later to fill the rest.")
    print(f"{code}: {total} candidates stored. Owner: approve in the app (reel → Photos); then python3 scripts/photo_apply.py {code}")

if __name__ == "__main__":
    main()
