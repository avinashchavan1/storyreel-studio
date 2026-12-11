"""The channel's identity and infrastructure, from channel.json at the repo root (one channel per copy of the template).
A channel can run several series (studio/series/<id>/, e.g. one per scripture). Reel codes are unique across the channel, so the
series a script works on is found from the reel code on its command line (or the env var SERIES); with neither, it is the
channel's main series (channel.json → series.id). Other series override the main one's name/book in series.json → "channel_series"."""
import json, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

sys.path.insert(0, os.path.join(ROOT, "studio", "engine", "py")); import localenv  # noqa: E402  keys from .env.local off the cloud
C = json.load(open(os.path.join(ROOT, "channel.json"), encoding="utf-8"))
STUDIO = os.path.join(ROOT, "studio")
MAIN_SID = C["series"]["id"]

def all_series():
    """every series folder (main series first)"""
    d = os.path.join(STUDIO, "series")
    xs = [s for s in sorted(os.listdir(d)) if os.path.exists(os.path.join(d, s, "series.json")) and s != "example"] if os.path.isdir(d) else []
    return [MAIN_SID] + [s for s in xs if s != MAIN_SID]

def series_of(code):
    """the series whose reels/ folder holds this reel code (None if no series has it)"""
    for s in all_series():
        if code and os.path.isdir(os.path.join(STUDIO, "series", s, "reels", code)): return s
    return None

def _pick():
    if os.environ.get("SERIES"): return os.environ["SERIES"]
    args = sys.argv[1:]
    for i, a in enumerate(args):                       # a reel code (A15, M01) or a reel dir on the command line
        if a.startswith("--") and "=" in a: a = a.split("=", 1)[1]
        s = series_of(os.path.basename(a.rstrip("/"))) if a and not a.startswith("-") else None
        if s: return s
    return MAIN_SID

SID = _pick()                                             # series id: folder name under studio/series and DB key
SER = os.path.join(STUDIO, "series", SID)
REELS = os.path.join(SER, "reels")
if SID != MAIN_SID:                                       # a second series: its own name/book (series.json → channel_series)
    _sj = json.load(open(os.path.join(SER, "series.json"), encoding="utf-8"))
    C["series"] = {**C["series"], **(_sj.get("channel_series") or {}), "id": SID}
SUPA = C["infra"]["supabase_url"].rstrip("/")             # e.g. https://<ref>.supabase.co ; keys are network secrets (proxy-injected)
HF_MASTERS = C["infra"]["hf_masters_repo"]
HANDLES = C["handles"]


# ---- Published reels are frozen (owner, 10 Dec 2026: "don't touch published reels") ----
def published_stage(code):
    """The reel's stage in the app ('published' once it is live). None if the app can't be reached."""
    import urllib.request, urllib.parse
    try:
        q = f"{SUPA}/rest/v1/reels?select=stage&series_id=eq.{urllib.parse.quote(SID)}&code=eq.{urllib.parse.quote(code)}"
        r = json.loads(urllib.request.urlopen(urllib.request.Request(q, headers={"apikey": os.environ.get("SUPABASE_SECRET", "proxy-injected"), "Authorization": "Bearer " + os.environ.get("SUPABASE_SECRET", "proxy-injected")}), timeout=30).read())
        return r[0]["stage"] if r else None
    except Exception:
        return None

def refuse_if_published(code, what="change"):
    """Stop any re-render / re-upload of a reel that is already live. Override only on the owner's explicit request: ALLOW_PUBLISHED=1."""
    if os.environ.get("ALLOW_PUBLISHED") == "1": return
    if published_stage(code) == "published":
        sys.exit(f"REFUSED: {code} is published (live). Published reels are frozen: no {what}. Set ALLOW_PUBLISHED=1 only if the owner asked for it.")


def hf_space_check():
    """Before an upload to Hugging Face: clear old versions once the account reaches channel.json → infra.hf_clean_at_gb (default 90 GB).
    Never stops the upload; scripts/hf_storage.py says what it did."""
    import subprocess
    try: subprocess.run([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), "hf_storage.py"), "check"], timeout=900)
    except Exception as e: print(f"(storage check skipped: {type(e).__name__})")
