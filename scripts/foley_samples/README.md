# Real foley recordings (optional)

`scripts/foley.py` uses a real recording for an event type when this folder has `<type>_*.wav` files
(e.g. `paper_1.wav`, `rip_1.wav`, `marker_1.wav`, `stamp_1.wav`); a different file per event. Without them it synthesises the sound.

Rules: openly licensed only (CC0 / public domain preferred; CC BY with credit), short one-shots (≤ 1.5 s), 48 kHz WAV,
no music or voices. Record every file in `CREDITS.tsv` here: `file<TAB>source page<TAB>author<TAB>licence`.
