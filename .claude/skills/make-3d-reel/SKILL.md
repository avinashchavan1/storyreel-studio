---
name: make-3d-reel
description: Make a REALISTIC 3D reel (Blender people, film camera, 9:16, Hindi narration, characters speak their own lines) with the 3D system in studio/engine/b3d. Separate from make-reel, which makes the normal 2D reels. Use when the owner asks for a 3D reel, a new 3D character, a 3D place, or a change to a 3D film.
---
# The 3D reel system (owner, Dec 2026)

Two systems live side by side and never mix:
- **2D** (`make-reel`): the normal reels. It stays exactly as it is and stays the default.
- **3D** (this skill): realistic figures, a moving film camera, 3D places. Used only for reels the owner picks for 3D. First film: **M22R** (its 2D twin M22 is untouched).

Research, verses, script, voices, music, cover, upload and every rule in CLAUDE.md are the same for both. Only the pictures are made differently.

## 0. GATE: no full render before every line here is true (owner, Dec 24 2026: mistakes "are costing us renders")
A full film is about 5,000 people pictures + 1,000 place pictures, 3-4 hours on five machines. Everything below was once found AFTER rendering.
1. **The owner has seen the plan cheaply:** number of shots, pace, camera and movement as a rough moving preview (stick figures or small pictures with the real voices), then ONE finished 10 s scene. Then the film.
2. **Bodies measured and seen from front and side:** posture, knees, feet, palms, props (section 4).
3. **Every shot tested at its first, middle and LAST picture and at its fastest moment** (rising, turning, gestures): crown, hair, hands and elbows inside the picture edges, nothing covering a face. **And every walk and every gesture as a small MOVING picture (15 a second)**: still moments do not show a knee that flips for 0.1 s. First `movecheck.py <film module>` (seconds, no rendering).
4. **Looks frozen:** no change to hair, skin, light, cloth or acting code once a render has started. A change that must happen means the WHOLE shot again on every machine, under a new folder name.
6. **Who stands is STILL (owner, Dec 24 2026: "standing characters are just shaking for no reason"):** `posedump.py` (bones of every picture without rendering, ~15 s a shot) + `wobble.py <poses> still` must say `calm` for every standing person, and `handcut.py <poses> <tag>` `hands fine`, BEFORE a render. Real people tremble; recorded standing is therefore smoothed over 4 s and kept at 40% (`mocap3.STILL`), the head drifts slowly and nods with the phrase, never with each syllable, no fast head shakes in the shot list. Found after rendering? Nothing needs rendering again: `steady.py` moves the finished pixels by the exact difference of the two poses (~1 s a picture).
5. **Machines:** disk needs ~2.5 MB per picture (a full film ~15 GB on the machine that collects); finished pictures go online every 10 minutes (`farm3.py keep`, built into `cine_helper.sh`); one command, one folder, the same commit everywhere.
6. **In the first 15 minutes of the render look at the first pictures of each shot as they arrive**, and stop that shot at once if something is wrong.
7. **EVERY FACE IS A DIFFERENT PERSON, the crowd too (owner, repeated many times):** look each person up first (the text's own words, then the internet), write a sheet of his own in the 3D cast library, `faces.py solve <who>`, `python3 studio/engine/b3d/castlib.py check` (every pair 2.0 or more), then put ALL faces of the film side by side and look. Never use another person's file.
8. **THE SAME CHARACTER KEEPS THE SAME FACE IN EVERY FILM (owner, Dec 25 2026: "save the faces/models so that next time same character you can use on what we have chosen"):** before building anybody run `castlib.py list`. He is there: build him from `series/<series>/cast/people3d/<who>.json` (`people_real.py <who>`), only clothes may change. A locked file refuses changes; unlock only when the owner asks for another face. New person approved: `castlib.put(..., lock=True)`. Finished models (.blend): `$B3D_HOME/people`, kept in the private masters repo.
After every film: each new fault goes into the table below the same day, with the check that would have caught it.

| Mistake | What it cost | Check that stops it |
|---|---|---|
| Whole film rendered with 38 cuts and stiff hand-made walking before the owner saw the pace | the whole film again | gate 1 |
| Karna's hair changed while the film was rendering | flicker at 60 fps, pictures redone | gate 4 |
| people who stand shake all the time, in every part of the film (the recording trembles: chest 3°, 2-3 turns a second; the head nodded with every syllable) | found by the owner after the whole film; ~1.5 h | gate 6: `wobble.py` before rendering |
| Karna leaning back as he stood | found by the owner; the river scene again | gate 2 |
| Bent knees, palms apart, dagger at the face, armour over the chin | a started render thrown away | gates 2, 3 |
| Crown, elbows cut by the picture edge | shots reframed; places again | gate 3 |
| Pictures kept only on the machines | nothing to go back to after a stop | gate 5 |
| Disk nearly full in the middle of a render | caught in time (Dec 24) | gate 5 |
| Joining shots beside three render lanes (each figure ~3.5 GB, each join ~0.5 GB): memory ran out and a lane was killed | ~10 minutes of one lane | join only with one lane stopped, one shot at a time; after a kill delete that lane's `.lock` or the picture stays missing |
| Waking shot: his hair touches the edge while he rises (tested only at still moments) | half a second, to judge in the joined film | gate 3 |
| The brahmin's walk (shot 3, found by the owner: "something feels off"): his foot spun 130 degrees in mid-step, the knee flipped inward and the skirt caved in for 0.2 s; feet on one line; arms held wide | 304 pictures again | `movecheck.py`; small moving preview (gate 3) |
| Namaste made only from arm directions: palms 5 cm apart, one higher, fingers bent back; hands up in half a second | shots 3 and 14 again | `namaste=(start, end)` in the shot (works the palms together exactly); a close-up of every gesture where hands meet; gestures take 1.5-2 s |
| Early look joined with every 20th background picture: the background jumped 10 px three times a second | the owner saw jerks | never show a join before the shot has every 4th place picture; `jerk.py film.mp4 box` on every shot: under 0.8 px |
| Karna beside Surya Dev (shot 7): the light on him was made for a camera in front; seen from the side his face went almost white and his dhoti pink | caught before the owner saw it; cured in the joining (`unwash.py`), else 226 pictures again | on the test stills measure the FACE: brown skin stays under ~200 of 255; compare every shot's skin with the approved picture side by side |
| Shot 9 (chamber): a bed post close to the camera swept past behind him and the background jumped up to 285 px; only every 6th place picture was made | 111 place pictures again | `placejerk.py` on every PLACE before anything is joined (under 0.8 px); look at the place alone at its first, middle and last picture; nothing thin and near passes behind a face (`hide=[(name, x, y)]`); indoor places at 60 fps every 3rd picture |
| Shot 7 (dream sky): both men stood on empty air | one shot joined again | full-height shots need a ground under the feet; in the sky `bed=[(x, y, z, half width), ...]` puts clouds there |
| The river scene in the full film was still the FIRST, leaning version: the joining folder had its own old copy although the upright pictures were ready | caught in the every-frame check; two shots joined again | before the final join, compare each picture folder with the newest render (date + one picture, `cmp`); the joining folder holds only links, never copies |
| Two helpers' very last picture was left out of the parcel (too young to be sent), and the waiting script waited 15 minutes for it | 15 minutes | fixed in `farm3.py keep`; when a helper says done, compare its count with what arrived, at once |
| The machine stopped in the night: two pictures stayed missing afterwards, because their old lock files said "somebody is drawing this" | 10 minutes | fixed (`claim.py`: a lock of a dead process no longer counts); after every stop compare the picture list with the wanted one, by number |
| Usage limit reached in the evening: helpers finished one share and could not start the next, the film came a day late | one night | give each helper ALL its shares in ONE background command, so no message is needed between them |
| `steady.py` moved armour and cloth by more than ~30-40 px: they bent | caught before the owner saw it | above 30 px render the shot again, do not correct the pictures |
| The title that comes back in the last second lay over his crown and forehead | caught in the every-frame check | see the words over EVERY shot's picture, the last second too |
| M23: six guests of the crowd made from only two faces (Arjuna's and the old brahmin's), recoloured | the owner angry, all guests built again (Dec 25) | gate 7: `castlib.py check` + the line-up |
| M23: Arjuna did not read as Indian (owner, Dec 26 2026): darkest skin of the leads, .28 African share in the base head, extra lip volume, thin moustache, bare temples; he looked acceptable in the studio still, darker in film light | a new face, 22 guests again, the preview again | leads: skin about Karna's (#80-#8a), African share .03-.20, no lip volume, hair over the temples; look at every face INSIDE a film shot beside Karna before the owner sees it. `faces.py` now has these limits |
| M23: the big moment (five arrows, the falling target) was shown from the archer's place: a few pixels, over in a blink | one more shot | for the payoff of a story ask: how big is it on a phone, how many seconds is it seen? Give it a close shot of its own, slower than life |
| M23: Arjuna aiming high, filmed from the side: only the white of his eyes was seen (`look` is capped at 28 degrees up and the head took 82 % of it) | 7 pictures | archer or anybody looking far up or sideways: `follow=1.0` plus a little more in `head`, the camera nearer to where he looks; enlarge the EYES in the first full-size pictures, small tests do not show it |
| M23: a guest with a face the owner had objected to stood in the final arrow shot | 9 pictures | look at every guest who is in the picture, at full size, before a place is rendered; `sets3.AWAY` leaves somebody out without moving the others |
| Hair shine and thin stripes flickered in the finished scene (M23, owner Dec 26 2026): few light samples guess the shine on glossy hair anew in every picture | a second join of the scene | `CALM = True` in the film's module (`calm3.py` holds hair still while joining); `flicker.py film.mp4 heat.jpg` on every joined scene, look at what glows, compare with the last film |
| Gold crown and armour sparkled like glitter (M23 shots 1, 3, 6, Dec 26 2026): the engraving's highlights were guessed anew in every picture, and `calm3.py` steadied only hair | `flicker.py` heat picture of the finished film: the whole crown and armour bright | `calm3.py` now steadies gold too (`GOLD`, measured a half to a third of the sparkle, engraving stays sharp); it works while joining, nothing is rendered again |
| The opening title lay on the golden fish, gold on gold, and went away in one step (M23, Dec 26 2026): the fade used `ctx.globalAlpha`, which `textFit` sets itself | the first picture at full size; a jump inside a shot in the cut list | place the title over plain sky, clear of the thing the hook is about; fade with the text's own `alpha` |
| Towers with thin stone ridges shimmered while the camera tilted: they moved a third of the ridge spacing per picture (M23 shot 12b) | the shot's places again | far ridges a little out of focus (`stop` 2), camera slower than ~1.5 px a picture over fine patterns; `flicker.py` |
| The arrow appeared in the air beside the bow (M23 shot 12) | the shot again | whatever a hand uses is IN the hand before it is used (`bow3.draw` carries it); look at every picture around the moment a thing first shows |
| The hook shot: only the WHITE of the archer's eye, 205 pictures, passed on small sheets and found on the cover (M23 shot 1) | the shot again | `eyes.py <layers> out.jpg <shot_who>:x,y,w ...` for EVERY shot with a face as soon as its first pictures exist; an archer aiming high: `follow=1.0, head=[(0, (-14, 0, -14))]` (head up and turned to the camera) |
| Looking down, the upper lids stay up and white shows above the iris: he looks startled (M23 shot 3) | lids drawn in by hand on 441 pictures | look less far down (head does more: `follow=1.0`), or a low mood of the lids; check with `eyes.py` |
| Grey blotches on a pale dhoti that come and go while he walks (M23 shot 9) | corrected without rendering | `flicker.py` on every joined shot and LOOK at its heat picture; `cloth3.py <people> <copy>` evens the shade, pleats stay. The meter also marks moving PLEATS (even stripes fool its movement tracking, M23 shot 9: 2729 with steady light): check the brightness of the patch over neighbouring pictures before repairing |
| Pure black slits beside the pillar tops (M23 shot 9): where the arch's foot curls inward, `palace.arch` laid several wall faces over each other in one plane and they shaded each other black | 65 place pictures corrected by hand | a wall with an opening is ONE outline face, never strips up to the top (`arch` now is, tested on two stills); in a place still look for pure black (< 16) next to bright stone; finished pictures: `gaps3.py <set folder> <copy>` with `YMAX` above the people's heads (dark cloth and hair must stay) |
| Arjuna looked like a bodybuilder (owner, M23) | every Arjuna picture again | heroes are lean and natural: `sheet.build` in his cast file (v, shoulder, stomach, lines), show the BODY without upper cloth to the owner, not only the face |
| M24: Shri Krishna's raised hand (found by the owner in the preview): fingers spread wide, the forearm folded flat against the upper arm like a stump | the gesture made anew in four shots | a raised hand keeps the elbow away from the body (`abhaya` in `m24.py`), fingers side by side (`_together`); look at every hand enlarged before the preview goes out |
| M24 shot 07: his forearm ran out of the picture and looked cut off for two seconds, seen only in the full-quality pictures | 62 pictures | `handcut.py <poses> <tag>` (reads the poses of `posedump.py`) must say `hands fine` for every shot; close-ups that leave out the elbow too are fine |
| M24: bare blue scalp inside the open crown when seen from above | the hair pass again | `real.tophair(s, True); real.stick(s)`; look at every crown from the highest camera of the film |
| M24: the GPU machine stood idle for 35 minutes because the start command lost its connection and nobody checked | ~1.3 units, 35 min | a start command is repeated until the machine itself answers that the work runs; look at the first result within 2 minutes |
| M24 (09b, 07): hard white stripes on Shishupala's cheeks, like face paint: strong lights from behind grazed the cheek (the skin picture itself was smooth) | 372 pictures again | look at every face ENLARGED at full quality in every light of the film; `light=dict(rim=.12 to .2)` on the shot, a softer `flood` |
| M24 (09c, 10): the falling crown left ghosts: things that move INSIDE a place were drawn only every 4th picture and mixed | 85 place pictures again | anything that moves in a place needs `each=1` on that shot |
| Colab: ten requests for a second GPU refused while one was held ("precondition failed") | waiting | one GPU per account at a time; and `colabfarm.py --auto` fits the lanes to the machine |
| Every Colab picture took 25 s although the card worked only 2 s of it: Blender cleaned the grain on the processor (`denoising_use_gpu` is off by default) | half of a day's GPU time | on in `speak.queue3` and `cine_set` (Dec 26 2026): 7 s instead of 20 s, same look (0.1 of 255 apart); before a long render compare `nvidia-smi` with the time per picture |
| M24 (02): the sari strip popped up from nothing and later changed shape from one picture to the next (`show(t > ...)` while it was already in the picture; `far if b <= 0 else None`). The 10-a-second preview hid it | 228 pictures again | a thing enters from outside the picture or grows from nothing, and two shapes are MIXED over half a second, never switched; look at 30 pictures in a row at every start/stop time in the film file before a full render |
| A light floating beside a person was cut along his outline (M24 10b): bright over the body, nearly gone beside it, because the light is stored half clear where nothing is behind it | `orb` in the person's dict: `cine_reel.py` `shine()` gives it its full strength beside him | Look at every glow on the REAL background (`cine_still.py`), at the moment it crosses a person's edge, never only on the grey sheet |

## 1. Start (a fresh machine)
```
bash scripts/bootstrap.sh
bash studio/engine/b3d/restore.sh            # ~1.1 GB kit from the private masters repo (3d/kit.tar)
export B3D_HOME=$HOME/.b3d
python3 scripts/audiopack.py pull M22R       # voices, letter timings, first takes, final mix of a finished film
cd studio; export PYTHONPATH=$PWD/engine/b3d:$PWD/series/<series>/art/b3d
```
No kit: `setup.sh` fetches everything again from free (CC0) sources; the sound effects exist only in the kit. After adding skins, textures or sounds to `$B3D_HOME`: `restore.sh save`.

## 2. Where everything is
| What | File |
|---|---|
| people: body, skin, eyes, hair, face solving | `engine/b3d/` `base wear real eye3 hair3 sculpt3 facefit look3 props3 outfit` |
| feelings, speech, gestures | `moods.py`, `speak.py`, `acting.py` |
| film: actors in one world, walking, cape, layers | `cine3.py` |
| recorded human movement (walk, turn, stand), planted feet | `mocap3.py` (`Motion`), clips in `$B3D_HOME/mocap` |
| fast tests: a built figure stays open and runs small jobs | `bench3.py <film> <who> <folder>` (`again()` reloads the code) |
| one machine's share, or a repair of some pictures | `PART=1/5 bash share.sh <film> <folder>`; `LANES="karna;karna" SHOTS=R1 FRAMES=64-185 ...` |
| places (river ghat, palace, bedchamber, sky) | `sets3.py`, `cine_set.py`; `PICK="i % 30 in (0, 3)"` renders only chosen pictures; `hide` takes a thing of the place away |
| joining, true colours, petals, glow | `cine_reel.py`; `unwash=dict()` on a person whom strong light washed out; logo away while the big title shows: `logohide.py`, `logotail.py`; closing title off a crown: `tailclean.py` |
| sound: voices, music, effects, silences | `cine_sound.py` |
| sharing the work over machines, 60 fps | `cine_helper.sh`, `farm3.py`, `progress.sh`, `cine60.py` |
| checks: feet and steps before rendering; cloth, knees or hands that pop after rendering; background jumps after joining | `movecheck.py`; `jumps.py`; `placejerk.py` (places alone; big numbers: look with `motionline.py`, smooth curves = fine), `jerk.py` (joined film) (try a new check on a KNOWN fault first: the first `jumps.py` called the broken shot 3 even) |
| speed (skin patterns stored once) | `bake3.py` |
| one file per character | `series/<series>/art/b3d/<who>_real.py` |
| one file per film: lines, light, shots, camera, acting, sound | `series/<series>/art/b3d/m22f.py` (helpers, props), `m22g.py` = the 15-shot film with recorded movement (**copy this one to start a new film**); `m23.py` = the same with a crowd, archery and moving props |

### Model library: REUSE, never create again (owner, Dec 25 2026: "i dont want to keep creating them again")
Before building anything new, look here. A character, place or prop that is listed is loaded as it is; a new one is added to this list the day it is made.
| Kind | What we have | Where |
|---|---|---|
| people used in an approved film | M22R: Karna (armour; without armour), Surya Dev, the old brahmin. M23: Arjuna (`arjuna` prince in armour, `arjunav` = the same man dressed as a brahmin), Dhrishtadyumna, the brahmin who speaks (`vipra`). M24: Shri Krishna (look approved Dec 26 2026; crown with peacock feather, garland, yellow dhoti, red shawl), King Shishupala | `karna_real`, `surya_real`, `brahmana_real`, `arjuna_real`; everybody else `people_real.py <who>` from his file in `cast/people3d/` |
| people of the crowd, each with a face of his own | 24 kings `raja01-24`, 29 brahmins `vipra01-29`, named guests (Duryodhana, Shalya, Shakuni, Jayadratha, Virata, Bhagadatta, Sudakshina, Kalinga, the temple priest `arcaka`, `tapasvi`, `batu`); more of them: `faces.py crowd` | `cast/people3d/`, their standing pictures in `$B3D_HOME/guests`, placed with `sets3.guest` |
| places | river ghat at noon, royal bedchamber, golden dream sky, the swayamvara arena (palace arches, steps with guests, red carpet, temple towers, the hanging device with its golden target), the royal sacrifice court of Yudhishthira (`sabha`: pillared court open to the sky, kings on tiers, fire altar in three steps, seats of honour, red carpet); parts: towers, kiosks, trees, cushions, silk drapes, stone lattice, carved pillars, cusped arches, curtains, garlands, lamps | `sets4.py` `sabha` (+ `throne altar`); `sets3.py` `ghat chamber dream rangabhumi` + `tower kiosk tree cushion drape lattice guest`; `palace.py` `pillar arch curtain garland hanging standing` |
| props | bow Gandiva, flute, peacock feather, flower garland, prayer beads, tilaks, old man's hair and beard | `props3.py` |
| props of a place | a bow that really bends, with string and five arrows, and the whole movement of drawing and loosing it; golden fish, golden target, the great bow on its stand with a quiver; things that fly, fall or turn during a shot | `bow3.py` (`Bow`, `draw`), `things3.py` (`fish disc stand mats`), `m23.py` `props_of` / `props_at`; water bowl with a reflection: `m23.py` `extra='bowl'` |
| moving things (M24) | Shri Krishna's discus with its glow, a sari strip that winds round a finger, blows away and comes back, a ball of light with rays (tejas) that rises, bows and enters a person; Shishupala's crown that falls, rocks and settles | `sudarshana.py` (`chakra halo face_camera Strip`), used in `m24.py` `moment()`, `props_of` / `props_at`; the crown: `$B3D_HOME/m24_crown.blend` (in `3d/skins.tar`; made again by `python3 m24.py crown`) |
| movement | slow walk, walk + turn, standing, talking with the hands | `$B3D_HOME/mocap`, `mocap3.py` |
| gestures (M24) | blessing hand raised (`abhaya`), hand on the heart, one finger held up, pointing in anger, laughing with the hand on the belly | `m24.py` arms |
| drawing on Google Colab | one film on a rented GPU, led from this computer; M24 (4,625 pictures, 77 s, 60 fps) took about 22 units in all, tests and redone shots included; joining runs on the Mac (4,616 pictures, 7 shots at once, 41 minutes) | `colabfarm.py` |
| corrections on finished pictures, without rendering | hair and gold shine held still, blotches on pale cloth, slits in a wall, faces enlarged, flicker measured | `calm3.py`, `cloth3.py`, `gaps3.py`, `eyes.py`, `flicker.py` |
| sounds | river, bell, steps, armour, blade, conch, drum, laughs, night, bow drawn, bow shot, arrows flying, arrow hit, disc falling... | `$B3D_HOME/sfx` |

- A look may change only when the owner asks. A new costume, age or hair for the same person = an option in HIS file, never a second person.
- The figure is put together from its file + the kit by itself (~5 min at the start of a render), the same every time; no `.blend` files are kept. New finished skins, crowd pictures or sounds: `restore.sh extras` the same day (`3d/skins.tar`; a new texture or sky: `restore.sh save`) (Karna's last skin was made 5 minutes after a save and was missing online until Dec 25; it is in `3d/skins.tar`).
- New for every film: script, voices, acting, cameras and the rendering itself.
- **After the film, unasked (owner, Dec 26 2026: "I don't need to tell you, you should keep commit what all would be needed to you as reusable"):** (1) every new person, place, prop, movement, sound and tool is in this table; props written inside the film's own file move to `engine/b3d`; (2) `restore.sh extras`, and the pack is looked into (M23's five bow sounds existed only on one Mac); (3) shots, words and sound of the film to `3d/films/<ID>_*`; (4) git: commit, merge, template sync; (5) then list for the owner what can be deleted: layers, old joins, test pictures.

Characters so far: Karna (approved), Surya Dev, Shri Krishna, Arjuna (drafts the owner called good), the old brahmin. A NEW major character: solve the face with `facefit.py` from real Indian measurements, its own person every time, show the owner stills BEFORE a film uses it. Voices: Claude picks.

## 3. Making a film
1. Script and voices as in `make-reel`. Characters speak their own lines. `speak.py` needs the letter timings (`<wav>.align.json`, made from the recording itself).
2. Copy `m22g.py`. Fill `LINES`, `LIGHT`, `SHOTS` (time, place, camera path, who: route, mood per phrase, gaze, arms, head, blinks, wind) and `SOUND`. About one shot per 5 s (14-15 in ~68 s), ONE slow gentle camera move each, simple front and side angles; bodies from recorded movement (section 6).
3. Test cheaply, in a FRESH folder: `AT=0.3,1.2 python3 engine/b3d/cine3.py <film> <who> <folder> <shots>` (small pictures, 2-4 moments per shot, starts after ~5 min of building). Places: `AT=... cine_set.py <film> <folder> <shots>`. Look at every shot this way before the full render.
4. Pass the GATE (section 0). Full render, 720x1280, 60 fps from the start: `PART=0/5 LANES="karna;karna;brahmana surya set karna" bash studio/engine/b3d/share.sh <film> <folder>`. Finished pictures are kept; run the same command again after a restart. `PART=k/N` splits it over machines (helper sessions only when the owner agrees).
5. Sound: `cine_sound.py <film> $B3D_HOME/sfx film.wav` (-14 LUFS). Words: `engine/js/render.js overlay`.
5b. After the owner's OK, the YouTube version: only the closing line changes. `PLATFORM=youtube` in front of `make_timeline_film.py`, `cine_sound.py`, `render.js overlay <first picture of the closing line> <end>` and `cine_reel.py --seg <new folder with links to the unchanged shots>`: two shots joined again (~3 min), then a 4K file (~14 min). Cover: `cine_still.py` (pictures without words) + `engine/py/thumbnail.py`. App: `make_reel.py sheet` + `desk`, `sync.py <ID>`, `media.py` (preview last), `masters.py`, `audiopack.py push`, `audit_reel.py`.
6. Film: `cine_reel.py <film> <folder> out.mp4 --audio film.wav --overlay words.mov`.
7. **Audit EVERY frame** (section 4), fix, render only the faulty shots again, join again. Then send it.
8. The film is 60 fps; a 30 fps copy is every second picture of it. (Only for an old 30 fps film: `cine60.py <30 folder> <60 folder>`, then `FPS60=1` renders the pictures in between.)
9. Save: git push, `audiopack.py push <ID>`, `restore.sh save` if the kit changed. Rendered pictures live only on the machine; the code makes them again.

Cost: about 60 s per picture of a person with three renders at once on 4 cores. M22R (68 s, 38 shots) is about 2,400 people pictures + 1,080 place pictures.

## 4. Audit list (every fault here really happened)
Look at sheets of ALL frames, people on grey, then the joined film. Zoom in wherever something is seen from behind, lying down, bowing or holding a thing.
- hands and fingers (reversed, floating off the thing they hold), arms through the body, feet sliding or missing, legs through cloth
- **seen from behind**: hair or shoulder plates pricking through the cape → `tuck=1` on that person in that shot
- **crown off or head bowed**: bare scalp on top → `top=1`
- **eyes closed**: a second row of lashes, wet eyes shining through → `sleep=1` / `open_` (the lashes follow the lids)
- **how every body STANDS (owner, Dec 24 2026: "weird lean ... from next time check such issues too"):** seen from the side and the front: hips over the feet, chest upright, nobody tipping back or sideways, knees natural, weight on a leg that could carry it.
  Measure it too: hips about 5 cm behind the balls of the feet, chest 0-6 degrees forward (`mocap3.Motion`: `tall`, `over` do this for people who stand; a recorded "strong man" stood 12 degrees back)
  Knees: the leg that carries him is nearly straight (about 10 degrees, the other 15-20); 25-30 on both looks like crouching (`Motion.still` + `cine3.sink`).
- **joined palms (namaste)**: wrists ~6 cm, finger tips ~4 cm apart, both hands equally high, `life=.05` on that person in that shot (the arms' own small life would part them); a blade never points at a face
- skirt pleats swinging into the legs in a quick turn → `fan=.15`
- **cloth on the thighs in every walk, large**: a small grey spot came through Karna's dhoti for 25 pictures → `patchhole.py` mends it in the pictures, no new render
- faces: both eyes on one point, irises human size, mouth shapes not shouting, every person a different face, Indian
- specks around white hair (`dust` in `cine_reel.py`), dark holes in a pillow or floor where nobody covers them
- colours: skin, black hair, white, gold and blue sky as in the approved stills; no orange or golden wash
- faces clear of captions and the verse band; FOLLOW / SUBSCRIBE ending right; loudness; words understood when transcribed

## 5. Lessons
- Fix one thing, test it at 2-4 moments, commit, then render. A fault found after the full render costs an hour.
- A changed look inside a shot must be rendered for the WHOLE shot by every machine, or it flickers.
- Never reuse a short attribute name on the figure `s` (`s.top` was taken); test with a real picture, not only by reading.
- Pictures of people are 16 bit with alpha, places are 8 bit and smaller.
- **Dark skin under hair = `real.shade()`** (nape for shots from behind, `tophair` for bowed or bare heads). The skin's own colour is baked into pictures (`bake3.py`), so a change inside `real.skin()` never shows and forces a slow new bake: add colour changes last, after the bake.
- `cine_reel.py ... --seg <folder> [--only 04,09]` = one file per shot: a corrected shot is joined again alone (delete its file), without --only all are joined into the film.
- `cine_merge.py <module> <out> <folders...>` joins the parts of all machines (redone shots only when complete) and lists every missing picture.
- **Before joining: `flick3.py <merged folder>`** (pictures that jump against both neighbours). **After joining: `segsheet.py out.jpg 12 190 01,02 <seg folder>`** and look at every frame.
- **60 fps:** `FPS60=1` with odd shares only (`PART=1,3,5,7/10` ...), `cine60.py` links the 30 fps pictures as the even ones, then `check60.py <30 folder> <60 folder>`: "mean light diff" must be about 0, else that share was rendered in another light. Masters of finished films go to `3d/films/` in the masters repo.
- A picture must never depend on which shot a worker rendered first (M22R: hair lost its light setting in a fresh worker and flickered in two shots). Anything set up per shot is set again at every picture, like `cine3.hairlight`.
- **Before a 60 fps film is sent: `evenodd.py <joined shots folder>`** and look at every shot marked `<--`. M22R: Karna's hair was made thicker while the 30 fps film was still rendering, so old and new hairlines took turns at 60 fps. After a look changes, every picture made before that commit is redone (compare the file times with `git log`).
- **Look at the EDGES of the picture in every fast camera turn (M22R, Dec 24 2026):** the places are rendered at 15 pictures a second and `cine_reel.py` works out the ones between; new scenery entering at the side used to smear (a temple broke up in shot 32). Fixed in `between()`; when `evenodd.py` marks a block in the first or last columns, cut out that strip at full size and look. Never run two joins that write the same shot. The 30 fps film is simply every second picture of the 60 fps master.
- **Few shots, living bodies (owner, Dec 24 2026):** about one shot per 5 s, one gentle camera move each; no hand-keyed walks or turns: recorded human movement, slowed to look royal; nobody stands like a statue. Full rule in CLAUDE.md, MOVEMENT + CUTS.
- **Only the head or the lips again:** `headfix.py` / `headfix.sh` (all machines: `headfix_all.sh`): renders a box around the head (`HEADBOX=mouth` = lips and chin) and lays it into the finished picture, 3-20 s instead of 60 s.
- **A silent face is set to silent** (`speak.perform3`): the lips used to keep the last word of the shot rendered before, and twitched. When looking at every frame, look at the lips of people who do NOT speak, too: a few frames side by side, large.
- 60 fps from helpers without the 30 fps pictures: `FPS60=1 PART=1/10` (3, 5, 7, 9 of 10 for five machines) = only the pictures in between.
- Audit helpers: `sheet2.py <folder> <prefix> <shots> [who]` = every picture on sheets; `heads.py <shot> out.jpg <folders>` = only the heads, in order (shows flicker between hair and collar).

## 6. Movement from recordings (Dec 24 2026, example: `m22s.py`, the river scene)
- A person's `route` is a `mocap3.Motion`: takes of recorded clips that melt into each other, `rate` .75-.85 (slowed = royal), `anchor` = where he stands and looks at a moment, `hold=True` = he stands with planted feet but
  weight, back and arms live. `leg` = hip to ankle of OUR figure; `shift` lets the next shot go on where the last one stopped. Hands, face and gaze are still acted by us (`arms`, 'cap' = the recorded arm).
- Clips used: 142_13 (calm walk with a turn), 137_41 and 18_08 (standing), 16_33 (slow walk, stop). From the CMU database through Hugging Face `codepawl/cmu-mocap-glb`: free also for commercial films, never pass the clips on
  as data, never put them in this public repository. Credit line: "The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217." 100STYLE clips need "The 100STYLE Dataset - Ian Mason" (CC BY 4.0).
- Order: stick figures through the real camera first (seconds), numbers for jerks (head and hips: acceleration under ~4 m/s2), 4 small pictures per shot, then the full render.
- Look at the feet and their shadows: in a turn both feet were once 1 cm off the ground. `cine3.Actor.low` now keeps the lowest foot on the ground; `toeup=6` keeps the foot flat in a slow turn (24 for a walk).
- Two people in one 9:16 picture: side by side, about 1 m apart, camera 5-6 m away with a 50-57 lens; check the crown and hands at the LAST picture of the push-in, not only the first.
- Steps, cape and armour sounds follow the new feet: take the landing times from the movement, not from the old cut.
- At most two film lanes and one bench figure in 15 GB; a third lane plus two bench figures ran out of memory.
- Check the cloth just under the belt from the side: a step in the modelled cloth showed as a kink in every pose, with pale cloth behind it (river scene, first version). `Actor.cloth` now straightens it once per figure (`hung`).
- Captions: a character's line lights up from the start of its sound file; when the file opens with a breath (Karna's "Devraj" starts 0.7 s in), start the caption at the first word (`<line>.align.json`).
- **The full film (15 shots, 68.2 s, 60 fps, Dec 24 2026):** masters repo `3d/films/`: `M22R_full_60fps.mp4`, `M22R_words.mov` (words alone), `M22R_sound.wav`, `M22R_shots_60fps.tar` (every shot joined, to change one shot and join again).
- **M24 (Shishupala, 15 shots, 76.9 s, 60 fps, Dec 27 2026):** `3d/films/`: `M24_shots_60fps.tar` (every shot joined; `shots_youtube/12.mp4` = the subscribe ending), `M24_words.mov`, `M24_words_youtube.mov`, `M24_sound.wav`, `M24_sound_youtube.wav`. `reel_qa.py` calls the dark curtains of the court a "dark band": look at the pictures it names, that one is scenery.
- **M22R approved by the owner Dec 25 2026 ("Looks good").** Calm version in `3d/films/`: `M22R_full_60fps_v3_calm.mp4`, `M22R_shots_60fps_v3.tar`; `M22R_words_youtube.mov`, `M22R_sound_youtube.wav`.
- The approved-for-review scene: masters repo `3d/films/M22R_river_scene_60fps.mp4` (12.35 s, 741 pictures; five machines, about 1.5 h with one repair).
