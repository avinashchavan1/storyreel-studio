-- Engagement + owner story box (owner, Dec 19 2026).
-- 1. Every bank idea gets an ENGAGE score beside the virality score: how likely viewers are to comment, debate, share and save it.
--    priority = 0.6 * score + 0.4 * engage decides what Claude makes next.
-- 2. story_type (myth_buster, little_known, festival, character, two_texts, numbers, villain_side, women) and the planned
--    interaction prompt (prompt = {"type": "question|comment_word|debate|save|share|reply", "en": "...", "hi": "..."}).
-- 3. The owner's own story notes (source = 'owner') are checked by Claude at the start of the next session:
--    review = 'pending' → 'accepted' (bank_slug = the bank idea it became) or 'dropped' (review_note says why).
alter table public.ideas add column if not exists engage int;               -- 0-100
alter table public.ideas add column if not exists engage_parts jsonb;       -- {debate, share, save, comment} each 0-5
alter table public.ideas add column if not exists priority int;            -- round(0.6 * score + 0.4 * engage)
alter table public.ideas add column if not exists story_type text;
alter table public.ideas add column if not exists prompt jsonb;
alter table public.ideas add column if not exists review text;              -- owner notes: pending | accepted | dropped
alter table public.ideas add column if not exists review_note text;
alter table public.ideas add column if not exists bank_slug text;
alter table public.ideas drop constraint if exists ideas_review_check;
alter table public.ideas add constraint ideas_review_check check (review is null or review in ('pending', 'accepted', 'dropped'));
-- owner notes written from now on start as pending (the app sets it; existing notes stay as they are)
create index if not exists ideas_review_idx on public.ideas (review) where review is not null;
