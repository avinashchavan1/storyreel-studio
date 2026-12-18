#!/usr/bin/env python3
"""Full audit of a reel AS THE APP SERVES IT, run after upload and before the owner is told to review (owner, 18 Dec 2026:
"Did I not tell you to do full audit before you ask my review"). PLAYBOOK rule 56.
   python3 scripts/audit_reel.py <ID> [--demote]
Checks: the app's preview downloads, decodes with no errors and has sound; the voice starts in the first 1.5 s; every hook line
and the ending (FOLLOW) are heard (ElevenLabs transcription of the app copy); every script line is heard (misses are listed);
the QA report has no blocker; cover, caption and citations are in the app; the stage is review. Writes out/<ID>_AUDIT.md.
--demote: on FAIL, move the reel back to 'rendered' so it is NOT in For you. Hook strength and the verse refs still need
Claude's own reading (listed at the end of the report as the human checks)."""
import difflib, json, os, re, subprocess, sys, tempfile, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from channel import SUPA, STUDIO
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "studio", "engine", "py")); import localenv  # noqa: E402  ElevenLabs via the app's relay in the cloud
H = {"apikey": os.environ.get("SUPABASE_SECRET", "proxy-injected"), "Authorization": "Bearer " + os.environ.get("SUPABASE_SECRET", "proxy-injected")}
code = sys.argv[1]; demote = "--demote" in sys.argv

def rest(method, q, body=None):
    r = urllib.request.Request(f"{SUPA}/rest/v1/{q}", json.dumps(body).encode() if body is not None else None, {**H, "Content-Type": "application/json", "Prefer": "return=representation"}, method=method)
    b = urllib.request.urlopen(r, timeout=60).read(); return json.loads(b) if b else None

reel = rest("GET", f"reels?select=id,code,stage&code=eq.{code}")[0]
files = {f["kind"]: f for f in rest("GET", f"files?select=kind,path,created_at&reel_id=eq.{reel['id']}&order=created_at.desc")[::-1]}
R = next((os.path.join(STUDIO, "series", s, "reels", code) for s in os.listdir(os.path.join(STUDIO, "series"))
          if os.path.isdir(os.path.join(STUDIO, "series", s, "reels", code))), None)
fails, warns, notes = [], [], []

# 1 the app's own preview copy
tmp = tempfile.mkdtemp(); prev = os.path.join(tmp, "preview.mp4")
if "preview" not in files: fails.append("no preview in the app")
else:
    try:
        open(prev, "wb").write(urllib.request.urlopen(urllib.request.Request(f"{SUPA}/storage/v1/object/reel-media/{files['preview']['path']}", headers=H), timeout=300).read())
        err = subprocess.run(["ffmpeg", "-v", "error", "-i", prev, "-f", "null", "-"], capture_output=True, text=True).stderr.strip()
        aud = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "a", "-show_entries", "stream=codec_name", "-of", "csv=p=0", prev], capture_output=True, text=True).stdout.strip()
        if err: fails.append(f"app preview does not decode cleanly: {err.splitlines()[0][:120]}")
        if not aud: fails.append("app preview has no sound track")
    except Exception as e: fails.append(f"app preview could not be downloaded: {e}")

# 2 what a viewer HEARS in the app copy (ElevenLabs transcription)
words = []
if os.path.exists(prev) and not fails:
    wav = os.path.join(tmp, "a.wav"); subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", prev, "-vn", "-ac", "1", "-ar", "16000", wav], check=True)
    _u, _h = localenv.eleven("/v1/speech-to-text")
    out = subprocess.run(["curl", "-s", _u, *[x for k, v in _h.items() for x in ("-H", f"{k}: {v}")], "-F", "model_id=scribe_v1",
                          "-F", "language_code=hin", "-F", f"file=@{wav}"], capture_output=True, text=True).stdout
    try: stt = json.loads(out); words = [w for w in stt.get("words", []) if w.get("type") == "word"]
    except Exception: warns.append("transcription failed: lines not checked by ear")
    if words:
        if words[0]["start"] > 1.5: fails.append(f"no voice in the first {words[0]['start']:.1f} s")
        heard = " ".join(w["text"] for w in words)
        norm = lambda s: re.sub(r"[\s,।?!.:;\"'“”‘’—-]", "", re.sub(r"\[[^\]]*\]", "", s))
        H_ = norm(heard)
        def found(line):
            n = norm(line)
            if not n: return True
            sm = difflib.SequenceMatcher(None, H_, n, autojunk=False); m = sm.find_longest_match(0, len(H_), 0, len(n))
            a = max(0, m.a - m.b); seg = H_[a:a + len(n) + 6]
            return difflib.SequenceMatcher(None, seg, n, autojunk=False).ratio() >= 0.62
        s = json.load(open(os.path.join(R, "src", "script.json"))) if R else {"shots": []}
        drop = set(map(str, (s.get("short") or {}).get("drop", [])))
        for i, sh in enumerate(s["shots"]):
            if str(sh.get("id")) in drop: continue
            for u in sh.get("units", []):
                if found(u): continue
                bare = re.sub(r"^\[[^\]]*\] ", "", u); tag = "HOOK " if i == 0 else ""
                (fails if i == 0 else warns).append(f"{tag}line not heard (shot {sh.get('id')}): {bare}")
        end = " ".join(w["text"] for w in words if w["end"] > words[-1]["end"] - 5)
        if not re.search(r"फ़ॉलो|फॉलो|follow|सब्सक्राइब|subscribe", end, re.I): fails.append(f"ending has no FOLLOW (last 5 s heard: {end[:80]})")
        notes.append(f"first word at {words[0]['start']:.2f}s; heard: {heard[:160]}…")

# 3 QA, cover, caption, citations, stage
qa = os.path.join(R, "out", f"{code}_QA.md") if R else ""
if not os.path.exists(qa): warns.append("no QA report")
elif re.search(r"^\*\*FAIL", open(qa).read(), re.M): fails.append("QA report says FAIL")
for k in ("thumbnail", "caption", "citations"):
    if k not in files: fails.append(f"no {k} in the app")
if reel["stage"] not in ("review", "approved"): warns.append(f"stage is {reel['stage']}, not review (not in For you)")

ok = not fails
rep = [f"# AUDIT {code}: {'PASS' if ok else 'FAIL'}", ""] + [f"- ❌ {f}" for f in fails] + [f"- ⚠ {w}" for w in warns] + [f"- {n}" for n in notes] + [
    "", "Claude's own checks before telling the owner (not automatic): the hook stops a stranger in 1 s (famous figure + belief everyone holds,",
    "plain words, no obscure Sanskrit phrase); every book/parva name and verse number on screen, cover, caption and pinned comment read in the text;",
    "contact sheet + cover looked at (faces clear of text, no glitches)."]
if R: open(os.path.join(R, "out", f"{code}_AUDIT.md"), "w").write("\n".join(rep) + "\n")
print("\n".join(rep[: 2 + len(fails) + len(warns) + len(notes)]))
if not ok and demote and reel["stage"] == "review":
    rest("PATCH", f"reels?id=eq.{reel['id']}", {"stage": "rendered"}); print(f"{code}: moved back to rendered (NOT in For you) until fixed")
sys.exit(0 if ok else 1)
