# The playbook: rules learned the hard way

These come from producing a real channel (100+ planned reels, owner-reviewed). They are the product as much as the code is.
Each rule has a mechanism in the engine; keep both.

## Truth
1. **Accuracy first.** Every claim in a reel cites the base text (`book.chapter.verse` or the channel's format) and was READ in the text
   (`scripts/source_verse.py`, never memory). `claims[]` with `verified: true` only after reading; `make_reel.py check` refuses unverified claims.
2. **Absence claims** ("X is not in the text") need the whole episode read, ideally a whole-text search. When unsure, drop the claim.
3. **Ambiguous text → say less.** If an edition's wording is unclear (e.g. "kings" vs "men"), leave the detail out.
4. **Respect later traditions.** Name later retellings with respect ("both are told with devotion"); never "fake", never mockery.
5. **Later layers and sensitive episodes** get context, the text's own words, and no editorial dunking.

## Show the words
6. **Quote cards.** Whenever a reel names a source, show its exact line: the popular version AND the base-text verse it is compared with
   (source + ref, original script, transliteration, translation); the narrator reads it (`quoteCard`).
7. **Open with the verse.** Shot 2: the narrator names the source (source card) → recites ONE verse expressively (verse card) →
   "this is the real story". Record 3 takes with different expressive tags; pick the most pitch movement with every word intact; pin it (`force_take`).

## Story
8. **Hook card on shot 1** (the question, on screen in the first second). Every reel ships a cover (`make_reel.py thumb`), faces clear of text.
9. **Length follows the information** (60–120 s). Never cut a quote, citation or story step to be shorter; split into parts (`"follows"`) instead.
10. **Major characters:** the owner picks the LOOK (stills first); Claude picks every VOICE, no auditions (owner, 23 Dec 2026). Minor ones: Claude picks and says which. Elders and the revered stay dignified, never cute.
11. **Address rule:** revered names aren't used bare by devotees/family (`series.json → address.protected_names`); `check` flags it.

9b. **Keep viewers to the end.** Hook question in the first seconds with a promise of the answer; every shot/beat ends on an open
    question the next one answers; reveal in steps; change rhythm often (a character's line or a quote card every 20-30 s in reels,
    every 60-90 s in full-length videos; a [pause] before reveals); music builds to the climax. Engagement comes from writing and
    pacing, never from shouting tags. Read the platforms' retention graphs at 48 h and fix the pattern where viewers leave.

## Sound
12. **One narrator, calm.** Only calm tags ([softly] [warmly] [curious] [serious] [thoughtfully] [pause]); dramatic tags make TTS shout.
    The picker drops takes that rise far above the voice's normal pitch (shouting guard). Avoid [curious] if your narrator tends to rise on it.
    Optional test: `"narration_energy": "hook_reveal"` in script.json allows livelier tags ([excited] [dramatically] [intense]) on the hook
    and shots marked `"reveal": true` only (guard still on). Compare views at 48 h against calm reels of similar fame before adopting it.
    In practice [dramatically]/[excited] made the narrator shout in every take (whole line ~200–240 Hz); `[serious] [intense]` gives lift at a
    normal pitch. Questions also tend to rise into the shout range: re-record with a calmer tag or phrase the line as a statement.
13. **Never chop a voice.** Lines end with their natural tail and a fade; verse and quote lines are never ASR-cut (ASR can't spell scripture);
    the verse keeps its own pauses. If a word is cut, fix the engine, not just the reel.
14a. **Music is pleasing to the ear.** Symphonic and melodic (orchestra plus the culture's own instruments), a recurring theme,
    smooth swells; no harsh hits, distorted drums or shrill highs. Put the house sound in `series.json → score_style`; `gen_score.py`
    appends it to every prompt.
14. **Music may sit high** when it serves the reel (`score.gain`, `score.duck`); one take per reel chosen by its energy curve vs. the story beats.
15. **Endings per platform:** FOLLOW on Instagram/Facebook, SUBSCRIBE on YouTube; both masters checked by transcribing their last seconds.

## Work
16. **The owner posts.** Claude never publishes. Keys are network secrets only, never in chat or code (`proxy-injected`).
17. **Keep the owner updated:** short chat notes + the live progress bar (`scripts/status.py`).
18. **Festival-aware posting:** `calendar.json` (occasions, theme words, weekly days); plan production so festival reels are ready in time.
19. **Up to 3–4 reels per session**, then a fresh session; everything lives in git, the audio packs and the app DB.
20. **Shot files never redeclare library names.** A reel's `shots.js` loads after `engine/art`; a `const` that already exists there
    (e.g. a light like `L_FOREST`) stops the whole render. Prefix reel-local names or check `engine/art/*.js` first.
21. **Previews are about 10 MB (Dec 30 2026: old 10-50 MB previews had filled Supabase's free 1 GB).** `scripts/media.py` re-encodes a bigger preview to 720p at
    about that size automatically (`channel.json → infra.preview_max_mb` changes it); masters keep full quality and go to the masters repo.

## Full-length videos
22. **Full-length videos are NEW productions, never stitched from existing reels.** Reels are then DERIVED from the full-length video
    (same research, same recorded beats, same art), so one production feeds both YouTube long-form and 4–6 reels.
23. **Pick an arc, not a moment:** a whole episode where the base text differs from popular versions (~10–12 min). Read every chapter of the
    arc; the same Truth and Show-the-words rules apply (quote cards for both sides, one verse to open the video and each derived reel).
24. **Write in self-contained beats.** Each beat = one scene + its verse, with its own narration takes. Full video = intro + beats + short
    spoken links + one SUBSCRIBE outro. Derived reel = hook card + opening verse + 3–5 beats + platform end card; only hooks/links are new
    recordings, beats are never re-recorded.
25. **Draw once for two frames.** Full video 16:9 (1920×1080); every scene keeps its action inside a centred 9:16 safe zone so derived reels
    render the same scene at 1080×1920. Source/verse/quote/end cards get a wide and a vertical layout.
26. **Music per act** (3–4 score pieces per video, crossfaded), chosen by energy curve like reels.
27. **Delivery:** YouTube long-form master with chapters (verse refs in the description) and a wide thumbnail; derived reels go through
    the normal reel pipeline (stages, covers, masters, owner review).
28. **Budget:** ~10–12 min of narration is ~15–20k TTS characters for two takes; plan the month around it (about one full-length video
    per month on a 40k-character plan, plus a few reels). The channel's plan and current pilot live in its series folder (`LONGFORM.md`).

## Live status (baked into the pipeline)
29. **The app's work panel updates itself.** `make_reel.py` reports every step (narration, pick, audio, stills, render, thumb) to
    `scripts/status.py`, and a render starts the frame watcher (phases, %, time left). For several reels, open a batch first:
    `python3 scripts/status.py batch R006 R007 --task "Next 2 reels"`; `scripts/upload_reel.sh` marks each reel done after upload.
    Research and script steps are set by hand (`status.py set --reel X --step 1|2`). Set `NO_STATUS=1` to silence it.
30. **Upload each reel as soon as it renders.** In a batch, run `render` then `scripts/upload_reel.sh <ID>` per reel inside the loop, never render all first and upload at the end: finished reels must reach the app right away (owner's rule).
31. **Posting runs from the app, on a timer.** Each reel page has **Post everywhere** (Instagram, YouTube, Facebook Page; now or at a time), the
    Timeline has **Auto-fill** (schedules every checked reel at the best times), and the server timer (`scripts/schedule_setup.py`, pg_cron every 5 min)
    starts due posts with the app closed. A daily timer refreshes **Stats** (views, followers, weekly report) and the **health banner**.
    One tick ("I checked the citations") reviews the whole reel and marks every claim; per-claim ticks are optional. The owner's **request queue** (`python3 scripts/request_queue.py`) comes
    before the plan order; every new script carries 3 scored `hook_options` (`python3 scripts/hook_options.py <ID>`) and the owner's pick wins.
32. **One or two reels at a time (owner's rule).** Render (and record) at most 1–2 reels at once, in small batches, each uploaded as soon as it finishes
    (rule 30), so the machine never overloads and the owner sees reels completing one by one in Live studio. Never start a long chain of many renders in parallel.
33. **Best time + Autopilot.** Every morning the server studies similar channels' real posts (YouTube Data API, Instagram Business Discovery;
    no scraping; Instagram hashtag data needs Meta's Public Content Access review), our Instagram audience's online hours (100+ followers) and our
    own results, and builds a weekday × hour score per platform (Best time page). Autopilot, off until the owner turns it on, schedules only
    CHECKED reels into the best slot of each posting day. Similar channels: found once from `autopilot.peer_search`, editable on the page.
    Autopilot is strict (owner, Nov 27 2026): one reel a day and the SAME reel on YouTube + Instagram; A/B `post_queue` reels first in order;
    a `"follows"` reel only on the day right after its pair (that day is kept for it); a `"post_on": "YYYY-MM-DD"` reel (festival) only on that date
    (the date is kept for it); otherwise plan order; Facebook catches up one reel a day with reels already live elsewhere; it never moves or doubles
    anything already scheduled or posted. Give every festival reel a `post_on` and every part 2 a `follows`.
34. **Every link is in git.** `studio/series/<id>/MEDIA.md` (+ `media.json`) lists each reel's Hugging Face masters, audio pack, Storage paths
    (preview, cover, citations, caption) and live post links. `upload_reel.sh` rewrites it; after posts, `bootstrap.sh` runs `python3 scripts/media_index.py --commit`
    at the start of a session so the live links are committed too. Never hand-edit it.
35. **Categories take turns fairly (opt-in: `calendar.json → "rotation": "fair"`).** Autopilot then boosts the CHECKED reel whose category
    (the plan's Category column, `reels.source_ref`) has waited longest since its last post or scheduled post; theme days, festivals and the other rules still apply.
    Write the plan the same way: each "turn" gives every category one reel before any repeats, and refill a category that runs out.
36. **More real photos.** 2-4 openly licensed real photos per reel when good ones exist, each ~4 s with marks (rule 30's proof-shot style).
    When Wikimedia rate-limits (HTTP 429), search Openverse (api.openverse.org) and check each licence on the source page.
37. **Motion holds retention.** The engine has three optional hooks a series can define: `FX_CAM(sh, u, i, t)` → `{ z, dx, dy, rot }` moves the
    camera over the art (push-ins, punches on sentence starts, whip-ins), `FX_CUT(ctx, TL, i, u, t)` replaces the soft cut, and
    `FX_UI(ctx, sh, u, t, i, TL)` draws on top (progress bar, transition wipes, beat sparkles). Put them in `series/<id>/art/` behind a per-reel switch,
    so old reels render unchanged; aim for something moving or changing every 2-3 s.

38. **Narrator house style.** `series.json → narration_energy: "storytelling"` makes the narrator an energetic storyteller (cast.json
    voice_settings ≈ stability 0.32, style 0.6, speed 1.18; tags [storytelling] [engaged] [intense] [confident] [serious] [curious] [warmly] [pause], and [excited] [dramatically] [energetic] for big moments).
    `make_reel.py check` rejects [softly]/[thoughtfully] and "…" inside narrator lines in that style (they made the voice slow and moaning);
    the picker's guard is the narrator's `f0_hz + f0_max_rise` (set it from an audition). Audition a new style on 3 lines before switching.
39. **Preparing long-form videos.** Plan each as `longform/<code>/longform.json` (stage "idea": arc, candidate beats marked "verify in the
    base text", derived reels, characters to ask about) so it shows on the Long-form page. Then research one video at a time: save every
    chapter of the arc (`source_verse.py`), pin each beat to its verse (`python3 scripts/verse_find.py "<word>" "<saved pages>"`), note page gaps,
    and write `longform/<code>/research/README.md`. An absence claim ("X is not in the text") needs every chapter of the episode complete on the page.

40. **Lessons learned (Nov 28 2026), not optional.** (a) ONE RENDER at a time (the machine overloads otherwise); research, scripts, art, recording,
    checks and uploads may run alongside it (owner clarified, Nov 28 2026). (b) After every upload run `python3 scripts/status.py done <ID>` so Live studio shows it
    as uploaded; reels waiting their turn: `status.py queued <ID>`. (c) The cloud machine can restart: after any pause check
    `uptime` and `pgrep -af make_reel`, and resume renders (they continue from the last finished chunk). (d) Before pushing to the
    template, pull its newer files into the channel; `template_sync.py` keeps the template's version of any file that is newer there and refuses to commit when the template's app no longer compiles (template-only code goes in its own file, never inside a shared one)
    or only there, and lists it. (e) Ask before spending voice budget on re-recording; posted reels keep their audio.

41. **Music palette and re-scoring.** `series.json → score_styles` is a palette of named sounds; each reel's `score.style` picks one to fit
    its story, and styles rotate across reels (add the ones the owner loves). `score_defaults` sets the music level (gain/duck). When the
    owner changes the sound, re-score the UNRELEASED reels in posting order, one at a time (score → pick → audio → render → check → upload),
    tracked in `studio/series/<id>/RESCORE.md`; leave posted reels and running A/B tests alone; check the ElevenLabs limit before each one.
    When the owner names ONE sound for all unreleased reels, that overrides the palette for those reels: do exactly that.
    Music prompts carry moods only, never names, reel ids or dates (the music API's copyright filter rejects them); `score.file`
    in script.json is the file the mixer uses. Two ~95 s takes cost ~2.4k ElevenLabs credits.
42. **The owner's "Needs you" list.** Everything only the owner can do is at the top of Today (`/`, badge in the menu; the old `/for-you` link opens it): reels to approve before
    their slot, failed posts, connection problems, Claude waiting on a choice, a low voice budget (all derived live), plus Claude's asks:
    `python3 scripts/status.py ask "<what to do>" --key <id> --detail "<why/where>" --link /page --reel <ID> --pri 1|2|3 --due YYYY-MM-DD`
    (re-asking the same key updates it; `status.py asked <key>` closes it). NEVER add an ask for an approval: a reel in review is listed
    automatically and clears the moment the owner approves it (status.py refuses approve asks; lesson Nov 28 2026). Ask for the rest
    (pick a look, connect something, top up credits) there as well as in chat.
43. **Spend credits where they are heard (owner, Nov 28 2026).** Voices: `series.json → voice_takes` sets takes per line (default 1,
    hook 2, reveal shots 2, śloka/proof 3); `narration api` follows it (`api N` forces N). Music: a LIBRARY, composed once per style
    (`scripts/music_lib.py compose <style>`), fitted to each reel (`music_lib.py use <ID> [style]`: least-used track that is long enough,
    faded at the end, or extended by a crossfaded repeat; 0 credits). Compose a reel-specific score only when the owner asks for one.
45. **Published reels are frozen (owner, 10 Dec 2026: "don't touch published reels").** Once a reel's stage is `published` in the app,
    never remake, re-render, re-upload its media/masters/audio or edit its sources: what is live is what the studio keeps
    (one exception, rule 47: the 3-day cleanup deletes its master files once every platform is posted).
    `make_reel.py render`, `scripts/media.py` and `scripts/masters.py` refuse a published reel (`channel.refuse_if_published`);
    override with `ALLOW_PUBLISHED=1` only when the owner explicitly asks for that reel. Improvements go to unpublished reels and new ones.
46. **Hugging Face storage: clear at 90 GB (owner, 11 Dec 2026).** Masters and audio packs live in private Hugging Face repos (free limit
    100 GB). Replaced or deleted files keep counting until their old versions are deleted outright, so `scripts/masters.py` and
    `scripts/audiopack.py push` run `scripts/hf_storage.py check` before every upload: at `channel.json → infra.hf_clean_at_gb` (default 90)
    it deletes the old versions (objects no file points to any more; every file in use stays). If the account is still at the threshold
    with none left, it says so: ask the owner what to remove or whether to upgrade. `python3 scripts/hf_storage.py` reports the space.
47. **Storage cleanup of published reels, every 3 days (owner, 23 Dec 2026; weekly before that. First asked 11 Dec 2026: "a clean up job that runs every week and deletes posts data that
    have been published").** Every 3 days at 03:07 IST the job function (`?cron=cleanup`, `_shared/cleanup.ts`, pg_cron `<id>-cleanup`)
    finds reels that are `published`, whose every publication is posted or skipped (a todo/scheduled/failed Facebook catch-up keeps
    them) and whose last post is 1+ day old; it deletes their masters and shorts (`master_instagram`, `master_youtube`, `backup`) from
    the private HF masters dataset in one commit, drops those `files` rows, purges the old versions so the space is really freed, and
    logs it in Activity. Their preview videos leave Supabase storage too (Dec 30 2026); the app then shows the cover with links to the
    live posts. Kept: cover, caption, citations (app storage) and the audio pack (the reel can still be rebuilt).
    A cleaned reel cannot get a late Facebook catch-up: post those within a day of the last post. A finished reel's leftover
    videos with no `files` row are deleted too; videos of dropped reels are kept (they were never posted). Preview the next run with
    `job?cron=cleanup&dry=1` (lists reels, files, GB; deletes nothing).
48. **Clean look by default (owner, 12 Dec 2026: "I don't want that paper burning like effect ... clean and smooth").** `LOOK=clean` is the engine
    default: the smooth look's acting and motion without the paper finish (no boiling rough edges, brush or grain texture, pulsing light,
    dust specks, glow-wash or paint-bleed cuts) and a calm camera (one slow push per shot, no 2.4 s zoom steps, no sway). `LOOK=smooth` /
    `LOOK=clean_steps` (clean finish + the stepped camera) stay available; `scripts/look_lab.py <reel> clean,smooth` renders comparisons.
49. **Hi-fi characters and sets in the clean look (owner, 12 Dec 2026: "what can make it best of the class and eye pleasing" → "do all 1-7").**
    `engine/art/hifi.js` (on whenever the look has `hifi`): detailed eyes and hands, soft face shading, a form shadow + lit edge + warm outline on
    every figure, rounded limbs, aerial haze on every set, a softened near foreground, sets slightly muted so people read first, and a light
    sharpen of the art (not captions). The calm camera aims at the main face and eases it toward the upper third. New reels: script.json
    `"fps": 30` and a `"palette"` (dawn, day, dusk, night, devotion, court, battle, forest, sorrow, storm). New `act()` gestures: explain,
    present, think, raise, heart, shield, wonder. The rules for drawing are in STYLE_GUIDE.md section 5a.
50. **Look at every render before it goes up (owner, 13 Dec 2026: "why you leak such issues in the render?").** Automatic QA only measures
    (faces under text, frozen, edge gaps, loudness), so a dark stripe (A08), a black unpainted band (A104), grass strokes over the figures
    (A17) and a strip hanging under seated people (M07, M09, M11, A38, A62) all passed it. Now: `reel_qa.py` also fails on a near-black band or
    stripe inside the picture, a QA FAIL stops the upload, and it writes `out/<ID>_contact.jpg` (a frame every 1.5 s) that is LOOKED AT, frame by
    frame, before upload. Engine fixes from the same sweep: seated figures end their pleats at the lap; in the clean look the near foreground
    (depth > 1.1: grass, frame trunks, leaf blobs) stays a soft fringe in the bottom ~12 % of the frame, and every cut is a plain cross-fade
    (no whip pan). Any new set must paint everything between its horizon and its ground line.
51. **Hooks: a flat claim about something everyone knows (owner, 17 Dec 2026, from an Instagram hook guide + the channel's own views).**
    A myth-bust stated as a claim ("<famous figure> was not <what everyone believes>.") outdid "Did … really …?" questions, and hooks that need the
    story already known reached 2-10x fewer people. So: line 1 states the claim, about a figure almost everyone knows and a belief almost everyone
    has heard; the narrow detail comes after 3 s; ~6-12 spoken words, card 5 words or fewer; promise, then prove it on screen (verse band).
    script.json `"hook_broad"` names who + which belief; `make_reel.py check` prints 🪝 warnings (STYLE_GUIDE 3a). If an idea has no broad hook,
    move it down the bank.
52. **Text inside the platforms' safe zone (owner, 17 Dec 2026, from a creator's retention tips).** On a phone, Instagram covers roughly the
    bottom 300-400 px of a 1080x1920 reel with the username, Follow button, caption and audio row, YouTube with the title and channel row, and
    both put a like/comment rail down the right edge. Short cuts keep every word clear of them: the verse band sits just above the captions
    (y 1200-1350, `bandUI`, per reel `BAND_STYLE.y0`), the caption line at baseline 1450 (`chunkSub`, per reel `SUB_STYLE.bottom`), both at
    most 860 px wide; hook card and faces stay where they were, so proof, caption and face read as one block. The band's reference line names
    the text once and always carries the verse number (`bandRef`; `quote.band_ref` overrides). `reel_qa.py` checks faces against these zones.
53. **Build-up music in short cuts (owner, 17 Dec 2026).** A short's one library track grows into the reveal instead of playing flat:
    it starts soft and low-passed, rises (louder and brighter, as if instruments join) to the reveal line, takes a half-second breath just
    before it, holds through the reveal shot, then settles for the payoff and the CTA (`build_audio.py`, SHORT=1). The peak is the last shot
    after the hook marked `"reveal": true` (else the last story shot); `music_lib.py short` picks the track section whose own swell lands
    there. script.json `short.build: false` turns it off, `{"peak": <shot id>}` picks the shot. No credits: library tracks only.
54. **Never tell the owner a reel is ready unless the app shows it in For you (owner, 18 Dec 2026: "why did you tell me to review ...
55. **A preview must play before it goes to the app (owner, 18 Dec 2026: P03 "no voice in the starting").** The review copy (`_web.mp4`) had broken video packets and an undecodable sound track while the master was fine. `media.py` now writes the re-encode under a temp name and test-decodes every preview (ffmpeg, no errors, an audio stream present) and refuses to upload a damaged one. When the owner reports a playback problem, check the copy the APP serves (download it from Storage), not only the local master.
56. **Full audit before the owner reviews (owner, 18 Dec 2026: "Did I not tell you to do full audit before you ask my review").** After every upload run `python3 scripts/audit_reel.py <ID> --demote`: it downloads the APP's preview, decodes it, transcribes it (voice in the first 1.5 s, every hook line heard, FOLLOW at the end, other lines listed), checks QA/cover/caption/citations, and moves a failing reel back out of For you. Then Claude does the human checks itself: the hook stops a stranger in 1 s (famous figure + a belief everyone holds, plain words, never an obscure Sanskrit phrase as the hook: M15 "naro va kunjaro va" was rejected), every book/parva and verse number read in the text, contact sheet + cover looked at. Only then tell the owner, naming reels the DB shows in review (rule 54). The owner is the last check, never the first.
    this issue has happened 100 times").** For you lists only reels whose stage is `review`. Uploading the preview now sets `review`
    in code (`scripts/media.py`, read back and checked; it exits with an error if the stage did not change), so no separate step can be
    forgotten. Before any message that says "ready for review" / "in review", query the app (`reels.stage` for those codes) and name
    only the reels that are really in review; anything else is "uploading" or "rendering", said as such.
57. **ElevenLabs goes through the app's relay in the cloud.** The cloud proxy swaps any xi-api-key for the environment's own secret, so the key the owner saves on Connections → Voices is used via `supabase/functions/eleven` (deploy: `bash scripts/deploy_functions.sh eleven`). Every ElevenLabs call builds its URL + headers with `localenv.eleven(path)`; a real ELEVENLABS_API_KEY (Mac) calls ElevenLabs directly.
