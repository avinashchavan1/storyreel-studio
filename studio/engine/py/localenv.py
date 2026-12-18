"""Keys off the cloud. In cloud sessions a network proxy adds the service keys (code sends the placeholder 'proxy-injected').
On a Mac there is no proxy: the owner puts the keys in <repo>/.env.local (gitignored; KEY=value lines):
  SUPABASE_SECRET=...      Supabase secret key (app database + storage)
  HF_TOKEN=...             Hugging Face (audio packs, masters, music library)
  ELEVENLABS_API_KEY=...   ElevenLabs (narration, music)
load() puts them in os.environ (values already set win), so every script and subprocess sees them. Nothing is printed.
ElevenLabs: a key the owner saved in the app (Connections → Voices) wins over .env.local, so a new key needs no file edit (app_keys())."""
import json, os, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))


def load(root=ROOT):
    p = os.path.join(root, ".env.local")
    if not os.path.exists(p): return
    for line in open(p, encoding="utf-8"):
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line: continue
        k, v = line.split("=", 1); k, v = k.strip(), v.strip().strip('"').strip("'")
        if k and v: os.environ.setdefault(k, v)


def app_keys(root=ROOT):
    """ElevenLabs key from the app's integrations table, read with the service key from .env.local. In the cloud (proxy-injected keys,
    no SUPABASE_SECRET in the environment) this does nothing."""
    sec = os.environ.get("SUPABASE_SECRET")
    if not sec or sec == "proxy-injected": return
    try:
        url = json.load(open(os.path.join(root, "channel.json")))["infra"]["supabase_url"].rstrip("/")
        rq = urllib.request.Request(f"{url}/rest/v1/integrations?select=data&provider=eq.elevenlabs", headers={"apikey": sec, "Authorization": "Bearer " + sec})
        rows = json.load(urllib.request.urlopen(rq, timeout=5))
        tok = (rows[0]["data"] or {}).get("token") if rows else None
        if tok: os.environ["ELEVENLABS_API_KEY"] = tok
    except Exception: pass   # offline or no row: keep the .env.local key


load()
app_keys()
