"""Keys off the cloud. In cloud sessions a network proxy adds the service keys (code sends the placeholder 'proxy-injected').
On a Mac there is no proxy: the owner puts the keys in <repo>/.env.local (gitignored; KEY=value lines):
  SUPABASE_SECRET=...      Supabase secret key (app database + storage)
  HF_TOKEN=...             Hugging Face (audio packs, masters, music library)
  ELEVENLABS_API_KEY=...   ElevenLabs (narration, music)
load() puts them in os.environ (values already set win), so every script and subprocess sees them. Nothing is printed."""
import os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))


def load(root=ROOT):
    p = os.path.join(root, ".env.local")
    if not os.path.exists(p): return
    for line in open(p, encoding="utf-8"):
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line: continue
        k, v = line.split("=", 1); k, v = k.strip(), v.strip().strip('"').strip("'")
        if k and v: os.environ.setdefault(k, v)


load()
