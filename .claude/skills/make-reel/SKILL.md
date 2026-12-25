---
name: make-reel
description: Produce one cited story reel (9:16, narration in the channel's language, English subtitles, verse-cited) end to end with the studio engine: verify the verses, script.json, ElevenLabs narration + music, shots.js art, render, QA, cover, upload to the studio app. Use when the user asks for the next reel, a reel on a topic, or a change to an existing reel.
---

# make-reel

Rules live in `CLAUDE.md` and `PLAYBOOK.md`; read them first. Work in `studio/` (cd into it for `make_reel.py`; run `scripts/*` from the repo root).
S = `series/<series id>` (channel.json → series.id); R = `S/reels/<ID>`. Keep the owner posted: one-line chat updates +
`python3 scripts/status.py set --reel <ID> --step N` (1 research … 8 cover/upload); it also moves the reel's stage in the app, never backwards).

## 1. Research (step 1)
- Topic = first reel in the owner's request queue (`python3 scripts/request_queue.py`, from the repo root; read any note), then the ideas the owner approved
  on the Ideas page (`python3 scripts/idea_bank.py approved`, highest priority first; never an idea still waiting in the Ideas tab), else the next `idea` row of the series plan (★★★ first), unless the owner names one; check `S/research/` notes.
  A topic from the bank: put `"idea": "<bank slug>"` in script.json and run `python3 scripts/idea_bank.py link <slug> <ID>` as soon as the
  reel folder exists (writes `"reel"` into the bank file, the idea leaves the Ideas page for the Board), so a made idea never shows as a pick again.
- Read the base text itself: `python3 scripts/source_verse.py <book> <chapter> <verses>` (URL pattern in channel.json → source.verse_url).
  Read the whole episode, not just the verse you expect. Grep the translations for the key words. Save original text + translation of every verse you cite.
- The popular version: find its real source text and copy its exact words (never from memory).
- Every claim → `claims[]` with ref + `verified: true` only if you read it. If an edition's wording is ambiguous, drop that detail.
  Save notes to `S/research/<ID>_*.md` and commit.

## 2. Script (step 2)
- `python3 make_reel.py new <series id> <ID> "<Title>"`, then write `R/src/script.json` (model: `series/example/reels/X01`):
  shot 1 hook question + `card`; shot 2 source + verse; story shots (each with `cite`); 1–2 payoff cards; last shot `"cta": true`.
  Also set `"fps": 30` and a mood `"palette"` (dawn, day, dusk, night, devotion, court, battle, forest, sorrow, storm) for the clean hi-fi look
  (PLAYBOOK rule 49; drawing rules in STYLE_GUIDE.md 5a: faces in the upper third, gestures like explain/present/think/raise/heart/shield/wonder).
- QUOTE CARDS (`"quote"` on the shot): for every source the reel names — the popular version AND the key base-text verse — the narrator reads
  the exact line; the screen shows source + ref, original script (font Mukta), transliteration, English.
- SHOT 2 = SOURCE THEN VERSE: units = ["<source>, <book>, <chapter>।", "<expressive tags> <verse copied from the source page, … at the caesura>",
  "[serious] <'this is the real story' in the narration language>"], `"sloka_unit": 1`, `"sloka": {lines, ref, en, translit}`; shots.js `slokaSource(...)`.
  Record the verse 3 ways (tags [reverently] [slowly] / [with deep devotion] [chanting] / [solemnly] [expressively]) as s02_1_t1..t3, measure pitch
  movement (librosa pyin, std in semitones) + ASR, pin the best take that stays under the shouting guard: `"force_take": {"1": k}`.
- Hook (STYLE_GUIDE 3a): a flat claim about a famous figure + a belief everyone holds, not a "Did … really?" question; set `"hook_broad"` (who + the belief); no 🪝 warnings in `check`.
- Hook options: write 3 claim-first hooks in `hook_options` ([{hi, en, card}], option 1 = your pick), run `python3 scripts/hook_options.py <ID>` from the repo root, and use the owner's pick (app Script tab → `reels.hook_choice`) if there is one.
- Narrator `units` with calm tags only; `unit_gap` between units; short shots get `"min"`. A one-word unit after a pause can get dropped: give it its own unit.
- Also: `source`, `source_card`, `avoid`, `verify_note`, `caption`, `youtube_title`, `comment_prompt`, `hashtags`,
  `thumbnail{hook,stamp,line,badge,frame,art_shift}`, `score{engine,file,duration_s,gain,duck,prompt}`, optional `"follows": "<ID>"`.
- ENGAGE (owner, Dec 19 2026): `"engage": {"prompt": "<type>", "hi": "<spoken line>", "en": "<caption + pinned line>"}`: ONE interaction prompt,
  spoken in the CTA shot right before FOLLOW/SUBSCRIBE (≤ 3 s). Take the bank idea's prompt, or the next type in series.json →
  experiments.engage_prompt.rotation (question, comment_word, debate, share, save; reply when a viewer's question became the reel).
  Debate prompts stay fair and text-grounded; never mock a tradition. Save/share reels: give a reason to keep or send it (a list, the verse).
- **Write to length BEFORE recording (owner, Dec 22 2026: "keep all in mind and then write the script so you don't have to take too many takes"):** our narrator runs
  ~0.445 s per Hindi word in shorts (0.5 in full reels), so a short under 60 s is ≈ 130 words in all (hook + series line + story + question + FOLLOW).
  Count the words, apply every rule (hook, mid-reel line, two-choice question, CTA), and record ONCE; `check` prints the real-pace estimate and ⏱ if a short is too long.
- `python3 make_reel.py check R` must pass. Length: the real-pace estimate is what counts; if the real total goes far past 120 s,
  propose splitting into two parts (`follows`), don't cut quotes or steps.

## 3. Voices + 4. Music (steps 3–4, background)
- Budget: `curl -sS -H "xi-api-key: proxy-injected" https://api.elevenlabs.io/v1/user/subscription`.
- `ELEVENLABS_API_KEY=proxy-injected nohup sh -c "python3 make_reel.py narration R api 2 && python3 make_reel.py narration R import" > R/out/narr.log 2>&1 &`
  (record the verse's 3 takes first so `api` skips them).
- New character, major or minor → pick the best library voice yourself (`/v1/shared-voices` search, try 3-4 on one of its lines), lock it in cast.json, say which one; never wait for a voice choice.
- Music (default, 0 credits): `python3 ../scripts/music_lib.py use <ID> <style>` → fits a library track to the reel (PLAYBOOK 43); then `make_reel.py audio`.
  Only for a reel-specific score: `nohup python3 engine/py/gen_score.py R 2 &` → `R/audio/score_takes/take{1,2}.mp3`; pick by the energy curve vs. the story beats
  (quiet under the verse, peak at the climax), copy to `R/audio/score.mp3`, note it in `score.take`. Music sits high (owner: viewers should hear it): `score.gain` ~2.3, `score.duck` ~0.6
  (series.json → score_defaults). Pick `score.style` from series.json → score_styles to fit the story, vary it across reels, and note in `score.take` how it lands.

## 5. Art (step 5)
- `R/src/shots.js` from the shared library (`engine/art`): sets `buildHermitage`, `buildForest`, `buildCourt`, `buildPalace`, `buildBattlefield`,
  `buildDawn`, `buildSkyHigh`, `buildSnowRange` (+ `herbPeak`), `buildShore` (+ `bridge`), `buildWideRiver`, `buildManuscript`…;
  `drawFigure(c, CH.<key>, P({...}), {x,y,s,face}, light)`, `lying`, `chariot`, `torch`, `greatBow`; cards `slokaSource`, `quoteCard`, `endCard`, `textFit`, `sentenceStarts`.
  Series characters go in `S/art/chars.js` (`Object.assign(CH, {...})`).
- New or changed major-character look → render 2–3 options as stills (`reels/_cast` sheet), ask with AskUserQuestion, THEN render; record it in
  `series.json → character_looks`. Keep elders and revered figures dignified.
- `python3 make_reel.py draft-timeline R` lets you check art before any audio exists.
- `python3 make_reel.py pick R` (read `audio/pick_log.txt`: heard ≈ said; no "⚠ shouting"), then `python3 make_reel.py audio R`.
- Check every line's start and end in `audio/mix.wav`: transcribe each shot (faster-whisper 'medium' for verse lines) and look for a word that stops
  dead. If one does, fix it in the engine (`no_cut`, trim/fade), never by shortening the line.
- Stills: `python3 make_reel.py stills R 2s,10s,...` → contact sheet. Nothing hidden behind subtitles (keep figures above y≈1450), text clear of faces.

## 6–7. Render (steps 6–7)
- `python3 make_reel.py render R > R/out/render_main.log 2>&1 &` + `python3 scripts/status.py watch-render <ID> &`. Send `out/<ID>_final.mp4` as soon as it exists.
- `python3 ../scripts/reel_qa.py R out/<ID>_INSTAGRAM_SHORT.mp4 out/<ID>_SHORT.events.json`: faces vs text, frozen, edge gaps, dark bands/stripes, loudness.
  A FAIL stops the upload. Then OPEN `out/<ID>_contact.jpg` (a frame every 1.5 s) and look at every frame: stripes, black bands, stray strokes over
  figures, cut or broken figures, odd shapes under seated people. QA numbers do not see the picture; uploading on a PASS alone leaked A08's stripe (Dec 13).
- QA: duration, −14 LUFS (`ffmpeg -af ebur128`), 1080×1920 / 2160×3840, transcribe the last 4.3 s of each master (FOLLOW vs SUBSCRIBE).

## 8. Cover + upload (step 8)
- `python3 make_reel.py thumb R 2s,20s,...` → pick a frame, set `thumbnail.frame` (+ `art_shift`), `python3 make_reel.py thumb R`, LOOK at the cover.
- `python3 make_reel.py sheet R`, `python3 make_reel.py desk R`; set `S/reels/stages.json → <ID>: "review"`.
- From the repo root: `python3 scripts/sync.py`, `python3 scripts/media.py <ID> preview|thumbnail|citations|caption <file>`, `python3 scripts/masters.py <ID>`,
  `python3 scripts/audiopack.py push <ID>`, `python3 scripts/cast_media.py` if a character appeared or changed, `python3 scripts/status.py done <ID>`; anything the owner must do (approve, re-approve, pick a look) → `python3 scripts/status.py ask "..." --reel <ID> --pri 1` (their For you page)
  (marks it uploaded on Live studio; `status.py queued <ID>` for reels waiting their turn), `python3 scripts/status.py idle` when nothing is left.
- ONE RENDER at a time (owner): never two renders at once; research, scripts, art, recording, checks and uploads can run alongside.
- FULL AUDIT before the owner hears about it (PLAYBOOK rule 56): `python3 scripts/audit_reel.py <ID> --demote` must PASS (the app's own preview decodes, voice from the first second, hook + FOLLOW heard), then your own checks: the hook stops a stranger in 1 s (famous figure + a belief everyone holds, plain words, never an obscure Sanskrit phrase), every book/verse ref read in the text, contact sheet + cover looked at. Fix everything first; the owner is the last check, never the first.
- Commit + push. Send the owner the preview + cover with a short summary (claims checked, what to review).
- BEFORE telling the owner anything is "in review": check the app shows it (reels.stage = review for that code; For you lists only those). The preview upload sets it; if it is not review, fix that first (PLAYBOOK rule 54).

## Changing an existing reel
`python3 scripts/audiopack.py pull <ID>` → edit `src/` → `pick` + `audio` only if the script changed → render → cover → upload as above.
