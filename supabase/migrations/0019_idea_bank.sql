-- Idea bank (owner, Dec 2 2026): Claude researches story ideas across scriptures, scores each for virality, and the owner
-- approves the ones to make ("Claude's picks" on the Ideas page). The bank lives in git (studio/ideas/<scripture>.json);
-- scripts/idea_bank.py upserts it here. Owner-written ideas keep source = 'owner'.
alter table public.ideas add column if not exists source text not null default 'owner';   -- 'owner' | 'claude'
alter table public.ideas add column if not exists slug text;                              -- stable id from the bank file
alter table public.ideas add column if not exists scripture text;                         -- e.g. 'Mahabharata', 'Bhagavad Gita', 'Shiva Purana'
alter table public.ideas add column if not exists title text;
alter table public.ideas add column if not exists hook text;                              -- the hook question, English
alter table public.ideas add column if not exists ref text;                               -- where to read it (book.chapter.verse)
alter table public.ideas add column if not exists score int;                              -- 0-100 virality score
alter table public.ideas add column if not exists score_parts jsonb;                      -- {surprise, fame, emotion, festival, proof, fit}
alter table public.ideas add column if not exists why text;                               -- one line: why it should travel
create unique index if not exists ideas_slug_idx on public.ideas (slug);   -- nulls stay distinct (owner ideas)
-- status: 'new' (inbox / Claude's pick waiting) · 'approved' (owner: make this) · 'promoted' (a reel exists) · 'dropped'
alter table public.ideas drop constraint if exists ideas_status_check;
alter table public.ideas add constraint ideas_status_check check (status in ('new', 'approved', 'promoted', 'dropped'));
