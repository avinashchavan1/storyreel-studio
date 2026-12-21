-- owner, Dec 20 2026: "Research more" on an idea: the owner's feedback/question goes to Claude (status research),
-- Claude researches at the next session and answers on the idea; the owner then approves or rejects it.
alter table public.ideas drop constraint ideas_status_check;
alter table public.ideas add constraint ideas_status_check check (status = any (array['new','approved','promoted','dropped','research']));
alter table public.ideas add column if not exists research_ask text check (research_ask is null or length(research_ask) <= 1000);
alter table public.ideas add column if not exists research_answer text check (research_answer is null or length(research_answer) <= 3000);
alter table public.ideas add column if not exists research_asked_at timestamptz;
alter table public.ideas add column if not exists research_answered_at timestamptz;
