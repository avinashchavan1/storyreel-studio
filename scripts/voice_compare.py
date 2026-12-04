#!/usr/bin/env python3
"""Compare a new narration engine (e.g. VoiceStudio on the owner's Mac) against a reel's recorded ElevenLabs takes.

  python3 scripts/voice_compare.py kit <ID>      write series/<id>/voice_test/<ID>/: LINES.txt (what to generate, file names)
                                                  + elevenlabs/ (the takes the published reel used)
  python3 scripts/voice_compare.py build <ID>    after voicestudio/<unit>.wav|mp3 are in place:
                                                  ab.mp3      every line: ElevenLabs, short pause, new voice (listen in order)
                                                  reel/       a copy of the reel narrated by the new voice (same art, music, timing rules)
                                                  <ID>_VS_final.mp4 next to the published <ID>_final.mp4 for a side-by-side watch
The fixed signature clip ("Kya baat hai!") and the music are kept as they are, so only the narrator changes."""
import json, os, re, shutil, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from channel import SER, ROOT
cmd, code = sys.argv[1], sys.argv[2]
R = f"{SER}/reels/{code}"; K = f"{SER}/voice_test/{code}"
SIG = re.compile(r"^\s*क्या बात है!?\s*$")

def units():
    picks = {}
    log = f"{R}/audio/pick_log.txt"
    if os.path.exists(log): picks = dict(re.findall(r"^(s\d+_\d+) \[narrator\] pick take (\d)", open(log, encoding="utf-8").read(), re.M))
    for sh in json.load(open(f"{R}/src/script.json", encoding="utf-8"))["shots"]:
        for i, u in enumerate(sh.get("units", [])):
            text = re.sub(r"\[[^\]]+\]\s*", "", u).strip()
            if SIG.match(text): continue
            uid = f"s{sh['id']:02d}_{i}"
            yield uid, (re.findall(r"\[([^\]]+)\]", u) or [""])[0], text, picks.get(uid, "1")

def ff(*a): subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *a], check=True)

if cmd == "kit":
    if not os.path.isdir(f"{R}/audio/narrator"): sys.exit(f"restore the recorded audio first: python3 scripts/audiopack.py pull {code}")
    os.makedirs(f"{K}/elevenlabs", exist_ok=True); os.makedirs(f"{K}/voicestudio", exist_ok=True)
    L = list(units())
    with open(f"{K}/LINES.txt", "w", encoding="utf-8") as f:
        f.write(f"{code}: lines to generate with the new voice\nGenerate each line separately and save it into voicestudio/ with the file name shown (WAV or MP3).\n"
                "The word in brackets is the feeling for that line: don't type it in.\n\n")
        for uid, tag, text, t in L:
            src = f"{R}/audio/narrator/{uid}_t{t}.mp3"
            if os.path.exists(src): shutil.copy(src, f"{K}/elevenlabs/{uid}.mp3")
            f.write(f"{uid}.wav   ({tag})\n{text}\n\n")
    open(f"{K}/voicestudio/.keep", "w").close()
    print(f"kit: {K} ({len(L)} lines)")

elif cmd == "build":
    L = list(units()); new = {}
    for uid, *_ in L:
        hit = [f for f in os.listdir(f"{K}/voicestudio") if os.path.splitext(f)[0] == uid]
        if not hit: sys.exit(f"missing {K}/voicestudio/{uid}.wav (or .mp3)")
        new[uid] = f"{K}/voicestudio/{hit[0]}"
    # 1. line-by-line A/B audio
    tmp = f"{K}/_ab"; os.makedirs(tmp, exist_ok=True); parts = []
    ff("-f", "lavfi", "-t", "0.5", "-i", "anullsrc=r=44100:cl=mono", f"{tmp}/gap.wav")
    ff("-f", "lavfi", "-t", "1.2", "-i", "anullsrc=r=44100:cl=mono", f"{tmp}/gap2.wav")
    for uid, *_ in L:
        for tag, src in (("a", f"{K}/elevenlabs/{uid}.mp3"), ("b", new[uid])):
            ff("-i", src, "-ar", "44100", "-ac", "1", "-af", "loudnorm=I=-16:TP=-1.5", f"{tmp}/{uid}_{tag}.wav")
        parts += [f"{tmp}/{uid}_a.wav", f"{tmp}/gap.wav", f"{tmp}/{uid}_b.wav", f"{tmp}/gap2.wav"]
    open(f"{tmp}/list.txt", "w").write("".join(f"file '{p}'\n" for p in parts))
    ff("-f", "concat", "-safe", "0", "-i", f"{tmp}/list.txt", "-c:a", "libmp3lame", "-q:a", "3", f"{K}/ab.mp3")
    shutil.rmtree(tmp)
    print("A/B audio:", f"{K}/ab.mp3")
    # 2. the same reel, narrated by the new voice
    S = f"{K}/reel"; D = f"{S}/reels/{code}"          # a mini series folder: the engine reads series.json, art/ and cast/ two levels up
    if os.path.exists(S): shutil.rmtree(S)
    os.makedirs(f"{S}/reels")
    for n in os.listdir(SER):
        if n not in ("reels", "voice_test"): os.symlink(f"{SER}/{n}", f"{S}/{n}")
    shutil.copytree(f"{R}/src", f"{D}/src"); shutil.copytree(f"{R}/audio", f"{D}/audio")
    for sub in ("proc",): shutil.rmtree(f"{D}/audio/{sub}", ignore_errors=True)
    for f in ("mix.wav", "mix_raw.wav", "mix_youtube.wav", "mix_raw_youtube.wav"):
        if os.path.exists(f"{D}/audio/{f}"): os.remove(f"{D}/audio/{f}")
    for uid, *_ in L:
        for f in os.listdir(f"{D}/audio/narrator"):
            if re.match(rf"{uid}_t\d+\.mp3$", f): os.remove(f"{D}/audio/narrator/{f}")
        ff("-i", new[uid], "-ar", "44100", "-ac", "1", "-b:a", "192k", f"{D}/audio/narrator/{uid}_t1.mp3")
        if os.path.isdir(f"{D}/audio/cb"):                       # the take picker reads the WAV copies in audio/cb
            for f in os.listdir(f"{D}/audio/cb"):
                if re.match(rf"{uid}_t\d+\.wav$", f): os.remove(f"{D}/audio/cb/{f}")
            ff("-i", new[uid], "-ar", "24000", "-ac", "1", f"{D}/audio/cb/{uid}_t1.wav")
    s = json.load(open(f"{D}/src/script.json", encoding="utf-8")); s["reel"] = f"{code}_VS"
    for sh in s["shots"]: sh.pop("force_take", None)
    json.dump(s, open(f"{D}/src/script.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    st = f"{ROOT}/studio"
    for step in ("pick", "audio", "render"):
        subprocess.run(["python3", "make_reel.py", step, os.path.relpath(D, st)], cwd=st, check=True, env=dict(os.environ, PREVIEW_ONLY="1"))
    shutil.copy(f"{D}/out/{code}_VS_final.mp4", f"{K}/{code}_VS_final.mp4")
    if os.path.exists(f"{R}/out/{code}_final.mp4"): shutil.copy(f"{R}/out/{code}_final.mp4", f"{K}/{code}_ELEVENLABS_final.mp4")
    print("side by side:", f"{K}/{code}_ELEVENLABS_final.mp4", "vs", f"{K}/{code}_VS_final.mp4")
