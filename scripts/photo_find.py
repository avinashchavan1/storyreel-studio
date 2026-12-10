"""Find and fetch openly licensed photos for a reel.
  python3 scripts/photo_find.py search "<query>" [n]        Wikimedia Commons files with licence + author
  python3 scripts/photo_find.py get <File:Title> <out.jpg>  download a 1280px copy (prints licence/author/curid)
  python3 scripts/photo_find.py nasa "<query>"              NASA image library (public domain)
  python3 scripts/photo_find.py nasaget <nasa_id> <out.jpg>"""
import json, re, sys, time, urllib.parse, urllib.request
UA = {"User-Agent": "StoryreelStudio/1.0 (reel research; image credits)"}
def get(u, tries=5):
    for k in range(tries):
        try: return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60).read()
        except urllib.error.HTTPError as e:
            if e.code != 429: raise
            time.sleep(10 * (k + 1))
    raise SystemExit("rate limited (429)")
API = "https://commons.wikimedia.org/w/api.php?format=json&"
strip = lambda s: re.sub("<[^>]+>", "", s or "").strip().replace("\n", " ")
def info(titles, w=1280):
    q = API + "action=query&prop=imageinfo&iiprop=url|extmetadata|size&iiurlwidth=%d&titles=%s" % (w, urllib.parse.quote("|".join(titles)))
    return json.loads(get(q))["query"]["pages"].values()
def main():
    cmd = sys.argv[1]
    if cmd == "search":
        n = int(sys.argv[3]) if len(sys.argv) > 3 else 10
        r = json.loads(get(API + "action=query&list=search&srnamespace=6&srlimit=%d&srsearch=%s" % (n, urllib.parse.quote(sys.argv[2] + " filetype:bitmap"))))
        ts = [x["title"] for x in r["query"]["search"]]
        for p in info(ts, 330) if ts else []:
            if "imageinfo" not in p: continue
            ii = p["imageinfo"][0]; m = ii["extmetadata"]; g = lambda k: strip(m.get(k, {}).get("value", ""))[:60]
            print(f'{p["pageid"]:>10} {ii["width"]}x{ii["height"]} | {g("LicenseShortName")} | {g("Artist")} | {p["title"][5:80]}')
    elif cmd == "get":
        p = list(info([sys.argv[2]]))[0]; ii = p["imageinfo"][0]; m = ii["extmetadata"]; g = lambda k: strip(m.get(k, {}).get("value", ""))
        if ii.get("width", 9999) <= 1280:   # smaller than 1280: thumburl is the ORIGINAL file, which Wikimedia rate-limits; use a standard step below it
            step = next((w for w in (960, 500, 330, 250) if w < ii["width"]), None)
            if step: ii = list(info([sys.argv[2]], step))[0]["imageinfo"][0]
        open(sys.argv[3], "wb").write(get(ii["thumburl"]))
        print(json.dumps({"title": p["title"], "curid": p["pageid"], "source": f'https://commons.wikimedia.org/w/index.php?curid={p["pageid"]}',
                          "license": g("LicenseShortName"), "author": g("Artist")[:80], "desc": g("ImageDescription")[:160]}, ensure_ascii=False))
    elif cmd == "nasa":
        d = json.loads(get("https://images-api.nasa.gov/search?media_type=image&q=" + urllib.parse.quote(sys.argv[2])))
        for it in d["collection"]["items"][:12]:
            x = it["data"][0]; print(x["nasa_id"], "|", x.get("title", "")[:60], "|", strip(x.get("description", ""))[:100])
    elif cmd == "nasaget":
        L = [i["href"] for i in json.loads(get("https://images-api.nasa.gov/asset/" + sys.argv[2]))["collection"]["items"]]
        c = [x for x in L if "~large" in x] or [x for x in L if "~orig" in x] or L
        open(sys.argv[3], "wb").write(get(c[0].replace("http:", "https:")))
        print(json.dumps({"nasa_id": sys.argv[2], "source": f"https://images.nasa.gov/details/{sys.argv[2]}", "license": "Public domain (NASA)"}))

if __name__ == "__main__":   # importable: scripts/photo_suggest.py reuses get / info / strip
    main()
